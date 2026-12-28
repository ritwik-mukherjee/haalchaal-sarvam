import type {
  CallExtraction, FoodTiming, LanguageId, PrescriptionScan, ReplyRisk, SarvamMode, Slot, Speech, StoryTheme, Telemetry, Triage,
} from "@haalchaal/sarvam";

export interface Contact { id: string; name: string; relation: string; phone: string }
export interface Parent {
  id: string; name: string; calledAs: string; relation: string; age: number; city: string;
  childName: string; childCity: string; childTimezone: string;
  language: LanguageId; voice: string;
  /** The parent's own number, so the child can ring them. May be empty. */
  phone: string;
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

export type AlertKind = "emergency" | "missed_medicine" | "low_mood" | "memory" | "check_in" | "scam" | "extra_dose" | "mistreatment" | "unchecked";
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
  /** On the companion's turns only. Null when nothing needed checking. */
  replyCheck?: ReplyCheck | null;
  /** Set when the words are left out because the parent asked to keep a happy surprise. `text` is then empty. */
  kept?: true;
}
/** Prism's check of a reply the conversation model wrote, made before it was spoken. Prepared lines are not checked. */
export interface ReplyCheck {
  /**
   * "passed": Prism answered and found nothing. "replaced": the parent heard a prepared line instead.
   * "unchecked": Prism did not answer, and the reply was spoken as written.
   */
  verdict: "passed" | "replaced" | "unchecked";
  /** Plain sentences for the family. Empty when it passed. */
  reasons: string[];
  /** Null when Prism did not answer, which can also be why a reply was replaced. */
  probabilities: ReplyRisk | null;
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
  /** Up to three things to ask on a real call, from what the parent said. Never a health worry. */
  talkingPoints: TalkingPoint[];
  /** Things the parent asked for, or was told the family would hear about, and nobody has done yet. */
  openAsks: Ask[];
  family: FamilyCalls;
  /** The five newest family messages. */
  messages: FamilyMessage[];
}

export interface TalkingPoint { topic: string; why: string; /** A question to ask, in the parent's language. */ opener: Opener | null }
/** `latin` is the original in English letters, for a child who cannot read the script. Null when there is none. */
export interface Opener extends Bilingual { latin?: string | null }
export interface Ask { id: string; what: string; /** The person asked for, or "" */ who: string; quote: Bilingual; createdAt: string; doneAt: string | null }
/** Real calls between the family and the parent. The number this app exists to raise. */
export interface FamilyCalls {
  lastSpoke: { date: string; who: string; daysAgo: number } | null;
  thisWeek: number; lastWeek: number;
  /** Mean mood on the day of a real call or the day after, against other days. Null under three days in either group. */
  moodEffect: { after: number; otherwise: number; days: number } | null;
}
export interface FamilyMessage {
  id: string; from: string; text: string;
  /** What the companion will say, in the parent's language. Null when there is no translation, so it is read as written. */
  spoken: string | null;
  status: "waiting" | "delivered" | "answered";
  createdAt: string; deliveredAt: string | null; reply: Bilingual | null;
}

/** A call in progress, for a dashboard that is open while the parent talks. GET /api/parents/:id/live */
/** One finished call, opened from an alert or a day. */
export interface CallPage { call: CallRecord; turns: Turn[]; alerts: StoredAlert[] }
export interface LiveCall { call: { id: string; startedAt: string; language: LanguageId; turns: Turn[]; triage: Triage | null } | null }

export interface TrendDay {
  date: string; taken: number; missed: number;
  /** Percent of reported doses that were taken. Null when nothing was reported. */
  adherence: number | null;
  mood: number | null; memory: number | null;
  /** Doses on the schedule that day, so unreported ones can be shown. */
  scheduled: number;
  /** True when the family and the parent really spoke that day. */
  familyCall: boolean;
  /** From the day's last finished call. */
  callId: string | null; label: string | null; summary: string | null; quote: Bilingual | null; meals: MealItem[];
}
/** Everything the page for the doctor is written from. GET /api/parents/:id/doctor */
export interface DoctorData {
  from: string; to: string;
  medicines: Medicine[];
  /** Every dose spoken about in that time, oldest first. */
  doses: { medicineId: string; date: string; slot: Slot; status: "taken" | "missed" }[];
  /** Finished calls in that time, newest first. */
  calls: CallRecord[];
  alerts: StoredAlert[];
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
  /** Turns that hold the parent's own recorded voice telling this story, in order. GET /api/turns/:id/audio */
  voiceTurnIds: number[];
}

export interface CallStart {
  callId: string; opening: Turn; audio: Speech | null;
  /** The family message read out in the opening, if one was waiting. */
  message: FamilyMessage | null;
  telemetry: Telemetry[]; warnings: string[] }
export interface TurnResult {
  parent: Turn;
  /** Live scenarios only: the parent's line as Bulbul spoke it before Saaras heard it. */
  parentAudio: Speech | null;
  reply: Turn;
  audio: Speech | null;
  triage: Triage | null;
  /** The same as `reply.replyCheck`. */
  replyCheck: ReplyCheck | null;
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
/** A check-in on the parent's own phone. GET /api/parents/:id/phone */
export interface PhoneState {
  /** False until a phone line is set up. `why` then says what is missing. */
  ready: boolean; why: string | null;
  stage: "idle" | "ringing" | "talking" | "writing" | "done" | "unanswered" | "failed";
  /** The number of the last call, which is not the parent's own when somebody asked for one. */
  to: string | null;
  /** The finished call, to read. Null when nobody spoke. */
  callId: string | null;
  /** What went wrong, in plain words. */
  note: string | null;
}
/** Somebody who asked to be rung. The family decides whether to. */
export interface CallbackRequest { id: string; name: string; phone: string; askedAt: string }
/** What the open line of a browser call says beside its sound. "sound" comes right before the samples it describes. */
export type TalkMessage =
  | { type: "line"; text: string }
  | { type: "sound"; sampleRate: number; /** Set on the last piece of a line. The page answers "played" once it has been heard. */ name: string | null }
  | { type: "thinking" } | { type: "clear" } | { type: "alerts"; alerts: StoredAlert[] } | { type: "ended" } | { type: "failed" };
export interface Status {
  mode: SarvamMode;
  /** Whether a browser call can use the open line, where both sides can talk at once. */
  talk: boolean;
  /** The probabilities at which an alert is raised, so the panel always draws the real line. */
  thresholds: { emergency: number; missedMedicine: number; scam: number; extraDose: number; mistreatment: number; replyBlocked: number };
  models: { id: string; product: string; role: string }[];
}
