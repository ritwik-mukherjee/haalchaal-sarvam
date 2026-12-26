// Demo Mode has no model behind it. For unscripted lines it uses this small word list, read clause by
// clause so that "I am not dizzy" is not dizziness and a story about the past is not an emergency.
// Live Mode never shows any of it; the server uses it only as a labelled safety net when Prism is down.
import type { Intent } from "./replies.ts";
import type { Facts } from "./scenarios.ts";
import { OPENS } from "./prism.ts";
import type { Slot, Triage } from "./types.ts";

export interface KnownMedicine { name: string; slots: Slot[]; purpose?: string; critical?: boolean }
export interface DemoContext { medicines?: KnownMedicine[]; /** Hour in India, 0 to 23. */ hour?: number }

// Indian-script cues are stems and match inside a word, unless a space holds them to a word's edge: " শ্বাস" is not in
// "বিশ্বাস" (trust). "| রাখছি |" must be the whole clause.
const CUES = {
  // A "not" in the same clause cancels these.
  chest: ["chest pain", "chest", "seene mein", "seene me", "chhati", "सीने", "छाती", "चेस्ट", "நெஞ்சு", "ఛాతీ", "గుండె నొప్పి", "గుండెలో", "గుండెల్లో", "గుండె దడ", "గుండె బరువ", " বুকে", "বুক ব্যথা", "বুক ব্যাথা", "বুক ধড়ফড়", " বুকটা", "ಎದೆ", "છાતી", "നെഞ്ച", "ଛାତି", "ਛਾਤੀ"],
  faint: ["fainted", "unconscious", "blackout", "behosh", "बेहोश", "शुद्ध हरप", "बेशुद्ध", "மயங்கி", "స్పృహ తప్ప", "స్పృహ కోల్పో", "অজ্ঞান", "ಪ್ರಜ್ಞೆ ತಪ್ಪ", "બેભાન", "ബോധം", "ബോധക്ഷയ", "ଅଚେତ", "ବେହୋସ", "ବେହୋଶ", "ਬੇਹੋਸ਼"],
  fall: ["i fell", "fell down", "had a fall", "slipped", "gir gayi", "gir gaya", "gir gai", "gir padi", "fisal", "phisal", "गिर गई", "गिर गया", "गिर पड़", "फिसल", "मी पडले", "मी पडलो", "आज पडले", "आज पडलो", "सकाळी पडले", "सकाळी पडलो", "रात्री पडले", "रात्री पडलो", "खाली पडले", "खाली पडलो", "मध्ये पडले", "मध्ये पडलो", "वरून पडले", "वरून पडलो", "घसरल", "घसरून पड", "तोल गेला", "விழுந்தேன்", "விழுந்துட்டேன்", "விழுந்திட்டேன்", "விழுந்து அடி", "வழுக்கி", "పడిపోయాను", "కింద పడ్డాను", "నేను పడ్డాను", "జారి పడ్డా", "జారిపడ్డా", "లో పడ్డాను", "পড়ে গেছি", "পড়ে গিয়ে", "পড়ে গেলাম", "পা পিছলে", " ಬಿದ್ದೆ", "ಬಿದ್ದುಬಿಟ್ಟೆ", "ಬಿದ್ದು ಬಿಟ್ಟೆ", "ಬಿದ್ದು ಹೋದೆ", "ಬಿದ್ದೋದೆ", "ಜಾರಿಬಿದ್ದ", "ಜಾರಿ ಬಿದ್ದ", "હું પડી ગ", "હું નીચે પડી ગ", "આજે પડી ગ", "સવારે પડી ગ", "રાત્રે પડી ગ", "માં પડી ગ", "પરથી પડી ગ", "લપસ", "വീണു", "വീണ് ", "ପଡ଼ିଗଲି", "ପଡ଼ି ଗଲି", "ପଡିଗଲି", "ପଡି ଗଲି", "ପଡ଼ିଯାଇ", "ପଡ଼ି ଯାଇ", "ଖସି ପଡ଼", "ਡਿੱਗ ਪ", "ਡਿੱਗ ਗ", "ਡਿਗ ਪ", "ਡਿਗ ਗ", "ਤਿਲਕ ਗ"],
  // In these the "not" is the symptom itself ("साँस नहीं आ रही", "उठ नहीं पा रही"), so it does not cancel.
  breath: ["can't breathe", "cannot breathe", "breathless", "breathing", "saans", "साँस", "सांस", "दम घुट", "दम लाग", "धाप", " श्वास", "மூச்சு", "ఊపిరి", "ఆయాసం", " শ্বাস", "নিঃশ্বাস", "নিশ্বাস", "দম বন্ধ", "ಉಸಿರ", "ಏದುಸಿರ", " શ્વાસ", "હાંફ", " ശ്വാസ", "കിതപ്പ", "ନିଶ୍ୱାସ", "ନିଃଶ୍ୱାସ", "ନିଶ୍ବାସ", "ନିଃଶ୍ବାସ", " ଶ୍ୱାସ", " ଶ୍ବାସ", "ଧଇଁସଇଁ", " ਸਾਹ "],
  stroke: ["slurred", "numb", "can't get up", "cannot get up", "can't speak", "सुन्न", "उठ नहीं पा", "उठा नहीं जा", "बोल नहीं पा", "बोलने में दिक्कत", "दिखाई नहीं", "मुँह टेढ़", "मुंह टेढ़", "उठता येत नाही", "बधीर", "எழுந்திருக்க முடியல", "மரத்துப்போ", "மரத்துப் போ", "లేవలేక", "উঠতে পারছি না", " অবশ হয়", " অবশ লাগ", "ಏಳೋಕೆ ಆಗ್ತಿಲ್ಲ", "ઊભા નથી થવાતું", "എഴുന്നേൽക്കാൻ പറ്റുന്നില്ല", "എഴുന്നേൽക്കാൻ വയ്യ", "ଉଠି ପାରୁନି", "ਉੱਠ ਨਹੀਂ", "ਉੱਠਿਆ ਨਹੀਂ", "ਸੁੰਨ ਹੋ"],
  dizzy: ["dizzy", "giddy", "chakkar", "sir ghoom", "sar ghoom", "ghabrahat", "चक्कर", "सिर घूम", "सर घूम", "चकरा", "अँधेरा छा", "अंधेरा छा", "घबराहट", "भोवळ", "घेरी", "समोर अंधार", "गरगर", "தலை சுற்ற", "தலைசுற்ற", "தலை சுத்த", "தலைசுத்த", "தலைச்சுற்ற", "தலைச்சுத்த", "மயக்கம", "மயக்கத்", "கிறுகிறு", "இருட்டிக்கி", "తల తిరు", "తల తిరిగ", "కళ్ళు తిరు", "కళ్లు తిరు", "కళ్ళు తిరిగ", "కళ్లు తిరిగ", "মাথা ঘুর", "মাথা ঘোর", "মাথাটা ঘুর", "মাথাটা ঘোর", "ತಲೆ ಸುತ್ತ", "ತಲೆಸುತ್ತ", "ತಲೆ ತಿರುಗ", "ತಲೆತಿರುಗ", "તમ્મર", "ચક્કર", "અંધારાં આવ", "અંધારા આવ", "ગભરામણ", "തലകറ", "തല കറ", "തലചുറ്റ", "തല ചുറ്റ", "ମୁଣ୍ଡ ବୁଲ", "ମୁଣ୍ଡ ଘୂର", "ਚੱਕਰ", "ਘੁਮੇਰ", "ਸਿਰ ਘੁੰਮ", "ਸਿਰ ਚਕਰਾ"],
  trouble: ["trouble", "problem", "difficulty", "takleef", "dikkat", "तकलीफ़", "तकलीफ", "दिक्कत", "परेशानी", "त्रास", "கஷ்ட", "ఇబ్బంది", "কষ্ট", "ತೊಂದರೆ", "તકલીફ", "ബുദ്ധിമുട്ട", "କଷ୍ଟ", "ਤਕਲੀਫ਼"],

  medicine: ["tablet", "medicine", "pill", "dawa", "dawai", "goli", "bp ki", "दवा", "गोली", "गोलि", "टैबलेट", "टेबलेट", "कैप्सूल", "गोळी", "गोळ्या", "औषध", "மாத்திரை", "மருந்த", "మాత్రల", "మాత్ర ", "మాత్రను", "మాత్రని", "టాబ్లెట్", "ట్యాబ్లెట్", "మందు", "ওষুধ", "ঔষধ", "ট্যাবলেট", "ಮಾತ್ರೆ", "ಔಷಧ", "ಟ್ಯಾಬ್ಲೆಟ್", "ಗುಳಿಗೆ", "દવા", "ગોળી", "മരുന്ന", "ഗുളിക", "ଔଷଧ", "ਦਵਾਈ", "ਗੋਲੀ"],
  forgot: ["forgot", "forgotten", "missed", "bhool", "bhul", "भूल", "लेना रह गया", "लेनी रह गई", "खाना रह गया", "खानी रह गई", "गोली रह गई", "दवा रह गई", "दवाई रह गई", "गोली छूट", "दवा छूट", "दवाई छूट", "miss हो", "विसर", "घ्यायची राहिली", "घ्यायच्या राहिल्या", "घ्यायचं राहिलं", "राहून गेल", "மறந்", "మర్చిపో", "మరిచి", "మరచి", "ভুলে", "ভুলি", "ಮರೆತ", "ಮರ್ತ", "ભૂલ", "લેવાની રહી ગ", "લેવાનું રહી ગ", "દવા રહી ગ", "ગોળી રહી ગ", "മറന്ന", "ଭୁଲି", "ਭੁੱਲ", "ਦਵਾਈ ਰਹਿ ਗ", "ਗੋਲੀ ਰਹਿ ਗ"],
  unsure: ["don't remember", "can't remember", "not sure", "yaad nahi", "याद नहीं", "याद नही", "आठवत नाही", "लक्षात नाही", "लक्षात राहिलं नाही", "நினைவில்ல", "நினைவு இல்ல", "ஞாபகம் இல்ல", "ஞாபகமில்ல", "ஞாபகம் வரல", "గుర్తు లేదు", "గుర్తులేదు", "గుర్తు రావ", "గుర్తుకు రావ", "జ్ఞాపకం లేదు", "মনে নেই", "মনে পড়ছে না", "ನೆನಪಿಲ್ಲ", "ನೆನಪು ಇಲ್ಲ", "ನೆನಪಾಗ್ತಿಲ್ಲ", "ನೆನಪಾಗುತ್ತಿಲ್ಲ", "ಜ್ಞಾಪಕ ಇಲ್ಲ", "ಜ್ಞಾಪಕವಿಲ್ಲ", "યાદ નથી", "ഓർമ്മയില്ല", "ഓർമയില്ല", "ഓർമ്മ ഇല്ല", "ഓർമ ഇല്ല", "ഓർക്കുന്നില്ല", "ମନେ ନାହିଁ", "ମନେ ପଡ଼ୁନି", "ਯਾਦ ਨਹੀਂ", "ਚੇਤੇ ਨਹੀਂ"],
  notYet: ["not yet", "abhi nahi", "abhi tak nahi", "later", "baad mein", "अभी नहीं", "अभी तक नहीं", "बाद में", "अजून", "नंतर", "இன்னும்", "அப்புறம்", "ఇంకా", "তখনও", "এখনও", "পরে", "ಇನ್ನೂ", "હજી", "ഇതുവരെ", "ଏଯାଏଁ", "ਅਜੇ"],

  hopeless: ["don't want to live", "உயிரோட இருக்க", "வாழவே பிடிக்க", "வாழ பிடிக்க", "செத்துடலாம்", "want to die", "no point in living", "hopeless", "a burden", "jeene ka mann nahi", "jeene ka man nahi", "mar jaun", "bojh", "जीने का मन नहीं", "जीना नहीं चाह", "मर जाऊँ", "मर जाऊं", "भगवान उठा ले", "उठा ले भगवान", "बोझ", "जगावंसं वाटत नाही", "जगायचं नाही", "मरावंसं", "ओझं", "வாழ பிடிக்கல", "வாழவே வேண்டாம்", "சாகணும்", "బతకాలని లేదు", "చచ్చిపోవాల", "చచ్చిపోతే బాగు", "చచ్చిపోవడమే", "বাঁচতে ইচ্ছে করে না", "মরে যাই", "মরে গেলে", "ಬದುಕೋದು ಬೇಡ", "ಸಾಯಬೇಕು", "જીવવું નથી", "મરી જાઉં", "મરી જાવ", "મરી જવું", "ജീവിക്കാൻ തോന്നുന്നില്ല", "മരിച്ചാൽ മതി", "ବଞ୍ଚିବାକୁ ଇଚ୍ଛା ନାହିଁ", "ମରିଯିବି", "ਜੀਣ ਦਾ ਮਨ ਨਹੀਂ", "ਮਰ ਜਾਵਾਂ"],
  low: ["lonely", "alone", "sad", "crying", "akela", "akeli", "akele", "udaas", "udas", "अकेल", "उदास", "रोना आ", "सूना", "काटने को दौड़", "एकट", "தனிமை", "தனியா", "ఒంటరి", "బెంగగా", "బెంగ ", "దిగులు", " একা ", "একাই", "একাকী", "একলা", "নিঃসঙ্গ", "মন খারাপ", "ಒಂಟಿ", "ಬೇಜಾರಾ", "ಬೇಜಾರು ಆಗ", "એકલ", "સૂનું લાગ", "ഒറ്റയ്ക്ക", "ഒറ്റക്ക", "ഒറ്റപ്പെട", "സങ്കട", "ഏകാന്ത", " ଏକା ", "ଏକୁଟିଆ", "ମନ ଖରାପ", "ମନ ଦୁଃଖ", "ਇਕੱਲ", "ਉਦਾਸ"],
  // The "not" is the feeling itself, so it does not cancel.
  listless: ["mann nahi lag", "man nahi lag", "मन नहीं लग", "मन नही लग", "करमत नाही", "મન નથી લાગતું", "ક્યાંય ગમતું નથી", "જરાય ગમતું નથી", "ਦਿਲ ਨਹੀਂ ਲੱਗ", "ਜੀਅ ਨਹੀਂ ਲੱਗ"],
  pain: ["pain", "ache", "hurts", "dard", "दर्द", "दुख रह", "दुखत", "वेदना", "வலி", "నొప్పి", "ব্যথা", "ব্যাথা", "ನೋವು", "દુખ", "വേദന", "ଯନ୍ତ୍ରଣା", "ବିନ୍ଧୁଛି", "ਦਰਦ", "ਪੀੜ"],
  sleep: ["sleep", "slept", "neend", "नींद", "झोप", "தூக்க", "தூங்க", "నిద్ర", "ঘুম", "ನಿದ್ದೆ", "ઊંઘ", "ഉറക്കം", "ഉറങ്ങ", "ନିଦ", "ਨੀਂਦ"],
  story: ["childhood", "when i was", "those days", "bachpan", "बचपन", "उन दिनों", "जमाने", "लहानपणी", "लहान असताना", "आमच्या वेळी", "ज़माने", "சின்ன வயசு", "சிறு வயதில்", "அந்த காலத்து", "அந்தக் காலத்து", "చిన్నప్పుడు", "చిన్నప్పటి", "చిన్నతన", "ఆ రోజుల్లో", "ছোটবেলা", "ছোটোবেলা", "ছেলেবেলা", "ಚಿಕ್ಕವ", "ಚಿಕ್ಕಂದಿನ", "ಚಿಕ್ಕ ವಯಸ್ಸ", "ಬಾಲ್ಯ", "ಆ ಕಾಲದಲ್ಲಿ", "નાનપણ", "બાળપણ", "નાની હતી", "નાનો હતો", "નાના હતા", "અમારા જમાના", "കുട്ടിക്കാല", "പണ്ട് ", "പണ്ടൊക്കെ", "ପିଲାଦିନ", "ਬਚਪਨ"],
  meal: ["breakfast", "lunch", "dinner", "i ate", "eaten", "khana", "khaya", "nashta", "खाना", "खाया", "नाश्ता", "रोटी", "नाष्टा", "न्याहारी", "जेवण", "जेवल", "जेवून", "जेवाय", "சாப்பி", "తిన్నా", "భోజనం", "టిఫిన్", "అన్నం", "খেয়েছি", " ভাত", "ಊಟ", "ತಿಂದೆ", "ತಿಂಡಿ", "જમ્ય", "જમી ", "જમવ", "ખાધ", "નાસ્તો", "ഭക്ഷണ", "ഊണ", "ചോറ", "പ്രാതൽ", "അത്താഴ", "ଖାଇଲି", "ଖାଇଛି", " ଭାତ", "ପଖାଳ", "ਰੋਟੀ", "ਨਾਸ਼ਤਾ"],
  bye: ["bye", "good night", "phir baat", "rakhti hoon", "rakhta hoon", "goodbye", "fir baat", "फिर बात", "रखती हू", "रखता हू", "अब चलती हू", "अब चलता हू", "ठेवते", "ठेवतो", "उद्या बोलू", "उद्या परत बोलू", "நாளைக்கு பேச", "நாளைக்குப் பேச", "வெச்சிடறேன்", "வச்சிடறேன்", "வைக்கட்டுமா", "రేపు మాట్లాడ", "రేపు మళ్ళీ మాట్లాడ", "రేపు మళ్లీ మాట్లాడ", "কাল কথা", "কাল আবার কথা", "| রাখছি |", "রাখছি তাহলে", "তাহলে রাখ", "এখন রাখ", "আচ্ছা রাখ", "ফোন রাখ", "ನಾಳೆ ಮಾತಾಡ", "ನಾಳೆ ಮಾತನಾಡ", "ನಾಳೆ ಮತ್ತೆ ಮಾತಾಡ", "ನಾಳೆ ಮತ್ತೆ ಮಾತನಾಡ", "કાલે વાત", "આવજો", "| મૂકું છું |", "ચાલો મૂકું", "ફોન મૂકું", "നാളെ സംസാരി", "നാളെ വീണ്ടും സംസാരി", "നാളെ വിളിക്ക", "വെക്കട്ടെ", "വയ്ക്കട്ടെ", "କାଲି କଥା", "କାଲି ପୁଣି କଥା", "ਕੱਲ੍ਹ ਗੱਲ", "ਕੱਲ ਗੱਲ"],

  /** Another day. "था / थी" is not here: "सुबह गोली ली थी" is still about today. */
  otherDay: ["yesterday", "day before", "last night", "kal", "parson", "कल", "परसों", "पिछले", "काल", "परवा", "நேத்து", "நேற்று", "నిన్న", "গতকাল", "কাল", "কালকে", "ನಿನ್ನೆ", "ગઈકાલે", "ગઈ કાલે", "કાલે", "ഇന്നലെ", "ଗତକାଲି", "କାଲି", "ਕੱਲ੍ਹ", "ਕੱਲ"],
  // Hedges: the symptom is real language, but probably not "this person, right now".
  earlier: ["yesterday", "last year", "last week", "years ago", "used to", "kal", "parson", "tha", "thi", "कल", "परसों", "पिछले", "पहले", "था", "थी", "थे", "काल", "परवा", "நேத்து", "நேற்று", "முன்னாடி", "నిన్న", "అప్పుడు", "গতকাল", "কাল", "কালকে", "ছিল", "ছিলাম", "ನಿನ್ನೆ", "ગઈકાલે", "ગઈ કાલે", "કાલે", "હતો", "હતી", "ഇന്നലെ", "ଗତକାଲି", "କାଲି", "ਕੱਲ੍ਹ", "ਕੱਲ", "ଥିଲା", "ଥିଲି", "ਸੀ"],
  someoneElse: ["she", "he", "her", "his", "neighbour", "neighbor", "sister", "brother", "husband", "kaku", "aunty", "uncle", "padosi", "उसको", "उसे", "उनको", "उन्हें", "उनके", "उसके", "पड़ोसी", "पड़ोसन", "बहन", "भाई", "काकू", "मौसी", "सहेली", "त्यांना", "तिला", "काकूंना", "அவங்களுக்கு", "அவருக்கு", "அவனுக்கு", "அவளுக்கு", "వాళ్ళకి", "ఆయనకి", "ఆవిడకి", "ఆమెకి", "ওর", "ওনার", "ಅವರಿಗೆ", "એમને", "അവർക്ക്", "ତାଙ୍କୁ", "ਉਹਨਾਂ"],
  figure: ["price", "prices", "bill", "serial", "film", "movie", "tv", "news", "sunkar", "dekhkar", "सुनकर", "देखकर", "दाम", "भाव", "बिल", "टीवी", "फ़िल्म", "हँसते", "ऐकून", "बघून", "கேட்டு", "பார்த்து", "విని", "চেয়ে", "শুনে", "ಕೇಳಿ", "સાંભળીને", "കേട്ട്", "ଶୁଣି", "ਸੁਣ ਕੇ"],
} as const;
type Cue = keyof typeof CUES;

const NOT_WORDS = new Set(["no", "not", "never", "dont", "don't", "didnt", "didn't", "isnt", "isn't", "without", "nahi", "nahin", "nai", "nhi", "mat", "na", "नहीं", "नही", "ना", "न", "मत", "नको", "இல்லை", "இல்ல", "இல்லே", "இல்லீங்க", "இல்லைங்க", "கிடையாது", "కాదు", "కాదండి", "না", "নেই", "নয়", "ಅಲ್ಲ", "ના", "ન", "അല്ല", "ନୁହେଁ", "ਨਾ", "ਨੀ"]);
const NOT_INSIDE = ["नाही", "లేదు", "లేదండి", "లేవు", "ಇಲ್ಲ", "ಿಲ್ಲ", "નથી", "નહીં", "નહિ", "ഇല്ല", "ില്ല", "ନାହିଁ", "ନାହି", "ନାଇଁ", "ਨਹੀਂ", "ਨਹੀ", "n't", "மில்லை", "யில்லை", "மில்ல ", "யில்ல ",
  // The space keeps out "சுத்தல்" (giddiness), "போடலாமா" (shall I take it?) and "சாப்பிடலாம்" (let us eat).
  ...["சுத்த", "சுற்ற", "வலிக்க", "போட", "சாப்பிட", "எடுக்க", "எடுத்துக்க", "வர"].flatMap((verb) => [`${verb}ல `, `${verb}லை`, `${verb}வில்லை`])];
/** Odia and Bengali join "not" to the verb as -ନି / -নি. These everyday words only look like that. */
const NOT_ENDING = ["ନି", "নি"];
const NOT_ENDING_EXCEPT = new Set(["আপনি", "তিনি", "যিনি", "ইনি", "উনি", "পানি", "রানি", "কাহিনি", "এখনি", "এখুনি", "তখনি", "তখুনি", "এমনি", "অমনি", "তেমনি", "জানি", "চিনি", "নাতনি", "চাটনি", "কাঁপুনি", "ଚିନି", "କାହାନି"].map((w) => w.normalize("NFC")));

/** Everyday phrases that contain a cue or a "not" and mean something else. They are taken out before a line is read. */
const SOUNDS_LIKE = new RegExp([
  // A walk, a round or an errand, not dizziness. "चक्कर लगातार" (dizzy all the time) stays.
  "(?:चक्कर|chakkar)\\s+(?:लगा(?!तार)|काट|मार|laga(?!a?tar)|kaat|maar)\\S*", "ਚੱਕਰ\\s+(?:ਲਾ|ਲਗਾ(?!ਤਾਰ)|ਮਾਰ|ਕੱਟ)\\S*", "ચક્કર\\s+(?:માર|લગાવ)\\S*", "के\\s+चक्कर\\s+में",
  "पसीन\\S*", "(?:साँस|सांस)\\s+(?:की|वाली)\\s+(?:कसरत|exercise)", "மூச்சுப்?\\s*பயிற்சி", "বুকে\\s+(?:জড়|টেনে)\\S*", // sweat, breathing exercise, a hug
  "(?:চিন্তায়|মনে)\\s+পড়ে", "ଚିନ୍ତାରେ\\s+ପଡ଼?ି\\S*", "ମନେ\\s+ପଡ଼?ିଯାଇ\\S*", "(?:વિચારમાં|ચિંતામાં)\\s+પડી", "ಭಯ\\s+ಬಿದ್ದೆ", // "fell" into thought, worry or fear
  "(?:ध्यान|ख़?याल|ख़?्याल|व्रत|उपवास|याद|में|पर)\\s+रख(?:ती|ता)\\s+हू\\S*", "(?:dhyan|khayal|vrat|yaad|mein|par)\\s+rakht[ia]\\s+h\\S*", "(?:लक्षात|जपून)\\s+ठेव\\S*", // "I keep", not "I'll hang up"
  "दवाख़?ान\\S*", "દવાખાન\\S*", "ਦਵਾਖ਼?ਾਨ\\S*", "தனியா\\s*(?:பொடி|தூள்)", "बिना\\s+भूले", // a clinic, coriander powder, "without forgetting"
  // Since yesterday means now.
  "since\\s+yesterday", "kal\\s+se(?![a-z])", "(?:कल|परसों)\\s+से", "(?:গত)?কাল\\s+থেকে", "ਕੱਲ(?:੍ਹ)?\\s+ਤੋਂ", "ഇന്നലെ\\s+മുതൽ",
  // Pain that cannot be borne, or will not ease, is not denied.
  "(?:सहा|सहन|बर्दाश्त|कम|रुक|बंद)\\s+नहीं", "(?:सहन|कमी|थांबत)\\s+(?:होत\\s+)?नाही", "সহ্য\\s+(?:হচ্ছে|হয়|করতে\\s+পারছি)\\s+না", "(?:কমছে|থামছে)\\s+না", "સહન\\s+(?:થતું\\s+|થતો\\s+)?નથી", "ਸਹਿਣ?\\s+ਨਹੀਂ", "സഹിക്കാൻ\\s+(?:പറ്റുന്നില്ല|വയ്യ)", "ತಡೆ(?:ಯೋಕೆ|ಯಲು)\\s+\\S+ಿಲ್ಲ", "ସହି\\s+ହେଉ(?:ନି|ନାହିଁ)",
  "ಇಲ್ಲ[ಿೇ]\\S*", // "here", which begins like "no"
].join("|").normalize("NFC"), "gu");

const PURPOSES: { said: string[]; purpose: RegExp }[] = [
  { said: ["bp", "b.p", "बीपी", "blood pressure", "pressure", "प्रेशर", "பிபி", "బీపీ", "বিপি", "ಬಿಪಿ", "બીપી", "ബിപി", "ବିପି", "ਬੀਪੀ", "రక్తపోటు", "ரத்த அழுத்த", "প্রেশার"], purpose: /pressure|\bbp\b|hypertens/i },
  { said: ["sugar", "शुगर", "diabet", "मधुमेह", "डायबिटीज़", "சர்க்கரை", "షుగర్", "সুগার", "ಸಕ್ಕರೆ", "ಶುಗರ್", "ડાયાબિટીસ", "સુગર", "ഷുഗർ", "சுகர்", "ସୁଗାର", "ਸ਼ੂਗਰ"], purpose: /diabet|sugar/i },
  { said: ["calcium", "कैल्शियम", "कॅल्शियम"], purpose: /calcium|bone/i },
  { said: ["cholesterol", "कोलेस्ट्रॉल"], purpose: /cholesterol|lipid/i },
  { said: ["heart", "दिल की", "हार्ट"], purpose: /heart/i },
  { said: ["thyroid", "थायराइड"], purpose: /thyroid/i },
  { said: ["acidity", "gas ki", "गैस की", "एसिडिटी"], purpose: /acid|stomach|gas/i },
  { said: ["memory", "याददाश्त"], purpose: /memory/i },
];
const SLOT_WORDS: Record<Slot, string[]> = {
  morning: ["morning", "subah", "सुबह", "सकाळ", "காலை", "ఉదయ", "పొద్దున", "সকাল", "ಬೆಳಿಗ್ಗೆ", "ಬೆಳಗ್ಗೆ", "સવાર", "രാവിലെ", "ସକାଳ", "ਸਵੇਰ"],
  afternoon: ["afternoon", "dopahar", "दोपहर", "दुपार", "மதிய", "మధ్యాహ్న", "দুপুর", "ಮಧ್ಯಾಹ್ನ", "બપોર", "ഉച്ച", "ଦିପହର", "ਦੁਪਹਿਰ"],
  night: ["night", "raat", " रात", "இரவு", "ராத்திரி", "రాత్రి", " রাত", "ರಾತ್ರಿ", " રાત", "രാത്രി", "ରାତି", " ਰਾਤ"],
};

const norm = (text: string) => text.normalize("NFC").toLowerCase();
const LATIN = /^[a-z' .]+$/;
/** Latin cues need word edges ("sad" is not in "Prasad"). Indian-script cues are stems, so they match inside a word. */
function has(clause: string, word: string): boolean {
  const w = norm(word);
  if (!LATIN.test(w)) return `| ${clause} |`.includes(w);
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
/** A closing "ना" is "isn't it?", not "no": "चक्कर आ रहा है ना" is still dizziness. */
export const negated = (clause: string) =>
  tokens(clause.replace(/\s(?:ना|na)$/, "")).some((t) => NOT_WORDS.has(t) || (NOT_ENDING.some((e) => t.length > e.length + 1 && t.endsWith(e)) && !NOT_ENDING_EXCEPT.has(t)))
  || NOT_INSIDE.some((s) => `${clause} `.includes(norm(s)));
/** Whole-word check for the short hedge words ("कल", "था", "he"). */
const hedge = (clause: string, cue: "earlier" | "someoneElse" | "figure" | "otherDay") => {
  const words = new Set(tokens(clause));
  return CUES[cue].some((w) => (norm(w).includes(" ") ? clause.includes(norm(w)) : words.has(norm(w))));
};

const BREAK = /[,;.!?।॥\n]+|\s(?:और|पर|लेकिन|मगर|but|and|aur|par|lekin|आणि|पण|इसलिए|क्योंकि|ஆனா|ஆனால்|కానీ|কিন্তু|আর|এবং|ಆದರೆ|ಮತ್ತು|પણ|અને|പക്ഷേ|കൂടാതെ|କିନ୍ତୁ|ଆଉ|ଏବଂ|ਪਰ|ਤੇ|ਅਤੇ)\s/u;
export const clauses = (text: string): string[] => norm(text).split(BREAK).map((c) => c.trim()).filter(Boolean);

const heard = (text: string) => clauses(norm(text).replace(SOUNDS_LIKE, " "));

export type Symptom = "now" | "maybe" | "none";
/** "now": their own symptom, present. "maybe": a symptom word that is hedged. "none": absent or denied. */
export function readSymptom(text: string): { level: Symptom; strong: boolean } {
  let level: Symptom = "none", strong = false;
  const told = heard(text);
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
  const told = heard(text), found = mentioned(text, ctx.medicines ?? []);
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
  const told = heard(text);
  if (told.some((c) => hit(c, "hopeless"))) return "hopeless";
  if (told.some((c) => hit(c, "listless") || (hit(c, "low") && !negated(c)))) return "low";
  // Not eating, not sleeping, or an ache: worth a kind word, not an alert.
  if (told.some((c) => (hit(c, "meal") && negated(c)) || (hit(c, "sleep") && negated(c)) || (hit(c, "pain") && !negated(c) && !hit(c, "chest")))) return "uneasy";
  return "fine";
}

export function chooseIntent(text: string, ctx: DemoContext = {}): Intent | "other" {
  const symptom = readSymptom(text), { talk } = readMedicine(text, ctx), mood = readMood(text), told = heard(text);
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
  const confused = talk === "unsure" || heard(text).some((c) => hit(c, "unsure"));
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
  const symptom = readSymptom(text), { talk, about } = readMedicine(text, ctx), mood = readMood(text), told = heard(text);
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
  const told = heard(text), topics = new Set<Topic>();
  if (told.some((c) => hit(c, "meal"))) topics.add("food");
  if (readMedicine(text, ctx).talk !== null) topics.add("medicine");
  if (told.some((c) => hit(c, "sleep"))) topics.add("sleep");
  if (told.some((c) => hit(c, "story"))) topics.add("memory");
  return topics;
}
