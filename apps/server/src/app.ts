import { readFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
import {
  DEMO_MESSAGES, differentPatient, LANGUAGE_IDS, LANGUAGES, MODELS, type PrescriptionScan, resolveVoice, SarvamCallError, SCENARIOS, type SarvamClient, SLOTS, TRANSLATE_TARGETS,
} from "@haalchaal/sarvam";
import { type Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { streamSSE } from "hono/streaming";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { ABANDONED_AFTER_MS, CallService, describeSarvamFailure, familyName, findMedicine, type Log, SILENT, type TurnInput } from "./calls.ts";
import { Callbacks } from "./callbacks.ts";
import { ROOT } from "./config.ts";
import type { Db } from "./db.ts";
import { asFamilyReads, familySummary, MOOD_DAYS } from "./family.ts";
import { HttpError } from "./http-error.ts";
import { fromThisComputer } from "./local.ts";
import { PhoneDesk, type PhoneConfig } from "./phone/desk.ts";
import { THRESHOLDS } from "./policy.ts";
import { Repo } from "./repo.ts";
import { resetDatabase } from "./seed.ts";
import { TalkDesk } from "./talk.ts";
import { addDays, istDate } from "./time.ts";
import { drift } from "./trend.ts";
import type { AlertEvent, CallPage, Dashboard, DoctorData, FamilyCalls, LiveCall, Medicine, PrescriptionResult, Status, Trends } from "./types.ts";

const SAMPLES = ["hypertension", "eye-drops", "arthritis"] as const;
const MAX_UPLOAD = 15 * 1024 * 1024;
/** Keeps a quiet connection open through proxies, and finds out when the other end has gone. */
const PING_MS = 25_000;
const MAX_ALIASES = 8;
/** The page for the doctor covers the same two weeks as Trends. */
const DOCTOR_DAYS = 14;
/** A paper older than this was probably dated wrongly, or misread. Its courses are counted from today. */
const PAPER_DAYS = 90;

// Every message here is read by a family member, so each is a plain sentence. See `body()` for the field names.
// Everything is kept on one line: these fields end up in prompts, where a line break could pass for a new instruction.
const oneLine = (s: string) => s.replace(/\s+/g, " ");
const typed = (max: number) => z.string("Fill this in.").trim().max(max, `Keep this to ${max} characters or fewer.`);
const text = (max: number) => typed(max).transform(oneLine);
const required = (max: number) => typed(max).min(1, "This can't be left empty.").transform(oneLine);
const parentBody = z.object({
  name: required(80), calledAs: required(40), relation: required(40),
  age: z.number("Enter an age in years.").int("Enter a whole number of years.").min(40, "Enter an age of 40 or more.").max(120, "Enter an age of 120 or less."),
  city: required(60), childName: required(60), childCity: required(60),
  childTimezone: z.string("Choose a time zone.").refine((tz) => { try { Intl.DateTimeFormat("en", { timeZone: tz }); return true; } catch { return false; } }, "Choose a time zone from the list."),
  language: z.enum(LANGUAGE_IDS, "Choose one of the 11 languages."), voice: z.string("Choose a voice."),
  callTime: z.string("Enter a time.").regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a time such as 14:00."),
  phone: text(30).optional(),
  conditions: text(400), about: text(1200),
  contacts: z.array(z.object({ name: required(80), relation: text(80), phone: required(30) }), "Send the contacts as a list.").max(8, "Keep to eight contacts or fewer."),
});
const medicineFields = {
  name: required(80), dosage: text(80), purpose: text(120),
  slots: z.array(z.enum(["morning", "afternoon", "night"], "Choose morning, afternoon or night."), "Choose at least one time of day.").min(1, "Choose at least one time of day.").transform((s) => SLOTS.filter((x) => s.includes(x))),
  food: z.enum(["before_food", "after_food", "any"], "Choose before food, after food or any time."), critical: z.boolean("Say whether this medicine is important."),
};
const aliases = z.array(required(80), "Send the other names as a list.").max(MAX_ALIASES, `Keep to ${MAX_ALIASES} other names or fewer.`).transform((names) => [...new Set(names)]);

/** How a field is named to the person who has to fix it. */
const FIELD: Record<string, string> = {
  name: "Name", calledAs: "What the family calls them", relation: "Relation", age: "Age", city: "City", childName: "Your name", childCity: "Your city",
  childTimezone: "Your time zone", language: "Language", voice: "Voice", callTime: "Call time", conditions: "Health conditions", about: "Things to know",
  contacts: "Emergency contacts", phone: "Phone", dosage: "Dose", purpose: "What it is for", slots: "Time of day", food: "Food", critical: "Important",
  durationDays: "Number of days", medicines: "Medicines", text: "What was said", resolution: "Answer", target: "Language", sampleId: "Sample", aliases: "Also called", from: "From", who: "Who called",
};
/** ["contacts", 0, "phone"] reads "Emergency contacts, row 1, Phone". */
const fieldName = (path: PropertyKey[]) => path.map((part) => (typeof part === "number" ? `row ${part + 1}` : FIELD[String(part)] ?? String(part))).join(", ");
const messageBody = z.object({ from: required(60), text: required(280) });
const speechBody = z.object({ parentId: z.string(), text: required(300) });
const callbackBody = z.object({ name: text(60).default(""), phone: required(30) });
const familyCallBody = z.object({ who: required(60).optional() });
const medicineBody = z.object({ ...medicineFields, aliases: aliases.default([]) });
const medicinePatch = z.object({ ...medicineFields, aliases }).partial();
const confirmBody = z.object({ medicines: z.array(z.object({ ...medicineFields, aliases: aliases.default([]), durationDays: z.number().int().min(1).max(3650).nullable() })).min(1).max(30) });
const turnBody = z.union([
  z.strictObject({ text: required(2000) }).transform((b): TurnInput => ({ kind: "text", text: b.text })),
  z.strictObject({ scenarioLine: z.number().int().min(0) }).transform((b): TurnInput => ({ kind: "scenario", line: b.scenarioLine })),
]);

async function body<T extends z.ZodType>(c: Context, schema: T): Promise<z.output<T>> {
  const json = await c.req.json().catch(() => { throw new HttpError(400, "The request was not valid JSON."); });
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    // zod's own wording ("Invalid string: must match pattern /^.../") is for developers. Fields above carry plain sentences;
    // anything without one is a malformed request, not something a person typed.
    const plain = issue && /^[A-Z].*\.$/.test(issue.message) && !/^(Invalid|Too|Unrecognized|Expected)\b/.test(issue.message);
    throw new HttpError(400, issue?.path.length ? `${fieldName(issue.path)}: ${plain ? issue.message : "This is not valid."}` : "The request was not in the expected form.");
  }
  return parsed.data;
}

/** A recording's type as it is served back. Only the plain form of what the browser said is kept. */
const recordingType = (type: string) => /^(?:audio|video)\/[\w.+-]+(?:;\s*codecs=[\w.,-]+)?/.exec(type)?.[0] ?? "audio/webm";

/** Goes by the file's own bytes, since names and MIME types can be wrong. */
function documentType(bytes: Uint8Array): string | null {
  const starts = (...signature: number[]) => signature.every((b, i) => bytes[i] === b);
  if (starts(0x25, 0x50, 0x44, 0x46)) return "application/pdf";
  if (starts(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x49, 0x49, 0x2a, 0x00) || starts(0x4d, 0x4d, 0x00, 0x2a)) return "image/tiff";
  return null;
}

/** The day a paper was written, if it says so believably; otherwise today. */
function writtenOn(scan: PrescriptionScan, today: string): string {
  const date = scan.date ?? "";
  return /^\d{4}-\d\d-\d\d$/.test(date) && !Number.isNaN(Date.parse(date)) && date <= today && date >= addDays(today, -PAPER_DAYS) ? date : today;
}
/**
 * The last day of a scanned course, or null for one that does not end. "30 days" on a repeat prescription is a refill,
 * not an end date: an important or ongoing medicine must never silently drop off the schedule.
 */
function courseEnd(durationDays: number | null, critical: boolean, existing: Medicine | undefined, written: string): string | null {
  if (critical || existing?.critical || existing?.endDate === null) return null;
  // No duration on this document (a strip has none) says nothing about a course that already has an end.
  return durationDays ? addDays(written, durationDays - 1) : existing?.endDate ?? null;
}
/** The scheduled medicine a scanned row is about: by the name on the paper, else by the salt printed on it. */
const scheduled = (schedule: Medicine[], name: string, genericName = "") => findMedicine(schedule, name) ?? (genericName ? findMedicine(schedule, genericName) : undefined);

export const samplePath = (id: string) => resolve(ROOT, "apps/server/assets/prescriptions", `${id}.png`);

export function createApp({ db, sarvam, now = () => new Date(), sweepOnBoot = false, log = SILENT, phone = null, onPhone, onTalk }: { db: Db; sarvam: SarvamClient; now?: () => Date; sweepOnBoot?: boolean; log?: Log; phone?: PhoneConfig | null; /** Gets the desk, to open its line and close it again. */ onPhone?: (desk: PhoneDesk) => void; /** Gets the browser's line, to open it on the server. */ onTalk?: (talk: TalkDesk) => void }) {
  const repo = new Repo(db);
  const listeners = new Set<(event: AlertEvent) => void>();
  const calls = new CallService(repo, sarvam, now, log, (event) => { for (const tell of listeners) tell(event); });
  const desk = new PhoneDesk(phone, calls, sarvam, log);
  onPhone?.(desk);
  const talk = new TalkDesk(repo, calls, sarvam, log);
  onTalk?.(talk);
  const callbacks = new Callbacks(db, now);
  if (sweepOnBoot) void calls.sweep();
  const family = (parentId: string): FamilyCalls => {
    const today = istDate(now());
    return familySummary(repo.familyCalls(parentId), repo.moods(parentId, addDays(today, 1 - MOOD_DAYS), today), today);
  };
  const app = new Hono().basePath("/api");

  // One line per request, with an id that is also sent back, so a failure in the browser can be found in the terminal.
  app.use(async (c, next) => {
    const id = randomUUID().slice(0, 8);
    const started = performance.now();
    c.header("x-request-id", id);
    await next();
    log.info(`${id} ${c.req.method} ${c.req.path} ${c.res.status} ${Math.round(performance.now() - started)}ms`);
  });

  app.use(async (c, next) => {
    if (!fromThisComputer(c.req.header("host") ?? new URL(c.req.url).host, c.req.header("origin"), c.req.method !== "GET")) throw new HttpError(403, "Requests from other sites are not allowed.");
    await next();
  });
  app.use(bodyLimit({ maxSize: MAX_UPLOAD, onError: () => { throw new HttpError(413, "That file is too large. The limit is 15 MB."); } }));

  app.onError((error, c) => {
    if (error instanceof HttpError) return c.json({ error: { message: error.message, retryable: error.code === "busy", ...(error.code ? { code: error.code } : {}) } }, error.status);
    if (error instanceof SarvamCallError) {
      log.error(describeSarvamFailure(error));
      return c.json({ error: { message: error.message, retryable: error.retryable } }, 502);
    }
    console.error(error);
    return c.json({ error: { message: "Something went wrong on the server. Try again.", retryable: true } }, 500);
  });
  app.notFound((c) => c.json({ error: { message: "Not found.", retryable: false } }, 404));

  app.get("/status", (c) => c.json({
    mode: sarvam.mode, talk: onTalk !== undefined && talk.ready,
    thresholds: { emergency: THRESHOLDS.emergency, missedMedicine: THRESHOLDS.missedMedicine, scam: THRESHOLDS.scam, extraDose: THRESHOLDS.extraDose, mistreatment: THRESHOLDS.mistreatment, replyBlocked: THRESHOLDS.replyBlocked },
    models: [
      { id: MODELS.speechToText, product: "Saaras v4", role: "Hears the parent" },
      { id: MODELS.triage, product: "Sarvam Prism", role: "Judges risk on every turn" },
      { id: MODELS.conversation, product: "Sarvam 105B Conversations", role: "Holds the conversation" },
      { id: MODELS.textToSpeech, product: "Bulbul v4 Flash", role: "Speaks the reply" },
      { id: MODELS.extraction, product: "Sarvam 105B", role: "Writes up the call" },
      { id: MODELS.translate, product: "Mayura", role: "Translates for the family" },
      { id: MODELS.translateWide, product: "Sarvam Translate", role: "Covers the other scheduled languages" },
      { id: MODELS.vision, product: "Sarvam Vision", role: "Reads prescriptions" },
    ],
  } satisfies Status));

  // Parents

  app.get("/parents", (c) => c.json(repo.parents()));
  app.put("/parents/:id", async (c) => {
    const { id, phone } = repo.parent(c.req.param("id"));
    const input = await body(c, parentBody);
    return c.json(repo.saveParent({ ...input, id, voice: resolveVoice(input.language, input.voice).id, phone: input.phone ?? phone }));
  });
  app.get("/parents/:id/dashboard", (c) => {
    const parent = repo.parent(c.req.param("id"));
    const date = istDate(now());
    const items = repo.doses(parent.id, date);
    const latestCall = repo.latestCall(parent.id);
    const { mood, memory } = repo.dayScores(parent.id, date);
    const heard = latestCall ? repo.turns(latestCall.id).filter((t) => t.role === "parent") : [];
    return c.json({
      date, parent, checkedInToday: latestCall?.date === date,
      medicines: { taken: items.filter((i) => i.status === "taken").length, total: items.length, items },
      meals: repo.meals(parent.id, date),
      mood, memory,
      openAlerts: repo.openAlerts(parent.id),
      safety: { turns: heard.length, unchecked: heard.filter((t) => t.triage === null).length, reviewed: latestCall !== null && latestCall.triage !== null },
      latestCall,
      talkingPoints: repo.talkingPoints(parent.id),
      openAsks: repo.openAsks(parent.id),
      family: family(parent.id),
      messages: repo.messages(parent.id, 5),
    } satisfies Dashboard);
  });
  app.get("/parents/:id/trends", (c) => {
    const parent = repo.parent(c.req.param("id"));
    const days = z.coerce.number().int().min(7).max(90).catch(14).parse(c.req.query("days"));
    const trend = repo.trends(parent.id, istDate(now()), days);
    return c.json({ days: trend, direction: { mood: drift(trend.map((d) => d.mood)), memory: drift(trend.map((d) => d.memory)) } } satisfies Trends);
  });

  app.get("/parents/:id/doctor", (c) => {
    const { id } = repo.parent(c.req.param("id"));
    const to = istDate(now()), from = addDays(to, 1 - DOCTOR_DAYS);
    const within = (date: string) => date >= from && date <= to;
    return c.json({
      from, to, medicines: repo.medicines(id, to), doses: repo.dosesBetween(id, from, to),
      calls: repo.recentCalls(id, 500).filter((call) => within(call.date)), alerts: repo.alerts(id).filter((a) => within(istDate(new Date(a.createdAt)))),
    } satisfies DoctorData);
  });

  // The family's side: real calls, things asked for, and messages to read out

  app.post("/parents/:id/family-calls", async (c) => {
    const parent = repo.parent(c.req.param("id"));
    const { who } = c.req.header("content-type")?.includes("json") ? await body(c, familyCallBody) : {};
    const at = now();
    repo.logFamilyCall(parent.id, istDate(at), familyName(who ?? parent.childName, parent), "self", at.toISOString());
    return c.json(family(parent.id), 201);
  });
  app.delete("/parents/:id/family-calls", (c) => {
    const { id } = repo.parent(c.req.param("id"));
    repo.undoFamilyCall(id, istDate(now()));
    return c.json(family(id));
  });
  app.post("/asks/:id/done", (c) => c.json(repo.finishAsk(c.req.param("id"), now().toISOString())));
  app.get("/parents/:id/messages", (c) => c.json(repo.messages(repo.parent(c.req.param("id")).id)));
  app.get("/parents/:id/messages/presets", (c) => {
    const { id, language } = repo.parent(c.req.param("id"));
    return c.json((DEMO_MESSAGES[id] ?? []).map((m) => ({ from: m.from, text: m.text, spoken: LANGUAGES[m.language].code === LANGUAGES[language].code ? m.spoken : null })));
  });
  app.post("/parents/:id/messages", async (c) => {
    const { id } = repo.parent(c.req.param("id"));
    return c.json(await calls.sendMessage(id, await body(c, messageBody)), 201);
  });
  app.delete("/parents/:id/messages/:messageId", (c) => {
    repo.deleteMessage(repo.parent(c.req.param("id")).id, c.req.param("messageId"));
    return c.json({ ok: true });
  });

  // Medicines

  app.get("/parents/:id/medicines", (c) => c.json(repo.medicines(repo.parent(c.req.param("id")).id, istDate(now()))));
  app.post("/parents/:id/medicines", async (c) => {
    const parent = repo.parent(c.req.param("id"));
    const input = await body(c, medicineBody);
    const today = istDate(now());
    if (repo.medicines(parent.id, today).some((m) => m.name.toLowerCase() === input.name.toLowerCase())) throw new HttpError(409, `${input.name} is already on the schedule.`);
    return c.json(repo.addMedicine({ ...input, parentId: parent.id, source: "manual", startDate: today, endDate: null }), 201);
  });
  app.patch("/medicines/:id", async (c) => {
    const medicine = repo.medicine(c.req.param("id"));
    const changes = Object.fromEntries(Object.entries(await body(c, medicinePatch)).filter(([, value]) => value !== undefined)) as Partial<Medicine>;
    const next = { ...medicine, ...changes };
    if (repo.medicines(medicine.parentId, istDate(now())).some((m) => m.id !== next.id && m.name.toLowerCase() === next.name.toLowerCase())) throw new HttpError(409, `${next.name} is already on the schedule.`);
    // Newly marked important: it must not drop off the schedule when an old course ends.
    return c.json(repo.updateMedicine(changes.critical ? { ...next, endDate: null } : next));
  });
  app.delete("/medicines/:id", (c) => {
    repo.removeMedicine(c.req.param("id"));
    return c.json({ ok: true });
  });

  // Calls

  app.get("/scenarios", (c) => c.json(SCENARIOS.map(({ id, parentId, title, description, language, lines }) => ({ id, parentId, title, description, language, languageLabel: LANGUAGES[language].label, lines: lines.length }))));
  app.post("/calls", async (c) => {
    const input = await body(c, z.object({ parentId: z.string(), scenarioId: z.string().nullish() }));
    return c.json(await calls.start(input.parentId, input.scenarioId ?? null), 201);
  });
  // A check-in on the parent's own phone
  app.get("/parents/:id/phone", (c) => c.json(desk.state(repo.parent(c.req.param("id")))));
  app.post("/parents/:id/phone", async (c) => c.json(await desk.ring(repo.parent(c.req.param("id"))), 202));
  app.delete("/parents/:id/phone", async (c) => c.json(await desk.hangUp(repo.parent(c.req.param("id")))));
  app.post("/parents/:id/callbacks", async (c) => {
    const { id } = repo.parent(c.req.param("id")), { name, phone } = await body(c, callbackBody);
    callbacks.add(id, name, phone);
    return c.json({ asked: true }, 201);
  });
  app.get("/parents/:id/callbacks", (c) => c.json(callbacks.list(repo.parent(c.req.param("id")).id)));
  app.post("/parents/:id/callbacks/:callback/ring", async (c) => {
    const parent = repo.parent(c.req.param("id")), { id, phone } = callbacks.find(parent.id, c.req.param("callback"));
    const state = await desk.ring({ ...parent, phone });
    if (state.stage !== "failed") callbacks.remove(parent.id, id);
    return c.json(state, 202);
  });
  app.delete("/parents/:id/callbacks/:callback", (c) => {
    callbacks.remove(repo.parent(c.req.param("id")).id, c.req.param("callback"));
    return c.json({ ok: true });
  });
  app.get("/parents/:id/live", (c) => {
    const { id, calledAs } = repo.parent(c.req.param("id"));
    const { call } = repo.liveCall(id, new Date(now().getTime() - ABANDONED_AFTER_MS).toISOString());
    return c.json({ call: call && { ...call, turns: asFamilyReads(call.turns, calledAs) } } satisfies LiveCall);
  });
  app.get("/calls/:id", (c) => {
    const id = c.req.param("id");
    const { status, parentId } = repo.call(id);
    if (status === "active") throw new HttpError(409, "This call is still going on. It can be read once it has ended.");
    const { calledAs } = repo.parent(parentId);
    return c.json({ call: repo.record(id), turns: asFamilyReads(repo.turns(id), calledAs), alerts: repo.callAlerts(id) } satisfies CallPage);
  });
  app.post("/calls/:id/turns", async (c) => {
    if (!c.req.header("content-type")?.startsWith("multipart/form-data")) return c.json(await calls.takeTurn(c.req.param("id"), await body(c, turnBody)));
    const form = await c.req.formData().catch(() => { throw new HttpError(400, "The recording did not arrive properly. Try again."); });
    const audio = form.get("audio");
    const hint = form.get("hint");
    if (!(audio instanceof File) || !/^(audio|video)\//.test(audio.type)) throw new HttpError(415, "That is not an audio recording.");
    if (audio.size < 1000) throw new HttpError(422, "That recording was too short to hear. Hold on a little longer.");
    return c.json(await calls.takeTurn(c.req.param("id"), {
      kind: "audio", audio: new Uint8Array(await audio.arrayBuffer()), mimeType: recordingType(audio.type), ...(typeof hint === "string" && hint.trim() ? { hint: hint.slice(0, 2000) } : {}),
    }));
  });
  app.post("/calls/:id/end", async (c) => c.json(await calls.end(c.req.param("id"))));

  // The parent's own voice

  app.get("/turns/:id/audio", (c) => {
    const { mime, audio } = repo.recording(Number(c.req.param("id")) || 0);
    const headers = { "content-type": mime, "cache-control": "private", "accept-ranges": "bytes", "x-content-type-options": "nosniff" };
    // Safari plays audio only from a server that can send a part of it.
    const range = /^bytes=(\d+)-(\d*)$/.exec(c.req.header("range") ?? "");
    const from = Number(range?.[1]), to = Math.min(range?.[2] ? Number(range[2]) : Infinity, audio.length - 1);
    if (!range || from > to) return c.body(audio, 200, headers);
    return c.body(audio.slice(from, to + 1), 206, { ...headers, "content-range": `bytes ${from}-${to}/${audio.length}` });
  });
  app.delete("/parents/:id/recordings", (c) => c.json({ deleted: repo.deleteRecordings(repo.parent(c.req.param("id")).id) }));

  /** Says one of the parent's own talking points or family messages in their language, and nothing else: this is not a way to make the voice say anything. */
  app.post("/speech", async (c) => {
    const { parentId, text } = await body(c, speechBody);
    const parent = repo.parent(parentId);
    const allowed = [
      ...repo.talkingPoints(parent.id).map((p) => p.opener?.original),
      ...repo.messages(parent.id).flatMap((m) => [m.spoken, m.text]),
    ];
    if (!allowed.some((line) => line && oneLine(line.trim()) === text)) throw new HttpError(403, "Only a talking point or a family message can be read aloud here.");
    const { data, telemetry } = await sarvam.speak({ text, language: parent.language, speaker: parent.voice });
    return c.json({ audio: data, telemetry });
  });

  // Alerts

  app.get("/parents/:id/alerts", (c) => c.json(repo.alerts(repo.parent(c.req.param("id")).id)));
  app.post("/alerts/:id/resolve", async (c) => {
    const { resolution } = await body(c, z.object({ resolution: z.enum(["reviewed", "called"]) }));
    return c.json(repo.resolveAlert(c.req.param("id"), resolution, now().toISOString()));
  });

  app.post("/alerts/:id/reopen", (c) => c.json(repo.reopenAlert(c.req.param("id"))));

  /** Tells an open page about a new or stronger alert at once. It carries the title and no other health detail. */
  app.get("/events", (c) => streamSSE(c, async (stream) => {
    const tell = (event: AlertEvent) => void stream.writeSSE({ event: "alert", data: JSON.stringify(event) });
    const ping = () => void stream.writeSSE({ event: "ping", data: "" });
    const gone = new Promise<void>((done) => stream.onAbort(done));
    listeners.add(tell);
    const timer = setInterval(ping, PING_MS);
    ping(); // opens the connection straight away
    try {
      await gone;
    } finally {
      clearInterval(timer);
      listeners.delete(tell);
    }
  }));

  // Memories

  app.get("/parents/:id/memories", (c) => c.json(repo.memories(repo.parent(c.req.param("id")).id)));
  app.post("/memories/:id/speech", async (c) => {
    const memory = repo.memory(c.req.param("id"));
    const parent = repo.parent(memory.parentId);
    const speaker = memory.language === parent.language ? parent.voice : LANGUAGES[memory.language].voices[0].id;
    const { data, telemetry } = await sarvam.speak({ text: memory.original, language: memory.language, speaker });
    return c.json({ audio: data, telemetry });
  });
  app.post("/memories/:id/translate", async (c) => {
    const { target } = await body(c, z.object({ target: z.enum(TRANSLATE_TARGETS.map((t) => t.code)) }));
    const memory = repo.memory(c.req.param("id"));
    const source = LANGUAGES[memory.language].code;
    const known = source === target ? memory.original : memory.translations[target];
    if (known) return c.json({ text: known, telemetry: null });
    const { data, telemetry } = await sarvam.translate({ text: memory.original, source, target });
    if (!data.text) throw new HttpError(409, "Demo Mode has only the English translation. Add a SARVAM_API_KEY for the other languages.");
    repo.saveTranslation(memory.id, target, data.text);
    return c.json({ text: data.text, telemetry });
  });

  // Prescriptions

  app.get("/samples/prescriptions/:id", async (c) => {
    const sample = SAMPLES.find((s) => s === c.req.param("id"));
    if (!sample) throw new HttpError(404, "That sample does not exist.");
    return c.body(new Uint8Array(await readFile(samplePath(sample))), 200, { "content-type": "image/png", "cache-control": "public, max-age=3600" });
  });
  app.post("/parents/:id/prescriptions/scan", async (c) => {
    const parent = repo.parent(c.req.param("id"));
    let file: Uint8Array, filename: string, sampleId: string | undefined;
    if (c.req.header("content-type")?.startsWith("multipart/form-data")) {
      const upload = (await c.req.formData().catch(() => null))?.get("file");
      if (!(upload instanceof File)) throw new HttpError(400, "Choose a photo or PDF first.");
      file = new Uint8Array(await upload.arrayBuffer());
      filename = basename(upload.name).slice(0, 120);
    } else {
      sampleId = (await body(c, z.object({ sampleId: z.enum(SAMPLES) }))).sampleId;
      file = new Uint8Array(await readFile(samplePath(sampleId)));
      filename = `${sampleId}.png`;
    }
    const mimeType = documentType(file);
    if (!mimeType) throw new HttpError(415, "Use a PDF, PNG, JPEG or TIFF file.");
    const { data, telemetry } = await sarvam.scanPrescription({ file, filename, mimeType, ...(sampleId ? { sampleId } : {}) });
    const id = repo.addPrescription(parent.id, filename, data, telemetry, now().toISOString());
    const today = istDate(now());
    const schedule = repo.medicines(parent.id, today);
    const matches = data.medicines.map((m) => scheduled(schedule, m.name, m.genericName) ?? null);
    const ended = data.medicines.map((m, i) => {
      const end = m.durationDays ? courseEnd(m.durationDays, false, matches[i] ?? undefined, writtenOn(data, today)) : null;
      return end !== null && end < today ? end : null;
    });
    return c.json({ id, scan: data, telemetry, patientMismatch: differentPatient(data.patient, parent.name), matches, ended } satisfies PrescriptionResult);
  });
  app.post("/prescriptions/:id/confirm", async (c) => {
    const id = c.req.param("id");
    const { parentId, status, scan } = repo.prescription(id);
    if (status === "confirmed") throw new HttpError(409, "This prescription has already been added.");
    const { medicines } = await body(c, confirmBody);
    const today = istDate(now());
    const added: Medicine[] = [], updated: Medicine[] = [], skipped: string[] = [];
    const written = writtenOn(scan, today);
    repo.atomically(() => {
      for (const { durationDays, ...m } of medicines) {
        const existing = scheduled(repo.medicines(parentId, today), m.name, scan.medicines.find((r) => r.name === m.name)?.genericName);
        const endDate = courseEnd(durationDays, m.critical, existing, written);
        if (endDate !== null && endDate < today) { skipped.push(m.name); continue; } // the course is already over
        if (!existing) { added.push(repo.addMedicine({ ...m, parentId, source: "vision", startDate: today, endDate })); continue; }
        // A paper can add to what the family knows, never take away: most do not say what a medicine is for, or that it matters.
        updated.push(repo.updateMedicine({
          ...existing, ...m, name: existing.name, source: "vision", endDate,
          critical: m.critical || existing.critical, purpose: m.purpose || existing.purpose, dosage: m.dosage || existing.dosage,
          aliases: [...new Set([...existing.aliases, ...m.aliases])].slice(0, MAX_ALIASES),
        }));
      }
      repo.confirmPrescription(id);
    });
    return c.json({ added, updated, skipped });
  });

  app.post("/reset", (c) => {
    resetDatabase(db, now());
    return c.json({ ok: true });
  });
  return app;
}
