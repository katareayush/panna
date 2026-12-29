import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { Client } from "pg";
import { database } from "../../../lib/neon-db";
import { originalFiles } from "../../../lib/neon-files";
import { sameOrigin } from "../../../lib/reader-session";
import { resolveReader, withReaderCookie } from "../../../lib/reader-owner";

export const runtime = "nodejs";

const types = new Map([["application/pdf", "pdf"], ["image/jpeg", "jpg"], ["image/png", "png"], ["application/epub+zip", "epub"]]);
const validId = (value: string) => /^[0-9a-f-]{36}(?::page:\d{1,3})?$/.test(value);
const validDocumentId = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value);

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const id = form?.get("id");
  if (!(file instanceof File) || typeof id !== "string" || !validId(id) || !types.has(file.type) || file.size < 1 || file.size > 20 * 1024 * 1024) return NextResponse.json({ error: "Choose a PDF, EPUB, PNG, or JPG under 20 MB." }, { status: 400 });
  try {
    const response = NextResponse.json({});
    const { readerId } = await resolveReader(request, response, false);
    if (!readerId) return NextResponse.json({ error: "Open your reading shelf first." }, { status: 401 });
    const sql = database();
    const [existing] = await sql`SELECT file_id FROM reader_files WHERE reader_id = ${readerId}::uuid AND file_id = ${id}`;
    if (existing) return withReaderCookie(NextResponse.json({ saved: true }), response);
    const key = `readers/${readerId}/${randomUUID()}.${types.get(file.type)}`;
    await originalFiles().upload(key, Buffer.from(await file.arrayBuffer()), { contentType: file.type });
    await sql`INSERT INTO reader_libraries (reader_id) VALUES (${readerId}::uuid) ON CONFLICT (reader_id) DO NOTHING`;
    await sql`INSERT INTO reader_files (reader_id, file_id, object_key, content_type, byte_size) VALUES (${readerId}::uuid, ${id}, ${key}, ${file.type}, ${file.size}) ON CONFLICT (reader_id, file_id) DO NOTHING`;
    return withReaderCookie(NextResponse.json({ saved: true }), response);
  } catch {
    return NextResponse.json({ error: "Could not store the original file." }, { status: 503 });
  }
}

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!validId(id)) return NextResponse.json({ error: "Invalid file ID." }, { status: 400 });
  try {
    const response = NextResponse.json({});
    const { readerId } = await resolveReader(request, response, false);
    if (!readerId) return NextResponse.json({ error: "Open your reading shelf first." }, { status: 401 });
    const [row] = await database()`SELECT object_key, content_type FROM reader_files WHERE reader_id = ${readerId}::uuid AND file_id = ${id}`;
    if (!row) return NextResponse.json({ error: "Original file not found." }, { status: 404 });
    const file = await originalFiles().download(row.object_key as string);
    return withReaderCookie(new NextResponse(file.stream(), { headers: { "Content-Type": row.content_type as string, "Cache-Control": "private, no-store" } }), response);
  } catch {
    return NextResponse.json({ error: "Could not load the original file." }, { status: 503 });
  }
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const documentId = new URL(request.url).searchParams.get("documentId") || "";
  if (!validDocumentId(documentId)) return NextResponse.json({ error: "Invalid document ID." }, { status: 400 });
  try {
    const response = NextResponse.json({});
    const { readerId } = await resolveReader(request, response, false);
    if (!readerId) return NextResponse.json({ error: "Open your reading shelf first." }, { status: 401 });
    if (!process.env.DATABASE_URL) throw new Error("Database is unavailable.");
    const client = new Client({ connectionString: process.env.DATABASE_URL });
    try {
      await client.connect();
      await client.query("BEGIN");
      const [library] = (await client.query<{ state: Record<string, unknown> }>("SELECT state FROM reader_libraries WHERE reader_id = $1 FOR UPDATE", [readerId])).rows;
      if (!library) throw new Error("Shelf not found.");
      const state = library.state;
      const rows = (await client.query<{ object_key: string }>("SELECT object_key FROM reader_files WHERE reader_id = $1 AND (file_id = $2 OR file_id LIKE $3)", [readerId, documentId, `${documentId}:page:%`])).rows;
      for (const row of rows) await originalFiles().delete(row.object_key);
      await client.query("DELETE FROM reader_files WHERE reader_id = $1 AND (file_id = $2 OR file_id LIKE $3)", [readerId, documentId, `${documentId}:page:%`]);
      state.custom = Array.isArray(state.custom) ? state.custom.filter((item: { id?: string }) => item.id !== documentId) : [];
      state.cards = Array.isArray(state.cards) ? state.cards.filter((item: { documentId?: string }) => item.documentId !== documentId) : [];
      state.readingSessions = Array.isArray(state.readingSessions) ? state.readingSessions.filter((item: { documentId?: string }) => item.documentId !== documentId) : [];
      state.recallAttempts = Array.isArray(state.recallAttempts) ? state.recallAttempts.filter((item: { documentId?: string }) => item.documentId !== documentId) : [];
      state.completedIds = Array.isArray(state.completedIds) ? state.completedIds.filter((id: string) => id !== documentId) : [];
      for (const key of ["messagesByDoc", "bookmarks", "pageByDoc", "readingGoals"]) {
        if (state[key] && typeof state[key] === "object" && !Array.isArray(state[key])) delete (state[key] as Record<string, unknown>)[documentId];
      }
      if (state.selectedId === documentId) state.selectedId = "";
      await client.query("UPDATE reader_libraries SET state = $1::jsonb, updated_at = now() WHERE reader_id = $2", [JSON.stringify(state), readerId]);
      await client.query("COMMIT");
    } catch (cause) { await client.query("ROLLBACK").catch(() => {}); throw cause; }
    finally { await client.end().catch(() => {}); }
    return withReaderCookie(NextResponse.json({ removed: true }), response);
  } catch {
    return NextResponse.json({ error: "Could not remove the book." }, { status: 503 });
  }
}
