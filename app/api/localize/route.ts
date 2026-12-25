import { NextResponse } from "next/server";
import { sarvamClient, replyText } from "../../../lib/sarvam";
import { productLanguages, uiCopy } from "../../../lib/ui-copy";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const { language } = await request.json().catch(() => ({})) as { language?: unknown };
  const target = productLanguages.find(item => item[0] === language);
  if (!target) return NextResponse.json({ error: "Choose a supported language." }, { status: 400 });
  if (language === "en-IN") return NextResponse.json({ copy: uiCopy });
  try {
    const client = sarvamClient();
    const entries = Object.entries(uiCopy);
    const translated: Record<string, string> = {};
    for (let index = 0; index < entries.length; index += 8) {
      const batch = Object.fromEntries(entries.slice(index, index + 8));
      const response = await client.chat.completionsV2({
        model: "sarvam-105b",
        messages: [
          { role: "system", content: `Translate the user interface labels into ${target[1]}. Return exactly one JSON object with the same keys and concise, natural translations. Preserve product and model names: Panna, Sarvam, Saaras, Mayura, Bulbul. Do not translate the keys. No explanations.` },
          { role: "user", content: JSON.stringify(batch) },
        ],
        response_format: { type: "json_object" },
      });
      const result = JSON.parse(replyText(response)) as Record<string, unknown>;
      for (const [key, fallback] of Object.entries(batch)) translated[key] = typeof result[key] === "string" && result[key].trim() ? result[key].trim().slice(0, 160) : fallback;
    }
    const unchanged = entries.filter(([key, english]) => translated[key] === english);
    for (let index = 0; index < unchanged.length; index += 6) {
      await Promise.all(unchanged.slice(index, index + 6).map(async ([key, english]) => {
        try {
          const result = await client.text.translate({ input: english, source_language_code: "en-IN", target_language_code: language as "hi-IN", model: "mayura:v1", mode: "formal" });
          if (result.translated_text?.trim()) translated[key] = result.translated_text.trim().slice(0, 160);
        } catch { /* Keep the English fallback for this label. */ }
      }));
    }
    return NextResponse.json({ copy: translated });
  } catch {
    return NextResponse.json({ error: "Could not load this language right now." }, { status: 502 });
  }
}
