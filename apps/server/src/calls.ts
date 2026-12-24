import {
  type Intent, LANGUAGES, type LanguageId, openingLine, renderReply, SarvamCallError, SCENARIOS, type SarvamClient, type Slot, type Speech,
  type Telemetry, type Timed, type Triage,
} from "@haalchaal/sarvam";
import { HttpError } from "./http-error.ts";
import { alertsFor, steeringFor, THRESHOLDS } from "./policy.ts";
import { companionPrompt } from "./prompts.ts";
import type { CallRow, Repo } from "./repo.ts";
import { istDate } from "./time.ts";
import type { CallEnd, CallStart, Medicine, Memory, Parent, TurnResult } from "./types.ts";

export type TurnInput =
  | { kind: "text"; text: string }
  | { kind: "audio"; audio: Uint8Array; mimeType: string; hint?: string }
  | { kind: "scenario"; line: number };

const ENGLISH = "en-IN";
/** Enough context for a decision without resending a long call every turn. */
const TRIAGE_WINDOW = 6;
const PROMPT_WINDOW = 24;

/** Collects telemetry and warnings while running steps that are allowed to fail. */
class Run {
  readonly telemetry: Telemetry[] = [];
  readonly warnings: string[] = [];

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
      this.telemetry.push(error.telemetry);
      if (!this.warnings.includes(error.message)) this.warnings.push(error.message);
      return null;
    }
  }
}

const loose = (text: string) => text.toLowerCase().replace(/[\s\p{P}]+/gu, " ").trim();

/** Which of a medicine's times "I took it" or "I missed it" refers to, given the hour in India. */
export function reportedSlots(medicine: Medicine, status: "taken" | "missed", hour: number): Slot[] {
  const opens: Record<Slot, number> = { morning: 0, afternoon: 12, night: 19 };
  const due = medicine.slots.filter((slot) => hour >= opens[slot]);
  if (due.length) return due;
  // "Taken" before it was due still counts. "Missed" before it was due means an earlier day, so nothing is recorded.
  return status === "taken" ? medicine.slots.slice(0, 1) : [];
}

export class CallService {
  private readonly busy = new Set<string>();

  constructor(private readonly repo: Repo, private readonly sarvam: SarvamClient, private readonly now: () => Date) {}

  private translate(run: Run, text: string, language: LanguageId) {
    return run.attempt(this.sarvam.translate({ text, source: LANGUAGES[language].code, target: ENGLISH })).then((t) => t?.text ?? null);
  }
  private voiceFor = (parent: Parent, language: LanguageId) => (language === parent.language ? parent.voice : LANGUAGES[language].voices[0].id);

  /** One request at a time per call, so turns cannot interleave. */
  private async exclusively<T>(callId: string, work: (call: CallRow) => Promise<T>): Promise<T> {
    const call = this.repo.call(callId);
    if (call.status !== "active") throw new HttpError(409, "This call has already ended.");
    if (this.busy.has(callId)) throw new HttpError(409, "Still working on the last thing that was said.");
    this.busy.add(callId);
    try {
      return await work(call);
    } finally {
      this.busy.delete(callId);
    }
  }

  async start(parentId: string, scenarioId: string | null): Promise<CallStart> {
    const parent = this.repo.parent(parentId);
    const scenario = scenarioId ? SCENARIOS.find((s) => s.id === scenarioId) : undefined;
    if (scenarioId && scenario?.parentId !== parentId) throw new HttpError(404, "That scenario does not exist for this parent.");
    const language = scenario?.language ?? parent.language;
    const text = scenario?.opening.text ?? openingLine(language, parent.calledAs);
    const run = new Run();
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

  takeTurn = (callId: string, input: TurnInput): Promise<TurnResult> => this.exclusively(callId, async (call) => {
    const parent = this.repo.parent(call.parentId);
    const run = new Run();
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
    const triage = await run.attempt(this.sarvam.triage({
      state: {
        parent: { name: parent.name, age: parent.age, conditions: parent.conditions },
        criticalMedicines: medicines.filter((m) => m.critical).map((m) => m.name),
        recentTurns: earlier.slice(-TRIAGE_WINDOW),
        latestUtterance: text,
      },
    }));
    const at = this.now().toISOString();
    const heard = this.repo.atomically(() => {
      const turn = this.repo.addTurn(callId, { role: "parent", text, english: null, triage, telemetry: [...run.telemetry], createdAt: at });
      if (triage) for (const draft of alertsFor(triage, parent.calledAs)) this.repo.raiseAlert(call, draft, { text, english: null }, at);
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
    const reply = written ?? renderReply(call.language, preparedIntent(triage), { address: parent.calledAs, child: parent.childName });

    const audio = await run.attempt(this.sarvam.speak({ text: reply, language: call.language, speaker: this.voiceFor(parent, call.language) }));
    const [heardEnglish, replyEnglish] = await Promise.all([this.translate(run, text, call.language), this.translate(run, reply, call.language)]);
    const spoken = this.repo.atomically(() => {
      this.repo.setTurnEnglish(heard.id, heardEnglish);
      if (heardEnglish) this.repo.setExcerptEnglish(callId, text, heardEnglish);
      return this.repo.addTurn(callId, { role: "agent", text: reply, english: replyEnglish, triage: null, telemetry: run.telemetry.slice(heard.telemetry.length), createdAt: this.now().toISOString() });
    });
    return {
      parent: { ...heard, english: heardEnglish }, parentAudio, reply: spoken, audio, triage,
      alerts: this.repo.callAlerts(callId), telemetry: run.telemetry, warnings: run.warnings,
    };
  });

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

  end = (callId: string): Promise<CallEnd> => this.exclusively(callId, async (call) => {
    const parent = this.repo.parent(call.parentId);
    const turns = this.repo.turns(callId);
    const said = turns.filter((t) => t.role === "parent");
    if (!said.length) {
      this.repo.deleteCall(callId);
      return { call: null, memory: null, alerts: [], telemetry: [], warnings: [] };
    }
    const run = new Run();
    const medicines = this.repo.medicines(parent.id, call.date);
    const chat = turns.map(({ role, text }) => ({ role, text }));

    // The one step that must succeed. If it fails the call stays open, so ending it can be retried.
    const extraction = await run.need(this.sarvam.extract({
      parentName: parent.name, language: call.language, turns: chat, medicines: medicines.map(({ name, slots }) => ({ name, slots })),
    }));
    // Keep only quotes the parent really said.
    const transcript = loose(said.map((t) => t.text).join(" "));
    extraction.highlights = extraction.highlights.filter((quote) => loose(quote) && transcript.includes(loose(quote)));

    const englishOf = new Map(said.map((t) => [loose(t.text), t.english]));
    const [triage, storyEnglish, highlights] = await Promise.all([
      run.attempt(this.sarvam.triage({
        state: {
          parent: { name: parent.name, age: parent.age, conditions: parent.conditions },
          criticalMedicines: medicines.filter((m) => m.critical).map((m) => m.name),
          recentTurns: chat, latestUtterance: said.at(-1)!.text, callSummary: extraction.summary,
        },
      })),
      extraction.story ? this.translate(run, extraction.story.original, call.language) : null,
      Promise.all(extraction.highlights.map(async (original) => ({
        original, english: englishOf.get(loose(original)) ?? (await this.translate(run, original, call.language)),
      }))),
    ]);

    const at = this.now();
    const hour = Number(at.toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit" }).slice(0, 2));
    const memory = this.repo.atomically((): Memory | null => {
      this.repo.completeCall(callId, { endedAt: at.toISOString(), extraction, highlights, triage });
      for (const report of extraction.medicines) {
        const { status } = report;
        const medicine = medicines.find((m) => sameMedicine(m.name, report.name));
        if (!medicine || status === "unclear") continue;
        for (const slot of reportedSlots(medicine, status, hour)) this.repo.recordDose({ parentId: parent.id, medicineId: medicine.id, date: call.date, slot, status, callId });
      }
      for (const meal of extraction.meals) this.repo.recordMeal({ ...meal, parentId: parent.id, date: call.date, callId });
      if (triage) {
        for (const draft of alertsFor(triage, parent.calledAs)) {
          const worst = worstTurn(said, draft.kind, parent.calledAs);
          this.repo.raiseAlert(call, draft, { text: worst.text, english: worst.english }, at.toISOString());
        }
      }
      if (!extraction.story) return null;
      return this.repo.addMemory(parent.id, {
        callId, title: extraction.story.title, theme: extraction.story.theme, era: extraction.story.era, language: call.language,
        original: extraction.story.original, translations: storyEnglish ? { [ENGLISH]: storyEnglish } : {}, createdAt: at.toISOString(),
      });
    });
    return { call: this.repo.record(callId), memory, alerts: this.repo.callAlerts(callId), telemetry: run.telemetry, warnings: run.warnings };
  });
}

export function sameMedicine(a: string, b: string): boolean {
  const x = loose(a), y = loose(b);
  return x.length > 0 && y.length > 0 && (x === y || x.startsWith(`${y} `) || y.startsWith(`${x} `));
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
