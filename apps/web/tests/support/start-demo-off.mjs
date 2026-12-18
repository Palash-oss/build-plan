// Second app server from the same build with DEMO=0, for tests of the app without demo controls.
// Waits for the main server (which builds first), then runs `next start` on DEMO_OFF_PORT.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const main = `http://localhost:${process.env.PORT_MAIN ?? 3100}`;
const port = process.env.DEMO_OFF_PORT ?? "3101";
const next = createRequire(import.meta.url).resolve("next/dist/bin/next");

for (;;) {
  try {
    if ((await fetch(main)).ok) break;
  } catch {}
  await new Promise((r) => setTimeout(r, 1000));
}
const child = spawn(process.execPath, [next, "start", "-p", port], {
  stdio: "inherit",
  env: { ...process.env, DEMO: "0" },
});
const stop = () => child.kill();
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
child.on("exit", (code) => process.exit(code ?? 0));
