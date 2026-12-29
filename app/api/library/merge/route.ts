import { NextResponse } from "next/server";
import { enforceRateLimit } from "../../../../lib/api-rate-limit";
import { Client } from "pg";
import { auth } from "../../../../lib/auth/server";
import { clearReaderSession, readerIdFromRequest, sameOrigin } from "../../../../lib/reader-session";
import { hasReading, mergeShelves, ShelfMergeError, type ShelfState } from "../../../../lib/merge-shelves";

export const runtime = "nodejs";
class MergeConflict extends Error {
  constructor(public readonly code: string, message: string) { super(message); }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const limited = await enforceRateLimit(request, "shelf");
  if (limited) return limited;
  const guestId = readerIdFromRequest(request);
  const { data: session } = await auth.getSession();
  if (!session?.user || !guestId) return NextResponse.json({ error: "Sign in with the guest shelf on this device to merge it." }, { status: 401 });
  if (!process.env.DATABASE_URL) return NextResponse.json({ error: "Database is unavailable." }, { status: 503 });

  const client = new Client({ connectionString: process.env.DATABASE_URL });
  try {
    await client.connect();
    await client.query("BEGIN");
    const account = await client.query<{ reader_id: string }>("SELECT reader_id FROM reader_accounts WHERE user_id = $1 FOR UPDATE", [session.user.id]);
    const accountId = account.rows[0]?.reader_id;
    if (!accountId || accountId === guestId) throw new MergeConflict("no_guest", "There is no separate guest shelf to merge.");
    const linkedGuest = await client.query("SELECT user_id FROM reader_accounts WHERE reader_id = $1", [guestId]);
    if (linkedGuest.rowCount) throw new MergeConflict("linked_guest", "This guest shelf is already linked to an account.");

    const destination = await client.query<{ state: ShelfState }>("SELECT state FROM reader_libraries WHERE reader_id = $1 FOR UPDATE", [accountId]);
    const source = await client.query<{ state: ShelfState }>("SELECT state FROM reader_libraries WHERE reader_id = $1 FOR UPDATE", [guestId]);
    if (!source.rows[0] || !hasReading(source.rows[0].state || {})) throw new MergeConflict("empty_guest", "This guest shelf has nothing to merge.");
    let merged;
    try { merged = mergeShelves(destination.rows[0]?.state || {}, source.rows[0].state); }
    catch (cause) { if (cause instanceof ShelfMergeError) throw new MergeConflict(cause.code, cause.message); throw cause; }
    const serialized = JSON.stringify(merged.state);
    if (serialized.length > 8_000_000) throw new MergeConflict("size_limit", "The merged shelf is too large to save.");

    const guestFiles = await client.query<{ file_id: string }>("SELECT file_id FROM reader_files WHERE reader_id = $1", [guestId]);
    const accountFiles = await client.query<{ file_id: string }>("SELECT file_id FROM reader_files WHERE reader_id = $1", [accountId]);
    const taken = new Set(accountFiles.rows.map(row => row.file_id));
    for (const file of guestFiles.rows) {
      const target = merged.fileId(file.file_id);
      if (taken.has(target)) throw new MergeConflict("files_conflict", "The shelves have conflicting original files. Keep them separate for now.");
      taken.add(target);
      await client.query("UPDATE reader_files SET reader_id = $1, file_id = $2 WHERE reader_id = $3 AND file_id = $4", [accountId, target, guestId, file.file_id]);
    }
    await client.query("UPDATE reader_libraries SET state = $1::jsonb, updated_at = now() WHERE reader_id = $2", [serialized, accountId]);
    await client.query("DELETE FROM reader_libraries WHERE reader_id = $1", [guestId]);
    await client.query("COMMIT");
    const response = NextResponse.json({ merged: true });
    clearReaderSession(response);
    return response;
  } catch (cause) {
    await client.query("ROLLBACK").catch(() => {});
    return NextResponse.json({ error: cause instanceof MergeConflict ? cause.message : "Could not merge the shelves right now.", code: cause instanceof MergeConflict ? cause.code : "unavailable" }, { status: cause instanceof MergeConflict ? 409 : 503 });
  } finally { await client.end().catch(() => {}); }
}
