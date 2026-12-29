import { NextResponse } from "next/server";
import { enforceRateLimit } from "../../../lib/api-rate-limit";
import { sameOrigin } from "../../../lib/request-origin";
import { sarvamClient } from "../../../lib/sarvam";

export const runtime = "nodejs";

const allowed = new Set(["audio/webm", "audio/mp4", "audio/ogg", "audio/wav", "audio/mpeg"]);

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const limited = await enforceRateLimit(request, "media");
  if (limited) return limited;
  const form = await request.formData().catch(() => null);
  const file = form?.get("audio");
  if (!(file instanceof File) || !allowed.has(file.type) || file.size < 1 || file.size > 5 * 1024 * 1024) {
    return NextResponse.json({ error: "Record a short voice note first." }, { status: 400 });
  }
  try {
    const result = await sarvamClient().speechToText.transcribe({ file: { data: Buffer.from(await file.arrayBuffer()), filename: `voice.${file.type === "audio/mp4" ? "m4a" : file.type.split("/")[1]}`, contentType: file.type }, model: "saaras:v4", mode: "transcribe" });
    if (!result.transcript?.trim()) throw new Error("Empty transcript");
    return NextResponse.json({ transcript: result.transcript.trim(), language: result.language_code });
  } catch {
    return NextResponse.json({ error: "Could not understand that recording. Please try again or type instead." }, { status: 502 });
  }
}
