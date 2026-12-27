import { neon } from "@neondatabase/serverless";
import { pilotReport } from "../lib/pilot-report.ts";

const connection = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!connection) throw new Error("Set DATABASE_URL_UNPOOLED or DATABASE_URL to read the pilot report.");
const sql = neon(connection);
const shelves = await sql`SELECT jsonb_build_object('customCount', jsonb_array_length(CASE WHEN jsonb_typeof(state->'custom') = 'array' THEN state->'custom' ELSE '[]'::jsonb END), 'bookmarks', state->'bookmarks', 'readingSessions', state->'readingSessions', 'readingDays', state->'readingDays', 'readingDayVersion', state->'readingDayVersion', 'recallAttempts', state->'recallAttempts', 'reminder', state->'reminder') AS state FROM reader_libraries`;
const feedback = await sql`SELECT category, stage, count(*)::int AS count FROM reader_feedback GROUP BY category, stage ORDER BY count DESC`;
const report = { ...pilotReport(shelves.map(row => row.state || {})), feedbackCounts: feedback };
if (process.argv.includes("--feedback")) {
  report.recentFeedback = await sql`SELECT f.category, f.stage, f.note, f.created_at, CASE WHEN f.contact_allowed THEN a.email ELSE NULL END AS contact_email FROM reader_feedback f LEFT JOIN reader_accounts a ON a.reader_id = f.reader_id ORDER BY f.created_at DESC LIMIT 50`;
}
console.log(JSON.stringify(report, null, 2));
