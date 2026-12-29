import { NextResponse } from "next/server";
import { sameOrigin } from "../../../lib/request-origin";
import { enforceRateLimit } from "../../../lib/api-rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const body = await request.json().catch(() => ({})) as { kind?: unknown; texts?: unknown };
  if ((body.kind !== "query" && body.kind !== "passage") || !Array.isArray(body.texts) || body.texts.length < 1 || body.texts.length > 24 || !body.texts.every(text => typeof text === "string" && text.trim().length > 0 && text.length <= 1600) || body.texts.reduce((sum: number, text: string) => sum + text.length, 0) > 38400) {
    return NextResponse.json({ error: "Choose a short passage or question." }, { status: 400 });
  }
  const limited = await enforceRateLimit(request, "embeddings", body.texts.length);
  if (limited) return limited;
  try {
    const input = body.texts.map((text: string) => body.kind === "query" ? `task: search result | query: ${text}` : `title: none | text: ${text}`);
    const response = await fetch("https://api.sarvam.ai/v2/embeddings", { method: "POST", headers: { "Content-Type": "application/json", "api-subscription-key": process.env.SARVAM_API_KEY || "" }, body: JSON.stringify({ model: "embeddinggemma-2", input }) });
    if (!response.ok) throw new Error("Embedding request failed");
    const result = await response.json() as { data?: Array<{ index: number; embedding: number[] }> };
    const vectors = result.data?.sort((a, b) => a.index - b.index).map(item => item.embedding);
    if (!vectors || vectors.length !== input.length || vectors.some(vector => !Array.isArray(vector) || vector.length !== 768 || vector.some(value => !Number.isFinite(value)))) throw new Error("Invalid embeddings");
    return NextResponse.json({ vectors });
  } catch { return NextResponse.json({ error: "Could not index your reading right now." }, { status: 502 }); }
}
