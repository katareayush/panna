import { NextResponse } from "next/server";
import { enforceRateLimit } from "../../../lib/api-rate-limit";
import { sameOrigin } from "../../../lib/request-origin";
import { sarvamClient } from "../../../lib/sarvam";
import { productLanguages } from "../../../lib/ui-copy";

export const runtime = "nodejs";
type Script = "native" | "roman";

function chunks(text: string): string[] {
  const result: string[] = [];
  let rest = text.trim();
  while (rest) {
    if (rest.length <= 900) { result.push(rest); break; }
    const lastSpace = rest.lastIndexOf(" ", 900);
    const cut = lastSpace > 500 ? lastSpace : 900;
    result.push(rest.slice(0, cut));
    rest = rest.slice(cut).trimStart();
  }
  return result;
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const limited = await enforceRateLimit(request, "ai");
  if (limited) return limited;
  const { text, language, script } = await request.json().catch(() => ({})) as { text?: unknown; language?: unknown; script?: unknown };
  if (typeof text !== "string" || text.trim().length < 10 || text.length > 16000 || !productLanguages.some(item => item[0] === language) || (script !== undefined && script !== "native" && script !== "roman") || (language === "en-IN" && script === "roman")) return NextResponse.json({ error: "Choose a page, language, and supported script." }, { status: 400 });
  try {
    const client = sarvamClient();
    const sections = text.split(/\n\s*\n/);
    const pieces = sections.flatMap((section, paragraph) => /^\[\[panna-image-\d+\]\]$/.test(section.trim()) ? [] : chunks(section).map(input => ({ paragraph, input })));
    const translated = sections.map(() => [] as string[]);
    for (let index = 0; index < pieces.length; index += 3) {
      const batch = await Promise.all(pieces.slice(index, index + 3).map(({ input }) => client.text.translate({ input, source_language_code: "auto", target_language_code: language as "hi-IN", model: "mayura:v1", mode: "modern-colloquial", ...(language === "en-IN" ? {} : { output_script: (script as Script) === "roman" ? "roman" as const : "fully-native" as const }) })));
      batch.forEach((item, offset) => translated[pieces[index + offset].paragraph].push(item.translated_text));
    }
    const paragraphs = translated.map(parts => parts.join(" "));
    return NextResponse.json({ translation: paragraphs.join("\n\n"), paragraphs });
  } catch {
    return NextResponse.json({ error: "Could not translate this page right now." }, { status: 502 });
  }
}
