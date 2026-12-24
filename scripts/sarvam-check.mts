import { SarvamAIClient } from "sarvamai";

const client = new SarvamAIClient({ apiSubscriptionKey: process.env.SARVAM_API_KEY });
const response = await client.chat.completionsV2({ model: "sarvam-105b-conversations", messages: [{ role: "user", content: "In one short Hindi sentence, say why reading a little every day helps." }] });
console.log(response.choices?.[0]?.message?.content || "No reply returned.");
