import { type LanguageId, LANGUAGES } from "@haalchaal/sarvam/languages";

/** How a line ended. "stopped" means the page asked for silence. */
export type Outcome = "spoken" | "stopped" | "no-voice" | "failed";

/** Browsers use the standard code for Odia, "or". Sarvam uses "od". */
export const browserCode = (languageCode: string) => languageCode.replace(/^od-/, "or-");

export function pickVoice<V extends { lang: string }>(voices: readonly V[], languageCode: string): V | undefined {
  const wanted = browserCode(languageCode).slice(0, 2);
  return voices.find((v) => v.lang.toLowerCase().split(/[-_]/)[0] === wanted);
}

/** One utterance per sentence: browsers cut long ones short. A dot inside a number does not end a sentence. */
export const sentences = (text: string): string[] => text.split(/(?<=[।॥])\s*|(?<=[.!?])\s+/).filter((part) => part.trim());

/** Some browsers never say that a sentence has ended. This is well past the slowest voice. */
export const longestWait = (part: string) => 1500 + part.length * 160;

/** How long a line stays up when it can't be heard, so that it can be read. */
export const readingTime = (text: string) => Math.min(9000, 700 + text.length * 55) * 0.6;

const VOICE_NAME = (language: LanguageId) => (language === "hinglish" ? "Hindi" : LANGUAGES[language].label);
export function silentNote(outcome: Outcome, language: LanguageId, what: "call" | "story", demo: boolean): string | null {
  if (outcome !== "no-voice" && outcome !== "failed") return null;
  const why = outcome === "no-voice" ? `Your browser has no ${VOICE_NAME(language)} voice` : `Your browser's ${VOICE_NAME(language)} voice didn't work`;
  return `${why}, so this ${what} is shown without sound.${demo ? " Live Mode speaks with Bulbul." : ""}`;
}
