// Opens a way in for the phone service, then starts HaalChaal with it. Run: npm run phone
// Only the small phone server is reachable from outside, never the dashboard. It closes when this stops.
import { spawn, spawnSync } from "node:child_process";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
process.loadEnvFile(resolve(ROOT, ".env"));
const missing = (...names: string[]) => names.filter((name) => !process.env[name]?.trim());
const forExotel = missing("SARVAM_API_KEY", "EXOTEL_SID", "EXOTEL_API_KEY", "EXOTEL_API_TOKEN", "EXOTEL_NUMBER");
if (forExotel.length && missing("SARVAM_API_KEY", "VOBIZ_AUTH_ID", "VOBIZ_AUTH_TOKEN", "VOBIZ_NUMBER").length) {
  console.error(`Add ${forExotel.join(", ")} to .env first. The steps are in docs/PHONE.md.`);
  process.exit(1);
}
if (spawnSync("cloudflared", ["--version"]).error) { console.error("Install cloudflared first: brew install cloudflared"); process.exit(1); }

const port = process.env.PHONE_PORT?.trim() || "8790";
const tunnel = spawn("cloudflared", ["tunnel", "--no-autoupdate", "--url", `http://127.0.0.1:${port}`], { stdio: ["ignore", "ignore", "pipe"] });
let started = false, log = "";
tunnel.stderr.on("data", (chunk) => {
  log = (log + String(chunk)).slice(-20_000);
  const url = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(log)?.[0];
  if (!url || started || !/Registered tunnel connection/.test(log)) return;
  started = true;
  const app = spawn("npm", ["start"], { cwd: ROOT, stdio: "inherit", env: { ...process.env, PHONE_PORT: port, PHONE_PUBLIC_URL: url } });
  app.on("exit", (code) => { tunnel.kill(); process.exit(code ?? 0); });
});
tunnel.on("exit", () => { if (!started) { console.error(`The way in could not be opened.\n${log.slice(-800)}`); process.exit(1); } });
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => { tunnel.kill(); if (!started) process.exit(0); });
