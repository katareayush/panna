import { sameOrigin } from "../../../lib/request-origin";
import { enforceRateLimit } from "../../../lib/api-rate-limit";
import { parseEpub } from "../../../lib/epub-parser";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Invalid request origin." }, { status: 403 });
  const limited = await enforceRateLimit(request, "media");
  if (limited) return limited;
  return parseEpub(request);
}
