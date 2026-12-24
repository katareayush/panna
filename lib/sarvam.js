import { SarvamAIClient } from "sarvamai";

export function sarvamClient() {
  if (!process.env.SARVAM_API_KEY) throw new Error("Sarvam is not configured.");
  return new SarvamAIClient({ apiSubscriptionKey: process.env.SARVAM_API_KEY });
}

export function validPassage(value) {
  return typeof value === "string" && value.trim().length >= 80 && value.length <= 16000;
}

export function replyText(response) {
  const text = response.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) throw new Error("Sarvam returned an empty reply.");
  return text.trim();
}
