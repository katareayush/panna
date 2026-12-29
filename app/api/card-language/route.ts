import { NextResponse } from "next/server";
import { enforceRateLimit } from "../../../lib/api-rate-limit";
import { sameOrigin } from "../../../lib/request-origin";
import { sarvamClient } from "../../../lib/sarvam";
import { productLanguages } from "../../../lib/ui-copy";

export const runtime = "nodejs";

type CardInput = { id: string; question: string; answer: string };

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const limited = await enforceRateLimit(request, "ai");
  if (limited) return limited;
  const { language, cards } = await request.json().catch(() => ({})) as { language?: unknown; cards?: unknown };
  const target = productLanguages.find(item => item[0] === language);
  if (!target || !Array.isArray(cards) || cards.length < 1 || cards.length > 10 || !cards.every((card: unknown) => {
    if (!card || typeof card !== "object") return false;
    const item = card as Partial<CardInput>;
    return typeof item.id === "string" && item.id.length < 100 && typeof item.question === "string" && item.question.length <= 400 && typeof item.answer === "string" && item.answer.length <= 800;
  })) return NextResponse.json({ error: "Choose up to ten cards." }, { status: 400 });
  try {
    const client = sarvamClient();
    const translated: CardInput[] = [];
    for (let index = 0; index < cards.length; index += 3) {
      const batch = await Promise.all((cards as CardInput[]).slice(index, index + 3).map(async card => {
        const [question, answer] = await Promise.all([card.question, card.answer].map(input => client.text.translate({ input, source_language_code: "auto", target_language_code: language as "hi-IN", model: "mayura:v1", mode: "formal" })));
        return { id: card.id, question: question.translated_text || card.question, answer: answer.translated_text || card.answer };
      }));
      translated.push(...batch);
    }
    return NextResponse.json({ cards: translated });
  } catch {
    return NextResponse.json({ error: "Could not translate cards right now." }, { status: 502 });
  }
}
