import { NextResponse } from "next/server";
import { enforceRateLimit } from "../../../lib/api-rate-limit";
import { sarvamClient } from "../../../lib/sarvam";
import { sameOrigin } from "../../../lib/request-origin";

export const runtime = "nodejs";

const allowed = new Set(["audio/webm", "audio/mp4", "audio/ogg", "audio/wav", "audio/mpeg"]);

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const limited = await enforceRateLimit(request, "media");
  if (limited) return limited;
  const form = await request.formData().catch(() => null);
  const file = form?.get("audio");
  const title = form?.get("title");
  if (!(file instanceof File) || !allowed.has(file.type) || file.size < 1 || file.size > 5 * 1024 * 1024 || (title !== null && (typeof title !== "string" || title.length > 100))) {
    return NextResponse.json({ error: "Record a short reading thought first." }, { status: 400 });
  }
  try {
    const bookTitle = typeof title === "string" ? title.trim() : "";
    const result = await sarvamClient().dictate.transcribe({
      file: { data: Buffer.from(await file.arrayBuffer()), filename: `thought.${file.type === "audio/mp4" ? "m4a" : file.type.split("/")[1]}`, contentType: file.type },
      mode: "codemix",
      style: { preset: "light" },
      ...(bookTitle && bookTitle.length <= 64 ? { vocabulary: [{ word: bookTitle, description: "Title of the book being read" }] } : {}),
    });
    const text = result.text?.trim();
    if (!text) throw new Error("Empty dictation");
    return NextResponse.json({ text, language: result.language_code, degraded: result.degraded ?? null });
  } catch {
    return NextResponse.json({ error: "Could not understand that thought. Please try again or type it instead." }, { status: 502 });
  }
}
