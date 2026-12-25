import type {
  CallExtraction, FoodTiming, LanguageId, PrescriptionScan, SarvamMode, Slot, Speech, StoryTheme, Telemetry, Triage,
} from "@haalchaal/sarvam";

export interface Contact { id: string; name: string; relation: string; phone: string }
export interface Parent {
  id: string; name: string; calledAs: string; relation: string; age: number; city: string;
  childName: string; childCity: string; childTimezone: string;
  language: LanguageId; voice: string;
  /** HH:MM in India. */
  callTime: string;
  conditions: string; about: string; contacts: Contact[];
}
export interface Medicine {
  id: string; parentId: string; name: string; dosage: string; purpose: string; slots: Slot[]; food: FoodTiming;
  /** Other names the family or a doctor uses: brands ("Telma 40") and spoken names ("BP की गोली"). */
  aliases: string[];
  critical: boolean; source: "manual" | "vision"; startDate: string; endDate: string | null;
}
export interface DoseItem {
  medicineId: string; name: string; dosage: string; purpose: string; slot: Slot; food: FoodTiming; critical: boolean;
  status: "taken" | "missed" | "pending";
}
export interface MealItem { meal: string; eaten: boolean; detail: string }

export type AlertKind = "emergency" | "missed_medicine" | "low_mood" | "memory" | "check_in" | "unchecked";
export type Severity = "critical" | "warning" | "info";
export interface StoredAlert {
  id: string; parentId: string; callId: string; kind: AlertKind; severity: Severity; title: string; detail: string;
  /** The Prism probability that crossed the threshold. Null when Prism did not answer. */
  probability: number | null;
  excerpt: string; excerptEnglish: string | null; createdAt: string;
  resolution: "reviewed" | "called" | null; resolvedAt: string | null;
  /** On the dashboard only: how many open alerts of this kind this one stands for. */
  count?: number;
}

export interface Bilingual { original: string; english: string | null }
export interface CallRecord {
  id: string; parentId: string; date: string; language: LanguageId; scenarioId: string | null; simulated: boolean;
  startedAt: string; endedAt: string; extraction: CallExtraction; highlights: Bilingual[]; triage: Triage | null;
}
export interface Turn {
  id: number; role: "parent" | "agent"; text: string; english: string | null; triage: Triage | null; telemetry: Telemetry[]; createdAt: string;
}

export interface Dashboard {
  date: string;
  parent: Parent;
  checkedInToday: boolean;
  medicines: { taken: number; total: number; items: DoseItem[] };
  meals: MealItem[];
  mood: { score: number; label: string } | null;
  memory: { score: number; cues: string[] } | null;
  openAlerts: StoredAlert[];
  /** Whether Prism checked the latest call. `unchecked` counts parent turns it did not answer. */
  safety: { turns: number; unchecked: number; reviewed: boolean };
  latestCall: CallRecord | null;
}

export interface TrendDay {
  date: string; taken: number; missed: number;
  /** Percent of reported doses that were taken. Null when nothing was reported. */
  adherence: number | null;
  mood: number | null; memory: number | null;
  /** Doses on the schedule that day, so unreported ones can be shown. */
  scheduled: number;
  /** From the day's last finished call. */
  callId: string | null; label: string | null; summary: string | null; quote: Bilingual | null; meals: MealItem[];
}
export type Direction = "rising" | "steady" | "falling";
export interface Trends {
  days: TrendDay[];
  /** Robust two-week drift. Null when there are too few days to say. */
  direction: { mood: { change: number; label: Direction } | null; memory: { change: number; label: Direction } | null };
}

export interface Memory {
  id: string; callId: string | null; title: string; theme: StoryTheme; era: string; language: LanguageId;
  original: string; translations: Record<string, string>; createdAt: string;
}

export interface CallStart { callId: string; opening: Turn; audio: Speech | null; telemetry: Telemetry[]; warnings: string[] }
export interface TurnResult {
  parent: Turn;
  /** Live scenarios only: the parent's line as Bulbul spoke it before Saaras heard it. */
  parentAudio: Speech | null;
  reply: Turn;
  audio: Speech | null;
  triage: Triage | null;
  /** Alerts raised so far in this call. */
  alerts: StoredAlert[];
  telemetry: Telemetry[];
  warnings: string[];
}
export interface CallEnd {
  /** Null when the call was discarded because the parent never spoke. */
  call: CallRecord | null;
  memory: Memory | null;
  alerts: StoredAlert[];
  telemetry: Telemetry[];
  warnings: string[];
}
export interface PrescriptionResult {
  id: string; scan: PrescriptionScan; telemetry: Telemetry;
  /** True when the name on the paper shares no word with the parent's name. */
  patientMismatch: boolean;
  /** One entry per scanned medicine, in order: the scheduled medicine it would update, or null when it is new. */
  matches: (Medicine | null)[];
  /** One entry per scanned medicine: the last day of its course when that is already over, else null. */
  ended: (string | null)[];
}
/** Sent on GET /api/events (server-sent events, event name "alert") when an alert is raised or gets stronger. */
export interface AlertEvent { id: string; parentId: string; severity: Severity; title: string }
export interface Status {
  mode: SarvamMode;
  /** The probabilities at which an alert is raised, so the panel always draws the real line. */
  thresholds: { emergency: number; missedMedicine: number };
  models: { id: string; product: string; role: string }[];
}
