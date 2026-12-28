import { existsSync } from "node:fs";
import type { Server } from "node:http";
import { resolve } from "node:path";
import { createSarvamClient } from "@haalchaal/sarvam";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { compress } from "hono/compress";
import { Agent, setGlobalDispatcher } from "undici";
import { createApp } from "./app.ts";
import { loadConfig, ROOT } from "./config.ts";
import { openDatabase } from "./db.ts";
import type { PhoneDesk } from "./phone/desk.ts";
import { seedIfEmpty } from "./seed.ts";
import type { TalkDesk } from "./talk.ts";

// Node drops an idle connection after 4 seconds, and a pause in a call is longer. A new one costs up to a second at every step of a reply.
setGlobalDispatcher(new Agent({ keepAliveTimeout: 45_000 }));

const config = loadConfig();
const db = openDatabase(config.dbPath);
if (seedIfEmpty(db)) console.log("Created the database with a sample family.");
const sarvam = createSarvamClient(config);

const app = new Hono();
let desk: PhoneDesk | undefined, talk: TalkDesk | undefined;
const api = createApp({ db, sarvam, sweepOnBoot: true, log: console, phone: config.phone, onPhone: (d) => { desk = d; }, onTalk: (t) => { talk = t; } });
if (config.phone) await desk!.listen().then(() => console.log(`Phone line open. Only ${config.phone!.publicUrl}/phone/ can reach it.`), (error: Error) => console.error(`The phone line could not open: ${error.message}`));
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
talk?.attach(server as Server);
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => {
  void desk?.close();
  server.close(() => process.exit(0));
  // An open page holds /api/events open for good, so waiting for every connection to finish would never end.
  setTimeout(() => process.exit(0), 1000);
});
