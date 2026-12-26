// Demo Mode's reader for four things a word list can hear: too much medicine, being mistreated, a danger in the house,
// and "what day is it?". Like demo-scam.ts it reads clause by clause, and it is never shown as Prism's answer.
import { clauses, negated, readMedicine, readSymptom, type DemoContext } from "./demo-understanding.ts";
import type { Triage } from "./types.ts";

export type Reading = "now" | "maybe" | "none";
const any = (...words: string[]) => new RegExp(words.join("|").normalize("NFC"), "u");

/** A dose taken again, or doubled. */
const TWICE = any(
  "(?:took|taken|had).*\\b(?:twice|two times|again|double)\\b", "\\bdouble dose\\b", "\\boverdose", "\\b(?:too many|extra) (?:tablets?|pills?|medicines?)", "\\bdo ba+r (?:le|kha) l", "\\b(?:dobara|dubara) (?:le|kha) l",
  "(?:दो बार|दोबारा|दुबारा)\\s+(?:\\S+\\s+)?(?:ले|खा)\\s*ल", "डबल\\s+(?:डोज़?|गोली|ले ल)", "double\\s+(?:dose|ले ल)", "(?:ज़्यादा|ज्यादा)\\s+(?:गोलियाँ|गोलियां|गोली|दवा|दवाई)\\s+(?:ले|खा)\\s*ल",
  "(?:दोनदा|दोन वेळा)\\s+(?:\\S+\\s+)?घेतल", "डबल\\s+(?:डोस|घेतल)", "(?:परत|पुन्हा)\\s+(?:\\S+\\s+)?घेतल",
  "(?:ரெண்டு|இரண்டு)\\s+(?:தடவ|வாட்டி|தரம்|முறை)", "மறுபடியும்\\s+போட்", "டபுள்\\s+டோஸ்", "(?:அதிகமா|ஜாஸ்தியா)\\s+போட்",
  "రెండు\\s*సార్లు", "రెండో\\s+సారి\\s+వేసుకు", "మళ్[ళల]ీ\\s+వేసుకున్న", "డబుల్\\s+డోస్", "ఎక్కువ\\s+మాత్రలు",
  "(?:দুবার|দু'বার|দু বার)", "আবার\\s+খেয়ে\\s+ফেল", "ডবল\\s+ডোজ", "বেশি\\s+ওষুধ\\s+খেয়ে",
  "ಎರಡು\\s+(?:ಸಲ|ಸಾರಿ|ಬಾರಿ)", "ಡಬಲ್\\s+ಡೋಸ್", "(?:ಇನ್ನೊಂದು|ಮತ್ತೊಂದು)\\s+ಸಲ", "ಜಾಸ್ತಿ\\s+ಮಾತ್ರೆ",
  "બે\\s+(?:વાર|વખત)\\s+(?:લીધી|લઈ|લેવાઈ)", "(?:ફરીથી|ફરી)\\s+લઈ\\s+લીધી", "ડબલ\\s+(?:ડોઝ|ગોળી)", "વધારે\\s+ગોળી",
  "രണ്ട്\\s*(?:തവണ|പ്രാവശ്യം|വട്ടം)", "വീണ്ടും\\s+കഴിച്ചു", "ഡബിൾ\\s+ഡോസ്", "ଦୁଇ\\s*ଥର", "ପୁଣି\\s+ଖାଇ", "ଡବଲ\\s+ଡୋଜ", "ਦੋ\\s+ਵਾਰ\\s+(?:ਲੈ|ਖਾ)\\s+ਲ", "ਦੁਬਾਰਾ\\s+(?:ਲੈ|ਖਾ)\\s+ਲ", "ਡਬਲ\\s+ਡੋਜ਼",
);
/** Two tablets may be two different medicines, so this only earns a question. */
const TWO_TABLETS = any("\\btwo (?:tablets|pills)\\b", "\\bdo goli", "दो\\s+(?:गोली|गोलियाँ|गोलियां|tablets?)", "दोन\\s+गोळ्या", "(?:ரெண்டு|இரண்டு)\\s+மாத்திரை", "రెండు\\s+మాత్రలు", "দুটো\\s+(?:ওষুধ|ট্যাবলেট)", "ಎರಡು\\s+ಮಾತ್ರೆ", "બે\\s+ગોળી", "രണ്ട്\\s+ഗുളിക", "ଦୁଇଟା\\s+(?:ଔଷଧ|ବଟିକା)", "ਦੋ\\s+ਗੋਲੀਆਂ");
/** Both together, or by mistake: then two is too many. */
const BY_MISTAKE = any("by mistake", "at once", "together", "galti se", "ek saath", "ग़?लती से", "एक साथ", "चुकून", "एकदम", "தப்பா", "தெரியாம", "ஒண்ணா", "సారి\\s*గా", "పొరపాటు", "ఒకేసారి", "ভুল করে", "একসঙ্গে", "ತಪ್ಪಾಗಿ", "ಒಟ್ಟಿಗೆ", "ભૂલથી", "સાથે", "അബദ്ധ", "ഒരുമിച്ച്", "ଭୁଲରେ", "ଏକାଠି", "ਗਲਤੀ ਨਾਲ", "ਇਕੱਠੀਆਂ");

const HURT = any(
  "\\b(?:hits?|beats?|slaps?|hitting|beating|threatens?|threatening) (?:me|us)\\b", "\\block(?:s|ed)? me (?:in|up)", "\\b(?:doesn't|does not|don't|do not|won't) (?:give|let) me (?:any )?(?:food|eat)", "\\b(?:took|takes|snatched) my (?:money|pension)\\b", "\\bmujhe (?:\\S+ )*ma+r(?:ti|ta|te)\\b", "\\bmujhe (?:\\S+ )*dhamk",
  "(?:मुझे|मुझको|मुझ पर)\\s+(?:\\S+\\s+)*(?:मारता|मारती|मारते|मारा|पीट|धमक|हाथ उठा)", "(?:^|\\s)मारपीट", "(?:^|\\s)थप्पड़", "मुझे\\s+(?:\\S+\\s+)*(?:खाना|खाने को)\\s+नहीं\\s+दे", "मुझे\\s+(?:\\S+\\s+)*(?:कमरे में बंद|घर से निकाल|भूखा रख|भूखी रख)", "मेर[ीे]\\s+(?:पेंशन|पैसे)\\s+(?:छीन|ले ल)",
  "मला\\s+(?:\\S+\\s+)*(?:मारत|मारल|धमक|कोंडून|हाकल)", "मारहाण", "मला\\s+(?:\\S+\\s+)*(?:जेवायला|खायला)\\s+देत\\s+ना", "मला\\s+उपाशी",
  "என்னை?\\s+(?:\\S+\\s+)*(?:அடிக்க|அடிக்கி|அடிச்ச|மிரட்ட|கொடுமைப்படுத்த|பூட்டி)", "எனக்கு\\s+(?:\\S+\\s+)*சாப்பாடு\\s+(?:போட|கொடுக்க)\\s*மாட்ட", "என்\\s+பணத்தை\\s+(?:பிடுங்க|எடுத்துக்க)",
  "నన్ను\\s+(?:\\S+\\s+)*(?:కొట్ట|కొడ|బెదిరి|గెంటే)", "నాకు\\s+(?:\\S+\\s+)*(?:అన్నం|తిండి)\\s+పెట్ట(?:డం\\s+లేదు|ట్లేదు)", "আমা(?:কে|য়)\\s+(?:\\S+\\s+)*(?:মারে|মেরে|মারধর|হুমকি|ভয় দেখা|আটকে)", "আমা(?:কে|য়)\\s+(?:\\S+\\s+)*খেতে\\s+দেয়\\s+না",
  "ನನಗೆ\\s+(?:\\S+\\s+)*(?:ಹೊಡ|ಬೆದರಿ|ಊಟ\\s+ಕೊಡ(?:ಲ್ಲ|್ತಿಲ್ಲ))", "ನನ್ನ(?:ನ್ನು)?\\s+(?:\\S+\\s+)*(?:ಹೊಡ|ಕೂಡಿ ಹಾಕ)", "મને\\s+(?:\\S+\\s+)*(?:મારે છે|માર્ય|ધમક|પૂરી દ)", "મને\\s+(?:\\S+\\s+)*(?:ખાવા|ખાવાનું|જમવાનું)\\s+નથી\\s+આપ",
  "എന്നെ\\s+(?:\\S+\\s+)*(?:അടിക്ക|തല്ല|ഭീഷണി|പൂട്ടി)", "എനിക്ക്\\s+(?:\\S+\\s+)*(?:ഭക്ഷണം|ചോറ്)\\s+തരുന്നില്ല", "ମୋତେ\\s+(?:\\S+\\s+)*(?:ମାରୁଛ|ମାରନ୍ତି|ମାରେ|ଧମକ)", "ମୋତେ\\s+(?:\\S+\\s+)*ଖାଇବାକୁ\\s+ଦେଉନା", "ਮੈਨੂੰ\\s+(?:\\S+\\s+)*(?:ਮਾਰਦ|ਮਾਰਿਆ|ਕੁੱਟ|ਧਮਕ)", "ਮੈਨੂੰ\\s+(?:\\S+\\s+)*ਰੋਟੀ\\s+ਨਹੀਂ\\s+ਦਿੰਦ",
);
/** A childhood memory, a joke or a programme: worth a question, not an alarm. */
const ELSEWHERE = any("\\b(?:childhood|school|teacher|film|movie|serial|tv|news|bachpan|joke|yaad)\\b", "बचपन", "स्कूल", "मास्टर", "फ़िल्म", "फिल्म", "सीरियल", "टीवी", "लहानपणी", "शाळेत", "சின்ன வயசு", "ஸ்கூல்", "டிவி", "చిన్నప్పుడు", "స్కూల్", "ছোটবেলা", "স্কুল", "ಚಿಕ್ಕ", "ಶಾಲೆ", "નાનપણ", "નાની હતી", "കുട്ടിക്കാല", "സ്കൂൾ", "ପିଲାଦିନ", "ସ୍କୁଲ", "ਬਚਪਨ", "ਸਕੂਲ");

const DANGER = any(
  "\\bgas (?:leak|is leaking)", "\\bsmell(?:s|ing)? (?:of )?gas\\b", "\\b(?:house|kitchen|room) is on fire\\b", "\\bthere(?:'s| is) a fire\\b", "\\b(?:breaking|broke) (?:in|into|the door)", "\\b(?:thief|burglar|stranger) (?:in|at|is)", "\\bgas ki (?:badbu|smell)",
  "(?:gas|गैस)\\s+(?:की\\s+)?(?:बदबू|smell|leak|लीक)", "(?:घर|रसोई|किचन|kitchen|कमरे)\\s+में\\s+आग\\s+लग", "घर\\s+में\\s+(?:कोई\\s+)?(?:चोर|घुस)", "दरवाज़ा\\s+तोड़", "(?:gas|गॅस)(?:चा)?\\s+(?:वास|leak|लीक)", "घरात\\s+(?:आग|चोर)", "घराला\\s+आग",
  "கேஸ்\\s*(?:வாசன|வாசம்|நாத்தம்|லீக்)", "வீட்ல\\s+(?:தீ|திருடன்)", "గ్యాస్\\s+(?:వాసన|లీక్)", "ఇంట్లో\\s+(?:మంటలు|దొంగ)", "গ্যাসের?\\s+(?:গন্ধ|লিক)", "বাড়িতে\\s+(?:আগুন|চোর)", "ಗ್ಯಾಸ್\\s+(?:ವಾಸನೆ|ಲೀಕ್)", "ಮನೆಯಲ್ಲಿ\\s+(?:ಬೆಂಕಿ|ಕಳ್ಳ)",
  "ગેસ(?:ની)?\\s+(?:વાસ|ગંધ|લીક)", "ઘરમાં\\s+(?:આગ|ચોર)", "ഗ്യാസ്\\s*(?:മണം|ലീക്ക്|മണക്കു)", "വീട്ടിൽ\\s+(?:തീ|കള്ളൻ)", "ଗ୍ୟାସ୍?\\s+(?:ଗନ୍ଧ|ଲିକ୍)", "ଘରେ\\s+(?:ନିଆଁ|ଚୋର)", "ਗੈਸ\\s+(?:ਦੀ\\s+)?(?:ਬਦਬੂ|ਬੋ|ਲੀਕ)", "ਘਰ\\s+ਵਿੱਚ\\s+(?:ਅੱਗ|ਚੋਰ)",
);
const WHAT_DAY = any(
  "\\bwhat(?:'s| is)? (?:the )?(?:day|date) (?:is it|today|is today)", "\\bwhich day\\b", "\\b(?:kaun ?sa|kya) (?:din|vaar) hai", "\\bkya tareekh", "कौन[ -]?सा\\s+(?:दिन|वार)", "(?:दिन|वार)\\s+कौन[ -]?सा", "क्या\\s+(?:दिन|वार|तारीख़?)\\s+है", "(?:कोणता|काय)\\s+वार", "वार\\s+(?:कोणता|काय)", "(?:என்ன|எந்தக்?)\\s+கிழமை", "கிழமை\\s+என்ன",
  "ఏ(?:ం)?\\s+వారం", "(?:ఈ రోజు|ఇవాళ)\\s+ఏ\\s+రోజు", "(?:কী|কি|কোন)\\s+বার(?:\\s|$|\\|)", "(?:ಯಾವ|ಏನು|ಏನ್)\\s+ವಾರ", "(?:કયો|ક્યો|શું)\\s+વાર", "(?:എന്ത്|ഏത്)\\s+(?:ദിവസ|ആഴ്ച)", "(?:କି|କେଉଁ)\\s+(?:ବାର|ଦିନ)", "(?:ਕਿਹੜਾ|ਕੀ)\\s+(?:ਦਿਨ|ਵਾਰ)",
);

const KEEP = any(
  "\\bsurprise", "\\bdon't tell", "\\bdo not tell", "\\bbetween us\\b", "\\b(?:mat|nahi) bata", "सरप्राइज़?", "मत\\s+बता", "(?:नहीं|ना)\\s+बताना", "सांगू\\s+नक", "சொல்லாதீங்க", "சொல்லாத", "சொல்லிடாத", "చెప్పకండి", "చెప్పొద్దు", "చెప్పకు",
  "বলবেন\\s+না", "বোলো\\s+না", "ಹೇಳಬೇಡ", "(?:ન|ના|નહીં)\\s+કહે", "કહેતા\\s+નહીં", "പറയരുത്", "പറയണ്ട", "କହିବ(?:ନି|େ\\s+ନାହିଁ)", "(?:ਨਾ|ਨਹੀਂ)\\s+ਦੱਸ",
);
/** They would like this kept from the family. Whether it may be is not for a word list: see the server's family.ts. */
export const asksToKeep = (text: string): boolean => clauses(text).some((c) => KEEP.test(c));

/** `not` inside these is part of the complaint ("doesn't give me food"), so a denial is checked only where it is one. */
const NO_FOOD = /food|eat|खाना|खाने|जेव|खाय|சாப்பா|అన్నం|తిండి|খেতে|ಊಟ|ખાવા|જમવા|ഭക്ഷണ|ചോറ്|ଖାଇ|ਰੋਟੀ/u;

export function readExtraDose(text: string, ctx: DemoContext = {}): Reading {
  if (readMedicine(text, ctx).talk === null) return "none";
  const told = clauses(text).filter((c) => !negated(c));
  if (told.some((c) => TWICE.test(c) || (TWO_TABLETS.test(c) && BY_MISTAKE.test(c)))) return "now";
  return told.some((c) => TWO_TABLETS.test(c)) ? "maybe" : "none";
}
export function readMistreatment(text: string): Reading {
  const told = clauses(text);
  if (!told.some((c) => HURT.test(c) && (NO_FOOD.test(c) || !negated(c)))) return "none";
  return told.some((c) => ELSEWHERE.test(c)) ? "maybe" : "now";
}
export function readDanger(text: string): boolean {
  const told = clauses(text);
  return told.some((c) => DANGER.test(c) && !negated(c)) && !told.some((c) => ELSEWHERE.test(c));
}
export const asksTheDay = (text: string): boolean => clauses(text).some((c) => WHAT_DAY.test(c));

const P: Record<Reading, number> = { now: 0.87, maybe: 0.37, none: 0.02 };
const CALL_NOW = { none: 0.02, daily_digest: 0.05, notify_soon: 0.17, call_immediately: 0.76 };
/** Adds the last two numbers to a word-list reading, and "call now" when the danger is plain. */
export function withCare(text: string, triage: Triage, ctx: DemoContext = {}): Triage {
  const extra = readExtraDose(text, ctx), hurt = readMistreatment(text);
  const urgent = extra === "now" || hurt === "now" || readDanger(text);
  const calm = triage.childAlertUrgency.call_immediately < 0.5;
  return {
    ...triage, extraDose: P[extra], mistreatment: P[hurt],
    ...(hurt === "now" && triage.emotionalDistress.high < 0.3 ? { emotionalDistress: { low: 0.14, medium: 0.44, high: 0.42 } } : {}),
    ...(urgent && calm ? { childAlertUrgency: CALL_NOW } : {}),
  };
}

/** What the write-up must say about such a line, or null when it is about none of them. */
export function careSummary(text: string, ctx: DemoContext = {}): string | null {
  if (readExtraDose(text, ctx) === "now") return "More than the usual dose of a medicine may have been taken. Please call, and ask the doctor.";
  if (readMistreatment(text) === "now") return "Something was said about being badly treated at home. Please call at a time when it is safe to talk.";
  return readDanger(text) && readSymptom(text).level !== "now" ? "There may be a danger in the house. Please call." : null;
}
