import { type LanguageId, LANGUAGES } from "@haalchaal/sarvam/languages";

/** How a line ended. "borrowed": spoken, but by another language's voice. "stopped": the page asked for silence. */
export type Outcome = "spoken" | "borrowed" | "stopped" | "no-voice" | "failed";
export type Speaker = "companion" | "parent";
/** Whether the line could be heard. If not, it stays up long enough to be read. */
export const wasSilent = (outcome: Outcome) => outcome === "no-voice" || outcome === "failed";

/** Browsers use the standard code for Odia, "or". Sarvam uses "od". */
export const browserCode = (languageCode: string) => languageCode.replace(/^od-/, "or-");

const prefix = (lang: string) => lang.toLowerCase().split(/[-_]/)[0]!;
/** Languages another one's voice can read aloud, because they share a script. */
const STAND_IN: Record<string, string> = { mr: "hi" };

/** Two people are talking, so the parent takes the last voice the browser has for the language and the companion the first. */
export function pickVoice<V extends { lang: string }>(voices: readonly V[], languageCode: string, who: Speaker = "companion"): { voice: V; borrowed: boolean } | undefined {
  const wanted = prefix(browserCode(languageCode));
  const own = voices.filter((v) => prefix(v.lang) === wanted);
  const usable = own.length ? own : voices.filter((v) => prefix(v.lang) === STAND_IN[wanted]);
  const voice = who === "parent" ? usable.at(-1) : usable[0];
  return voice && { voice, borrowed: !own.length };
}
/** Often there is only one voice, so pace and pitch tell the two apart: she is older and slower. */
export const MANNER = { companion: { rate: 0.98, pitch: 1.18 }, parent: { rate: 0.84, pitch: 0.72 } } as const;

/** One utterance per sentence: browsers cut long ones short. A dot inside a number does not end a sentence. */
export const sentences = (text: string): string[] => text.split(/(?<=[।॥])\s*|(?<=[.!?])\s+/).filter((part) => part.trim());

/** Some browsers never say that a sentence has ended. This is well past the slowest voice. */
export const longestWait = (part: string) => 1500 + part.length * 160;

/** How long a line stays up when it can't be heard, at an unhurried reading speed. */
export const readingTime = (text: string) => Math.min(25_000, 1200 + text.length * 60);

/**
 * Tells a voice from the room it is in. The floor is what the room sounds like: measured first, then followed, quickly
 * down and slowly up. A noisy hall raises the bar, so a turn still ends there, and a quiet room lowers it for a soft voice.
 */
export function voiceGate() {
  let floor: number | null = null;
  return (level: number, ms: number): boolean => {
    if (ms < 100) return false; // the meter is still settling
    if (floor === null || ms < 300) { floor = Math.min(floor ?? level, level); return false; }
    const speaking = level > Math.max(0.035, floor * 1.7 + 0.02);
    floor += (level - floor) * (level < floor ? 0.5 : 0.01);
    return speaking;
  };
}

const VOICE_NAME = (language: LanguageId) => (language === "hinglish" ? "Hindi" : LANGUAGES[language].label);
export function silentNote(outcome: Outcome, language: LanguageId, what: "call" | "story" | "line", demo: boolean): string | null {
  if (what === "call" && outcome !== "spoken" && outcome !== "stopped") {
    const name = VOICE_NAME(language);
    return outcome === "borrowed" ? `No ${name} voice in this browser, so its Hindi voice is reading.`
      : outcome === "no-voice" ? `No ${name} voice in this browser, so there is no sound.` : `This browser's ${name} voice isn't working, so there is no sound.`;
  }
  if (outcome === "borrowed") return `No ${VOICE_NAME(language)} voice in this browser, so its Hindi voice is reading.${demo ? " Live Mode speaks with Bulbul." : ""}`;
  if (!wasSilent(outcome)) return null;
  const why = outcome === "no-voice" ? `Your browser has no ${VOICE_NAME(language)} voice` : `Your browser's ${VOICE_NAME(language)} voice didn't work`;
  return `${why}, so this ${what} is shown without sound.${demo ? " Live Mode speaks with Bulbul." : ""}`;
}
