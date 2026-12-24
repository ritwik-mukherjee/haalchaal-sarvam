import type { LanguageId } from "./languages.ts";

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

export type ModelId = (typeof MODELS)[keyof typeof MODELS];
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
}

export interface TriageInput {
  /** Sent to Prism as `state`, which is rendered as compact JSON. */
  state: {
    parent: { name: string; age: number; conditions: string };
    criticalMedicines: string[];
    recentTurns: ChatTurn[];
    latestUtterance: string;
    callSummary?: string;
  };
}

export interface MedicineReport {
  name: string;
  status: "taken" | "missed" | "unclear";
  note: string;
}
export interface MealReport {
  meal: "breakfast" | "lunch" | "snack" | "dinner";
  eaten: boolean;
  detail: string;
}
export type StoryTheme = "childhood" | "recipe" | "family" | "festival";
export interface StorySnippet {
  title: string;
  original: string;
  theme: StoryTheme;
  era: string;
}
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
}
export interface ExtractInput {
  parentName: string;
  medicines: { name: string; slots: Slot[] }[];
  turns: ChatTurn[];
  language: LanguageId;
}

export interface ScannedMedicine {
  name: string;
  dosage: string;
  slots: Slot[];
  food: FoodTiming;
  durationDays: number | null;
  purpose: string;
  /** Vision's confidence in the medicine name, 0 to 1. Null when not reported. */
  confidence: number | null;
}
export interface PrescriptionScan {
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
}
export interface Translation {
  /** Null when Demo Mode has no translation for this text. */
  text: string | null;
  target: string;
}

export interface SarvamClient {
  readonly mode: SarvamMode;
  transcribe(input: TranscribeInput): Promise<Timed<Transcription>>;
  speak(input: SpeakInput): Promise<Timed<Speech>>;
  converse(input: ConverseInput): Promise<Timed<string>>;
  extract(input: ExtractInput): Promise<Timed<CallExtraction>>;
  triage(input: TriageInput): Promise<Timed<Triage>>;
  scanPrescription(input: ScanInput): Promise<Timed<PrescriptionScan>>;
  translate(input: TranslateInput): Promise<Timed<Translation>>;
}
