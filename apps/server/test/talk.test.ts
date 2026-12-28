// A call in the browser over an open line, and people who ask to be rung.
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { DemoSarvamClient, type ListenEvents, type SarvamClient, wavOf } from "@haalchaal/sarvam";
import { afterEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import { createApp } from "../src/app.ts";
import { openDatabase } from "../src/db.ts";
import { seedIfEmpty } from "../src/seed.ts";
import type { TalkDesk } from "../src/talk.ts";
import type { CallbackRequest, TalkMessage } from "../src/types.ts";

let clock = new Date("2026-12-28T10:00:00Z");
function world({ deaf = false } = {}) {
  clock = new Date("2026-12-28T10:00:00Z");
  const db = openDatabase(":memory:"), demo = new DemoSarvamClient();
  seedIfEmpty(db, clock);
  const ear: { on: ListenEvents | null; heard: number; closed: boolean } = { on: null, heard: 0, closed: false }, asked: { forPhone?: boolean | "wide" }[] = [];
  const sarvam = Object.assign(Object.create(demo) as SarvamClient, {
    speak: async (input: { forPhone?: boolean | "wide" }) => { asked.push(input); return { ...(await demo.speak(input as never)), data: { audioBase64: Buffer.from(wavOf(new Uint8Array(9600), 24_000)).toString("base64"), mimeType: "audio/wav", speaker: "x", languageCode: "hi-IN" } }; },
    listen: async (_: unknown, on: ListenEvents) => { if (deaf) throw new Error("no answer"); ear.on = on; return { hear(pcm: Uint8Array) { ear.heard += pcm.length; }, close() { ear.closed = true; } }; },
  });
  let talk!: TalkDesk;
  const app = createApp({ db, sarvam, now: () => clock, onTalk: (t) => { talk = t; } });
  const api = async <T>(method: string, path: string, body?: unknown) => {
    const r = await app.request(`/api${path}`, { method, ...(body ? { body: JSON.stringify(body), headers: { "content-type": "application/json" } } : {}) });
    return { status: r.status, body: await r.json() as T };
  };
  return { talk, api, ear, asked };
}

describe("the open line of a browser call", () => {
  const servers: Server[] = [], lines: WebSocket[] = [];
  afterEach(() => { for (const l of lines.splice(0)) l.terminate(); for (const s of servers.splice(0)) s.close(); });
  async function serve(talk: TalkDesk) {
    const server = createServer();
    servers.push(server);
    talk.attach(server);
    await new Promise<void>((done) => { server.listen(0, "127.0.0.1", done); });
    const { port } = server.address() as AddressInfo;
    return (path: string, origin = `http://localhost:${port}`) => {
      const ws = new WebSocket(`ws://localhost:${port}${path}`, { origin });
      lines.push(ws);
      const got: (TalkMessage | Buffer)[] = [];
      ws.on("message", (data, binary) => got.push(binary ? data as Buffer : JSON.parse(String(data)) as TalkMessage));
      const closed = new Promise<boolean>((done) => { ws.on("close", () => done(true)); ws.on("error", () => done(true)); });
      const until = async (type: TalkMessage["type"], n = 1) => { await expect.poll(() => got.filter((m) => !Buffer.isBuffer(m) && m.type === type).length, { timeout: 4000 }).toBeGreaterThanOrEqual(n); };
      return { ws, got, closed, until };
    };
  }

  it("says the opening, hears the parent, raises an alert, answers, and saves the call when it ends", async () => {
    const { talk, api, ear, asked } = world(), line = (await serve(talk))("/api/parents/sunita/talk");
    await line.until("sound");
    expect(line.got[0]).toMatchObject({ type: "line", text: expect.stringContaining("मीना") });
    expect(line.got.findIndex((m) => Buffer.isBuffer(m))).toBe(line.got.findIndex((m) => !Buffer.isBuffer(m) && m.type === "sound") + 1);
    expect(asked.every((a) => a.forPhone === "wide")).toBe(true); // fuller than a phone line's, and small on the way
    line.ws.send(JSON.stringify({ type: "played", name: "line-1" }));
    line.ws.send(Buffer.alloc(640));
    await expect.poll(() => ear.heard).toBe(1280); // half the size on the way
    const sound = line.got.filter((m) => Buffer.isBuffer(m));
    expect(sound.reduce((n, b) => n + b.length, 0)).toBe(3200); // 0.2 seconds
    ear.on!.said("खड़ी होती हूँ तो चक्कर आ रहा है, आँखों के सामने अँधेरा सा हो जाता है", 100);
    await line.until("alerts"); await line.until("line", 2);
    const alerts = line.got.find((m) => !Buffer.isBuffer(m) && m.type === "alerts") as Extract<TalkMessage, { type: "alerts" }>;
    expect(alerts.alerts[0]!.severity).toBe("critical");
    line.ws.send(JSON.stringify({ type: "end" }));
    await line.closed;
    await expect.poll(async () => (await api<{ call: unknown }>("GET", "/parents/sunita/live")).body.call).toBeNull();
    expect(ear.closed).toBe(true);
  });

  it("one dropped connection to Saaras does not end the call, and what was said meanwhile is not lost", async () => {
    const { talk, ear } = world(), line = (await serve(talk))("/api/parents/sunita/talk");
    await line.until("sound");
    await expect.poll(() => ear.on).not.toBeNull();
    const first = ear.on!;
    first.lost("dropped");
    line.ws.send(Buffer.alloc(640));
    await expect.poll(() => ear.on === first).toBe(false);
    await expect.poll(() => ear.heard).toBe(1280);
    line.ws.send(JSON.stringify({ type: "played", name: "line-1" }));
    first.said("यह पुराना है", 100); // from the connection that is gone
    ear.on!.said("आज सुबह पोहा बनाया था", 100);
    await line.until("line", 2);
    expect(line.got.some((m) => !Buffer.isBuffer(m) && m.type === "ended")).toBe(false);
  });

  it("a Saaras that never answers is given up on, and the page is told", async () => {
    const { talk, ear } = world({ deaf: true }), line = (await serve(talk))("/api/parents/sunita/talk");
    await line.until("ended");
    expect(ear.on).toBeNull();
    expect(line.got).toContainEqual({ type: "failed" });
  });

  it("a page left open mid-call ends the call too", async () => {
    const { talk, api } = world(), line = (await serve(talk))("/api/parents/sunita/talk");
    await line.until("line");
    line.ws.terminate();
    await expect.poll(async () => (await api<{ call: unknown }>("GET", "/parents/sunita/live")).body.call).toBeNull();
  });

  it("only this computer's own pages may open one, for a parent who exists, and nonsense does no harm", async () => {
    const { talk } = world(), open = await serve(talk);
    for (const line of [open("/api/parents/sunita/talk", "https://evil.example"), open("/api/parents/nobody/talk"), open("/api/other")]) {
      await line.closed;
      expect(line.got).toEqual([]);
    }
    const line = open("/api/parents/sunita/talk");
    await line.until("line");
    line.ws.send("not json"); line.ws.send("null"); line.ws.send(JSON.stringify({ type: "played", name: 7 }));
    line.ws.send(JSON.stringify({ type: "end" }));
    await line.until("ended");
  });

  it("no more than three at once", async () => {
    const { talk } = world(), open = await serve(talk);
    const three = [1, 2, 3].map(() => open("/api/parents/sunita/talk"));
    await Promise.all(three.map((l) => l.until("line")));
    const fourth = open("/api/parents/sunita/talk");
    await fourth.closed;
    expect(fourth.got).toEqual([]);
  });
});

describe("asking to be rung", () => {
  const list = async (api: ReturnType<typeof world>["api"]) => (await api<CallbackRequest[]>("GET", "/parents/sunita/callbacks")).body;
  it("keeps a proper number once, and rings nobody", async () => {
    const { api } = world();
    expect((await api("POST", "/parents/sunita/callbacks", { phone: "12345" })).status).toBe(400);
    expect((await api("POST", "/parents/sunita/callbacks", { name: "Neha", phone: "098765 43210" })).status).toBe(201);
    expect((await api("POST", "/parents/sunita/callbacks", { phone: "+91 98765 43210" })).status).toBe(201);
    expect(await list(api)).toMatchObject([{ name: "", phone: "+91 98765 43210" }]);
    expect((await api<{ stage: string }>("GET", "/parents/sunita/phone")).body.stage).toBe("idle");
  });
  it("without a phone line the request stays, and can be removed", async () => {
    const { api } = world();
    await api("POST", "/parents/sunita/callbacks", { phone: "9876543210" });
    const [{ id }] = await list(api) as [CallbackRequest];
    expect((await api("POST", `/parents/sunita/callbacks/${id}/ring`)).status).toBe(409);
    expect(await list(api)).toHaveLength(1);
    await api("DELETE", `/parents/sunita/callbacks/${id}`);
    expect(await list(api)).toEqual([]);
    expect((await api("POST", `/parents/sunita/callbacks/${id}/ring`)).status).toBe(404);
  });
  it("is forgotten after a week, and the list cannot be flooded", async () => {
    const { api } = world();
    for (let i = 0; i < 20; i++) await api("POST", "/parents/sunita/callbacks", { phone: `98765432${10 + i}` });
    expect((await api("POST", "/parents/sunita/callbacks", { phone: "9123456780" })).status).toBe(409);
    clock = new Date("2027-01-05T10:00:00Z");
    expect(await list(api)).toEqual([]);
  });
});
