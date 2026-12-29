import { NextResponse } from "next/server";
import { enforceRateLimit } from "../../../lib/api-rate-limit";
import { sameOrigin } from "../../../lib/request-origin";
import { sarvamClient } from "../../../lib/sarvam";
import { signJob, readJob } from "../../../lib/import-token";

export const runtime = "nodejs";

const allowedTypes = new Set(["application/pdf", "image/png", "image/jpeg"]);
const languageCodes = new Set(["indic", "en-IN", "hi-IN", "ta-IN", "te-IN", "bn-IN", "mr-IN", "gu-IN", "kn-IN", "ml-IN", "pa-IN", "od-IN", "as-IN", "brx-IN", "doi-IN", "ks-IN", "kok-IN", "mai-IN", "mni-IN", "ne-IN", "sa-IN", "sat-IN", "sd-IN", "ur-IN"]);

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  const limited = await enforceRateLimit(request, "media");
  if (limited) return limited;
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const language = form?.get("language") || "indic";
  if (!(file instanceof File) || typeof language !== "string" || !allowedTypes.has(file.type) || file.size < 1 || file.size > 20 * 1024 * 1024 || !languageCodes.has(language)) {
    return NextResponse.json({ error: "Choose a PDF, PNG, or JPG under 20 MB. Sarvam Vision reads up to 20 pages per import." }, { status: 400 });
  }
  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const job = await sarvamClient().docAi.parse({ file: [{ data: bytes, filename: file.name.slice(0, 120), contentType: file.type }], ...(language === "indic" ? {} : { language }), output_format: "json", ...(file.type === "application/pdf" ? { digital_text: true } : {}), auto_orient: true });
    if (!job.job_id) throw new Error("No job ID returned");
    return NextResponse.json({ token: signJob(job.job_id), status: job.status || "pending" }, { status: 202 });
  } catch (error) {
    const status = typeof error === "object" && error !== null && "statusCode" in error ? Number(error.statusCode) : 0;
    return NextResponse.json({ error: status === 413 ? "This file exceeds Sarvam Vision’s page or size limit. Try a PDF of 20 pages or fewer." : error instanceof Error && error.message === "Sarvam is not configured." ? error.message : "Could not start reading this file. Please try another page." }, { status: 502 });
  }
}

export async function GET(request: Request) {
  const limited = await enforceRateLimit(request, "poll");
  if (limited) return limited;
  const token = new URL(request.url).searchParams.get("token");
  const jobId = readJob(token);
  if (!jobId) return NextResponse.json({ error: "This import link has expired." }, { status: 403 });
  try {
    const client = sarvamClient();
    const job = await client.docAi.getStatus(jobId);
    if (!["completed", "partially_completed", "failed", "rejected"].includes(job.status)) return NextResponse.json({ status: job.status });
    if (!["completed", "partially_completed"].includes(job.status)) return NextResponse.json({ status: job.status, error: "Sarvam could not read this file." });
    const result = await client.docAi.getResults(jobId);
    if (result.type !== "digitise") throw new Error("Unexpected document result");
    const pageTexts = (result.documents || []).flatMap(document => document.pages || []).map(page =>
      [...(page.blocks || [])].sort((a, b) => (a.reading_order || 0) - (b.reading_order || 0)).map(block => block.text || "").join("\n\n").replace(/<[^>]+>/g, " ").replace(/[ \t]+/g, " ").trim()
    );
    const fullText = pageTexts.join("\n\n");
    if (fullText.length < 80) return NextResponse.json({ status: "failed", error: "Too little readable text was found. Try a clearer page." });
    let remaining = 120000;
    const pages = pageTexts.map(text => { const kept = text.slice(0, remaining); remaining -= kept.length; return kept; });
    return NextResponse.json({ status: job.status, text: pages.join("\n\n"), pageTexts: pages, truncated: fullText.length > 120000, pages: job.usage?.pages_processed || pageTexts.length });
  } catch {
    return NextResponse.json({ error: "Could not check this import. Please try again." }, { status: 502 });
  }
}
