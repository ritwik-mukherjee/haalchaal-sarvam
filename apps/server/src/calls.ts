import {
  type CallExtraction, estimateTriage, type Intent, LANGUAGES, type LanguageId, openingLine, renderReply, SarvamCallError, SCENARIOS, type SarvamClient, type Slot, type Speech,
  type Telemetry, type Timed, type Triage,
} from "@haalchaal/sarvam";
import { HttpError } from "./http-error.ts";
import { alertsFor, steeringFor, THRESHOLDS, uncheckedAlert } from "./policy.ts";
import { companionPrompt } from "./prompts.ts";
import type { CallRow, Repo } from "./repo.ts";
import { addDays, istDate } from "./time.ts";
import type { CallEnd, CallStart, Medicine, Memory, Parent, TurnResult } from "./types.ts";

export type TurnInput =
  | { kind: "text"; text: string }
  | { kind: "audio"; audio: Uint8Array; mimeType: string; hint?: string }
  | { kind: "scenario"; line: number };

const ENGLISH = "en-IN";
/** Enough context for a decision without resending a long call every turn. */
const TRIAGE_WINDOW = 6;
const PROMPT_WINDOW = 24;
/** A call with nothing said for this long was abandoned: a closed tab, a lost request, a crash. */
const ABANDONED_AFTER_MS = 15 * 60_000;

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

/**
 * Which doses "I took it" or "I missed it" refers to, given the hour in India when it was said.
 * `reported` lists the slots another call has already recorded for that day.
 * - A statement fills the due slots nobody has reported yet. An evening "I forgot it" must not rewrite the morning.
 * - If every due slot is already reported, it corrects the latest one.
 * - If nothing is due yet today, they mean yesterday's last dose. A dose in the future is never marked.
 */
export function reportedSlots(medicine: Medicine, hour: number, reported: Slot[] = []): { slot: Slot; day: 0 | -1 }[] {
  const opens: Record<Slot, number> = { morning: 0, afternoon: 12, night: 19 };
  const due = medicine.slots.filter((slot) => hour >= opens[slot]);
  if (!due.length) return [{ slot: medicine.slots.at(-1)!, day: -1 }];
  const fresh = due.filter((slot) => !reported.includes(slot));
  return (fresh.length ? fresh : due.slice(-1)).map((slot) => ({ slot, day: 0 }));
}
const indiaHour = (at: Date) => Number(at.toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit" }).slice(0, 2));

export class CallService {
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private readonly writeUpFailures = new Map<string, number>();

  constructor(private readonly repo: Repo, private readonly sarvam: SarvamClient, private readonly now: () => Date, private readonly log: Log = SILENT) {}

  private translate(run: Run, text: string, language: LanguageId) {
    return run.attempt(this.sarvam.translate({ text, source: LANGUAGES[language].code, target: ENGLISH })).then((t) => t?.text ?? null);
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

  async start(parentId: string, scenarioId: string | null): Promise<CallStart> {
    const parent = this.repo.parent(parentId);
    void this.sweep(parentId);
    const scenario = scenarioId ? SCENARIOS.find((s) => s.id === scenarioId) : undefined;
    if (scenarioId && scenario?.parentId !== parentId) throw new HttpError(404, "That scenario does not exist for this parent.");
    const language = scenario?.language ?? parent.language;
    const text = scenario?.opening.text ?? openingLine(language, parent.calledAs);
    const run = new Run(this.log);
    const [audio, english] = await Promise.all([
      run.attempt(this.sarvam.speak({ text, language, speaker: this.voiceFor(parent, language) })),
      this.translate(run, text, language),
    ]);
    const at = this.now();
    const callId = this.repo.createCall({
      parentId, date: istDate(at), language, scenarioId, simulated: this.sarvam.mode === "demo", startedAt: at.toISOString(),
    });
    const opening = this.repo.addTurn(callId, { role: "agent", text, english, triage: null, telemetry: run.telemetry, createdAt: at.toISOString() });
    return { callId, opening, audio, telemetry: run.telemetry, warnings: run.warnings };
  }

  takeTurn = (callId: string, input: TurnInput): Promise<TurnResult> => this.exclusively(callId, "turn", async (call): Promise<TurnResult> => {
    const parent = this.repo.parent(call.parentId);
    const run = new Run(this.log);
    const { text, parentAudio } = await this.hear(call, parent, input, run);
    if (!text) {
      throw new HttpError(422, this.sarvam.mode === "demo"
        ? "We couldn't hear anything. Demo Mode relies on your browser to recognise speech, and not every browser can. Try again, or type instead."
        : "We couldn't hear anything. Try again, a little closer to the microphone.");
    }

    const today = istDate(this.now());
    const medicines = this.repo.medicines(parent.id, today);
    const earlier = this.repo.turns(callId).map(({ role, text }) => ({ role, text }));

    // Prism goes first: its decision steers the reply, and an alert must not wait for the reply.
    const judging = run.attempt(this.sarvam.triage({
      state: {
        parent: { name: parent.name, age: parent.age, conditions: parent.conditions },
        criticalMedicines: medicines.filter((m) => m.critical).map((m) => m.name),
        recentTurns: earlier.slice(-TRIAGE_WINDOW),
        latestUtterance: text,
      },
    }));
    // Translating what was said needs only the transcript. It starts once Prism's request has gone, and is collected at the end.
    const aside = new Run(this.log);
    const heardEnglishLater = this.translate(aside, text, call.language);
    heardEnglishLater.catch(() => {}); // awaited below; this only stops an early exit from leaving it unhandled
    const triage = await judging;
    // Missing is not safe. If Prism did not answer, a keyword list is no substitute, but it beats silence:
    // it picks the prepared line and tells the family the check did not run. It is never shown or stored as Prism's answer.
    const net = triage ? null : estimateTriage(text);
    const netWorried = net !== null && alertsFor(net, parent.calledAs).some((a) => a.kind === "emergency" || a.kind === "missed_medicine");
    const at = this.now().toISOString();
    const heard = this.repo.atomically(() => {
      const turn = this.repo.addTurn(callId, { role: "parent", text, english: null, triage, telemetry: [...run.telemetry], createdAt: at });
      if (triage) for (const draft of alertsFor(triage, parent.calledAs)) this.repo.raiseAlert(call, draft, { text, english: null }, at);
      else if (netWorried) this.repo.raiseAlert(call, uncheckedAlert(parent.calledAs, "keywords"), { text, english: null }, at);
      return turn;
    });

    const last = this.repo.latestCall(parent.id);
    const written = await run.attempt(this.sarvam.converse({
      system: companionPrompt({
        parent, language: call.language, doses: this.repo.doses(parent.id, today),
        lastCall: last && { date: last.date, summary: last.extraction.summary },
        steering: triage && steeringFor(triage, parent.childName),
        time: this.now().toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" }),
      }),
      turns: [...earlier, { role: "parent" as const, text }].slice(-PROMPT_WINDOW),
      language: call.language,
      names: { address: parent.calledAs, child: parent.childName },
    }));
    // If the model is down, a prepared line still gives safe advice.
    const reply = written ?? renderReply(call.language, preparedIntent(triage ?? net), { address: parent.calledAs, child: parent.childName });

    // The voice and the reply's translation need the same thing, so they run together.
    const voice = new Run(this.log), words = new Run(this.log);
    const [audio, replyEnglish, heardEnglish] = await Promise.all([
      voice.attempt(this.sarvam.speak({ text: reply, language: call.language, speaker: this.voiceFor(parent, call.language) })),
      this.translate(words, reply, call.language),
      heardEnglishLater,
    ]);
    // Reported in the order of the pipeline, not in the order answers happened to arrive.
    for (const part of [voice, aside, words]) {
      run.telemetry.push(...part.telemetry);
      for (const warning of part.warnings) if (!run.warnings.includes(warning)) run.warnings.push(warning);
    }
    const spoken = this.repo.atomically(() => {
      this.repo.setTurnEnglish(heard.id, heardEnglish);
      if (heardEnglish) this.repo.setExcerptEnglish(callId, text, heardEnglish);
      return this.repo.addTurn(callId, { role: "agent", text: reply, english: replyEnglish, triage: null, telemetry: run.telemetry.slice(heard.telemetry.length), createdAt: this.now().toISOString() });
    });
    return {
      parent: { ...heard, english: heardEnglish }, parentAudio, reply: spoken, audio, triage,
      alerts: this.repo.callAlerts(callId), telemetry: run.telemetry, warnings: run.warnings,
    };
  }) as Promise<TurnResult>;

  private async hear(call: CallRow, parent: Parent, input: TurnInput, run: Run): Promise<{ text: string; parentAudio: Speech | null }> {
    if (input.kind === "text") return { text: input.text.trim(), parentAudio: null };
    const keyterms = [parent.calledAs, parent.childName, ...this.repo.medicines(parent.id, istDate(this.now())).map((m) => m.name)];
    if (input.kind === "audio") {
      const heard = await run.need(this.sarvam.transcribe({ audio: input.audio, mimeType: input.mimeType, language: call.language, keyterms, ...(input.hint ? { hint: input.hint } : {}) }));
      return { text: heard.transcript, parentAudio: null };
    }
    const scenario = SCENARIOS.find((s) => s.id === call.scenarioId);
    const line = scenario?.lines[input.line];
    if (!scenario || !line) throw new HttpError(400, "That line is not part of this call.");
    // Live scenarios are a real round trip: Bulbul speaks the parent's line and Saaras has to understand it.
    const parentAudio = this.sarvam.mode === "live"
      ? await run.need(this.sarvam.speak({ text: line.parent.text, language: call.language, speaker: scenario.parentVoice })) : null;
    const heard = await run.need(this.sarvam.transcribe({
      audio: Buffer.from(parentAudio?.audioBase64 ?? "", "base64"), mimeType: "audio/wav", language: call.language, keyterms, hint: line.parent.text,
    }));
    return { text: heard.transcript, parentAudio };
  }

  /** Safe to call twice: the second caller gets the record the first one saved. */
  end = async (callId: string): Promise<CallEnd> => {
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

    // A first, passing failure keeps the call open so End can be pressed again. After that the call is
    // saved without a write-up: a call that can never end is worse than one with no summary.
    let extraction: CallExtraction;
    try {
      extraction = await run.need(this.sarvam.extract({
        parentName: parent.name, language: call.language, turns: chat, medicines: medicines.map(({ name, slots }) => ({ name, slots })),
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
    extraction.highlights = extraction.highlights.filter((quote) => loose(quote) && transcript.includes(loose(quote)));

    // The story is kept only in the parent's own words. If the write-up changed them, their longest turn is used as it was said.
    let story = extraction.story?.original.trim() ? extraction.story : null;
    if (story && !inTheirWords(story.original, transcript)) {
      const longest = said.reduce((a, b) => (b.text.length > a.text.length ? b : a));
      story = { ...story, original: longest.text };
      run.warnings.push(`The story was saved in ${parent.calledAs}'s exact words, because the write-up had changed them.`);
    }
    extraction.story = story;

    const englishOf = new Map(said.map((t) => [loose(t.text), t.english]));
    const [triage, storyEnglish, highlights] = await Promise.all([
      run.attempt(this.sarvam.triage({
        state: {
          parent: { name: parent.name, age: parent.age, conditions: parent.conditions },
          criticalMedicines: medicines.filter((m) => m.critical).map((m) => m.name),
          recentTurns: chat, latestUtterance: said.at(-1)!.text, callSummary: extraction.summary,
        },
      })),
      story ? (englishOf.get(loose(story.original)) ?? this.translate(run, story.original, call.language)) : null,
      Promise.all(extraction.highlights.map(async (original) => ({
        original, english: englishOf.get(loose(original)) ?? (await this.translate(run, original, call.language)),
      }))),
    ]);

    const at = this.now();
    // The hour she spoke, not the hour End was pressed: a call can sit open for hours, or be swept the next day.
    const hour = indiaHour(new Date(said.at(-1)!.createdAt));
    const yesterday = addDays(call.date, -1);
    const memory = this.repo.atomically((): Memory | null => {
      this.repo.completeCall(callId, { endedAt: at.toISOString(), extraction, highlights, triage });
      for (const report of extraction.medicines) {
        const { status } = report;
        const medicine = findMedicine(medicines, report.name);
        if (!medicine || status === "unclear") continue;
        for (const { slot, day } of reportedSlots(medicine, hour, this.repo.reportedSlots(medicine.id, call.date, callId))) {
          if (day === 0) this.repo.recordDose({ parentId: parent.id, medicineId: medicine.id, date: call.date, slot, status, callId });
          // Yesterday's dose is filled in only if nobody reported it then, and only if it was on the schedule.
          else if (medicine.startDate <= yesterday && !this.repo.reportedSlots(medicine.id, yesterday, callId).includes(slot)) {
            this.repo.recordDose({ parentId: parent.id, medicineId: medicine.id, date: yesterday, slot, status, callId });
          }
        }
      }
      for (const meal of extraction.meals) this.repo.recordMeal({ ...meal, parentId: parent.id, date: call.date, callId });
      if (triage) {
        for (const draft of alertsFor(triage, parent.calledAs)) {
          const worst = worstTurn(said, draft.kind, parent.calledAs);
          this.repo.raiseAlert(call, draft, { text: worst.text, english: worst.english }, at.toISOString(), "if-more-severe");
        }
      } else if (said.some((turn) => turn.triage === null)) {
        // Neither the review nor at least one line was checked. The dashboard must say so, not just show no badge.
        const last = said.at(-1)!;
        this.repo.raiseAlert(call, uncheckedAlert(parent.calledAs, "call"), { text: last.text, english: last.english }, at.toISOString(), "if-more-severe");
      }
      if (!story) return null;
      const told = this.repo.memories(parent.id).find((m) => loose(m.original) === loose(story.original));
      if (told) return told; // the same story again: keep the one already saved
      return this.repo.addMemory(parent.id, {
        callId, title: story.title, theme: story.theme, era: story.era, language: call.language,
        original: story.original, translations: storyEnglish ? { [ENGLISH]: storyEnglish } : {}, createdAt: at.toISOString(),
      });
    });
    return { call: this.repo.record(callId), memory, alerts: this.repo.callAlerts(callId), telemetry: run.telemetry, warnings: run.warnings };
  }
}

export function sameMedicine(a: string, b: string): boolean {
  const x = loose(a), y = loose(b);
  return x.length > 0 && y.length > 0 && (x === y || x.startsWith(`${y} `) || y.startsWith(`${x} `));
}

/** The medicine a name refers to: the one with exactly that name if there is one, else the first whose name it extends or shortens. */
export function findMedicine<M extends { name: string }>(medicines: M[], name: string): M | undefined {
  return medicines.find((m) => loose(m.name) === loose(name)) ?? medicines.find((m) => sameMedicine(m.name, name));
}

function preparedIntent(t: Triage | null): Intent {
  if (!t) return "other";
  if (Math.max(t.medicalEmergency, t.childAlertUrgency.call_immediately) >= THRESHOLDS.emergency) return "urgent";
  if (t.missedCriticalMedicine >= THRESHOLDS.missedMedicine) return "missed";
  if (t.emotionalDistress.medium + t.emotionalDistress.high >= THRESHOLDS.anyDistress) return "low";
  return "other";
}

/** The parent line that best explains an alert of this kind. Falls back to the last line. */
function worstTurn<T extends { triage: Triage | null }>(said: T[], kind: string, calledAs: string): T {
  let best = said.at(-1)!;
  let top = 0;
  for (const turn of said) {
    const probability = turn.triage ? alertsFor(turn.triage, calledAs).find((a) => a.kind === kind)?.probability ?? 0 : 0;
    if (probability > top) [best, top] = [turn, probability];
  }
  return best;
}
