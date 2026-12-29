import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { database } from "./neon-db.ts";

export type RateLimitScope = "ai" | "speech" | "media" | "embeddings" | "files" | "shelf" | "poll";

const quotas: Record<RateLimitScope | "all", { minute: number; day: number }> = {
  all: { minute: 300, day: 5000 },
  ai: { minute: 12, day: 120 },
  speech: { minute: 24, day: 240 },
  media: { minute: 4, day: 40 },
  embeddings: { minute: 192, day: 2400 },
  files: { minute: 12, day: 200 },
  shelf: { minute: 120, day: 2000 },
  poll: { minute: 60, day: 1000 },
};

let checks = 0;

export function clientAddress(request: Request): string {
  const direct = request.headers.get("x-real-ip")?.trim() || "";
  if (isIP(direct)) return direct;
  const forwarded = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "";
  return isIP(forwarded) ? forwarded : "unknown";
}

export function rateLimitSubject(request: Request, secret: string): string {
  return createHmac("sha256", secret).update(`panna-api:${clientAddress(request)}`).digest("hex");
}

export async function enforceRateLimit(request: Request, scope: RateLimitScope, units = 1): Promise<Response | null> {
  if (!Number.isInteger(units) || units < 1 || units > 24) return Response.json({ error: "Invalid request size." }, { status: 400 });
  try {
    const secret = process.env.PANNA_JOB_SECRET;
    if (!secret || secret.length < 32) throw new Error("Rate limiting is not configured.");
    const subject = rateLimitSubject(request, secret);
    const now = Date.now();
    const minute = Math.floor(now / 60_000) * 60_000;
    const day = Math.floor(now / 86_400_000) * 86_400_000;
    const categoryMinute = `${scope}:minute`;
    const categoryDay = `${scope}:day`;
    const allMinute = "all:minute";
    const allDay = "all:day";
    const sql = database();
    const rows = await sql`
      INSERT INTO api_rate_limits (scope, subject_hash, window_start, hits)
      VALUES
        (${categoryMinute}, ${subject}, ${new Date(minute).toISOString()}::timestamptz, ${units}),
        (${categoryDay}, ${subject}, ${new Date(day).toISOString()}::timestamptz, ${units}),
        (${allMinute}, ${subject}, ${new Date(minute).toISOString()}::timestamptz, 1),
        (${allDay}, ${subject}, ${new Date(day).toISOString()}::timestamptz, 1)
      ON CONFLICT (scope, subject_hash, window_start)
      DO UPDATE SET hits = api_rate_limits.hits + EXCLUDED.hits
      RETURNING scope, hits`;
    if (++checks % 500 === 0) void sql`DELETE FROM api_rate_limits WHERE window_start < now() - interval '2 days'`.catch(() => {});
    const limits = new Map([
      [categoryMinute, { max: quotas[scope].minute, retry: Math.ceil((minute + 60_000 - now) / 1000) }],
      [categoryDay, { max: quotas[scope].day, retry: Math.ceil((day + 86_400_000 - now) / 1000) }],
      [allMinute, { max: quotas.all.minute, retry: Math.ceil((minute + 60_000 - now) / 1000) }],
      [allDay, { max: quotas.all.day, retry: Math.ceil((day + 86_400_000 - now) / 1000) }],
    ]);
    const retryAfter = rows.reduce((seconds, row) => {
      const limit = limits.get(String(row.scope));
      return limit && Number(row.hits) > limit.max ? Math.max(seconds, limit.retry) : seconds;
    }, 0);
    if (!retryAfter) return null;
    return Response.json({ error: `Too many requests. Try again in ${retryAfter} seconds.` }, { status: 429, headers: { "Retry-After": String(retryAfter), "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Request limits are temporarily unavailable. Please try again." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
