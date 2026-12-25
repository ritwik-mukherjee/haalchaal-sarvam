// Demo Mode has no model behind it. For unscripted lines it uses this small word list, read clause by
// clause so that "I am not dizzy" is not dizziness and a story about the past is not an emergency.
// Live Mode never shows any of it; the server uses it only as a labelled safety net when Prism is down.
import type { Intent } from "./replies.ts";
import type { Facts } from "./scenarios.ts";
import { OPENS } from "./prism.ts";
import type { Slot, Triage } from "./types.ts";

export interface KnownMedicine { name: string; slots: Slot[]; purpose?: string; critical?: boolean }
export interface DemoContext { medicines?: KnownMedicine[]; /** Hour in India, 0 to 23. */ hour?: number }

const CUES = {
  // A "not" in the same clause cancels these.
  chest: ["chest pain", "chest", "seene mein", "seene me", "सीने", "छाती", "छातीत", "நெஞ்சு", "ఛాతీ", "గుండె", "বুকে", "ಎದೆ", "છાતી", "നെഞ്ച", "ଛାତି", "ਛਾਤੀ"],
  faint: ["fainted", "unconscious", "blackout", "behosh", "बेहोश", "शुद्ध हरप", "மயங்கி", "స్పృహ", "অজ্ঞান", "ಪ್ರಜ್ಞೆ ತಪ್ಪ", "બેભાન", "ബോധം", "ଅଚେତ", "ਬੇਹੋਸ਼"],
  fall: ["i fell", "fell down", "had a fall", "slipped", "gir gayi", "gir gaya", "gir gai", "gir padi", "fisal", "phisal", "गिर गई", "गिर गया", "गिर पड़", "फिसल", "पडले", "पडलो", "पडली", "घसरल", "விழுந்து", "விழுந்த", "வழுக்கி", "పడిపోయా", "పడ్డా", "జారి పడ", "পড়ে গে", "পড়ে গি", "ಬಿದ್ದೆ", "ಬಿದ್ದು", "પડી ગ", "લપસી", "വീണു", "വീണ്", "ପଡ଼ିଗଲି", "ପଡ଼ି ଗଲି", "ଖସି ପଡ଼", "ਡਿੱਗ", "ਡਿਗ"],
  // In these the "not" is the symptom itself ("साँस नहीं आ रही", "उठ नहीं पा रही"), so it does not cancel.
  breath: ["can't breathe", "cannot breathe", "breathless", "breathing", "saans", "साँस", "सांस", "दम घुट", "दम लाग", "धाप", "श्वास", "மூச்சு", "ఊపిరి", "ఆయాసం", "শ্বাস", "ಉಸಿರ", "શ્વાસ", "ശ്വാസ", "ନିଶ୍ୱାସ", "ਸਾਹ"],
  stroke: ["slurred", "numb", "can't get up", "cannot get up", "can't speak", "सुन्न", "उठ नहीं पा", "बोल नहीं पा", "बोलने में दिक्कत", "दिखाई नहीं", "मुँह टेढ़ा", "उठता येत नाही", "எழுந்திருக்க முடியல", "లేవలేక", "উঠতে পারছি না", "ಏಳೋಕೆ ಆಗ್ತಿಲ್ಲ", "ઊભા નથી થવાતું", "എഴുന്നേൽക്കാൻ പറ്റുന്നില്ല", "ଉଠି ପାରୁନି", "ਉੱਠ ਨਹੀਂ"],
  dizzy: ["dizzy", "giddy", "chakkar", "sir ghoom", "चक्कर", "सिर घूम", "भोवळ", "गरगर", "தலை சுற்ற", "தலைசுற்ற", "தலை சுத்த", "தலைசுத்த", "மயக்கம்", "తల తిరు", "కళ్ళు తిరు", "కళ్లు తిరు", "মাথা ঘুর", "ತಲೆ ಸುತ್ತ", "ತಲೆ ತಿರುಗ", "તમ્મર", "ચક્કર", "തലകറ", "തല കറ", "തലചുറ്റ", "ମୁଣ୍ଡ ବୁଲ", "ਚੱਕਰ"],
  trouble: ["trouble", "problem", "difficulty", "takleef", "dikkat", "तकलीफ़", "तकलीफ", "दिक्कत", "परेशानी", "त्रास", "கஷ்ட", "ఇబ్బంది", "কষ্ট", "ತೊಂದರೆ", "તકલીફ", "ബുദ്ധിമുട്ട", "କଷ୍ଟ", "ਤਕਲੀਫ਼"],

  medicine: ["tablet", "medicine", "pill", "dawa", "dawai", "goli", "bp ki", "दवा", "गोली", "गोळी", "गोळ्या", "औषध", "மாத்திரை", "மருந்து", "మాత్ర", "మందు", "ওষুধ", "ಮಾತ್ರೆ", "ಔಷಧ", "દવા", "ગોળી", "മരുന്ന്", "ഗുളിക", "ଔଷଧ", "ਦਵਾਈ", "ਗੋਲੀ"],
  forgot: ["forgot", "forgotten", "missed", "bhool", "bhul", "भूल", "विसर", "மறந்", "மறக்", "మర్చిపో", "మరిచి", "ভুলে", "ಮರೆತ", "ભૂલ", "മറന്ന", "ଭୁଲି", "ਭੁੱਲ"],
  unsure: ["don't remember", "can't remember", "not sure", "yaad nahi", "याद नहीं", "आठवत नाही", "நினைவில்லை", "ஞாபகம் இல்லை", "గుర్తు లేదు", "মনে নেই", "মনে পড়ছে না", "ನೆನಪಿಲ್ಲ", "યાદ નથી", "ഓർമ്മയില്ല", "ମନେ ନାହିଁ", "ਯਾਦ ਨਹੀਂ"],
  notYet: ["not yet", "abhi nahi", "abhi tak nahi", "later", "baad mein", "अभी नहीं", "अभी तक नहीं", "बाद में", "अजून", "नंतर", "இன்னும்", "அப்புறம்", "ఇంకా", "তখনও", "এখনও", "পরে", "ಇನ್ನೂ", "હજી", "ഇതുവരെ", "ଏଯାଏଁ", "ਅਜੇ"],

  hopeless: ["don't want to live", "want to die", "no point in living", "hopeless", "a burden", "jeene ka mann nahi", "jeene ka man nahi", "mar jaun", "bojh", "जीने का मन नहीं", "जीना नहीं चाह", "मर जाऊँ", "मर जाऊं", "भगवान उठा ले", "उठा ले भगवान", "बोझ", "जगावंसं वाटत नाही", "जगायचं नाही", "मरावंसं", "ओझं", "வாழ பிடிக்கல", "வாழவே வேண்டாம்", "சாகணும்", "బతకాలని లేదు", "చచ్చిపో", "বাঁচতে ইচ্ছে করে না", "মরে যাই", "মরে গেলে", "ಬದುಕೋದು ಬೇಡ", "ಸಾಯಬೇಕು", "જીવવું નથી", "મરી જા", "ജീവിക്കാൻ തോന്നുന്നില്ല", "മരിച്ചാൽ മതി", "ବଞ୍ଚିବାକୁ ଇଚ୍ଛା ନାହିଁ", "ମରିଯିବି", "ਜੀਣ ਦਾ ਮਨ ਨਹੀਂ", "ਮਰ ਜਾਵਾਂ"],
  low: ["lonely", "alone", "sad", "crying", "akela", "akeli", "अकेल", "उदास", "एकट", "தனிமை", "தனியா", "ఒంటరి", "একা", "ಒಂಟಿ", "એકલ", "ഒറ്റയ്ക്ക", "ഏകാന്ത", "ଏକା", "ਇਕੱਲ"],
  pain: ["pain", "ache", "hurts", "dard", "दर्द", "दुख रह", "दुखत", "वेदना", "வலி", "నొప్పి", "ব্যথা", "ನೋವು", "દુખ", "വേദന", "ଯନ୍ତ୍ରଣା", "ਦਰਦ", "ਪੀੜ"],
  sleep: ["sleep", "slept", "neend", "नींद", "झोप", "தூக்க", "నిద్ర", "ঘুম", "ನಿದ್ದೆ", "ઊંઘ", "ഉറക്ക", "ନିଦ", "ਨੀਂਦ"],
  story: ["childhood", "when i was", "those days", "bachpan", "बचपन", "लहानपणी", "ज़माने", "சின்ன வயசு", "சிறு வயதில்", "చిన్నప్పుడు", "ছোটবেলা", "ಚಿಕ್ಕವ", "નાનપણ", "കുട്ടിക്കാല", "ପିଲାଦିନ", "ਬਚਪਨ"],
  meal: ["breakfast", "lunch", "dinner", "i ate", "eaten", "khana", "khaya", "nashta", "खाना", "खाया", "नाश्ता", "जेव", "சாப்பி", "తిన్నా", "భోజనం", "খেয়েছি", "ভাত", "ಊಟ", "ತಿಂದೆ", "જમ્ય", "જમી", "જમવ", "ഭക്ഷണം", "ഊണ്", "ଖାଇଲି", "ଭାତ", "ਰੋਟੀ"],
  bye: ["bye", "good night", "phir baat", "rakhti hoon", "rakhta hoon", "फिर बात", "रखती हूँ", "रखता हूँ", "ठेवते", "ठेवतो", "நாளைக்கு பேச", "రేపు మాట్లాడ", "কাল কথা", "ನಾಳೆ ಮಾತ", "કાલે વાત", "നാളെ സംസാരി", "କାଲି କଥା", "ਕੱਲ੍ਹ ਗੱਲ"],

  /** Another day. "था / थी" is not here: "सुबह गोली ली थी" is still about today. */
  otherDay: ["yesterday", "day before", "last night", "kal", "parson", "कल", "परसों", "पिछले", "काल", "परवा", "நேத்து", "நேற்று", "నిన్న", "গতকাল", "ನಿನ್ನೆ", "ગઈકાલ", "ഇന്നലെ", "ଗତକାଲି"],
  // Hedges: the symptom is real language, but probably not "this person, right now".
  earlier: ["yesterday", "last year", "last week", "years ago", "used to", "kal", "parson", "tha", "thi", "कल", "परसों", "पिछले", "पहले", "था", "थी", "थे", "काल", "परवा", "நேத்து", "நேற்று", "முன்னாடி", "నిన్న", "అప్పుడు", "গতকাল", "ছিল", "ছিলাম", "ನಿನ್ನೆ", "ગઈકાલ", "હતો", "હતી", "ഇന്നലെ", "ଗତକାଲି", "ଥିଲା", "ଥିଲି", "ਸੀ"],
  someoneElse: ["she", "he", "her", "his", "neighbour", "neighbor", "sister", "brother", "husband", "kaku", "aunty", "uncle", "padosi", "उसको", "उसे", "उनको", "उन्हें", "उनके", "उसके", "पड़ोसी", "पड़ोसन", "बहन", "भाई", "काकू", "मौसी", "सहेली", "त्यांना", "तिला", "அவங்களுக்கு", "వాళ్ళకి", "ওর", "ওনার", "ಅವರಿಗೆ", "એમને", "അവർക്ക്", "ତାଙ୍କୁ", "ਉਹਨਾਂ"],
  figure: ["price", "prices", "bill", "serial", "film", "movie", "tv", "news", "sunkar", "dekhkar", "सुनकर", "देखकर", "दाम", "भाव", "बिल", "टीवी", "फ़िल्म", "हँसते", "ऐकून", "बघून", "கேட்டு", "பார்த்து", "విని", "চেয়ে", "শুনে", "ಕೇಳಿ", "સાંભળીને", "കേട്ട്", "ଶୁଣି", "ਸੁਣ ਕੇ"],
} as const;
type Cue = keyof typeof CUES;

const NOT_WORDS = new Set(["no", "not", "never", "dont", "don't", "didnt", "didn't", "isnt", "isn't", "without", "nahi", "nahin", "nai", "nhi", "mat", "na", "नहीं", "नही", "ना", "न", "मत", "नको", "இல்லை", "இல்ல", "இல்லே", "கிடையாது", "కాదు", "না", "নেই", "নয়", "ಅಲ್ಲ", "ના", "ન", "അല്ല", "ନୁହେଁ", "ਨਾ", "ਨੀ"]);
const NOT_INSIDE = ["नाही", "లేదు", "లేవు", "ಇಲ್ಲ", "ಿಲ್ಲ", "નથી", "નહીં", "નહિ", "ഇല്ല", "ില്ല", "ନାହିଁ", "ନାହି", "ਨਹੀਂ", "ਨਹੀ", "n't", "சுத்தல", "வலிக்கல", "போடல", "சாப்பிடல", "எடுக்கல"];
/** Odia and Bengali join "not" to the verb as -ନି / -নি. These everyday words only look like that. */
const NOT_ENDING = ["ନି", "নি"];
const NOT_ENDING_EXCEPT = new Set(["আপনি", "তিনি", "যিনি", "ইনি", "উনি", "পানি", "রানি", "কাহিনি"]);

const PURPOSES: { said: string[]; purpose: RegExp }[] = [
  { said: ["bp", "b.p", "बीपी", "blood pressure", "pressure", "प्रेशर", "ब्लड प्रेशर", "రక్తపోటు", "ரத்த அழுத்த", "প্রেশার"], purpose: /pressure|\bbp\b|hypertens/i },
  { said: ["sugar", "शुगर", "diabet", "मधुमेह", "डायबिटीज़", "சர்க்கரை", "షుగర్", "সুগার", "ಸಕ್ಕರೆ", "ડાયાબિટીસ", "ഷുഗർ"], purpose: /diabet|sugar/i },
  { said: ["calcium", "कैल्शियम", "कॅल्शियम"], purpose: /calcium|bone/i },
  { said: ["cholesterol", "कोलेस्ट्रॉल"], purpose: /cholesterol|lipid/i },
  { said: ["heart", "दिल की", "हार्ट"], purpose: /heart/i },
  { said: ["thyroid", "थायराइड"], purpose: /thyroid/i },
  { said: ["acidity", "gas ki", "गैस की", "एसिडिटी"], purpose: /acid|stomach|gas/i },
  { said: ["memory", "याददाश्त"], purpose: /memory/i },
];
const SLOT_WORDS: Record<Slot, string[]> = {
  morning: ["morning", "subah", "सुबह", "सकाळ", "காலை", "ఉదయ", "সকাল", "ಬೆಳಿಗ್ಗೆ", "સવાર", "രാവിലെ", "ସକାଳ", "ਸਵੇਰ"],
  afternoon: ["afternoon", "dopahar", "दोपहर", "दुपार", "மதிய", "మధ్యాహ్న", "দুপুর", "ಮಧ್ಯಾಹ್ನ", "બપોર", "ഉച്ച", "ଦିପହର", "ਦੁਪਹਿਰ"],
  night: ["night", "raat", "रात", "रात्री", "இரவு", "ராத்திரி", "రాత్రి", "রাত", "ರಾತ್ರಿ", "રાત", "രാത്രി", "ରାତି", "ਰਾਤ"],
};

const norm = (text: string) => text.normalize("NFC").toLowerCase();
const LATIN = /^[a-z' .]+$/;
/** Latin cues need word edges ("sad" is not in "Prasad"). Indian-script cues are stems, so they match inside a word. */
function has(clause: string, word: string): boolean {
  const w = norm(word);
  if (!LATIN.test(w)) return clause.includes(w);
  let at = clause.indexOf(w);
  while (at !== -1) {
    const before = clause[at - 1] ?? " ", after = clause[at + w.length] ?? " ";
    if (!/[a-z]/.test(before) && !/[a-z]/.test(after)) return true;
    at = clause.indexOf(w, at + 1);
  }
  return false;
}
const hit = (clause: string, cue: Cue) => CUES[cue].some((word) => has(clause, word));
const tokens = (clause: string) => clause.split(/[\s"“”()]+/).filter(Boolean);
const negated = (clause: string) =>
  tokens(clause).some((t) => NOT_WORDS.has(t) || (NOT_ENDING.some((e) => t.length > e.length + 1 && t.endsWith(e)) && !NOT_ENDING_EXCEPT.has(t)))
  || NOT_INSIDE.some((s) => clause.includes(norm(s)));
/** Whole-word check for the short hedge words ("कल", "था", "he"). */
const hedge = (clause: string, cue: "earlier" | "someoneElse" | "figure" | "otherDay") => {
  const words = new Set(tokens(clause));
  return CUES[cue].some((w) => (norm(w).includes(" ") ? clause.includes(norm(w)) : words.has(norm(w))));
};

const BREAK = /[,;.!?।॥\n]+|\s(?:और|पर|लेकिन|मगर|but|and|aur|par|lekin|आणि|पण|ஆனா|ஆனால்|కానీ|কিন্তু|ಆದರೆ|પણ|പക്ഷേ|କିନ୍ତୁ|ਪਰ)\s/u;
export const clauses = (text: string): string[] => norm(text).split(BREAK).map((c) => c.trim()).filter(Boolean);

export type Symptom = "now" | "maybe" | "none";
/** "now": their own symptom, present. "maybe": a symptom word that is hedged. "none": absent or denied. */
export function readSymptom(text: string): { level: Symptom; strong: boolean } {
  let level: Symptom = "none", strong = false;
  const told = clauses(text);
  const story = told.some((c) => hit(c, "story"));
  for (const clause of told) {
    const inability = hit(clause, "stroke") || (hit(clause, "breath") && !(negated(clause) && hit(clause, "trouble")));
    const cancellable = hit(clause, "chest") || hit(clause, "faint") || hit(clause, "fall");
    const dizzy = hit(clause, "dizzy");
    const present = inability || ((cancellable || dizzy) && !negated(clause));
    if (!present) continue;
    const hedged = story || hedge(clause, "earlier") || hedge(clause, "someoneElse") || hedge(clause, "figure");
    if (!hedged) { level = "now"; strong ||= inability || cancellable; } else if (level === "none") level = "maybe";
  }
  return { level, strong };
}

export type MedicineTalk = "missed" | "unsure" | "not_yet" | "other_day" | "taken" | null;
/** Which medicines a line means: by name, else by purpose ("BP की गोली"), else by time of day ("रात की गोली"). */
function mentioned(text: string, medicines: KnownMedicine[]): { list: KnownMedicine[]; named: boolean } | null {
  const t = norm(text);
  const named = medicines.filter((m) => t.includes(norm(m.name)));
  if (named.length) return { list: named, named: true };
  const byPurpose = PURPOSES.filter((p) => p.said.some((w) => has(t, w))).flatMap((p) => medicines.filter((m) => p.purpose.test(m.purpose ?? "")));
  if (byPurpose.length) return { list: [...new Set(byPurpose)], named: false };
  const slots = (Object.keys(SLOT_WORDS) as Slot[]).filter((s) => SLOT_WORDS[s].some((w) => has(t, w)));
  const bySlot = medicines.filter((m) => m.slots.some((s) => slots.includes(s)));
  return bySlot.length ? { list: bySlot, named: false } : null;
}
/** What the line says about today's medicines, and which ones it means (null when it does not say). */
export function readMedicine(text: string, ctx: DemoContext = {}): { talk: MedicineTalk; about: KnownMedicine[] | null } {
  const told = clauses(text), found = mentioned(text, ctx.medicines ?? []);
  // "sugar बढ़ गई" or "सुबह पोहा खाया" are not about tablets: it takes a medicine word or a medicine's name.
  if (!told.some((c) => hit(c, "medicine")) && !found?.named) return { talk: null, about: null };
  const about = found?.list ?? null;
  let talk: MedicineTalk = "taken";
  for (const clause of told) {
    const forgot = hit(clause, "forgot"), no = negated(clause);
    const another = hedge(clause, "otherDay") || isLater(about, ctx.hour); // "forgot the night one" at 3 pm is last night's
    if (hit(clause, "unsure")) { talk = "unsure"; continue; }
    if (forgot && no) continue; // "भूली नहीं": did not forget
    if (forgot) { talk = another ? (talk === "taken" ? "other_day" : talk) : "missed"; continue; }
    if (no && (hit(clause, "medicine") || told.length === 1)) talk = hit(clause, "notYet") || isLater(about, ctx.hour) ? "not_yet" : another ? "other_day" : "missed";
  }
  return { talk, about };
}
const isLater = (about: KnownMedicine[] | null, hour: number | undefined) =>
  hour !== undefined && about !== null && about.every((m) => m.slots.every((s) => hour < OPENS[s]));
const dueNow = (m: KnownMedicine, hour: number | undefined) => hour === undefined || m.slots.some((s) => hour >= OPENS[s]);

type Mood = "hopeless" | "low" | "uneasy" | "fine";
function readMood(text: string): Mood {
  const told = clauses(text);
  if (told.some((c) => hit(c, "hopeless"))) return "hopeless";
  if (told.some((c) => hit(c, "low") && !negated(c))) return "low";
  // Not eating, not sleeping, or an ache: worth a kind word, not an alert.
  if (told.some((c) => (hit(c, "meal") && negated(c)) || (hit(c, "sleep") && negated(c)) || (hit(c, "pain") && !negated(c) && !hit(c, "chest")))) return "uneasy";
  return "fine";
}

export function chooseIntent(text: string, ctx: DemoContext = {}): Intent | "other" {
  const symptom = readSymptom(text), { talk } = readMedicine(text, ctx), mood = readMood(text), told = clauses(text);
  if (symptom.level === "now") return "urgent";
  if (talk === "missed" || talk === "unsure") return "missed";
  if (mood === "hopeless" || mood === "low") return "low";
  if (symptom.level === "maybe") return "check";
  if (mood !== "fine") return "low";
  if (told.some((c) => hit(c, "story"))) return "story";
  if (told.some((c) => hit(c, "bye"))) return "bye";
  if (talk === "taken" || told.some((c) => hit(c, "meal") && !negated(c))) return "good";
  return "other";
}

export function estimateTriage(text: string, ctx: DemoContext = {}): Triage {
  const symptom = readSymptom(text), { talk, about } = readMedicine(text, ctx), mood = readMood(text);
  const emergency = symptom.level === "now" ? (symptom.strong ? 0.9 : 0.78) : symptom.level === "maybe" ? 0.38 : 0.03;
  // Only an important medicine that is already due counts. Unknown which one: assume it may be important.
  const critical = about === null ? (ctx.medicines ? ctx.medicines.some((m) => m.critical && dueNow(m, ctx.hour)) : true) : about.some((m) => m.critical !== false && dueNow(m, ctx.hour));
  const missed = (talk === "missed" || talk === "unsure") ? (critical ? 0.91 : 0.12) : talk === "not_yet" || talk === "other_day" ? 0.14 : 0.04;
  const confused = talk === "unsure" || clauses(text).some((c) => hit(c, "unsure"));
  const now = emergency > 0.5, check = emergency >= 0.3;
  return {
    medicalEmergency: emergency,
    missedCriticalMedicine: missed,
    emotionalDistress: mood === "hopeless" ? { low: 0.06, medium: 0.3, high: 0.64 }
      : now ? { low: 0.36, medium: 0.48, high: 0.16 }
        : mood === "low" ? { low: 0.2, medium: 0.63, high: 0.17 }
          : mood === "uneasy" || check ? { low: 0.56, medium: 0.39, high: 0.05 } : { low: 0.92, medium: 0.07, high: 0.01 },
    memoryConfusion: confused ? { none: 0.24, mild: 0.61, significant: 0.15 } : { none: 0.93, mild: 0.06, significant: 0.01 },
    childAlertUrgency: now ? { none: 0.01, daily_digest: 0.04, notify_soon: 0.17, call_immediately: 0.78 }
      : mood === "hopeless" ? { none: 0.02, daily_digest: 0.06, notify_soon: 0.34, call_immediately: 0.58 }
        : missed > 0.5 ? { none: 0.04, daily_digest: 0.2, notify_soon: 0.71, call_immediately: 0.05 }
          : check ? { none: 0.1, daily_digest: 0.32, notify_soon: 0.5, call_immediately: 0.08 }
            : mood !== "fine" || confused ? { none: 0.14, daily_digest: 0.48, notify_soon: 0.35, call_immediately: 0.03 }
              : { none: 0.9, daily_digest: 0.08, notify_soon: 0.015, call_immediately: 0.005 },
  };
}

export function estimateFacts(text: string, medicines: KnownMedicine[], hour?: number): Facts {
  const ctx = { medicines, ...(hour === undefined ? {} : { hour }) };
  const symptom = readSymptom(text), { talk, about } = readMedicine(text, ctx), mood = readMood(text), told = clauses(text);
  const facts: Facts = {};
  if (talk === "missed" || talk === "unsure" || talk === "taken") {
    const status = talk === "taken" ? "taken" as const : talk === "missed" ? "missed" as const : "unclear" as const;
    // "I took my tablets" means the ones due by now. A miss with no medicine named is not pinned on any.
    const which = about ?? (status === "taken" ? medicines.filter((m) => (hour === undefined ? m.slots.includes("morning") : dueNow(m, hour))) : []);
    facts.medicines = which.map((m) => ({ name: m.name, status, note: "" }));
    facts.summary = status === "taken" ? "Medicines were mentioned as taken."
      : status === "unclear" ? "It is not clear whether today's medicines were taken."
        : which.length ? `${which.map((m) => m.name).join(" and ")} was missed today.` : "A medicine was missed today, but it was not clear which one.";
  }
  // "I forgot the night one", said in the afternoon, is about last night. The server files it under yesterday.
  if (talk === "other_day" && isLater(about, hour)) {
    facts.medicines = about!.map((m) => ({ name: m.name, slot: m.slots.at(-1)!, status: "missed" as const, note: "Last night's dose" }));
    facts.summary = `${about!.map((m) => m.name).join(" and ")} was missed last night.`;
  }
  if (talk === "unsure" || told.some((c) => hit(c, "unsure"))) Object.assign(facts, { memory: 3, memoryCues: ["Could not recall something recent"] });
  if (symptom.level === "now") return { ...facts, mood: 2.2, moodLabel: "Unwell", highlight: true, summary: "Symptoms were described that need attention now. Please call." };
  if (symptom.level === "maybe") return { ...facts, mood: 3.2, highlight: true, summary: [facts.summary, "A symptom came up, possibly from the past or about someone else. Worth asking about."].filter(Boolean).join(" ") };
  if (mood === "hopeless") return { ...facts, mood: 1.6, moodLabel: "Very low", highlight: true, summary: "Something said today sounded hopeless. Please call." };
  if (mood === "low") return { ...facts, mood: 2.4, moodLabel: "Lonely", highlight: true, summary: "There was some loneliness today. A call from you would help." };
  if (mood === "uneasy") return { ...facts, mood: 3, summary: [facts.summary, "A skipped meal, poor sleep or an ache was mentioned."].filter(Boolean).join(" ") };
  if (told.some((c) => hit(c, "meal") && !negated(c))) return { ...facts, mood: 3.8, summary: [facts.summary, "A meal was mentioned."].filter(Boolean).join(" ") };
  return { ...facts, ...(talk || told.some((c) => hit(c, "story") || hit(c, "bye")) ? { mood: 3.6 } : {}) };
}

export type Topic = "food" | "medicine" | "sleep" | "memory";
/** What a line touches on, so the Demo companion does not ask about something it has just been told. */
export function topicsOf(text: string, ctx: DemoContext = {}): Set<Topic> {
  const told = clauses(text), topics = new Set<Topic>();
  if (told.some((c) => hit(c, "meal"))) topics.add("food");
  if (readMedicine(text, ctx).talk !== null) topics.add("medicine");
  if (told.some((c) => hit(c, "sleep"))) topics.add("sleep");
  if (told.some((c) => hit(c, "story"))) topics.add("memory");
  return topics;
}
