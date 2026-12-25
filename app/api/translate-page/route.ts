import { NextResponse } from "next/server";
import { sarvamClient } from "../../../lib/sarvam";
import { productLanguages } from "../../../lib/ui-copy";

export const runtime = "nodejs";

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
  const { text, language } = await request.json().catch(() => ({})) as { text?: unknown; language?: unknown };
  if (typeof text !== "string" || text.trim().length < 10 || text.length > 16000 || !productLanguages.some(item => item[0] === language)) return NextResponse.json({ error: "Choose a page and language." }, { status: 400 });
  try {
    const client = sarvamClient();
    const sections = chunks(text);
    const translated: string[] = [];
    for (let index = 0; index < sections.length; index += 3) {
      const batch = await Promise.all(sections.slice(index, index + 3).map(input => client.text.translate({ input, source_language_code: "auto", target_language_code: language as "hi-IN", model: "mayura:v1", mode: "modern-colloquial" })));
      translated.push(...batch.map(item => item.translated_text));
    }
    return NextResponse.json({ translation: translated.join(" ") });
  } catch {
    return NextResponse.json({ error: "Could not translate this page right now." }, { status: 502 });
  }
}
