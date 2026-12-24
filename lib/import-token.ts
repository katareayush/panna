import { createHmac, timingSafeEqual } from "node:crypto";

function signature(payload: string): string {
  if (!process.env.PANNA_JOB_SECRET) throw new Error("Import signing is not configured.");
  return createHmac("sha256", process.env.PANNA_JOB_SECRET).update(payload).digest("hex");
}

export function signJob(jobId: string): string {
  const payload = `${jobId}.${Date.now() + 30 * 60 * 1000}`;
  return Buffer.from(`${payload}.${signature(payload)}`).toString("base64url");
}

export function readJob(token: unknown): string | null {
  if (typeof token !== "string" || token.length > 512) return null;
  let parts: string[];
  try { parts = Buffer.from(token, "base64url").toString("utf8").split("."); } catch { return null; }
  if (parts.length !== 3 || !/^[A-Za-z0-9_-]{8,100}$/.test(parts[0]) || !Number.isSafeInteger(Number(parts[1])) || Number(parts[1]) < Date.now()) return null;
  const payload = `${parts[0]}.${parts[1]}`;
  const expected = Buffer.from(signature(payload));
  const actual = Buffer.from(parts[2]);
  return expected.length === actual.length && timingSafeEqual(expected, actual) ? parts[0] : null;
}
