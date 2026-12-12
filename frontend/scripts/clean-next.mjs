import { rm } from "node:fs/promises";
import path from "node:path";

// Always remove the generated Next.js cache before dev/build.
// This prevents stale React Client Manifest files after files are moved,
// renamed, replaced, or extracted over an older project folder.
const nextCache = path.join(process.cwd(), ".next");

await rm(nextCache, { recursive: true, force: true });
console.log("Cleaned the Next.js .next cache.");
