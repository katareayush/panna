import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
export { sameOrigin } from "./request-origin";

const cookieName = "panna_reader";
export function clearReaderSession(response: NextResponse) { response.cookies.delete(cookieName); }

function secret() {
  const value = process.env.PANNA_READER_SECRET;
  if (!value || value.length < 32) throw new Error("PANNA_READER_SECRET is not configured.");
  return value;
}

function signature(id: string) {
  return createHmac("sha256", secret()).update(`panna-reader:${id}`).digest("base64url");
}

export function readerIdFromRequest(request: Request): string | null {
  const raw = request.headers.get("cookie")?.split(";").map(part => part.trim()).find(part => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
  if (!raw) return null;
  const [id, supplied] = raw.split(".");
  if (!/^[0-9a-f]{8}-[0-9a-f-]{27,}$/.test(id || "") || !supplied) return null;
  const expected = Buffer.from(signature(id));
  const actual = Buffer.from(supplied);
  return actual.length === expected.length && timingSafeEqual(actual, expected) ? id : null;
}

export function issueReaderSession(response: NextResponse): string {
  const id = randomUUID();
  response.cookies.set(cookieName, `${id}.${signature(id)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return id;
}
