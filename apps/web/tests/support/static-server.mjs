// Serves /mockup (the design source of truth) on its own port so tests can compare it with the app.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("../../../../mockup", import.meta.url)));
// The app's own font files, so the mockup renders with exactly the same glyphs (see compare.ts).
const FONTS = resolve(fileURLToPath(new URL("../../public/fonts", import.meta.url)));
const PORT = Number(process.env.MOCKUP_PORT || 3200);
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
  const fonts = path.startsWith("/__fonts/");
  const base = fonts ? FONTS : ROOT;
  let file = normalize(join(base, fonts ? path.slice("/__fonts".length) : path));
  if (!file.startsWith(base)) return res.writeHead(403).end();
  try {
    if ((await stat(file)).isDirectory()) file = join(file, "index.html");
    const body = await readFile(file);
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(PORT, () => console.log(`mockup on http://localhost:${PORT}`));
