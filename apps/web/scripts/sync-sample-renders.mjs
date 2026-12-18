// Copies the mockup's sample renders into public/img (gitignored) before dev and build.
// They are sample data until Phase 4 serves real renders from storage with signed URLs.
import { cpSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const from = fileURLToPath(new URL("../../../mockup/img", import.meta.url));
const to = fileURLToPath(new URL("../public/img", import.meta.url));
if (!existsSync(from)) throw new Error(`Sample renders not found at ${from}`);
cpSync(from, to, { recursive: true });
console.log("sample renders copied to public/img");
