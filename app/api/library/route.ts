import { NextResponse } from "next/server";
import { database } from "../../../lib/neon-db";
import { sameOrigin } from "../../../lib/reader-session";
import { resolveReader, withReaderCookie } from "../../../lib/reader-owner";
import { hasReading, type ShelfState } from "../../../lib/merge-shelves";
import { readerIdFromRequest } from "../../../lib/reader-session";
import { enforceRateLimit } from "../../../lib/api-rate-limit";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const limited = await enforceRateLimit(request, "shelf");
  if (limited) return limited;
  try {
    const response = NextResponse.json({});
    const { readerId, account, allowLocalMigration } = await resolveReader(request, response);
    const sql = database();
    const [row] = await sql`SELECT state FROM reader_libraries WHERE reader_id = ${readerId}::uuid`;
    const guestId = readerIdFromRequest(request);
    let guestShelf = null;
    if (account && guestId && guestId !== readerId) {
      const [guest] = await sql`SELECT state FROM reader_libraries WHERE reader_id = ${guestId}::uuid AND NOT EXISTS (SELECT 1 FROM reader_accounts WHERE reader_id = ${guestId}::uuid)`;
      const state = guest?.state as ShelfState | undefined;
      if (state && hasReading(state)) guestShelf = { books: state.custom?.length || 0, cards: state.cards?.length || 0, savedPlaces: Object.keys(state.bookmarks || {}).length, progress: Object.keys(state.pageByDoc || {}).length, conversations: Object.keys(state.messagesByDoc || {}).length };
    }
    return withReaderCookie(NextResponse.json({ state: row?.state || null, account, allowLocalMigration, guestShelf, remindersAvailable: Boolean(process.env.RESEND_API_KEY && process.env.PANNA_REMINDER_FROM) }, { headers: { "Cache-Control": "private, no-store" } }), response);
  } catch {
    return NextResponse.json({ error: "Could not load your reading shelf." }, { status: 503 });
  }
}

export async function PUT(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const limited = await enforceRateLimit(request, "shelf");
  if (limited) return limited;
  try {
    const response = NextResponse.json({});
    const { readerId } = await resolveReader(request, response, false);
    if (!readerId) return NextResponse.json({ error: "Open your reading shelf first." }, { status: 401 });
    const text = await request.text();
    if (text.length > 8_000_000) return NextResponse.json({ error: "Your reading shelf is too large to sync." }, { status: 413 });
    const state = JSON.parse(text) as Record<string, unknown>;
    if (!state || typeof state !== "object" || !Array.isArray(state.custom) || state.custom.length > 60 || !Array.isArray(state.cards) || state.cards.length > 60) return NextResponse.json({ error: "Invalid reading shelf." }, { status: 400 });
    await database()`INSERT INTO reader_libraries (reader_id, state) VALUES (${readerId}::uuid, ${JSON.stringify(state)}::jsonb) ON CONFLICT (reader_id) DO UPDATE SET state = EXCLUDED.state, updated_at = now()`;
    return withReaderCookie(NextResponse.json({ saved: true }, { headers: { "Cache-Control": "no-store" } }), response);
  } catch {
    return NextResponse.json({ error: "Could not save your reading shelf." }, { status: 503 });
  }
}
