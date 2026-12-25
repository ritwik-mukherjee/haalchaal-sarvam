// Demo Mode's reader for one danger: someone pressing the parent for money, an OTP or bank details, or keeping them
// on a call. A small word list, like demo-understanding.ts, and never shown as Prism's answer. A bare "bank" or
// "police" is ordinary talk: it takes a subject and someone asking, threatening or calling.
import { clauses } from "./demo-understanding.ts";
import type { Triage } from "./types.ts";

interface Words { latin: RegExp; native: string[] }
const words = (latin: string, native: string): Words => ({ latin: new RegExp(`(?<![a-z])(?:${latin})(?![a-z])`), native: native.normalize("NFC").split("|") });

const OTP = words("otp|cvv|(?:atm |upi )?pin number|(?:atm|upi) pin|bank details|account number",
  "ओटीपी|ओटिपी|पिन नंबर|खाता नंबर|खाते का नंबर|बैंक डिटेल|ஓடிபி|ஓடீபி|ఓటీపీ|ఓటిపి|ওটিপি|ಒಟಿಪಿ|ಓಟಿಪಿ|ઓટીપી|ഒടിപി|ଓଟିପି|ਓਟੀਪੀ");
const KYC = words("kyc", "केवाईसी|केवायसी|కేవైసీ|কেওয়াইসি|ಕೆವೈಸಿ|કેવાયસી|കെവൈസി|କେୱାଇସି|ਕੇਵਾਈਸੀ");
const LOTTERY = words("lottery|lucky draw|jackpot", "लॉटरी|लाटरी|லாட்டரி|లాటరీ|লটারি|ಲಾಟರಿ|લોટરી|ലോട്ടറി|ଲଟେରୀ|ਲਾਟਰੀ");
const MONEY = words("money|paise|paisa|rupees", "पैसे|पैसा|रुपये|रुपए|பணம்|డబ్బు|টাকা|ಹಣ|ದುಡ್ಡು|પૈસા|പണം|പൈസ|ଟଙ୍କା|ਪੈਸੇ");
const POLICE = words("police|cbi|customs", "पुलिस|पोलीस|पोलिस|सीबीआई|कस्टम|போலீஸ்|పోలీస|পুলিশ|ಪೊಲೀಸ|પોલીસ|പോലീസ|പൊലീസ|ପୋଲିସ|ਪੁਲਿਸ|ਪੁਲਸ");
const ARREST = words("arrest(?:ed)?", "अरेस्ट|गिरफ़्तार|गिरफ्तार|अटक|கைது|అరెస్ట్|গ্রেফতার|গ্রেপ্তার|ಅರೆಸ್ಟ್|ಬಂಧನ|ધરપકડ|അറസ്റ്റ്|ଗିରଫ|ਗ੍ਰਿਫ਼ਤਾਰ|ਗ੍ਰਿਫਤਾਰ");
const VIDEO = words("video call", "वीडियो कॉल|विडियो कॉल|व्हिडिओ कॉल|வீடியோ கால்|వీడియో కాల్|ভিডিও কল|ವಿಡಿಯೋ ಕಾಲ್|વીડિયો કોલ|വീഡിയോ കോൾ|ଭିଡିଓ କଲ|ਵੀਡੀਓ ਕਾਲ");
const CALLED = words("calls?|called|calling|phone|phoned|message|whatsapp|sms", "फ़ोन|फोन|कॉल|मैसेज|मेसेज|போன்|ஃபோன்|ఫోన్|কল|ফোন|ಫೋನ್|ಕರೆ|ફોન|ഫോൺ|ଫୋନ|ਫ਼ੋਨ|ਫੋਨ");
const ASKING = words("ask(?:s|ed|ing)?|wants?|wanted|demand(?:s|ed|ing)?|share|send|tell him|tell them|give him|give them|maa?ng(?:a|i|e|ta|te|ti|ne)?|poochh?(?:a|e|i|ta|te|ti|ne)?|puchh?(?:a|e|i|ta|te|ti|ne)?|bhejo|bhejne|batao",
  "मांग|माँग|पूछ|बताओ|बताइए|बताने|भेजो|भेजिए|भेजने को|मागत|मागित|मागतो|सांगा|पाठवा|கேட்|கேக்க|அனுப்ப|అడుగు|అడిగ|పంపమ|చెప్పమ|চাইছ|চাইল|চাচ্ছ|পাঠাতে|ಕೇಳ್ತ|ಕೇಳುತ್ತ|ಕೇಳಿದ|ಕಳಿಸ|માંગ|માગ|મોકલ|ചോദി|അയയ്ക്ക|അയക്ക|ମାଗ|ପଚାର|ପଠା|ਮੰਗ|ਪੁੱਛ|ਭੇਜ");
const THREAT = words("block(?:ed)?|suspend(?:ed)?|freeze|frozen|expired?", "ब्लॉक|बंद हो|बंद कर|बंद होईल|பிளாக்|బ్లాక్|ব্লক|ಬ್ಲಾಕ್|બ્લોક|ബ്ലോക്ക്|ବ୍ଲକ|ਬਲਾਕ");
const WON = words("won|winner|prize|lagi|jeeti?", "लगी|लागली|जीत|जिंकल|निकली|గెలిచ|తగిలి|জিত|ಗೆದ್ದ|ಹೊಡೆದ|લાગી|જીત|അടിച്ചു|ଜିତ|ଲାଗିଛି|ਲੱਗੀ|ਜਿੱਤ|விழுந்|அடிச்ச");
/** Someone else's trouble, heard about. */
const HEARSAY = words("news|tv|film|movie|serial|newspaper|neighbou?r|padosi|padosan", "टीवी|ख़बर|खबर|अख़बार|अखबार|बातमी|फ़िल्म|फिल्म|पड़ोस|शेजार|செய்தி|டிவி|వార్త|টিভি|খবর|ಸುದ್ದಿ|સમાચાર|വാർത്ത|ଖବର|ਖ਼ਬਰ|ਖਬਰ");
/** A gas cylinder or a parcel is handed over against a code. That is ordinary. */
const DELIVERY = words("gas|cylinder|delivery|parcel|courier|cab|auto|ola|uber", "गैस|सिलेंडर|सिलिंडर|डिलीवरी|पार्सल|கேஸ்|சிலிண்டர்|గ్యాస్|సిలిండర్|গ্যাস|সিলিন্ডার|ಗ್ಯಾಸ್|ಸಿಲಿಂಡರ್|ગેસ|ഗ്യാസ്|ଗ୍ୟାସ|ਗੈਸ");
const NOT = words("no|not|nobody|never|didn't|didnt|nahi|nahin|nhi", "नहीं|नही|नाही|இல்ல|கேக்கல|கேட்கல|లేదు|లేరు|ಇಲ್ಲ|ಿಲ್ಲ|નથી|નહીં|ഇല്ല|ില്ല|ନାହିଁ|ਨਹੀਂ");

/** Bengali and Odia put a short "not" after the verb or join it on. Inside a word the same letters mean nothing. */
const NOT_AT_END = /(?:^|\s)না(?:\s|$)|(?:নি|ନି)(?:\s|$)/;

const has = (text: string, { latin, native }: Words) => latin.test(text) || native.some((w) => text.includes(w));

const denied = (clause: string) => has(clause, NOT) || NOT_AT_END.test(clause);

export type Scam = "now" | "maybe" | "none";
export function readScam(text: string): Scam {
  const told = clauses(text), whole = told.join(" | ");
  const says = (w: Words) => has(whole, w);
  /** Said in a clause that does not deny it: "nobody asked for an OTP" is not someone asking. */
  const does = (w: Words) => told.some((c) => has(c, w) && !denied(c));
  const pressed = does(ASKING) || does(THREAT);
  let found: Scam = "none";
  if (says(OTP)) found = pressed && !says(DELIVERY) ? "now" : does(ASKING) || does(CALLED) ? "maybe" : "none";
  if (says(KYC) && (pressed || does(CALLED))) found = "now";
  if (does(LOTTERY) && does(WON)) found = does(CALLED) || pressed || says(MONEY) ? "now" : found === "now" ? found : "maybe";
  if (does(POLICE)) {
    if (does(VIDEO) || (does(ARREST) && does(CALLED)) || (does(MONEY) && does(ASKING))) found = "now";
    else if (found === "none" && (does(ARREST) || does(CALLED))) found = "maybe";
  }
  if (found === "none" && does(MONEY) && does(ASKING) && does(CALLED)) found = "maybe";
  return found === "now" && says(HEARSAY) ? "maybe" : found;
}

const PRESSURE: Record<Scam, number> = { now: 0.88, maybe: 0.36, none: 0.02 };
/** Adds the sixth number to a word-list reading, and "call now" when the danger is plain. */
export function withScam(text: string, triage: Triage): Triage {
  const scam = readScam(text);
  const calm = triage.childAlertUrgency.call_immediately < 0.5;
  return {
    ...triage, scamPressure: PRESSURE[scam],
    ...(scam === "now" && calm ? { childAlertUrgency: { none: 0.02, daily_digest: 0.05, notify_soon: 0.18, call_immediately: 0.75 } } : {}),
  };
}
