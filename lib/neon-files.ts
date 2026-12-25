import { Files } from "files-sdk";
import { neon } from "files-sdk/neon";

export function originalFiles() {
  if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY || !process.env.AWS_ENDPOINT_URL_S3 || !process.env.AWS_REGION) throw new Error("Neon Object Storage is not configured.");
  return new Files({ adapter: neon({ bucket: "uploads" }) });
}
