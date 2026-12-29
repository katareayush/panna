import { NextResponse } from "next/server";
import { enforceRateLimit } from "../../../lib/api-rate-limit";
import { sameOrigin } from "../../../lib/request-origin";
import { sarvamClient } from "../../../lib/sarvam";

export const runtime = "nodejs";

const supported = new Set(["en-IN", "hi-IN", "bn-IN", "gu-IN", "kn-IN", "ml-IN", "mr-IN", "od-IN", "pa-IN", "ta-IN", "te-IN"]);

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const limited = await enforceRateLimit(request, "speech");
  if (limited) return limited;
  const { text } = await request.json().catch(() => ({})) as { text?: unknown };
  if (typeof text !== "string" || !text.trim() || text.length > 2500) return NextResponse.json({ error: "Choose a short reply to hear." }, { status: 400 });
  try {
    const client = sarvamClient();
    const detected = await client.text.identifyLanguage({ input: text.trim().slice(0, 1000) });
    const language = supported.has(detected.language_code || "") ? detected.language_code! : "en-IN";
    const result = await client.textToSpeech.convert({ text: text.trim(), language_code: language as "en-IN", model: "bulbul:v4-flash", speaker: "simran_en_customer", output_audio_codec: "mp3" });
    if (!result.audios?.[0]) throw new Error("No audio");
    return new Response(Buffer.from(result.audios[0], "base64"), { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not speak this reply right now." }, { status: 502 });
  }
}
