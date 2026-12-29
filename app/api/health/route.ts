import { database } from "../../../lib/neon-db";

export const runtime = "nodejs";

export async function GET() {
  const required = ["DATABASE_URL", "PANNA_READER_SECRET", "NEON_AUTH_BASE_URL", "NEON_AUTH_COOKIE_SECRET", "AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "AWS_ENDPOINT_URL_S3", "AWS_REGION", "SARVAM_API_KEY", "PANNA_JOB_SECRET"];
  if (required.some(name => !process.env[name])) return Response.json({ ok: false }, { status: 503 });
  if (["PANNA_READER_SECRET", "PANNA_JOB_SECRET", "NEON_AUTH_COOKIE_SECRET"].some(name => (process.env[name]?.length || 0) < 32)) return Response.json({ ok: false }, { status: 503 });
  try {
    await database()`SELECT 1`;
    return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch { return Response.json({ ok: false }, { status: 503 }); }
}
