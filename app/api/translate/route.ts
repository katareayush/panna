import { NextResponse } from "next/server";
import { enforceRateLimit } from "../../../lib/api-rate-limit";
import { sameOrigin } from "../../../lib/request-origin";
import { sarvamClient } from "../../../lib/sarvam";

export const runtime = "nodejs";

const targets = new Set(["en-IN", "hi-IN", "bn-IN", "gu-IN", "kn-IN", "ml-IN", "mr-IN", "od-IN", "pa-IN", "ta-IN", "te-IN"]);

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const limited = await enforceRateLimit(request, "ai");
  if (limited) return limited;
  const { text, target, script } = await request.json().catch(() => ({})) as { text?: unknown; target?: unknown; script?: unknown };
  if (typeof text !== "string" || !text.trim() || text.length > 1000 || typeof target !== "string" || !targets.has(target) || (script !== undefined && script !== "native" && script !== "roman") || (target === "en-IN" && script === "roman")) {
    return NextResponse.json({ error: "Select up to 1,000 characters and a language." }, { status: 400 });
  }
  try {
    const result = await sarvamClient().text.translate({ input: text.trim(), source_language_code: "auto", target_language_code: target as "hi-IN", model: "mayura:v1", mode: "modern-colloquial", ...(target === "en-IN" ? {} : { output_script: script === "roman" ? "roman" as const : "fully-native" as const }) });
    return NextResponse.json({ translation: result.translated_text });
  } catch {
    return NextResponse.json({ error: "Could not translate this selection right now." }, { status: 502 });
  }
}
