import { rm } from "node:fs/promises";

for (const name of [".env", ".env.production"]) {
  await rm(new URL(`../.next/standalone/${name}`, import.meta.url), { force: true });
}
