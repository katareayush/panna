import { neon } from "@neondatabase/serverless";
import { readingMetrics } from "../lib/reading-metrics.ts";

const connection = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!connection) throw new Error("Set DATABASE_URL_UNPOOLED or DATABASE_URL to read aggregate metrics.");
const sql = neon(connection);
const rows = await sql`SELECT jsonb_build_object('readingDays', state->'readingDays', 'readingSessions', state->'readingSessions', 'readingDayVersion', state->'readingDayVersion') AS state FROM reader_libraries`;
console.log(JSON.stringify(readingMetrics(rows.map(row => row.state || {})), null, 2));
