import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { createSarvamClient } from "@haalchaal/sarvam";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { compress } from "hono/compress";
import { createApp } from "./app.ts";
import { loadConfig, ROOT } from "./config.ts";
import { openDatabase } from "./db.ts";
import { seedIfEmpty } from "./seed.ts";

const config = loadConfig();
const db = openDatabase(config.dbPath);
if (seedIfEmpty(db)) console.log("Created the database with a sample family.");
const sarvam = createSarvamClient(config);

const app = new Hono();
const api = createApp({ db, sarvam, sweepOnBoot: true, log: console });
// Everything under /api belongs to the API, so unknown paths get its JSON 404 and not the web page.
app.all("/api/*", (c) => api.fetch(c.req.raw));
const dist = resolve(ROOT, "apps/web/dist");
if (existsSync(dist)) {
  app.use(compress());
  // Built files carry a hash in their name, so they never change. The page itself is always checked.
  app.use("/assets/*", async (c, next) => { await next(); if (c.res.ok) c.header("cache-control", "public, max-age=31536000, immutable"); });
  app.use(serveStatic({ root: dist }));
  app.get("*", serveStatic({ path: "index.html", root: dist }));
}

// Local only: the app has no login.
const server = serve({ fetch: app.fetch, port: config.port, hostname: "127.0.0.1" }, () => {
  console.log(`HaalChaal server on http://localhost:${config.port} (${sarvam.mode} mode)`);
});
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => {
  server.close(() => process.exit(0));
  // An open page holds /api/events open for good, so waiting for every connection to finish would never end.
  setTimeout(() => process.exit(0), 1000);
});
