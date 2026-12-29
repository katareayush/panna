import { NextResponse } from "next/server";
import { enforceRateLimit } from "../../../lib/api-rate-limit";
import { sameOrigin } from "../../../lib/request-origin";
import { sarvamClient, replyText } from "../../../lib/sarvam";
import { productLanguages, uiCopy, uiCopyVersion } from "../../../lib/ui-copy";
import { database } from "../../../lib/neon-db";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const limited = await enforceRateLimit(request, "ai");
  if (limited) return limited;
  const { language } = await request.json().catch(() => ({})) as { language?: unknown };
  const target = productLanguages.find(item => item[0] === language);
  if (!target) return NextResponse.json({ error: "Choose a supported language." }, { status: 400 });
  if (language === "en-IN") return NextResponse.json({ copy: uiCopy });
  try {
    const [cached] = await database()`SELECT copy FROM ui_translations WHERE language_code = ${language} AND version = ${uiCopyVersion}`;
    const copy = cached?.copy as Record<string, unknown> | undefined;
    if (copy && Object.keys(uiCopy).every(key => typeof copy[key] === "string")) return NextResponse.json({ copy });
  } catch { /* Translation can still proceed while the cache is unavailable. */ }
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
      for (const [key, fallback] of Object.entries(batch)) translated[key] = typeof result[key] === "string" && result[key].trim() ? result[key].trim().slice(0, Math.min(1200, Math.max(160, fallback.length * 3))) : fallback;
    }
    const unchanged = entries.filter(([key, english]) => translated[key] === english);
    for (let index = 0; index < unchanged.length; index += 6) {
      await Promise.all(unchanged.slice(index, index + 6).map(async ([key, english]) => {
        try {
          const result = await client.text.translate({ input: english, source_language_code: "en-IN", target_language_code: language as "hi-IN", model: "mayura:v1", mode: "formal" });
          if (result.translated_text?.trim()) translated[key] = result.translated_text.trim().slice(0, Math.min(1200, Math.max(160, english.length * 3)));
        } catch { /* Keep the English fallback for this label. */ }
      }));
    }
    try { await database()`INSERT INTO ui_translations (language_code, version, copy) VALUES (${language}, ${uiCopyVersion}, ${JSON.stringify(translated)}::jsonb) ON CONFLICT (language_code, version) DO UPDATE SET copy = EXCLUDED.copy, updated_at = now()`; }
    catch { /* Return the translation even when cache storage fails. */ }
    return NextResponse.json({ copy: translated });
  } catch {
    return NextResponse.json({ error: "Could not load this language right now." }, { status: 502 });
  }
}
