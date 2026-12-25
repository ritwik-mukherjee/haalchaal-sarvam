// only this computer's own pages may talk to the API.
import { DemoSarvamClient } from "@haalchaal/sarvam";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { openDatabase } from "../src/db.ts";
import { seedIfEmpty } from "../src/seed.ts";

const NOW = new Date("2026-12-26T10:00:00Z");
function app() {
  const db = openDatabase(":memory:");
  seedIfEmpty(db, NOW);
  return createApp({ db, sarvam: new DemoSarvamClient(), now: () => NOW });
}
const send = (method: string, path: string, headers: Record<string, string>) => app().request(`http://127.0.0.1:8788/api${path}`, { method, headers });

describe("only this computer's own pages", () => {
  it("a page whose own name points here (DNS rebinding) can neither write nor read", async () => {
    expect((await send("POST", "/reset", { origin: "http://evil.example:8788", host: "evil.example:8788" })).status).toBe(403);
    expect((await send("GET", "/parents", { host: "evil.example:8788" })).status).toBe(403);
  });
  it("another site posting straight to localhost is still refused", async () => {
    expect((await send("POST", "/reset", { origin: "https://evil.example", host: "localhost:8788" })).status).toBe(403);
  });
  it("the app itself works under every local name, on the built server and through the dev proxy", async () => {
    for (const host of ["localhost:8788", "127.0.0.1:8788", "[::1]:8788", "localhost:5178", "localhost"]) {
      expect((await send("GET", "/parents", { host })).status, host).toBe(200);
      expect((await send("POST", "/reset", { host, origin: `http://${host}` })).status, host).toBe(200);
    }
  });
  it("a look-alike name is not local", async () => {
    for (const host of ["localhost.evil.example", "127.0.0.1.evil.example:8788", "evil.example", ""]) {
      expect((await send("GET", "/parents", { host })).status, host).toBe(403);
    }
  });
  it("a request with no Host header at all (tests, in-process calls) is judged by its URL", async () => {
    expect((await app().request("/api/parents")).status).toBe(200);
    expect((await app().request("http://evil.example/api/parents")).status).toBe(403);
  });
});
