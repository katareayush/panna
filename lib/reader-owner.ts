import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { auth } from "./auth/server";
import { database } from "./neon-db";
import { clearReaderSession, issueReaderSession, readerIdFromRequest } from "./reader-session";

export function withReaderCookie<T extends NextResponse>(response: T, source: NextResponse): T {
  const cookie = source.headers.get("set-cookie");
  if (cookie) response.headers.set("set-cookie", cookie);
  return response;
}

export async function resolveReader(request: Request, response: NextResponse, createGuest = true) {
  const { data: session } = await auth.getSession();
  const user = session?.user;
  const guestId = readerIdFromRequest(request);
  if (!user) return { readerId: guestId || (createGuest ? issueReaderSession(response) : null), account: null, allowLocalMigration: true };

  const sql = database();
  const [existing] = await sql`SELECT reader_id FROM reader_accounts WHERE user_id = ${user.id}`;
  if (existing) {
    await sql`UPDATE reader_accounts SET email = ${user.email} WHERE user_id = ${user.id} AND email IS DISTINCT FROM ${user.email}`;
    return { readerId: existing.reader_id as string, account: { name: user.name, email: user.email }, allowLocalMigration: false };
  }

  let candidate = guestId || randomUUID();
  await sql`INSERT INTO reader_libraries (reader_id) VALUES (${candidate}::uuid) ON CONFLICT (reader_id) DO NOTHING`;
  await sql`INSERT INTO reader_accounts (user_id, reader_id, email) VALUES (${user.id}, ${candidate}::uuid, ${user.email}) ON CONFLICT DO NOTHING`;
  let [linked] = await sql`SELECT reader_id FROM reader_accounts WHERE user_id = ${user.id}`;
  if (!linked) {
    candidate = randomUUID();
    await sql`INSERT INTO reader_libraries (reader_id) VALUES (${candidate}::uuid)`;
    await sql`INSERT INTO reader_accounts (user_id, reader_id, email) VALUES (${user.id}, ${candidate}::uuid, ${user.email}) ON CONFLICT (user_id) DO NOTHING`;
    [linked] = await sql`SELECT reader_id FROM reader_accounts WHERE user_id = ${user.id}`;
  }
  if (!linked) throw new Error("Could not link reader account.");
  if (guestId) clearReaderSession(response);
  return { readerId: linked.reader_id as string, account: { name: user.name, email: user.email }, allowLocalMigration: linked.reader_id === candidate };
}
