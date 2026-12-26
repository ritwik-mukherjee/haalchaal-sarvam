import { nextIntent } from "./demo-converse.ts";
import { estimateReplyRisk } from "./demo-reply-check.ts";
import { careLine, careLineToEnglish } from "./care-lines.ts";
import { asksTheDay, careSummary, readDanger, readExtraDose, readMistreatment, withCare } from "./demo-care.ts";
import { readScam, withScam } from "./demo-scam.ts";
import { chooseIntent, estimateFacts, estimateTriage } from "./demo-understanding.ts";
import { SarvamCallError } from "./errors.ts";
import { LANGUAGES, MAYURA_CODES, resolveVoice } from "./languages.ts";
import { renderReply, replyToEnglish } from "./replies.ts";
import { DEMO_MESSAGES } from "./messages.ts";
import { openerLatin } from "./opener-latin.ts";
import { DEMO_PRESCRIPTIONS } from "./samples.ts";
import { scamLine, scamLineToEnglish } from "./scam-line.ts";
import { type Facts, SCENARIOS, type ScenarioLine } from "./scenarios.ts";
import {
  type CallExtraction, type ConverseInput, type ExtractInput, type ModelId, MODELS, type ReplyCheckInput, type SarvamClient, type ScanInput,
  type SpeakInput, type Telemetry, type Timed, type TranscribeInput, type TranslateInput, TRANSLITERATE, type TransliterateInput, type Triage, type TriageInput,
} from "./types.ts";

const scripted = new Map<string, ScenarioLine>();
const english = new Map<string, string>();
for (const scenario of SCENARIOS) {
  english.set(scenario.opening.text, scenario.opening.english);
  for (const line of scenario.lines) {
    scripted.set(line.parent.text, line);
    english.set(line.parent.text, line.parent.english);
    english.set(line.reply.text, line.reply.english);
    if (line.facts.story) english.set(line.facts.story.original, line.facts.story.english);
    const { talkingPoints = [], asks = [], familyContact, messageReply } = line.facts;
    for (const said of [...talkingPoints.map((p) => p.opener), ...asks.map((a) => a.quote), familyContact?.quote, messageReply]) if (said) english.set(said.text, said.english);
  }
}
/** Only the preset family messages have a translation in Demo Mode. Any other text is read out as it was written. */
const presetSpoken = (text: string, target: string) =>
  Object.values(DEMO_MESSAGES).flat().find((m) => m.text === text && LANGUAGES[m.language].code === target)?.spoken ?? null;

const mean = (values: number[]) => (values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10 : null);
const moodName = (score: number | null) =>
  score === null ? "Not enough to tell" : score >= 4 ? "Cheerful" : score >= 3.3 ? "Settled" : score >= 2.6 ? "A little low" : "Low";

/** Days of the week as spoken in the one scenario that names them. ICU's own Tamil names are short forms, so they are listed here. */
const WEEKDAY = {
  english: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  tamil: ["ஞாயிற்றுக்கிழமை", "திங்கட்கிழமை", "செவ்வாய்க்கிழமை", "புதன்கிழமை", "வியாழக்கிழமை", "வெள்ளிக்கிழமை", "சனிக்கிழமை"],
};
const indiaWeekday = (at: Date) => new Date(at.getTime() + 5.5 * 3_600_000).getUTCDay();
/** English for a scripted line, including one whose {weekday} was filled in when it was spoken. */
function scriptedEnglish(text: string): string | undefined {
  const day = WEEKDAY.tamil.findIndex((name) => text.includes(name));
  if (day < 0) return english.get(text);
  return english.get(text.replace(WEEKDAY.tamil[day]!, "{weekday}"))?.replace("{weekday}", WEEKDAY.english[day]!);
}

/** The write-up of a line about a scam must say so, not that nothing came up. */
const scamFacts = (text: string, facts: Facts): Facts => (readScam(text) !== "now" ? facts
  : { ...facts, highlight: true, summary: [facts.summary, "Someone may be pressing for money, an OTP or bank details. Please call."].filter(Boolean).join(" ") });

/** The same for too much medicine, mistreatment and danger. What it says replaces a cheerful line about tablets or a meal. */
function careFacts(text: string, facts: Facts, medicines: ExtractInput["medicines"]): Facts {
  const summary = careSummary(text, { medicines });
  if (!summary) return facts;
  return { ...facts, highlight: true, mood: Math.min(facts.mood ?? 2.4, 2.4), moodLabel: "Worrying", summary, medicines: (facts.medicines ?? []).map((m) => (readExtraDose(text, { medicines }) === "now" ? { ...m, note: "May have been taken more than once" } : m)) };
}

/** Runs without a key and without any network calls. Every result is marked as simulated. */
export class DemoSarvamClient implements SarvamClient {
  readonly mode = "demo" as const;

  constructor(private readonly now: () => Date = () => new Date()) {}

  private result<T>(model: ModelId, product: string, endpoint: string, data: T, purpose?: Telemetry["purpose"]): Promise<Timed<T>> {
    // Latency is 0 because no model ran. The UI shows "simulated" instead of a number.
    const telemetry: Telemetry = { model, product, endpoint, latencyMs: 0, simulated: true, ok: true, ...(purpose ? { purpose } : {}) };
    return Promise.resolve({ data, telemetry });
  }

  transcribe(input: TranscribeInput) {
    return this.result(MODELS.speechToText, "Saaras v4", "/speech-to-text", {
      transcript: input.hint?.trim() ?? "", languageCode: LANGUAGES[input.language].code,
    });
  }

  speak(input: SpeakInput) {
    return this.result(MODELS.textToSpeech, "Bulbul v4 Flash", "/text-to-speech", {
      audioBase64: null, mimeType: "audio/wav", speaker: resolveVoice(input.language, input.speaker).id, languageCode: LANGUAGES[input.language].code,
    });
  }

  converse(input: ConverseInput) {
    const last = input.turns.findLast((t) => t.role === "parent")?.text ?? "";
    const reply = scripted.get(last)?.reply.text.replace("{weekday}", WEEKDAY.tamil[indiaWeekday(this.now())]!) ?? this.prepared(input, last);
    return this.result(MODELS.conversation, "Sarvam 105B Conversations", "/v2/chat/completions", reply);
  }

  private prepared(input: ConverseInput, last: string): string {
    if (chooseIntent(last, input.context) !== "urgent") {
      const say = (kind: Parameters<typeof careLine>[0]) => careLine(kind, input.language, input.names, indiaWeekday(this.now()));
      if (readScam(last) === "now") return scamLine(input.language, input.names);
      if (readExtraDose(last, input.context) === "now") return say("extraDose");
      if (readMistreatment(last) === "now") return say("mistreated");
      if (readDanger(last)) return say("safe");
      if (asksTheDay(last)) return say("today");
      // Two tablets may be one too many, so it is not called good news.
      if (readExtraDose(last, input.context) === "maybe") return renderReply(input.language, "more", input.names);
    }
    return renderReply(input.language, nextIntent(input.turns, (i) => renderReply(input.language, i, input.names), input.context), input.names);
  }

  checkReply(input: ReplyCheckInput) {
    return this.result(MODELS.triage, "Sarvam Prism", "/v2/systemone", estimateReplyRisk(input), "reply_check");
  }

  triage({ state }: TriageInput) {
    const { importantDueNow, importantLater, other } = state.medicines;
    const medicines = [...[...importantDueNow, ...importantLater].map((m) => ({ ...m, critical: true })), ...other.map((m) => ({ ...m, critical: false }))];
    // The scripted lines were numbered before the last three questions existed, and none of them is about a danger of that kind.
    const script = (text: string): Triage | undefined => { const line = scripted.get(text); return line && { scamPressure: 0.02, extraDose: 0.02, mistreatment: 0.02, ...line.triage }; };
    const judge = (text: string) => script(text) ?? withCare(text, withScam(text, estimateTriage(text, { medicines, hour: state.now.hour })), { medicines, hour: state.now.hour });
    let triage = judge(state.latestParentLine ?? "");
    if (state.latestParentLine === undefined) {
      // Post-call review: judge the whole conversation by its most urgent moment.
      const urgency = (t: Triage) => t.childAlertUrgency.call_immediately * 2 + t.childAlertUrgency.notify_soon;
      for (const turn of state.conversation.filter((t) => t.speaker === "parent")) {
        const candidate = judge(turn.text);
        if (urgency(candidate) > urgency(triage)) triage = candidate;
      }
    }
    return this.result(MODELS.triage, "Sarvam Prism", "/v2/systemone", structuredClone(triage));
  }

  extract(input: ExtractInput) {
    const lines = input.turns.filter((t) => t.role === "parent").map((t) => ({
      text: t.text, facts: (scripted.get(t.text)?.facts ?? scamFacts(t.text, careFacts(t.text, estimateFacts(t.text, input.medicines, input.at.hour), input.medicines))) as Facts,
    }));
    const facts = lines.map((l) => l.facts);
    const moodScore = mean(facts.flatMap((f) => f.mood ?? []));
    const story = facts.find((f) => f.story)?.story;
    const contact = facts.findLast((f) => f.familyContact)?.familyContact;
    // Later statements replace earlier ones about the same medicine or meal.
    const medicines = new Map(facts.flatMap((f) => f.medicines ?? []).map((m) => [m.name, m]));
    const meals = new Map(facts.flatMap((f) => f.meals ?? []).map((m) => [m.meal, m]));
    const extraction: CallExtraction = {
      medicines: [...medicines.values()].map((m) => ({ slot: "unspecified" as const, ...m })),
      meals: [...meals.values()],
      moodScore,
      moodLabel: facts.findLast((f) => f.moodLabel)?.moodLabel ?? moodName(moodScore),
      memoryScore: mean(facts.flatMap((f) => f.memory ?? [])),
      memoryCues: facts.flatMap((f) => f.memoryCues ?? []),
      summary: facts.flatMap((f) => f.summary ?? []).join(" ") || "A short call. Nothing about medicines, meals or health came up.",
      highlights: lines.filter((l) => l.facts.highlight).map((l) => l.text).slice(-3),
      story: story ? { title: story.title, original: story.original, theme: story.theme, era: story.era } : null,
      offSchedule: [], sleep: "not_mentioned", complaints: [], followUps: facts.flatMap((f) => f.followUp ?? []).slice(-2),
      talkingPoints: facts.flatMap((f) => f.talkingPoints ?? []).map((p) => ({ ...p, opener: p.opener.text })).slice(0, 3),
      asks: facts.flatMap((f) => f.asks ?? []).map((a) => ({ ...a, quote: a.quote.text })).slice(0, 3),
      familyContact: contact ? { ...contact, quote: contact.quote.text } : null,
      messageReply: input.message ? facts.find((f) => f.messageReply)?.messageReply?.text ?? null : null,
    };
    return this.result(MODELS.extraction, "Sarvam 105B", "/v2/chat/completions", extraction);
  }

  scanPrescription(input: ScanInput) {
    const sample = input.sampleId ? DEMO_PRESCRIPTIONS[input.sampleId] : undefined;
    if (!sample) {
      // Inventing medicines for someone's real prescription would be unsafe.
      const message = "Demo Mode can only read the sample prescriptions. Add a SARVAM_API_KEY to scan your own.";
      return Promise.reject(new SarvamCallError(message, {
        model: MODELS.vision, product: "Sarvam Vision", endpoint: "/doc-ai/v1/job/extract", latencyMs: 0, simulated: true, ok: false, error: message,
      }));
    }
    return this.result(MODELS.vision, "Sarvam Vision", "/doc-ai/v1/job/extract", structuredClone(sample));
  }

  translate(input: TranslateInput) {
    const text = input.target === "en-IN" ? scriptedEnglish(input.text) ?? replyToEnglish(input.text) ?? scamLineToEnglish(input.text) ?? careLineToEnglish(input.text) : presetSpoken(input.text, input.target);
    const wide = !MAYURA_CODES.has(input.target);
    return this.result(wide ? MODELS.translateWide : MODELS.translate, wide ? "Sarvam Translate" : "Mayura", "/translate", { text, target: input.target });
  }

  transliterate(input: TransliterateInput) {
    return this.result(TRANSLITERATE, "Sarvam Transliterate", "/transliterate", { text: openerLatin(input.text) });
  }
}
