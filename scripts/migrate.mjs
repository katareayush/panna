import { readFile } from "node:fs/promises";
import { Client } from "pg";

if (!process.env.DATABASE_URL_UNPOOLED) throw new Error("DATABASE_URL_UNPOOLED is required for migrations.");
const client = new Client({ connectionString: process.env.DATABASE_URL_UNPOOLED });
await client.connect();
try {
  await client.query("BEGIN");
  for (const name of ["0001_reading_library", "0002_reader_accounts", "0003_ui_translations", "0004_reading_reminders", "0005_pilot_feedback", "0006_api_rate_limits"]) {
    await client.query(await readFile(new URL(`../migrations/${name}.sql`, import.meta.url), "utf8"));
    console.log(`Migration ${name} applied.`);
  }
  await client.query("COMMIT");
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  await client.end();
}
