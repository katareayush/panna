import { NextResponse } from "next/server";
import { database } from "../../../../lib/neon-db";
import { reminderDay } from "../../../../lib/reminders";
import { verifiedReadingDays } from "../../../../lib/daily-reading";
import { samples } from "../../../../lib/samples";
import type { ShelfState } from "../../../../lib/merge-shelves";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const secret = process.env.PANNA_JOB_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!process.env.RESEND_API_KEY || !process.env.PANNA_REMINDER_FROM || !process.env.PANNA_PUBLIC_ORIGIN) return NextResponse.json({ error: "Reminder delivery is not configured." }, { status: 503 });
  try {
    const sql = database();
    const readers = await sql`SELECT a.reader_id, a.email, a.last_reminder_day::text AS last_reminder_day, l.state
      FROM reader_accounts a JOIN reader_libraries l ON l.reader_id = a.reader_id
      WHERE a.email IS NOT NULL AND l.state->'reminder'->>'enabled' = 'true'`;
    let sent = 0;
    let failed = 0;
    let eligible = 0;
    const dryRun = new URL(request.url).searchParams.get("dryRun") === "1";
    const now = new Date();
    for (const reader of readers) {
      const state = reader.state as ShelfState;
      const sessions = Array.isArray(state.readingSessions) ? state.readingSessions : [];
      const days = verifiedReadingDays(Array.isArray(state.readingDays) ? state.readingDays : [], sessions, state.readingDayVersion);
      const day = reminderDay(state.reminder, days, sessions, now);
      if (!day || day === reader.last_reminder_day) continue;
      eligible++;
      if (dryRun) continue;
      const book = [...samples, ...(state.custom || [])].find(item => item.id === state.selectedId);
      const title = book?.title?.slice(0, 120);
      const comeback = days.length > 0 && new Date(day).getTime() - new Date(days.at(-1)!).getTime() >= 3 * 86_400_000;
      const message = comeback
        ? `Your reading place${title ? ` in ${title}` : ""} is waiting. Five minutes is enough to begin again.`
        : `Your next reading session${title ? ` in ${title}` : ""} is ready.`;
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": `panna-reading-${reader.reader_id}-${day}` },
        body: JSON.stringify({ from: process.env.PANNA_REMINDER_FROM, to: [reader.email], subject: "Your Panna reading is ready", text: `${message}\n\nContinue reading: ${process.env.PANNA_PUBLIC_ORIGIN}/read\n\nYou can turn reminders off in Panna Daily.` }),
      });
      if (!response.ok) { failed++; continue; }
      await sql`UPDATE reader_accounts SET last_reminder_day = ${day}::date WHERE reader_id = ${reader.reader_id}::uuid`;
      sent++;
    }
    return NextResponse.json({ sent, failed, ...(dryRun ? { eligible, dryRun: true } : {}) });
  } catch {
    return NextResponse.json({ error: "Could not deliver reading reminders." }, { status: 503 });
  }
}
