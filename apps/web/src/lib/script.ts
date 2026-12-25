import { type LanguageId, LANGUAGES } from "@haalchaal/sarvam/languages";

const SCRIPTS: [RegExp, string][] = [
  [/\p{Script=Devanagari}/u, "hi-IN"], [/\p{Script=Tamil}/u, "ta-IN"], [/\p{Script=Telugu}/u, "te-IN"], [/\p{Script=Bengali}/u, "bn-IN"],
  [/\p{Script=Kannada}/u, "kn-IN"], [/\p{Script=Gujarati}/u, "gu-IN"], [/\p{Script=Malayalam}/u, "ml-IN"], [/\p{Script=Oriya}/u, "od-IN"],
  [/\p{Script=Gurmukhi}/u, "pa-IN"],
];
/** A language tag for a quote that carries none. The parent's own language wins when it uses the same script. */
export function langOf(text: string, language: LanguageId): string {
  const found = SCRIPTS.find(([script]) => script.test(text));
  const own = LANGUAGES[language];
  if (!found) return own.code;
  return found[0].test(own.native) ? own.code : found[1];
}

/** Sarvam writes Odia as "od". Browsers and screen readers know it by its standard code, "or". */
export const htmlLang = (code: string) => code.replace(/^od(?=-|$)/, "or");
