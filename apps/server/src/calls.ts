import {
  type CallExtraction, canonical, chunkText, DEMO_MESSAGES, estimateTriage, hasIndianScript, type Intent, joinBase64Wavs, LANGUAGES, type LanguageId, type ReplyRisk, nativeAddress, openingEnglish, openingLine, openingWithMessage, OPENS, renderReply, resolveVoice, sameMedicineName, scamLine, asksTheDay, careLine, SarvamCallError, SCENARIOS, type SarvamClient, type Slot, type Speech,
  type Telemetry, type Timed, type Triage, triageState, withCare, withScam,
} from "@haalchaal/sarvam";
import { HttpError } from "./http-error.ts";
import { type AlertDraft, alertsFor, isMedical, needsCheckedReply, replyConcerns, steeringFor, THRESHOLDS, uncheckedAlert } from "./policy.ts";
import { companionPrompt, whenWas } from "./prompts.ts";
import type { CallRow, Repo } from "./repo.ts";
import { addDays, istDate } from "./time.ts";
import type { AlertEvent, CallEnd, CallStart, FamilyMessage, Medicine, Memory, Opener, Parent, ReplyCheck, StoredAlert, TalkingPoint, Turn, TurnResult } from "./types.ts";

export type TurnInput =
  | { kind: "text"; text: string; /** Told the reply before Prism has checked it, so it can be voiced meanwhile. It must not be played until the turn returns it. */ written?: (reply: string) => void; /** On a phone call Saaras has already heard this. */ heard?: { telemetry: Telemetry; recording: Uint8Array | null } }
  | { kind: "audio"; audio: Uint8Array; mimeType: string; hint?: string }
  | { kind: "scenario"; line: number };

const ENGLISH = "en-IN";
/** Enough context for a decision without resending a long call every turn. */
const TRIAGE_WINDOW = 6;
const PROMPT_WINDOW = 24;
/** Characters of a scripted line spoken and transcribed in one go: about 13 seconds at most. */
const SPOKEN_PIECE = 150;
/** A call with nothing said for this long was abandoned: a closed tab, a lost request, a crash. */
export const ABANDONED_AFTER_MS = 15 * 60_000;

/** A longer recording is heard but not kept. */
const MAX_RECORDING = 2 * 1024 * 1024;

/** What is saved when sarvam-105b cannot write the call up. Nothing in it is invented. */
const withoutWriteUp = (): CallExtraction => ({
  medicines: [], meals: [], moodScore: null, moodLabel: "", memoryScore: null, memoryCues: [],
  summary: "The write-up is not available for this call. The transcript and any alerts are saved.",
  highlights: [], story: null,
});

export interface Log { info(line: string): void; error(line: string): void }
export const SILENT: Log = { info() {}, error() {} };

/** One log line for a failed Sarvam call, with the upstream reason. Never shown in the browser. */
export function describeSarvamFailure(error: SarvamCallError): string {
  const cause = error.cause as { body?: unknown; message?: string } | undefined;
  const detail = cause?.body !== undefined ? JSON.stringify(cause.body) : cause?.message ?? "";
  return `sarvam ${error.model} ${error.telemetry.endpoint} HTTP ${error.status ?? "-"} ${error.telemetry.latencyMs}ms: ${error.message} ${detail.slice(0, 600)}`.trim();
}

/** Collects telemetry and warnings while running steps that are allowed to fail. */
class Run {
  readonly telemetry: Telemetry[] = [];
  readonly warnings: string[] = [];
  constructor(private readonly log: Log = SILENT) {}

  async need<T>(step: Promise<Timed<T>>): Promise<T> {
    const { data, telemetry } = await step;
    this.telemetry.push(telemetry);
    return data;
  }
  /** Returns null and records a warning if the call to Sarvam fails. */
  async attempt<T>(step: Promise<Timed<T>>): Promise<T | null> {
    try {
      return await this.need(step);
    } catch (error) {
      if (!(error instanceof SarvamCallError)) throw error;
      this.log.error(describeSarvamFailure(error));
      this.telemetry.push(error.telemetry);
      if (!this.warnings.includes(error.message)) this.warnings.push(error.message);
      return null;
    }
  }
}

const loose = (text: string) => text.normalize("NFC").toLowerCase().replace(/[\s\p{P}]+/gu, " ").trim();
const sentences = (text: string) => text.split(/[।॥.!?\n]+/).map(loose).filter(Boolean);
/** True when at least four in five of the story's sentences are things the parent said. `transcript` is already loose. */
export function inTheirWords(story: string, transcript: string): boolean {
  const parts = sentences(story);
  return parts.length > 0 && parts.filter((part) => transcript.includes(part)).length / parts.length >= 0.8;
}

/** The recorded turns in which the parent tells this story, in order. */
const turnsTelling = (story: string, said: { id: number; text: string }[], recorded: Set<number>): number[] => {
  const telling = (text: string) => text.length >= 8; // a bare "yes" is in many stories
  const parts = sentences(story).filter(telling), whole = loose(story);
  return said.filter((t) => {
    const text = loose(t.text);
    return recorded.has(t.id) && ((telling(text) && whole.includes(text)) || parts.some((part) => text.includes(part)));
  }).map((t) => t.id);
};

/**
 * Which doses "I took it" or "I missed it" refers to, given the hour in India when it was said.
 * `reported` lists the slots another call has already recorded for that day.
 * - A statement fills the due slots nobody has reported yet. An evening "I forgot it" must not rewrite the morning.
 * - If every due slot is already reported, it corrects the latest one.
 * - If nothing is due yet today, they mean yesterday's last dose. A dose in the future is never marked.
 */
export function reportedSlots(medicine: Medicine, hour: number, reported: Slot[] = []): { slot: Slot; day: 0 | -1 }[] {
  const due = medicine.slots.filter((slot) => hour >= OPENS[slot]);
  if (!due.length) return [{ slot: medicine.slots.at(-1)!, day: -1 }];
  const fresh = due.filter((slot) => !reported.includes(slot));
  return (fresh.length ? fresh : due.slice(-1)).map((slot) => ({ slot, day: 0 }));
}
/** The dose a report names ("the night one"), or the doses a vaguer statement refers to. */
function dosesMeant(medicine: Medicine, slot: Slot | "unspecified" | undefined, hour: number, reported: Slot[]): { slot: Slot; day: 0 | -1 }[] {
  if (!slot || slot === "unspecified") return reportedSlots(medicine, hour, reported);
  if (!medicine.slots.includes(slot)) return [];
  return [{ slot, day: hour >= OPENS[slot] ? 0 : -1 }];
}
/** Dinner spoken of before this hour was last night's. */
const DINNER_FROM = 17;
/** For Prism, whose state has a purpose but no list of other names. */
const withAliases = (medicines: Medicine[]) =>
  medicines.map((m) => (m.aliases.length ? { ...m, purpose: `${m.purpose || "not stated"}; also called ${m.aliases.join(", ")}` } : m));
/**
 * Words Saaras should expect: the people of this family. Never their medicines. A hint pulls hard, and a wrong tablet is worse
 * than an unclear one: with medicine names as hints, real Saaras heard "calcium" as "Glycomet" (a false overdose alert),
 * मेथी (fenugreek) as "Metformin", and "Telma" as "Telma 40". Without them it heard all of these correctly.
 */
export const keyterms = (parent: Parent): string[] => [...new Set([parent.calledAs, parent.childName, ...parent.contacts.map((c) => c.name)])];
const inIndia = (at: Date, options: Intl.DateTimeFormatOptions) => at.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", ...options });
const indiaHour = (at: Date) => Number(at.toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit" }).slice(0, 2));

/** The first words of a line, up to the share of it that was heard. Empty when that is not one whole word. */
function partOf(text: string, share: number): string {
  const words = text.split(/\s+/), heard = words.slice(0, Math.floor(words.length * share));
  return heard.length === words.length ? text : heard.length ? `${heard.join(" ")} …` : "";
}

export class CallService {
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private readonly writeUpFailures = new Map<string, number>();
  /** Phone calls only: English that is filled in while the call goes on. */
  private readonly english = new Map<string, Promise<unknown>>();
  private readonly cuts = new Map<number, number>();

  constructor(private readonly repo: Repo, private readonly sarvam: SarvamClient, private readonly now: () => Date, private readonly log: Log = SILENT, private readonly onAlert: (event: AlertEvent) => void = () => {}) {}

  /** Call after the transaction has committed. Sends the title and nothing else about anyone's health. */
  private announce(alerts: (StoredAlert | null)[]) {
    for (const alert of alerts) if (alert) this.onAlert({ id: alert.id, parentId: alert.parentId, severity: alert.severity, title: alert.title });
  }
  private translate(run: Run, text: string, language: LanguageId, speaker: "parent" | "companion" = "parent") {
    return run.attempt(this.sarvam.translate({ text, source: LANGUAGES[language].code, target: ENGLISH, speaker })).then((t) => t?.text ?? null);
  }
  private voiceFor = (parent: Parent, language: LanguageId) => (language === parent.language ? parent.voice : LANGUAGES[language].voices[0].id);

  /** One request at a time per call, so turns cannot interleave. A second turn is refused; an End waits its turn. */
  private async exclusively<T>(callId: string, mode: "turn" | "end", work: (call: CallRow) => Promise<T>): Promise<T | "ended"> {
    for (let running = this.inFlight.get(callId); running; running = this.inFlight.get(callId)) {
      if (mode === "turn") throw new HttpError(409, "Still working on the last thing that was said.", "busy");
      await running.catch(() => {});
    }
    const call = this.repo.call(callId);
    if (call.status !== "active") {
      if (mode === "end") return "ended";
      throw new HttpError(409, "This call has already ended.");
    }
    const job = work(call); // no await between the check above and the set below
    this.inFlight.set(callId, job);
    try {
      return await job;
    } finally {
      if (this.inFlight.get(callId) === job) this.inFlight.delete(callId);
    }
  }

  /** Ends calls nobody ended. A call where the parent never spoke is deleted; the rest are written up. */
  async sweep(parentId: string | null = null): Promise<void> {
    const before = new Date(this.now().getTime() - ABANDONED_AFTER_MS).toISOString();
    for (const id of this.repo.staleCalls(before, parentId)) {
      if (!this.inFlight.has(id)) await this.end(id).catch(() => {});
    }
  }

  async start(parentId: string, scenarioId: string | null, forPhone: boolean | "wide" = false): Promise<CallStart> {
    const parent = this.repo.parent(parentId);
    void this.sweep(parentId);
    const scenario = scenarioId ? SCENARIOS.find((s) => s.id === scenarioId) : undefined;
    if (scenarioId && scenario?.parentId !== parentId) throw new HttpError(404, "That scenario does not exist for this parent.");
    const language = scenario?.language ?? parent.language;
    const run = new Run(this.log);
    const at = this.now().toISOString();
    // The message is taken in the same step that creates the call, so no other call can read it out too.
    // If this call never gets going, the sweep deletes it and the message waits again.
    const { callId, taken } = this.repo.atomically(() => {
      const callId = this.repo.createCall({ parentId, date: istDate(this.now()), language, scenarioId, simulated: this.sarvam.mode === "demo", startedAt: at });
      if (scenario && !scenario.deliversMessage) return { callId, taken: null };
      const sample = scenario && DEMO_MESSAGES[parentId]?.[0];
      // The scripted answer is to a grandchild, so that call reads out only a message from the same sender.
      if (sample && !this.repo.waitingMessage(parentId, sample.from)) this.repo.addMessage(parentId, sample, at);
      const waiting = this.repo.waitingMessage(parentId, sample?.from);
      if (waiting) this.repo.deliverMessage(waiting.id, callId, at);
      return { callId, taken: waiting };
    });
    if (taken && LANGUAGES[taken.language].code !== LANGUAGES[language].code) { // the family changed the parent's language since
      this.repo.setMessageSpoken(taken.id, language, await this.intoTheirLanguage(run, taken.text, language));
    }
    const message = taken && this.repo.messageOfCall(callId);
    const plain = scenario?.opening ?? this.opening(parent, language);
    const said = message ? openingWithMessage(language, plain, message) : null;
    const text = said?.text ?? plain.text;
    const english = said ? said.english ?? await this.translate(run, text, language, "companion") : plain.english;
    const audio = await run.attempt(this.sarvam.speak({ text, language, speaker: this.voiceFor(parent, language), ...(forPhone ? { forPhone } : {}) }));
    const opening = this.repo.addTurn(callId, { role: "agent", text, english, triage: null, telemetry: run.telemetry, createdAt: this.now().toISOString() });
    return { callId, opening, audio, message, telemetry: run.telemetry, warnings: run.warnings };
  }

  private opening(parent: Parent, language: LanguageId): { text: string; english: string } {
    const voice = resolveVoice(language, this.voiceFor(parent, language)).gender;
    // It says that it is an AI once, on the first call. After that they know, and it is not repeated at them every day.
    const first = this.repo.recentCalls(parent.id, 1).length === 0;
    return { text: openingLine(language, parent.calledAs, parent.childName, voice, first), english: openingEnglish(parent.calledAs, parent.childName, voice, first) };
  }
  /** Has the usual first line voiced before anyone calls. The Sarvam client keeps the sound, so the greeting starts at once even on a weak connection. */
  async warm(): Promise<void> {
    for (const parent of this.repo.parents()) {
      await this.sarvam.speak({ text: this.opening(parent, parent.language).text, language: parent.language, speaker: this.voiceFor(parent, parent.language), forPhone: "wide" }).catch(() => {}); // the call itself will ask again
    }
  }

  /** On a phone the call is made ready while it rings. It counts from here. */
  pickedUp = (callId: string): void => this.repo.setCallStart(callId, this.now().toISOString());

  /** Null when there is no translation. The message is then read out as it was typed. */
  private intoTheirLanguage(run: Run, text: string, language: LanguageId): Promise<string | null> {
    return run.attempt(this.sarvam.translate({ text, source: "auto", target: LANGUAGES[language].code })).then((t) => t?.text?.trim() || null);
  }
  /** Keeps a family message for the next call. */
  async sendMessage(parentId: string, input: { from: string; text: string }): Promise<FamilyMessage> {
    const { id, language } = this.repo.parent(parentId);
    const at = this.now().toISOString();
    const spoken = await this.intoTheirLanguage(new Run(this.log), input.text, language);
    return this.repo.addMessage(id, { ...input, spoken, language }, at);
  }

  takeTurn = (callId: string, input: TurnInput): Promise<TurnResult> => this.exclusively(callId, "turn", async (call): Promise<TurnResult> => {
    const parent = this.repo.parent(call.parentId);
    // On the phone the line speaks for itself, sentence by sentence, and nobody waits for the English.
    const onPhone = input.kind === "text" && input.heard !== undefined;
    const run = new Run(this.log);
    const { text, parentAudio, recording } = await this.hear(call, parent, input, run);
    if (!/[\p{L}\p{N}]/u.test(text)) { // empty, or only marks nobody can hear
      throw new HttpError(422, this.sarvam.mode === "demo"
        ? "We couldn't hear anything. Demo Mode relies on your browser to recognise speech, and not every browser can. Try again, or type instead."
        : "We couldn't hear anything. Try again, a little closer to the microphone.");
    }

    const today = istDate(this.now());
    const medicines = this.repo.medicines(parent.id, today);
    const earlier = this.repo.turns(callId).map(({ role, text }) => ({ role, text }));

    // Prism goes first: its decision steers the reply, and an alert must not wait for the reply.
    const at = this.now();
    const hour = indiaHour(at);
    const important = medicines.filter((m) => m.critical && m.slots.some((slot) => hour >= OPENS[slot]));
    const due = { importantMedicineDue: important.length > 0 };
    const judging = run.attempt(this.sarvam.triage({
      state: triageState({ at, calledAs: parent.calledAs, age: parent.age, conditions: parent.conditions, medicines: withAliases(medicines), turns: earlier.slice(-TRIAGE_WINDOW), latest: text }),
    }));
    // Translating what was said needs only the transcript. It starts once Prism's request has gone, and is collected at the end.
    const aside = new Run(this.log);
    const heardEnglishLater = this.translate(aside, text, call.language);
    heardEnglishLater.catch(() => {}); // awaited below; this only stops an early exit from leaving it unhandled
    const triage = await judging;
    // Missing is not safe. If Prism did not answer, a keyword list is no substitute, but it beats silence:
    // it picks the prepared line and tells the family the check did not run. It is never shown or stored as Prism's answer.
    const net = triage ? null : withCare(text, withScam(text, estimateTriage(text, { medicines, hour })), { medicines, hour });
    const netWorried = net !== null && alertsFor(net, parent.calledAs, due).some((a) => a.severity === "critical" || a.kind === "emergency" || a.kind === "missed_medicine");
    // What this call had raised before this line, so the companion follows up instead of repeating itself.
    const raised = this.repo.callAlerts(callId).map(({ kind, severity }) => ({ kind, severity }));
    const heardAt = this.now().toISOString();
    const news: (StoredAlert | null)[] = [];
    const heard = this.repo.atomically(() => {
      const turn = this.repo.addTurn(callId, { role: "parent", text, english: null, triage, telemetry: [...run.telemetry], createdAt: heardAt });
      if (recording && recording.audio.byteLength <= MAX_RECORDING) this.repo.saveRecording(turn.id, recording.mimeType, recording.audio);
      const drafts: AlertDraft[] = triage ? alertsFor(triage, parent.calledAs, due) : netWorried ? [uncheckedAlert(parent.calledAs, "keywords")] : [];
      for (const draft of drafts) news.push(this.repo.raiseAlert(call, draft, { text, english: null }, heardAt));
      return turn;
    });
    this.announce(news);

    const recent = this.repo.recentCalls(parent.id, 3);
    const message = this.repo.messageOfCall(callId);
    const written = await run.attempt(this.sarvam.converse({
      system: companionPrompt({
        parent, language: call.language, address: nativeAddress(parent.calledAs, call.language),
        voice: resolveVoice(call.language, this.voiceFor(parent, call.language)).gender,
        now: {
          weekday: inIndia(at, { weekday: "long" }), date: inIndia(at, { day: "numeric", month: "long", year: "numeric" }),
          time: inIndia(at, { hour: "numeric", minute: "2-digit" }), hour,
        },
        doses: this.repo.doses(parent.id, today),
        aliases: Object.fromEntries(medicines.map((m) => [m.id, m.aliases])),
        earlierCalls: recent.map((c) => ({ when: whenWas(c.date, today), summary: c.extraction.summary })),
        followUps: recent[0]?.extraction.followUps ?? [],
        openAsks: this.repo.openAsks(parent.id).filter((a) => istDate(new Date(a.createdAt)) < today),
        message: message && { from: message.from, text: message.spoken ?? message.text },
        storiesTold: this.repo.memories(parent.id).slice(0, 8).map((m) => (m.era ? `${m.title} (${m.era})` : m.title)),
        exchange: earlier.filter((t) => t.role === "parent").length + 1,
        steering: triage && steeringFor(triage, parent.childName, {
          ...due, raised, nearby: parent.contacts[0]?.name ?? null, weekday: inIndia(at, { weekday: "long" }),
          importantDue: important.map((m) => (m.purpose ? `the ${m.purpose.toLowerCase()} tablet` : m.name)),
        }),
      }),
      turns: [...earlier, { role: "parent" as const, text }].slice(-PROMPT_WINDOW),
      language: call.language,
      names: { address: parent.calledAs, child: parent.childName },
      sessionId: callId, context: { medicines, hour },
    }));
    // If the model is down, a prepared line still gives safe advice.
    const prepared = preparedLine(call.language, triage ?? net, { address: parent.calledAs, child: parent.childName }, asksTheDay(text) ? new Date(`${today}T00:00:00Z`).getUTCDay() : null);

    // The voice and the reply's translation need the same thing, so they run together.
    const say = (text: string) => {
      const voice = new Run(this.log), words = new Run(this.log);
      const done = Promise.all([
        onPhone ? null : voice.attempt(this.sarvam.speak({ text, language: call.language, speaker: this.voiceFor(parent, call.language) })),
        onPhone ? null : this.translate(words, text, call.language, "companion"),
      ]);
      done.catch(() => {}); // awaited below, unless the reply is discarded
      return { text, voice, words, done };
    };
    // Prism reads what the model wrote while Bulbul is already saying it, so a reply that passes costs no extra wait.
    // One that does not is never played. Prepared lines need no check.
    const checking = new Run(this.log);
    const judged = written === null ? null : checking.attempt(this.sarvam.checkReply({
      parentSaid: text, companionReply: written, scheduledMedicines: medicines.map((m) => `${m.name}, ${m.slots.join(" and ")}`),
      ...(earlier.at(-1)?.role === "agent" ? { companionSaidBefore: earlier.at(-1)!.text } : {}),
    }));
    judged?.catch(() => {}); // awaited next
    if (input.kind === "text") input.written?.(written ?? prepared);
    let saying = say(written ?? prepared);
    const risk = await judged;
    const replyCheck = written === null ? null : verdictOn(risk, needsCheckedReply(triage ?? net!, due));
    if (replyCheck?.verdict === "unchecked") checking.warnings.push("This reply was not checked before it was spoken.");
    let discarded: ReturnType<typeof say> | null = null;
    if (replyCheck?.verdict === "replaced") {
      checking.warnings.push(`The companion's reply was replaced with a prepared line. ${replyCheck.reasons.join(" ")}`);
      discarded = saying;
      saying = say(prepared);
    }
    const [[audio, replyEnglish], heardEnglish] = await Promise.all([saying.done, onPhone ? null : heardEnglishLater]);
    const reply = saying.text;
    // Nobody waits for the discarded reply. Whatever it had already asked of Sarvam is still reported.
    run.telemetry.push(...checking.telemetry, ...(discarded ? [...discarded.voice.telemetry, ...discarded.words.telemetry].map((t) => ({ ...t, purpose: "discarded_reply" as const })) : []));
    // Reported in the order of the pipeline, not in the order answers happened to arrive.
    for (const part of [saying.voice, aside, saying.words]) run.telemetry.push(...part.telemetry);
    for (const part of [checking, saying.voice, aside, saying.words]) {
      for (const warning of part.warnings) if (!run.warnings.includes(warning)) run.warnings.push(warning);
    }
    const spoken = this.repo.atomically(() => {
      this.repo.setTurnEnglish(heard.id, heardEnglish);
      if (heardEnglish) this.repo.setExcerptEnglish(callId, text, heardEnglish);
      return this.repo.addTurn(callId, { role: "agent", text: reply, english: replyEnglish, triage: null, telemetry: run.telemetry.slice(heard.telemetry.length), createdAt: this.now().toISOString(), replyCheck });
    });
    if (onPhone) {
      const filled = Promise.all([heardEnglishLater, this.translate(new Run(this.log), reply, call.language, "companion")]).then(([theirs, ours]) => {
        this.repo.setTurnEnglish(heard.id, theirs);
        if (theirs) this.repo.setExcerptEnglish(callId, text, theirs);
        const share = this.cuts.get(spoken.id);
        this.repo.setTurnEnglish(spoken.id, ours && share !== undefined ? partOf(ours, share) : ours);
      }).catch(() => {});
      this.english.set(callId, Promise.all([this.english.get(callId), filled]));
    }
    return {
      parent: { ...heard, english: heardEnglish }, parentAudio, reply: spoken, audio, triage, replyCheck,
      alerts: this.repo.callAlerts(callId), telemetry: run.telemetry, warnings: run.warnings,
    };
  }) as Promise<TurnResult>;

  private async hear(call: CallRow, parent: Parent, input: TurnInput, run: Run): Promise<{ text: string; parentAudio: Speech | null; recording: { audio: Uint8Array; mimeType: string } | null }> {
    if (input.kind === "text") {
      if (input.heard) run.telemetry.push(input.heard.telemetry);
      return { text: input.text.trim(), parentAudio: null, recording: input.heard?.recording ? { audio: input.heard.recording, mimeType: "audio/wav" } : null };
    }
    const terms = keyterms(parent);
    if (input.kind === "audio") {
      const heard = await run.need(this.sarvam.transcribe({ audio: input.audio, mimeType: input.mimeType, language: call.language, keyterms: terms, ...(input.hint ? { hint: input.hint } : {}) }));
      return { text: heard.transcript, parentAudio: null, recording: { audio: input.audio, mimeType: input.mimeType } };
    }
    const scenario = SCENARIOS.find((s) => s.id === call.scenarioId);
    const line = scenario?.lines[input.line];
    if (!scenario || !line) throw new HttpError(400, "That line is not part of this call.");
    const live = this.sarvam.mode === "live";
    // Live scenarios are a real round trip: Bulbul speaks the parent's line and Saaras has to understand it.
    // Saaras hears at most 30 seconds at a time, so a long story goes through in pieces.
    const pieces = await Promise.all((live ? chunkText(line.parent.text, SPOKEN_PIECE) : [line.parent.text]).map(async (text) => {
      const steps = new Run(this.log);
      const speech = live ? await steps.need(this.sarvam.speak({ text, language: call.language, speaker: scenario.parentVoice })) : null;
      const { transcript } = await steps.need(this.sarvam.transcribe({
        audio: Buffer.from(speech?.audioBase64 ?? "", "base64"), mimeType: "audio/wav", language: call.language, keyterms: terms, hint: text,
      }));
      return { speech, transcript, telemetry: steps.telemetry };
    }));
    run.telemetry.push(...pieces.flatMap((piece) => piece.telemetry));
    const first = pieces[0]?.speech;
    return {
      recording: null, // Bulbul spoke these lines, so they are not the parent's voice
      text: pieces.map((piece) => piece.transcript).filter(Boolean).join(" "),
      parentAudio: first ? { ...first, audioBase64: joinBase64Wavs(pieces.map((piece) => piece.speech?.audioBase64 ?? "")) } : null,
    };
  }

  /** The parent talked over this line. The record keeps only the part they heard, so nothing later builds on the rest. */
  cutShort(turn: Turn, share: number): void {
    this.cuts.set(turn.id, share);
    const heard = partOf(turn.text, share);
    const english = this.repo.turnEnglish(turn.id); // it may have arrived since
    if (heard) this.repo.shortenTurn(turn.id, heard, english && partOf(english, share));
    else this.repo.removeTurn(turn.id);
  }

  /** Safe to call twice: the second caller gets the record the first one saved. */
  end = async (callId: string): Promise<CallEnd> => {
    await this.english.get(callId);
    this.english.delete(callId);
    const result = await this.exclusively(callId, "end", (call) => this.writeUp(call));
    return result === "ended"
      ? { call: this.repo.record(callId), memory: this.repo.memoryOfCall(callId), alerts: this.repo.callAlerts(callId), telemetry: [], warnings: [] }
      : result;
  };

  private async writeUp(call: CallRow): Promise<CallEnd> {
    const callId = call.id;
    const parent = this.repo.parent(call.parentId);
    const turns = this.repo.turns(callId);
    const said = turns.filter((t) => t.role === "parent");
    if (!said.length) {
      this.repo.deleteCall(callId);
      return { call: null, memory: null, alerts: [], telemetry: [], warnings: [] };
    }
    const run = new Run(this.log);
    const medicines = this.repo.medicines(parent.id, call.date);
    const chat = turns.map(({ role, text }) => ({ role, text }));
    const message = this.repo.messageOfCall(callId);
    // The hour they spoke, not the hour End was pressed: a call can sit open for hours, or be swept the next day.
    const spokenAt = new Date(said.at(-1)!.createdAt);
    const hour = indiaHour(spokenAt);
    const due = { importantMedicineDue: medicines.some((m) => m.critical && m.slots.some((slot) => hour >= OPENS[slot])) };

    // A first, passing failure keeps the call open so End can be pressed again. After that the call is
    // saved without a write-up: a call that can never end is worse than one with no summary.
    let extraction: CallExtraction;
    try {
      extraction = await run.need(this.sarvam.extract({
        parentName: parent.name, calledAs: parent.calledAs, childName: parent.childName, relation: parent.relation, language: call.language, turns: chat,
        message: message && { from: message.from, text: message.spoken ?? message.text },
        at: { weekday: inIndia(spokenAt, { weekday: "long" }), time: inIndia(spokenAt, { hour: "numeric", minute: "2-digit" }), hour },
        medicines: medicines.map(({ name, purpose, aliases, slots, critical }) => ({ name, purpose, aliases, slots, critical, due: slots.filter((slot) => hour >= OPENS[slot]) })),
      }));
    } catch (error) {
      if (!(error instanceof SarvamCallError)) throw error;
      const failures = (this.writeUpFailures.get(callId) ?? 0) + 1;
      this.writeUpFailures.set(callId, failures);
      if (error.retryable && failures < 2) throw error; // logged by the route's error handler
      this.log.error(describeSarvamFailure(error));
      run.telemetry.push(error.telemetry);
      run.warnings.push(`${error.message} The call was saved without a write-up.`);
      extraction = withoutWriteUp();
    }
    this.writeUpFailures.delete(callId);
    // Keep only quotes the parent really said.
    const transcript = loose(said.map((t) => t.text).join(" "));
    const theySaid = (quote: string) => loose(quote) !== "" && transcript.includes(loose(quote));
    extraction.highlights = extraction.highlights.filter(theySaid);
    if (extraction.asks) extraction.asks = extraction.asks.filter((ask) => theySaid(ask.quote));
    if (extraction.familyContact && !theySaid(extraction.familyContact.quote)) extraction.familyContact = null;
    if (extraction.messageReply && !(message && theySaid(extraction.messageReply))) extraction.messageReply = null;

    // The story is kept only in the parent's own words. If the write-up changed them, their longest turn is used as it was said.
    let story = extraction.story?.original.trim() ? extraction.story : null;
    if (story && !inTheirWords(story.original, transcript)) {
      const longest = said.reduce((a, b) => (b.text.length > a.text.length ? b : a));
      story = { ...story, original: longest.text };
      run.warnings.push(`The story was saved in ${parent.calledAs}'s exact words, because the write-up had changed them.`);
    }
    extraction.story = story;

    const englishOf = new Map(said.map((t) => [loose(t.text), t.english]));
    const bilingual = async (original: string) => ({ original, english: englishOf.get(loose(original)) ?? (await this.translate(run, original, call.language)) });
    /** With English letters too, so a child who cannot read the script can say it. */
    const speakable = async (original: string): Promise<Opener> => {
      const [both, latin] = await Promise.all([
        bilingual(original),
        hasIndianScript(original) ? run.attempt(this.sarvam.transliterate({ text: original, source: LANGUAGES[call.language].code })) : null,
      ]);
      return { ...both, latin: latin?.text ?? null };
    };
    const [triage, storyEnglish, highlights, talkingPoints, asks, reply] = await Promise.all([
      run.attempt(this.sarvam.triage({
        state: triageState({ at: spokenAt, calledAs: parent.calledAs, age: parent.age, conditions: parent.conditions, medicines: withAliases(medicines), turns: chat, summary: extraction.summary }),
      })),
      story ? (englishOf.get(loose(story.original)) ?? this.translate(run, story.original, call.language)) : null,
      Promise.all(extraction.highlights.map(bilingual)),
      Promise.all((extraction.talkingPoints ?? []).map(async ({ topic, why, opener }): Promise<TalkingPoint> => ({ topic, why, opener: opener.trim() ? await speakable(opener.trim()) : null }))),
      Promise.all((extraction.asks ?? []).map(async ({ what, who, quote }) => ({ what, who, quote: await bilingual(quote) }))),
      extraction.messageReply ? bilingual(extraction.messageReply) : null,
    ]);

    const at = this.now();
    const yesterday = addDays(call.date, -1);
    const news: (StoredAlert | null)[] = [];
    const memory = this.repo.atomically((): Memory | null => {
      this.repo.completeCall(callId, { endedAt: at.toISOString(), extraction, highlights, triage, talkingPoints });
      for (const ask of asks) this.repo.addAsk(parent.id, callId, ask, at.toISOString());
      if (message && reply) this.repo.answerMessage(message.id, reply);
      const contact = extraction.familyContact;
      // "Earlier" has no date, so it cannot be counted.
      if (contact && contact.when !== "earlier") this.repo.logFamilyCall(parent.id, contact.when === "today" ? call.date : yesterday, familyName(contact.who, parent), "parent_said", at.toISOString());
      for (const report of extraction.medicines) {
        const { status } = report;
        const medicine = findMedicine(medicines, report.name);
        if (!medicine || status === "unclear") continue;
        for (const { slot, day } of dosesMeant(medicine, report.slot, hour, this.repo.reportedSlots(medicine.id, call.date, callId))) {
          if (day === 0) this.repo.recordDose({ parentId: parent.id, medicineId: medicine.id, date: call.date, slot, status, callId });
          // Yesterday's dose is filled in only if nobody reported it then, and only if it was on the schedule.
          else if (medicine.startDate <= yesterday && !this.repo.reportedSlots(medicine.id, yesterday, callId).includes(slot)) {
            this.repo.recordDose({ parentId: parent.id, medicineId: medicine.id, date: yesterday, slot, status, callId });
          }
        }
      }
      for (const meal of extraction.meals) {
        const lastNight = meal.meal === "dinner" && hour < DINNER_FROM;
        // Like last night's tablet: filled in only if that day has no dinner yet.
        if (lastNight && this.repo.meals(parent.id, yesterday).some((m) => m.meal === "dinner")) continue;
        this.repo.recordMeal({ ...meal, parentId: parent.id, date: lastNight ? yesterday : call.date, callId });
      }
      if (triage) {
        for (const draft of alertsFor(triage, parent.calledAs, due)) {
          const worst = worstTurn(said, draft.kind);
          news.push(this.repo.raiseAlert(call, draft, { text: worst.text, english: worst.english }, at.toISOString(), "if-more-severe"));
        }
      } else if (said.some((turn) => turn.triage === null)) {
        // Neither the review nor at least one line was checked. The dashboard must say so, not just show no badge.
        const last = said.at(-1)!;
        news.push(this.repo.raiseAlert(call, uncheckedAlert(parent.calledAs, "call"), { text: last.text, english: last.english }, at.toISOString(), "if-more-severe"));
      }
      if (!story) return null;
      const told = this.repo.memories(parent.id).find((m) => loose(m.original) === loose(story.original));
      const voiceTurnIds = turnsTelling(story.original, said, this.repo.recordedTurns(callId));
      if (told) { // the same story again: keep the one already saved, and add their voice if it had none
        if (told.voiceTurnIds.length || !voiceTurnIds.length) return told;
        this.repo.setVoiceTurns(told.id, voiceTurnIds);
        return { ...told, voiceTurnIds };
      }
      return this.repo.addMemory(parent.id, {
        callId, title: story.title, theme: story.theme, era: story.era, language: call.language,
        original: story.original, translations: storyEnglish ? { [ENGLISH]: storyEnglish } : {}, createdAt: at.toISOString(), voiceTurnIds,
      });
    });
    this.announce(news);
    return { call: this.repo.record(callId), memory, alerts: this.repo.callAlerts(callId), telemetry: run.telemetry, warnings: run.warnings };
  }
}

/** The child is always counted under one spelling, whoever wrote the name. */
export const familyName = (who: string, parent: Parent) => (loose(who) === loose(parent.childName) ? parent.childName : who.replace(/\s+/g, " ").trim().slice(0, 60));

type Named = { name: string; aliases?: string[] };
/** The same medicine, by name, brand or any of its other names. "Telma H" is not "Telma". */
export function sameMedicine(a: Named, b: Named): boolean {
  const names = (m: Named) => [m.name, ...(m.aliases ?? [])];
  return names(a).some((x) => names(b).some((y) => (loose(x) !== "" && loose(x) === loose(y)) || sameMedicineName(x, y)));
}

/** The medicine a name refers to: the one with exactly that name if there is one, then the same medicine under a brand, then a longer or shorter form of it. */
export function findMedicine<M extends Named>(medicines: M[], name: string): M | undefined {
  return medicines.find((m) => loose(m.name) === loose(name))
    ?? medicines.find((m) => canonical(name) !== "" && [m.name, ...(m.aliases ?? [])].some((n) => canonical(n) === canonical(name)))
    ?? medicines.find((m) => sameMedicine(m, { name }));
}

/** What is done with a reply, given Prism's answer about it or none. `careful`: this turn is too serious for an unchecked reply. */
function verdictOn(risk: ReplyRisk | null, careful: boolean): ReplyCheck {
  if (!risk) return { verdict: careful ? "replaced" : "unchecked", reasons: ["The check did not answer."], probabilities: null };
  const reasons = replyConcerns(risk);
  return { verdict: reasons.length ? "replaced" : "passed", reasons, probabilities: risk };
}

function preparedLine(language: LanguageId, t: Triage | null, names: { address: string; child: string }, day: number | null): string {
  if (t && !isMedical(t)) {
    if ((t.scamPressure ?? 0) >= THRESHOLDS.scam) return scamLine(language, names);
    if ((t.extraDose ?? 0) >= THRESHOLDS.extraDose) return careLine("extraDose", language, names);
    if ((t.mistreatment ?? 0) >= THRESHOLDS.mistreatment) return careLine("mistreated", language, names);
    // "Call now" with no symptom may be a gas leak or a stranger at the door. "Sit down" would be the wrong advice.
    if (t.childAlertUrgency.call_immediately >= THRESHOLDS.emergency && t.emotionalDistress.high < THRESHOLDS.highDistress) return careLine("safe", language, names);
  }
  const intent = preparedIntent(t);
  return intent === "more" && day !== null ? careLine("today", language, names, day) : renderReply(language, intent, names);
}

function preparedIntent(t: Triage | null): Intent {
  if (!t) return "more";
  const { medium, high } = t.emotionalDistress;
  if (isMedical(t)) return "urgent";
  // "Call now" for hopelessness must not get the medical script.
  if (high >= THRESHOLDS.highDistress) return "low";
  if (t.missedCriticalMedicine >= THRESHOLDS.missedMedicine) return "missed";
  if (medium + high >= THRESHOLDS.anyDistress) return "low";
  if (t.medicalEmergency >= THRESHOLDS.emergencyUncertain) return "check";
  return "more";
}

/** How strongly one line points to an alert of this kind, whether or not it crossed the line by itself. */
function signal(t: Triage, kind: string): number {
  const { medium, high } = t.emotionalDistress, { mild, significant } = t.memoryConfusion, { notify_soon, call_immediately } = t.childAlertUrgency;
  return { emergency: Math.max(t.medicalEmergency, call_immediately), missed_medicine: t.missedCriticalMedicine, low_mood: high * 2 + medium,
    memory: significant * 2 + mild, scam: t.scamPressure ?? 0, extra_dose: t.extraDose ?? 0, mistreatment: t.mistreatment ?? 0, check_in: notify_soon + call_immediately }[kind] ?? 0;
}
/** The parent line that best explains an alert of this kind, so an end-of-call alert never quotes the goodbye. */
function worstTurn<T extends { triage: Triage | null }>(said: T[], kind: string): T {
  const strength = (turn: T) => (turn.triage ? signal(turn.triage, kind) : 0);
  // "Yes, I'm sitting down" can score as high as the dizziness before it. The family needs the line that
  // named the symptom, or the tablet, so the first strong line wins.
  if (kind === "emergency" || kind === "missed_medicine") {
    const most = Math.max(...said.map(strength));
    return said.find((turn) => strength(turn) >= Math.max(0.3, most - 0.2)) ?? said.at(-1)!;
  }
  return said.reduce((best, turn) => (strength(turn) >= strength(best) ? turn : best));
}
