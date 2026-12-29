import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { enforceRateLimit } from "../../../lib/api-rate-limit";
import { database } from "../../../lib/neon-db";
import { parsePilotFeedback } from "../../../lib/pilot-feedback";
import { resolveReader, withReaderCookie } from "../../../lib/reader-owner";
import { sameOrigin } from "../../../lib/reader-session";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const limited = await enforceRateLimit(request, "shelf");
  if (limited) return limited;
  try {
    const raw = await request.text();
    if (raw.length > 2500) return NextResponse.json({ error: "Feedback is too long." }, { status: 413 });
    const feedback = parsePilotFeedback(JSON.parse(raw));
    if (!feedback) return NextResponse.json({ error: "Choose a topic and write at least a few words." }, { status: 400 });
    const cookie = NextResponse.json({});
    const { readerId } = await resolveReader(request, cookie, false);
    if (!readerId) return NextResponse.json({ error: "Open your reading shelf first." }, { status: 401 });
    const sql = database();
    await sql`INSERT INTO reader_libraries (reader_id) VALUES (${readerId}::uuid) ON CONFLICT (reader_id) DO NOTHING`;
    const [limit] = await sql`SELECT count(*)::int AS count FROM reader_feedback WHERE reader_id = ${readerId}::uuid AND created_at > now() - interval '1 day'`;
    if (Number(limit.count) >= 5) return NextResponse.json({ error: "Thanks. You can send more feedback tomorrow." }, { status: 429 });
    await sql`INSERT INTO reader_feedback (id, reader_id, category, stage, note, contact_allowed) VALUES (${randomUUID()}::uuid, ${readerId}::uuid, ${feedback.category}, ${feedback.stage}, ${feedback.note}, ${feedback.contactAllowed})`;
    return withReaderCookie(NextResponse.json({ saved: true }, { headers: { "Cache-Control": "no-store" } }), cookie);
  } catch {
    return NextResponse.json({ error: "Could not save feedback. Please try again." }, { status: 503 });
  }
}
