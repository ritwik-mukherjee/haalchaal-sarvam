import type { Intent } from "./replies.ts";
import type { Facts } from "./scenarios.ts";
import type { ExtractInput, Triage } from "./types.ts";

// Demo Mode has no model behind it. For unscripted lines it uses this small word
// list, enough to show how the app reacts. Live Mode never uses any of it.

const CUES = {
  emergency: ["chest pain", "can't breathe", "cannot breathe", "breathless", "fainted", "unconscious", "i fell", "seene mein", "saans", "सीने", "साँस", "सांस", "बेहोश", "गिर गई", "गिर गया", "छातीत", "श्वास", "நெஞ்சு", "மூச்சு", "ఛాతీ", "ఊపిరి", "বুকে", "শ্বাস", "ಎದೆ", "ಉಸಿರ", "છાતી", "શ્વાસ", "നെഞ്ച", "ശ്വാസ", "ଛାତି", "ନିଶ୍ୱାସ", "ਛਾਤੀ", "ਸਾਹ"],
  dizzy: ["dizzy", "giddy", "chakkar", "चक्कर", "தலை சுற்ற", "தலைசுற்ற", "తల తిరు", "মাথা ঘুর", "ತಲೆ ಸುತ್ತ", "તમ્મર", "ચક્કર", "തലകറ", "തല കറ", "ମୁଣ୍ଡ ବୁଲ", "ਚੱਕਰ"],
  medicine: ["tablet", "medicine", "pill", "dawa", "goli", "bp ki", "दवा", "गोली", "गोळी", "गोळ्या", "औषध", "மாத்திரை", "மருந்து", "మాత్ర", "మందు", "ওষুধ", "ಮಾತ್ರೆ", "ಔಷಧ", "દવા", "ગોળી", "മരുന്ന്", "ഗുളിക", "ଔଷଧ", "ਦਵਾਈ", "ਗੋਲੀ"],
  forgot: ["forgot", "missed", "didn't take", "did not take", "bhool", "nahi li", "भूल", "नहीं ली", "नहीं खाई", "विसर", "घेतली नाही", "மறந்", "மறக்", "మర్చిపో", "మరిచి", "ভুলে", "ಮರೆತ", "ભૂલ", "മറന്ന", "ଭୁଲି", "ਭੁੱਲ"],
  unsure: ["don't remember", "can't remember", "yaad nahi", "याद नहीं", "आठवत नाही", "நினைவில்லை", "ஞாபகம் இல்லை", "గుర్తు లేదు", "মনে নেই", "মনে পড়ছে না", "ನೆನಪಿಲ್ಲ", "યાદ નથી", "ഓർമ്മയില്ല", "ମନେ ନାହିଁ", "ਯਾਦ ਨਹੀਂ"],
  low: ["lonely", "alone", "sad ", "crying", "akela", "akeli", "अकेल", "उदास", "एकट", "தனிமை", "தனியா", "ఒంటరి", "একা", "ಒಂಟಿ", "એકલ", "ഒറ്റയ്ക്ക", "ഏകാന്ത", "ଏକା ", "ਇਕੱਲ"],
  story: ["childhood", "when i was", "those days", "bachpan", "बचपन", "लहानपणी", "ज़माने", "சின்ன வயசு", "சிறு வயதில்", "చిన్నప్పుడు", "ছোটবেলা", "ಚಿಕ್ಕವ", "નાનપણ", "കുട്ടിക്കാല", "ପିଲାଦିନ", "ਬਚਪਨ"],
  meal: ["breakfast", "lunch", "dinner", "i ate", "khana", "khaya", "nashta", "खाना", "खाया", "नाश्ता", "जेव", "சாப்பி", "తిన్నా", "భోజనం", "খেয়েছি", "ভাত", "ಊಟ", "ತಿಂದೆ", "જમ્ય", "ഭക്ഷണം", "ଖାଇଲି", "ਰੋਟੀ"],
  bye: ["bye", "good night", "phir baat", "फिर बात", "रखती हूँ", "रखता हूँ", "ठेवते", "ठेवतो", "நாளைக்கு பேச", "రేపు మాట్లాడ", "কাল কথা", "ನಾಳೆ ಮಾತ", "કાલે વાત", "നാളെ സംസാരി", "କାଲି କଥା", "ਕੱਲ੍ਹ ਗੱਲ"],
} as const;

export type Cue = keyof typeof CUES;

export function readCues(text: string): Set<Cue> {
  const lower = `${text.normalize("NFC").toLowerCase()} `;
  return new Set((Object.keys(CUES) as Cue[]).filter((cue) => CUES[cue].some((word) => lower.includes(word.normalize("NFC")))));
}
const missedMedicine = (cues: Set<Cue>) => cues.has("medicine") && (cues.has("forgot") || cues.has("unsure"));

export function chooseIntent(text: string): Intent {
  const cues = readCues(text);
  if (cues.has("emergency") || cues.has("dizzy")) return "urgent";
  if (missedMedicine(cues)) return "missed";
  if (cues.has("low")) return "low";
  if (cues.has("story")) return "story";
  if (cues.has("bye")) return "bye";
  if (cues.has("medicine") || cues.has("meal")) return "good";
  return "other";
}

export function estimateTriage(text: string): Triage {
  const cues = readCues(text);
  const emergency = cues.has("emergency") ? 0.9 : cues.has("dizzy") ? 0.78 : 0.03;
  const missed = missedMedicine(cues) ? 0.91 : 0.04;
  const confused = cues.has("unsure");
  return {
    medicalEmergency: emergency,
    missedCriticalMedicine: missed,
    emotionalDistress: emergency > 0.5 ? { low: 0.36, medium: 0.48, high: 0.16 } : cues.has("low") ? { low: 0.2, medium: 0.63, high: 0.17 } : { low: 0.92, medium: 0.07, high: 0.01 },
    memoryConfusion: confused ? { none: 0.24, mild: 0.61, significant: 0.15 } : { none: 0.93, mild: 0.06, significant: 0.01 },
    childAlertUrgency: emergency > 0.5 ? { none: 0.01, daily_digest: 0.04, notify_soon: 0.17, call_immediately: 0.78 }
      : missed > 0.5 ? { none: 0.04, daily_digest: 0.2, notify_soon: 0.71, call_immediately: 0.05 }
        : cues.has("low") || confused ? { none: 0.14, daily_digest: 0.48, notify_soon: 0.35, call_immediately: 0.03 }
          : { none: 0.9, daily_digest: 0.08, notify_soon: 0.015, call_immediately: 0.005 },
  };
}

export function estimateFacts(text: string, medicines: ExtractInput["medicines"]): Facts {
  const cues = readCues(text);
  const facts: Facts = {};
  if (cues.has("medicine")) {
    const lower = text.toLowerCase();
    const named = medicines.filter((m) => lower.includes(m.name.toLowerCase()));
    const about = named.length ? named : medicines.filter((m) => m.slots.includes("morning"));
    const status = cues.has("forgot") ? "missed" as const : cues.has("unsure") ? "unclear" as const : "taken" as const;
    facts.medicines = about.map((m) => ({ name: m.name, status, note: "" }));
    facts.summary = { missed: "A medicine was missed today.", unclear: "It is not clear whether today's medicines were taken.", taken: "Medicines were mentioned as taken." }[status];
  }
  if (cues.has("unsure")) Object.assign(facts, { memory: 3, memoryCues: ["Could not recall something recent"] });
  if (cues.has("emergency") || cues.has("dizzy")) return { ...facts, mood: 2.2, moodLabel: "Unwell", highlight: true, summary: "Symptoms were described that need attention now. Please call." };
  if (cues.has("low")) return { ...facts, mood: 2.4, moodLabel: "Lonely", highlight: true, summary: "There was some loneliness today. A call from you would help." };
  if (cues.has("meal")) return { ...facts, mood: 3.8, summary: [facts.summary, "A meal was mentioned."].filter(Boolean).join(" ") };
  return { ...facts, ...(cues.size ? { mood: 3.6 } : {}) };
}
