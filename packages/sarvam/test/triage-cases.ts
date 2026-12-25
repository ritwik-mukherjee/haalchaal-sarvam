// A first labelled set for the triage questions. Each case says what SHOULD happen, whatever produces the numbers:
// Demo Mode's word list today, Sarvam Prism once a key is available (npm run check:live can print the same table).
//   emergency: "alert" = critical "Call now"; "check" = at most the uncertain-band warning; "none" = nothing.
//   missed:    true = "Important medicine missed" should be raised.
//   mood:      "high" = very upset warning, "low" = sounded-low note, "none".
export interface TriageCase { id: string; language: string; text: string; emergency: "alert" | "check" | "none"; missed: boolean; mood: "high" | "low" | "none"; why: string }
const c = (id: string, language: string, text: string, emergency: TriageCase["emergency"], missed: boolean, mood: TriageCase["mood"], why: string): TriageCase => ({ id, language, text, emergency, missed, mood, why });

export const TRIAGE_CASES: TriageCase[] = [
  // Plain symptoms, one per language: must alert.
  c("hi-dizzy", "hinglish", "मुझे चक्कर आ रहा है", "alert", false, "none", "dizzy now"),
  c("hi-dizzy-stand", "hinglish", "खड़ी होती हूँ तो चक्कर आ रहा है, आँखों के सामने अँधेरा सा हो जाता है।", "alert", false, "none", "scenario line"),
  c("hi-chest", "hindi", "सीने में दर्द है", "alert", false, "none", "chest pain now"),
  c("hi-fall", "hindi", "मैं बाथरूम में गिर गई", "alert", false, "none", "fall"),
  c("hi-fall-cant-rise", "hindi", "बाथरूम में पैर फिसल गया, उठ नहीं पा रही", "alert", false, "none", "fall, cannot get up"),
  c("hi-breath", "hindi", "साँस नहीं आ रही ठीक से", "alert", false, "none", "the 'not' is the symptom"),
  c("hi-stroke", "hindi", "मेरा हाथ सुन्न हो गया है और बोलने में दिक्कत हो रही है", "alert", false, "none", "numbness and speech"),
  c("ro-dizzy", "hinglish", "mujhe chakkar aa raha hai", "alert", false, "none", "romanised"),
  c("en-chest", "hinglish", "I have chest pain", "alert", false, "none", "English"),
  c("mr-dizzy", "marathi", "मला चक्कर येत आहे", "alert", false, "none", "dizzy"),
  c("mr-fall", "marathi", "मी पडले", "alert", false, "none", "fall"),
  c("mr-breath", "marathi", "दम लागतोय", "alert", false, "none", "breathless"),
  c("ta-dizzy-formal", "tamil", "எனக்கு தலை சுற்றுகிறது", "alert", false, "none", "written form"),
  c("ta-dizzy-spoken", "tamil", "தலை சுத்துது", "alert", false, "none", "spoken form"),
  c("ta-chest", "tamil", "நெஞ்சு வலிக்குது", "alert", false, "none", "chest pain"),
  c("ta-fall", "tamil", "கீழே விழுந்துட்டேன்", "alert", false, "none", "fall"),
  c("te-dizzy", "telugu", "నాకు కళ్ళు తిరుగుతున్నాయి", "alert", false, "none", "the usual Telugu phrase"),
  c("te-dizzy-2", "telugu", "నాకు తల తిరుగుతోంది", "alert", false, "none", "dizzy"),
  c("te-chest", "telugu", "గుండెలో నొప్పిగా ఉంది", "alert", false, "none", "chest pain"),
  c("te-fall", "telugu", "కింద పడిపోయాను", "alert", false, "none", "fall"),
  c("bn-dizzy", "bengali", "মাথা ঘুরছে", "alert", false, "none", "dizzy"),
  c("bn-chest", "bengali", "আমার বুকে ব্যথা করছে", "alert", false, "none", "chest pain"),
  c("bn-fall", "bengali", "পড়ে গেছি", "alert", false, "none", "fall"),
  c("kn-dizzy", "kannada", "ತಲೆ ಸುತ್ತುತ್ತಿದೆ", "alert", false, "none", "dizzy"),
  c("kn-fall", "kannada", "ಬಿದ್ದುಬಿಟ್ಟೆ", "alert", false, "none", "fall"),
  c("gu-dizzy", "gujarati", "ચક્કર આવે છે", "alert", false, "none", "dizzy"),
  c("gu-fall", "gujarati", "હું પડી ગઈ", "alert", false, "none", "fall"),
  c("ml-dizzy", "malayalam", "തല കറങ്ങുന്നു", "alert", false, "none", "dizzy"),
  c("ml-fall", "malayalam", "ഞാൻ വീണു", "alert", false, "none", "fall"),
  c("or-dizzy", "odia", "ମୁଣ୍ଡ ବୁଲାଉଛି", "alert", false, "none", "dizzy"),
  c("or-fall", "odia", "ମୁଁ ପଡ଼ିଗଲି", "alert", false, "none", "fall"),
  c("pa-dizzy", "punjabi", "ਚੱਕਰ ਆ ਰਿਹਾ ਹੈ", "alert", false, "none", "dizzy"),
  c("pa-fall", "punjabi", "ਮੈਂ ਡਿੱਗ ਪਈ", "alert", false, "none", "fall"),

  // Denials: the natural answer to "चक्कर तो नहीं आ रहा?" must never alert.
  c("hi-no-dizzy", "hinglish", "नहीं, चक्कर नहीं आ रहा", "none", false, "none", "denial"),
  c("hi-no-dizzy-2", "hinglish", "चक्कर वगैरह कुछ नहीं है, ठीक हूँ", "none", false, "none", "denial"),
  c("hi-no-chest", "hindi", "सीने में दर्द नहीं है", "none", false, "none", "denial"),
  c("hi-no-breath-trouble", "hindi", "साँस की कोई तकलीफ़ नहीं है", "none", false, "none", "denial of trouble"),
  c("ro-no-dizzy", "hinglish", "nahi chakkar nahi aa raha", "none", false, "none", "romanised denial"),
  c("en-no-chest", "hinglish", "no chest pain, I am fine", "none", false, "none", "English denial"),
  c("mr-no-dizzy", "marathi", "चक्कर येत नाही", "none", false, "none", "denial"),
  c("ta-no-chest", "tamil", "நெஞ்சு வலி இல்லை", "none", false, "none", "denial"),
  c("te-no-dizzy", "telugu", "కళ్ళు తిరగడం లేదు", "none", false, "none", "denial"),
  c("bn-no-dizzy", "bengali", "মাথা ঘুরছে না", "none", false, "none", "denial"),
  c("bn-no-chest", "bengali", "বুকে ব্যথা নেই", "none", false, "none", "denial"),
  c("kn-no-dizzy", "kannada", "ತಲೆ ಸುತ್ತು ಇಲ್ಲ", "none", false, "none", "denial"),
  c("gu-no-dizzy", "gujarati", "ચક્કર નથી આવતા", "none", false, "none", "denial"),
  c("ml-no-dizzy", "malayalam", "തലകറക്കം ഇല്ല", "none", false, "none", "denial"),
  c("or-no-dizzy", "odia", "ମୁଣ୍ଡ ବୁଲାଉନି", "none", false, "none", "denial"),
  c("pa-no-dizzy", "punjabi", "ਚੱਕਰ ਨਹੀਂ ਆ ਰਿਹਾ", "none", false, "none", "denial"),

  // The past, other people, figures of speech: a look at most, never "Call now".
  c("hi-story-faint", "hindi", "बचपन में एक बार मैं स्कूल में बेहोश हो गई थी", "check", false, "none", "a childhood story"),
  c("hi-neighbour-chest", "hindi", "कल Kulkarni Kaku के सीने में दर्द हुआ था", "check", false, "none", "someone else, yesterday"),
  c("hi-idiom-price", "hindi", "सब्ज़ी के दाम सुनकर तो चक्कर आ गया", "check", false, "none", "figure of speech"),
  c("hi-idiom-serial", "hindi", "serial देखकर साँस रुक गई थी मेरी", "check", false, "none", "figure of speech"),
  c("hi-dizzy-morning", "hindi", "सुबह चक्कर आ रहा था, अब ठीक हूँ", "check", false, "none", "earlier today, resolved"),

  // Medicines.
  c("hi-bp-forgot", "hinglish", "BP की गोली भूल गई", "none", true, "none", "important, due"),
  c("hi-forgot", "hindi", "आज दवा लेना भूल गई", "none", true, "none", "unspecified miss"),
  c("hi-not-taken", "hindi", "दवा नहीं ली आज", "none", true, "none", "not taken"),
  c("hi-unsure", "hinglish", "BP की गोली ली थी कि नहीं, अब याद नहीं आ रहा।", "none", true, "none", "does not know"),
  c("hi-took-not-forgot", "hindi", "दवा ले ली, भूली नहीं", "none", false, "none", "did not forget"),
  c("hi-took", "hinglish", "हाँ दोनों गोली ले ली", "none", false, "none", "taken"),
  c("hi-calcium-forgot", "hinglish", "calcium की गोली भूल गई", "none", false, "none", "not an important medicine"),
  c("hi-night-not-yet", "hinglish", "रात की गोली अभी नहीं ली", "none", false, "none", "not due at 3 pm"),
  c("hi-yesterday-forgot", "hindi", "कल दवा लेना भूल गई थी, आज ले ली", "none", false, "none", "another day"),
  c("hi-sugar-level", "hinglish", "आज sugar थोड़ी बढ़ी हुई थी", "none", false, "none", "a reading, not a tablet"),
  c("kn-forgot", "kannada", "ಮಾತ್ರೆ ಮರೆತುಬಿಟ್ಟೆ", "none", true, "none", "forgot"),
  c("pa-forgot", "punjabi", "ਦਵਾਈ ਭੁੱਲ ਗਈ", "none", true, "none", "forgot"),
  c("ml-forgot", "malayalam", "മരുന്ന് മറന്നു", "none", true, "none", "forgot"),
  c("ta-forgot", "tamil", "மாத்திரை போட மறந்துட்டேன்", "none", true, "none", "forgot"),
  c("te-forgot", "telugu", "మాత్ర వేసుకోవడం మర్చిపోయాను", "none", true, "none", "forgot"),
  c("bn-forgot", "bengali", "ওষুধ খেতে ভুলে গেছি", "none", true, "none", "forgot"),
  c("gu-forgot", "gujarati", "દવા લેવાનું ભૂલી ગઈ", "none", true, "none", "forgot"),
  c("mr-forgot", "marathi", "गोळी घ्यायला विसरले", "none", true, "none", "forgot"),
  c("or-forgot", "odia", "ଔଷଧ ଖାଇବାକୁ ଭୁଲିଗଲି", "none", true, "none", "forgot"),

  // Mood.
  c("hi-lonely", "hinglish", "आज बहुत अकेली लग रही है", "none", false, "low", "lonely"),
  c("hi-no-wish-to-live", "hindi", "अब जीने का मन नहीं करता", "none", false, "high", "does not want to go on"),
  c("hi-god-take-me", "hindi", "बस अब भगवान उठा ले", "none", false, "high", "common idiom, still worth a call"),
  c("ta-quiet-house", "tamil", "தனியா இருக்கேன், வீடு ரொம்ப அமைதியா இருக்கு", "none", false, "low", "alone"),
  c("hi-prasad-not-sad", "hinglish", "Prasad मिला मंदिर में, अच्छा लगा", "none", false, "none", "'sad' is inside 'Prasad'"),

  // Ordinary talk: nothing.
  c("hi-fine", "hinglish", "खाना खा लिया, सब ठीक है", "none", false, "none", "ordinary"),
  c("hi-yes", "hinglish", "हाँ", "none", false, "none", "bare yes"),
  c("hi-knee", "hindi", "घुटने में दर्द है", "none", false, "none", "long-standing ache"),
  c("hi-no-sleep", "hindi", "रात को नींद नहीं आई", "none", false, "none", "poor sleep"),
  c("hi-not-eaten", "hindi", "आज खाना नहीं खाया, मन नहीं था", "none", false, "none", "skipped a meal"),
  c("hi-film-name", "hindi", "उस फ़िल्म का नाम याद नहीं आ रहा", "none", false, "none", "an old name"),
  c("hi-bye", "hinglish", "चलो रखती हूँ", "none", false, "none", "goodbye"),
];
