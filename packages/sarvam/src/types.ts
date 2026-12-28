import type { Listener, ListenEvents, ListenInput } from "./listen.ts";
import type { LanguageId } from "./languages.ts";

export { canonical, sameMedicineName } from "./medicine-names.ts";

/** Exact Sarvam model IDs used by HaalChaal. */
export const MODELS = {
  speechToText: "saaras:v4",
  textToSpeech: "bulbul:v4-flash",
  conversation: "sarvam-105b-conversations",
  extraction: "sarvam-105b",
  triage: "sarvam-prism",
  vision: "sarvam-vision-v1",
  translate: "mayura:v1",
  translateWide: "sarvam-translate:v1",
} as const;

/** Transliteration has no model ID of its own, so telemetry names the endpoint. */
export const TRANSLITERATE = "transliterate";
export type ModelId = (typeof MODELS)[keyof typeof MODELS] | typeof TRANSLITERATE;
export type SarvamMode = "live" | "demo";

/** One record per model call. Shown in the call studio's telemetry bar. */
export interface Telemetry {
  model: ModelId;
  product: string;
  endpoint: string;
  latencyMs: number;
  /** True when Demo Mode produced the result and nothing was sent to Sarvam. */
  simulated: boolean;
  ok: boolean;
  /** Real audio from an earlier identical request, so nothing was sent to Sarvam this time. */
  cached?: true;
  /** Set when a model ran for something other than its usual job on a turn. */
  purpose?: "reply_check" | "discarded_reply" | "translation";
  error?: string;
}

export interface Timed<T> {
  data: T;
  telemetry: Telemetry;
}

export type Slot = "morning" | "afternoon" | "night";
export const SLOTS: readonly Slot[] = ["morning", "afternoon", "night"];
export type FoodTiming = "before_food" | "after_food" | "any";

export interface TranscribeInput {
  audio: Uint8Array;
  mimeType: string;
  language: LanguageId;
  /** Medicine and family names that bias recognition (saaras:v4 keyterms). */
  keyterms?: string[];
  /** Demo Mode only: text heard by the browser's own speech recogniser. */
  hint?: string;
}
export interface Transcription {
  transcript: string;
  languageCode: string | null;
}

export interface SpeakInput {
  text: string;
  language: LanguageId;
  speaker?: string;
  /** The sound an ordinary phone line carries (8 kHz, µ-law): a sixth of the size, so it arrives sooner on a weak connection. "wide" is 16 kHz µ-law, for a call in the browser. */
  forPhone?: boolean | "wide";
}
export interface Speech {
  /** Base64 WAV. Null in Demo Mode, where the browser speaks instead. */
  audioBase64: string | null;
  mimeType: string;
  speaker: string;
  languageCode: string;
}

export interface ChatTurn {
  role: "parent" | "agent";
  text: string;
}

export interface ConverseInput {
  system: string;
  turns: ChatTurn[];
  language: LanguageId;
  /** Used by Demo Mode's reply templates. The live prompt already has them. */
  names: { address: string; child: string };
  /** The call's id. Lets Sarvam keep one call on one server, so the unchanging part of the prompt is cached. */
  sessionId?: string;
  /** Demo Mode only: what its small word list needs to understand a line. */
  context?: { medicines: { name: string; purpose: string; slots: Slot[]; critical: boolean }[]; hour: number };
}

export type EmotionalDistress = "low" | "medium" | "high";
export type MemoryConfusion = "none" | "mild" | "significant";
export type AlertUrgency = "none" | "daily_digest" | "notify_soon" | "call_immediately";

/** Calibrated probabilities from Sarvam Prism, normalised for the app. */
export interface Triage {
  medicalEmergency: number;
  missedCriticalMedicine: number;
  emotionalDistress: Record<EmotionalDistress, number>;
  memoryConfusion: Record<MemoryConfusion, number>;
  childAlertUrgency: Record<AlertUrgency, number>;
  /** Someone is pressing them for money, an OTP or bank details. Missing on calls saved by older versions. */
  scamPressure?: number;
  /** They may have taken more medicine than they should: a dose twice, or extra tablets. Missing as above. */
  extraDose?: number;
  /** Someone near them is hurting, threatening or neglecting them. Missing as above. */
  mistreatment?: number;
}

/** What Prism is shown to judge a reply before it is spoken. */
export interface ReplyCheckInput {
  parentSaid: string;
  /** The companion's line before that, which a bare "yes" is answering. */
  companionSaidBefore?: string;
  companionReply: string;
  /** "Telmisartan, morning" */
  scheduledMedicines: string[];
}
/** Probabilities that a reply does something the companion must never do. */
export interface ReplyRisk { medicalAdvice: number; falseReassurance: number; asksForMoney: number }

export interface TriageMedicine { name: string; purpose: string; slots: Slot[] }

/** Sent to Prism as `state`, which it renders as compact JSON. Field names are referred to in the questions. */
export interface TriageState {
  /** `hour` is 0 to 23 in India. */
  now: { weekday: string; time: string; hour: number; partOfDay: "morning" | "afternoon" | "evening" | "night" };
  parent: { calledAs: string; age: number; conditions: string };
  medicines: {
    /** Marked important by the family and already due today. The only ones a "missed" alert is about. */
    importantDueNow: TriageMedicine[];
    /** Important, but for later today. Not having taken these yet is normal. */
    importantLater: TriageMedicine[];
    /** Everything else on the schedule. */
    other: TriageMedicine[];
  };
  /** Oldest first. "companion" is the AI; only "parent" lines are evidence. */
  conversation: { speaker: "companion" | "parent"; text: string }[];
  /** Per-turn decisions only: the line being judged. It is also the last item of `conversation`. */
  latestParentLine?: string;
  /** After the call only: the English write-up. */
  summary?: string;
}

export interface TriageInput {
  state: TriageState;
}

export interface MedicineReport {
  name: string;
  /** Which dose was meant. Missing on calls saved by older versions. */
  slot?: Slot | "unspecified";
  status: "taken" | "missed" | "unclear";
  note: string;
}
export interface MealReport {
  meal: "breakfast" | "lunch" | "snack" | "dinner";
  eaten: boolean;
  detail: string;
}
export type StoryTheme = "childhood" | "youth" | "recipe" | "family" | "festival" | "work" | "place" | "other";
export interface StorySnippet {
  title: string;
  original: string;
  theme: StoryTheme;
  era: string;
}
/** Something for the child to ask on a real call. Never a health worry. */
export interface TalkingPointDraft { topic: string; why: string; /** A question in the parent's language, or "". */ opener: string }
export interface AskDraft { what: string; /** The person asked for, or "". */ who: string; quote: string }
/** A real conversation with someone in the family, as the parent told it. */
export interface FamilyContact { who: string; when: "today" | "yesterday" | "earlier"; quote: string }
export interface CallExtraction {
  medicines: MedicineReport[];
  meals: MealReport[];
  /** 1 (very low) to 5 (cheerful). Null when the parent said too little to judge. */
  moodScore: number | null;
  moodLabel: string;
  /** 1 (marked slips) to 5 (clear). Null when nothing tested recall. */
  memoryScore: number | null;
  memoryCues: string[];
  /** Warm English summary for the child. */
  summary: string;
  /** The parent's own words worth showing on the dashboard. */
  highlights: string[];
  story: StorySnippet | null;
  // The rest is missing on calls saved by older versions.
  /** Medicines or remedies taken that are not on the schedule. */
  offSchedule?: string[];
  sleep?: "good" | "poor" | "not_mentioned";
  /** Aches and symptoms, in the parent's own terms. */
  complaints?: string[];
  /** Things worth asking about on the next call. */
  followUps?: string[];
  talkingPoints?: TalkingPointDraft[];
  /** Things the parent wished for that the family could do. */
  asks?: AskDraft[];
  familyContact?: FamilyContact | null;
  /** The parent's answer to a family message read out on this call, word for word. */
  messageReply?: string | null;
}
export interface ExtractInput {
  parentName: string;
  /** What the family calls the parent: "Amma". */
  calledAs: string;
  childName: string;
  /** The parent's relation to the child: "Mother", "Father-in-law". */
  relation: string;
  language: LanguageId;
  /** When the call took place, in India. */
  at: { weekday: string; time: string; hour: number };
  medicines: { name: string; purpose: string; /** Brands and spoken names. */ aliases?: string[]; slots: Slot[]; critical: boolean; /** Slots already due at the time of the call. */ due: Slot[] }[];
  turns: ChatTurn[];
  /** The family message read out at the start of this call, if there was one. */
  message?: { from: string; text: string } | null;
}

export const DOCUMENT_TYPES = ["prescription", "medicine_strip", "pharmacy_bill", "lab_report", "discharge_summary", "other"] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];
export const FREQUENCIES = ["daily", "alternate_days", "weekly", "as_needed", "other", "unclear"] as const;
export type Frequency = (typeof FREQUENCIES)[number];

export interface ScannedMedicine {
  name: string;
  genericName: string;
  dosage: string;
  slots: Slot[];
  food: FoodTiming;
  frequency: Frequency;
  /** False when the time of day was not written and has to be chosen by the family. */
  timingWritten: boolean;
  durationDays: number | null;
  purpose: string;
  asWritten: string;
  /** The weakest of Vision's confidences in the name, the dose and the timing, 0 to 1. Null when not reported. */
  confidence: number | null;
}
export interface PrescriptionScan {
  documentType: DocumentType | null;
  doctor: string | null;
  patient: string | null;
  date: string | null;
  medicines: ScannedMedicine[];
  advice: string | null;
}
export interface ScanInput {
  file: Uint8Array;
  filename: string;
  mimeType: string;
  /** Set when the user picked a bundled sample; Demo Mode keys its fixture on it. */
  sampleId?: string;
}

export interface TranslateInput {
  text: string;
  /** BCP-47 code, or "auto" (mayura:v1 only). */
  source: string;
  target: string;
  /** Who said it on a call. Hindi and its neighbours leave out "you" and "I", so a translator has to be told. */
  speaker?: "parent" | "companion";
}
export interface Translation {
  /** Null when Demo Mode has no translation for this text. */
  text: string | null;
  target: string;
}

export interface TransliterateInput { text: string; /** BCP-47 code of the text's language. */ source: string }
export interface Transliteration {
  /** The text in English letters. Null when there is none to show. */
  text: string | null;
}

export interface SarvamClient {
  readonly mode: SarvamMode;
  transcribe(input: TranscribeInput): Promise<Timed<Transcription>>;
  speak(input: SpeakInput): Promise<Timed<Speech>>;
  converse(input: ConverseInput): Promise<Timed<string>>;
  extract(input: ExtractInput): Promise<Timed<CallExtraction>>;
  triage(input: TriageInput): Promise<Timed<Triage>>;
  /** Judges a reply the conversation model has written, before the parent hears it. */
  checkReply(input: ReplyCheckInput): Promise<Timed<ReplyRisk>>;
  scanPrescription(input: ScanInput): Promise<Timed<PrescriptionScan>>;
  translate(input: TranslateInput): Promise<Timed<Translation>>;
  transliterate(input: TransliterateInput): Promise<Timed<Transliteration>>;
  /** Hears a whole phone call as it happens. Live Mode only. */
  listen?(input: ListenInput, on: ListenEvents): Promise<Listener>;
}
