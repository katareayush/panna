import { NextResponse } from "next/server";
import { sarvamClient } from "../../../lib/sarvam";
import { signJob, readJob } from "../../../lib/import-token";

export const runtime = "nodejs";

const allowedTypes = new Set(["application/pdf", "image/png", "image/jpeg"]);
const languageCodes = new Set(["indic", "en-IN", "hi-IN", "ta-IN", "te-IN", "bn-IN", "mr-IN", "gu-IN", "kn-IN", "ml-IN", "pa-IN", "ur-IN"]);

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const language = form?.get("language") || "indic";
  if (!(file instanceof File) || typeof language !== "string" || !allowedTypes.has(file.type) || file.size < 1 || file.size > 5 * 1024 * 1024 || !languageCodes.has(language)) {
    return NextResponse.json({ error: "Choose a PDF, PNG, or JPG under 5 MB." }, { status: 400 });
  }
  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const job = await sarvamClient().docAi.parse({ file: [{ data: bytes, filename: file.name.slice(0, 120), contentType: file.type }], ...(language === "indic" ? {} : { language }), output_format: "json" });
    if (!job.job_id) throw new Error("No job ID returned");
    return NextResponse.json({ token: signJob(job.job_id), status: job.status || "pending" }, { status: 202 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error && error.message === "Sarvam is not configured." ? error.message : "Could not start reading this file. Please try another page." }, { status: 502 });
  }
}

export async function GET(request: Request) {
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
    const text = (result.documents || []).flatMap(document => document.pages || []).flatMap(page => (page.blocks || []).sort((a, b) => (a.reading_order || 0) - (b.reading_order || 0)).map(block => block.text || "")).join("\n\n").replace(/<[^>]+>/g, " ").replace(/[ \t]+/g, " ").trim();
    if (text.length < 80) return NextResponse.json({ status: "failed", error: "Too little readable text was found. Try a clearer page." });
    return NextResponse.json({ status: job.status, text: text.slice(0, 16000), truncated: text.length > 16000, pages: job.usage?.pages_processed || null });
  } catch {
    return NextResponse.json({ error: "Could not check this import. Please try again." }, { status: 502 });
  }
}
