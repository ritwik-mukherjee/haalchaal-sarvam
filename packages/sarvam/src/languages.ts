import type { SarvamAI } from "sarvamai";

export type LanguageId =
  | "hindi" | "hinglish" | "marathi" | "tamil" | "telugu" | "bengali"
  | "kannada" | "gujarati" | "malayalam" | "odia" | "punjabi";

type Speaker = SarvamAI.TextToSpeechSpeaker;

export interface Voice {
  id: Speaker;
  name: string;
  style: string;
  /** So the companion uses matching verb forms for itself. Missing where the name does not tell. */
  gender?: "female" | "male";
}
export interface Language {
  id: LanguageId;
  label: string;
  native: string;
  /** BCP-47 code accepted by Saaras, Bulbul and Mayura. */
  code: "hi-IN" | "mr-IN" | "ta-IN" | "te-IN" | "bn-IN" | "kn-IN" | "gu-IN" | "ml-IN" | "od-IN" | "pa-IN";
  /** The first voice is the default. */
  voices: [Voice, ...Voice[]];
}

const FEMALE = new Set(["Shalini", "Ishita", "Roopa", "Suman", "Rupali", "Kavitha", "Pooja", "Chaitra"]);
const MALE = new Set(["Shubh", "Kabir", "Nilesh", "Gokul", "Vijay", "Arnab", "Chetan", "Bhavik", "Anand"]);
const v = (id: Speaker, name: string, style: string): Voice => ({ id, name, style, ...(FEMALE.has(name) ? { gender: "female" as const } : MALE.has(name) ? { gender: "male" as const } : {}) });

// Persona IDs are typed against the SDK's TextToSpeechSpeaker enum, so a voice
// that Sarvam renames fails the typecheck when the SDK is upgraded.
export const LANGUAGES: Record<LanguageId, Language> = {
  hinglish: {
    id: "hinglish", label: "Hinglish", native: "हिंदी + English", code: "hi-IN",
    voices: [
      v("shalini_enhi_companion", "Shalini", "Companion"),
      v("ishita_enhi_companion", "Ishita", "Companion"),
      v("shubh_enhi_companion", "Shubh", "Companion"),
    ],
  },
  hindi: {
    id: "hindi", label: "Hindi", native: "हिन्दी", code: "hi-IN",
    voices: [
      v("roopa_hi_companion", "Roopa", "Companion"),
      v("suman_hi_companion", "Suman", "Companion"),
      v("kabir_hi_conversational", "Kabir", "Conversational"),
    ],
  },
  marathi: {
    id: "marathi", label: "Marathi", native: "मराठी", code: "mr-IN",
    voices: [
      v("ishita_mr_conversational", "Ishita", "Conversational"),
      v("nilesh_mr_conversation", "Nilesh", "Conversational"),
      v("rupali_mr_stories", "Rupali", "Storyteller"),
    ],
  },
  tamil: {
    id: "tamil", label: "Tamil", native: "தமிழ்", code: "ta-IN",
    voices: [v("gokul_ta_narration", "Gokul", "Narration"), v("vijay_ta_narration", "Vijay", "Narration")],
  },
  telugu: {
    id: "telugu", label: "Telugu", native: "తెలుగు", code: "te-IN",
    voices: [v("kavitha_te_conversation", "Kavitha", "Conversational"), v("pooja_te_conversation", "Pooja", "Conversational")],
  },
  bengali: {
    id: "bengali", label: "Bengali", native: "বাংলা", code: "bn-IN",
    voices: [v("roopa_bn_conversational", "Roopa", "Conversational"), v("arnab_bn_conversation", "Arnab", "Conversational")],
  },
  kannada: {
    id: "kannada", label: "Kannada", native: "ಕನ್ನಡ", code: "kn-IN",
    voices: [v("chaitra_kn_conversation", "Chaitra", "Conversational"), v("chetan_kn_conversation", "Chetan", "Conversational")],
  },
  gujarati: {
    id: "gujarati", label: "Gujarati", native: "ગુજરાતી", code: "gu-IN",
    voices: [v("pooja_gu_conversational", "Pooja", "Conversational"), v("bhavik_gu_conversation", "Bhavik", "Conversational")],
  },
  punjabi: {
    id: "punjabi", label: "Punjabi", native: "ਪੰਜਾਬੀ", code: "pa-IN",
    voices: [v("anand_pa_conversation", "Anand", "Conversational"), v("harpreet_pa_narration", "Harpreet", "Narration")],
  },
  // Bulbul v4 Flash has no dedicated Malayalam or Odia personas. Any persona
  // speaks them when language_code is set, so the Hindi companion voices are used.
  malayalam: {
    id: "malayalam", label: "Malayalam", native: "മലയാളം", code: "ml-IN",
    voices: [v("roopa_hi_companion", "Roopa", "Companion"), v("kabir_hi_conversational", "Kabir", "Conversational")],
  },
  odia: {
    id: "odia", label: "Odia", native: "ଓଡ଼ିଆ", code: "od-IN",
    voices: [v("roopa_hi_companion", "Roopa", "Companion"), v("kabir_hi_conversational", "Kabir", "Conversational")],
  },
};

export const LANGUAGE_IDS = Object.keys(LANGUAGES) as [LanguageId, ...LanguageId[]];

/** Returns the requested voice when it can speak the language, else the default. */
export function resolveVoice(language: LanguageId, speaker?: string): Voice {
  const { voices } = LANGUAGES[language];
  return voices.find((voice) => voice.id === speaker) ?? voices[0];
}

/** Languages mayura:v1 supports. Anything else goes to sarvam-translate:v1. */
export const MAYURA_CODES: ReadonlySet<string> = new Set([
  "en-IN", "hi-IN", "bn-IN", "gu-IN", "kn-IN", "ml-IN", "mr-IN", "od-IN", "pa-IN", "ta-IN", "te-IN",
]);

export const TRANSLATE_TARGETS: { code: string; label: string }[] = [
  ["en-IN", "English"], ["hi-IN", "Hindi"], ["bn-IN", "Bengali"], ["gu-IN", "Gujarati"],
  ["kn-IN", "Kannada"], ["ml-IN", "Malayalam"], ["mr-IN", "Marathi"], ["od-IN", "Odia"],
  ["pa-IN", "Punjabi"], ["ta-IN", "Tamil"], ["te-IN", "Telugu"], ["as-IN", "Assamese"],
  ["brx-IN", "Bodo"], ["doi-IN", "Dogri"], ["kok-IN", "Konkani"], ["ks-IN", "Kashmiri"],
  ["mai-IN", "Maithili"], ["mni-IN", "Manipuri"], ["ne-IN", "Nepali"], ["sa-IN", "Sanskrit"],
  ["sat-IN", "Santali"], ["sd-IN", "Sindhi"], ["ur-IN", "Urdu"],
].map(([code, label]) => ({ code: code!, label: label! }));
