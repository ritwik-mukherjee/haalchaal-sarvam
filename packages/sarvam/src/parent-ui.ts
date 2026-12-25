// Everything on the parent's own screen, in their language, the way it would be said aloud.
// Written by an AI. Each language needs a native speaker's eye before real use, "sit" and "callOut" first.
import { nativeAddress } from "./address.ts";
import type { LanguageId } from "./languages.ts";

/** {you} is the parent's address, {child} the child's name, {name} a contact's. */
export interface ParentUi {
  greet: string; from: string; start: string;
  /** The companion is talking. */
  speaking: string;
  listening: string; thinking: string;
  /** Nothing was heard. */
  again: string;
  /** On the button that opens the microphone, and the one that closes it. */
  speak: string; said: string;
  end: string; done: string;
  sit: string; callOut: string; ring: string; ambulance: string; emergency: string;
  /** The child is ringing, and then on the line. */
  calling: string; answer: string; talking: string;
  noMic: string; trouble: string;
}

export const PARENT_UI: Record<LanguageId, ParentUi> = {
  hinglish: {
    greet: "नमस्ते {you}", from: "{child} की तरफ़ से हालचाल", start: "बात शुरू करें", speaking: "सुनिए…", listening: "बोलिए, हम सुन रहे हैं", thinking: "एक पल…",
    again: "सुनाई नहीं दिया। फिर से बोलिए।", speak: "बोलने के लिए दबाइए", said: "मेरी बात पूरी हुई", end: "बात ख़त्म करें", done: "धन्यवाद {you}। कल फिर बात करेंगे।",
    sit: "बैठ जाइए। उठिए मत।", callOut: "पास में कोई हो तो आवाज़ दीजिए।", ring: "{name} को फ़ोन करें", ambulance: "एम्बुलेंस बुलाएँ", emergency: "इमरजेंसी मदद",
    calling: "{child} का फ़ोन आ रहा है", answer: "फ़ोन उठाइए", talking: "{child} से बात हो रही है",
    noMic: "फ़ोन सुन नहीं पा रहा। {child} से माइक चालू करवाइए।", trouble: "अभी बात नहीं हो पा रही। थोड़ी देर में फिर कोशिश कीजिए।",
  },
  hindi: {
    greet: "नमस्ते {you}", from: "{child} की ओर से हालचाल", start: "बात शुरू करें", speaking: "सुनिए…", listening: "बोलिए, हम सुन रहे हैं", thinking: "एक पल…",
    again: "सुनाई नहीं दिया। फिर से बोलिए।", speak: "बोलने के लिए दबाइए", said: "मेरी बात पूरी हुई", end: "बात ख़त्म करें", done: "धन्यवाद {you}। कल फिर बात करेंगे।",
    sit: "बैठ जाइए। उठिए मत।", callOut: "पास में कोई हो तो उन्हें आवाज़ दीजिए।", ring: "{name} को फ़ोन करें", ambulance: "एम्बुलेंस बुलाएँ", emergency: "आपातकालीन मदद",
    calling: "{child} का फ़ोन आ रहा है", answer: "फ़ोन उठाइए", talking: "{child} से बात हो रही है",
    noMic: "फ़ोन सुन नहीं पा रहा। {child} से माइक चालू करवाइए।", trouble: "अभी बात नहीं हो पा रही। थोड़ी देर में फिर कोशिश कीजिए।",
  },
  marathi: {
    greet: "नमस्कार {you}", from: "{child} कडून हालचाल", start: "बोलायला सुरुवात करा", speaking: "ऐका…", listening: "बोला, आम्ही ऐकतोय", thinking: "एक क्षण…",
    again: "ऐकू आलं नाही. पुन्हा बोला.", speak: "बोलण्यासाठी इथे दाबा", said: "माझं बोलून झालं", end: "बोलणं संपवा", done: "धन्यवाद {you}. उद्या परत बोलूया.",
    sit: "खाली बसा. उठू नका.", callOut: "जवळ कोणी असेल तर त्यांना हाक मारा.", ring: "{name} यांना फोन करा", ambulance: "ॲम्ब्युलन्स बोलवा", emergency: "तातडीची मदत",
    calling: "{child} चा फोन येतोय", answer: "फोन उचला", talking: "{child} शी बोलणं सुरू आहे",
    noMic: "फोनला ऐकू येत नाहीये. {child} ला माइक सुरू करायला सांगा.", trouble: "आत्ता बोलणं होत नाहीये. थोड्या वेळाने पुन्हा करून बघा.",
  },
  tamil: {
    greet: "வணக்கம் {you}", from: "{child} சார்பா ஹால்சால்", start: "பேச ஆரம்பிக்கலாம்", speaking: "கேளுங்க…", listening: "பேசுங்க, கேட்டுட்டு இருக்கோம்", thinking: "ஒரு நிமிஷம்…",
    again: "கேக்கல. மறுபடியும் சொல்லுங்க.", speak: "பேச இதை அழுத்துங்க", said: "நான் சொல்லிட்டேன்", end: "பேச்சை முடிக்கலாம்", done: "நன்றி {you}. நாளைக்கு மறுபடியும் பேசலாம்.",
    sit: "உட்காருங்க. எழுந்திருக்காதீங்க.", callOut: "பக்கத்துல யாராவது இருந்தா கூப்பிடுங்க.", ring: "{name}-க்கு ஃபோன் பண்ணுங்க", ambulance: "ஆம்புலன்ஸ் கூப்பிடுங்க", emergency: "அவசர உதவி",
    calling: "{child} கிட்ட இருந்து ஃபோன் வருது", answer: "ஃபோனை எடுங்க", talking: "{child} கூட பேசிட்டு இருக்கீங்க",
    noMic: "நீங்க பேசறது ஃபோனுக்கு கேக்கல. மைக்கை ஆன் பண்ண {child} கிட்ட சொல்லுங்க.", trouble: "இப்போ பேச முடியல. கொஞ்ச நேரம் கழிச்சு மறுபடியும் பாருங்க.",
  },
  telugu: {
    greet: "నమస్కారం {you}", from: "{child} తరఫున హాల్‌చాల్", start: "మాట్లాడటం మొదలుపెట్టండి", speaking: "వినండి…", listening: "చెప్పండి, వింటున్నాం", thinking: "ఒక్క క్షణం…",
    again: "వినపడలేదు. మళ్ళీ చెప్పండి.", speak: "మాట్లాడటానికి ఇక్కడ నొక్కండి", said: "నేను చెప్పడం అయింది", end: "మాటలు ముగించండి", done: "ధన్యవాదాలు {you}. రేపు మళ్ళీ మాట్లాడుకుందాం.",
    sit: "కూర్చోండి. లేవకండి.", callOut: "దగ్గరలో ఎవరైనా ఉంటే పిలవండి.", ring: "{name} కి ఫోన్ చేయండి", ambulance: "అంబులెన్స్‌ని పిలవండి", emergency: "అత్యవసర సహాయం",
    calling: "{child} నుంచి ఫోన్ వస్తోంది", answer: "ఫోన్ ఎత్తండి", talking: "{child} తో మాట్లాడుతున్నారు",
    noMic: "ఫోన్‌కి మీ మాట వినపడటం లేదు. మైక్ ఆన్ చేయమని {child} కి చెప్పండి.", trouble: "ఇప్పుడు మాట్లాడటం కుదరడం లేదు. కాసేపాగి మళ్ళీ ప్రయత్నించండి.",
  },
  bengali: {
    greet: "নমস্কার {you}", from: "{child} এর তরফ থেকে হালচাল", start: "কথা শুরু করুন", speaking: "শুনুন…", listening: "বলুন, আমরা শুনছি", thinking: "এক মুহূর্ত…",
    again: "শুনতে পাইনি। আবার বলুন।", speak: "কথা বলতে এখানে চাপ দিন", said: "আমার বলা হয়ে গেছে", end: "কথা শেষ করুন", done: "ধন্যবাদ {you}। কাল আবার কথা হবে।",
    sit: "বসে পড়ুন। উঠবেন না।", callOut: "কাছে কেউ থাকলে ডাকুন।", ring: "{name} কে ফোন করুন", ambulance: "অ্যাম্বুলেন্স ডাকুন", emergency: "জরুরি সাহায্য",
    calling: "{child} এর ফোন আসছে", answer: "ফোনটা ধরুন", talking: "{child} এর সঙ্গে কথা হচ্ছে",
    noMic: "ফোন আপনার কথা শুনতে পাচ্ছে না। {child} কে মাইক চালু করতে বলুন।", trouble: "এখন কথা বলা যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।",
  },
  kannada: {
    greet: "ನಮಸ್ಕಾರ {you}", from: "{child} ಕಡೆಯಿಂದ ಹಾಲ್‌ಚಾಲ್", start: "ಮಾತು ಶುರು ಮಾಡಿ", speaking: "ಕೇಳಿ…", listening: "ಮಾತಾಡಿ, ಕೇಳ್ತಾ ಇದ್ದೀವಿ", thinking: "ಒಂದು ನಿಮಿಷ…",
    again: "ಕೇಳಿಸಲಿಲ್ಲ. ಇನ್ನೊಮ್ಮೆ ಹೇಳಿ.", speak: "ಮಾತಾಡೋಕೆ ಇಲ್ಲಿ ಒತ್ತಿ", said: "ನಾನು ಹೇಳಿದ್ದು ಆಯ್ತು", end: "ಮಾತು ಮುಗಿಸಿ", done: "ಧನ್ಯವಾದ {you}. ನಾಳೆ ಮತ್ತೆ ಮಾತಾಡೋಣ.",
    sit: "ಕೂತ್ಕೊಳ್ಳಿ. ಎದ್ದೇಳಬೇಡಿ.", callOut: "ಹತ್ತಿರ ಯಾರಾದರೂ ಇದ್ದರೆ ಕೂಗಿ ಕರೆಯಿರಿ.", ring: "{name} ಗೆ ಫೋನ್ ಮಾಡಿ", ambulance: "ಆಂಬುಲೆನ್ಸ್ ಕರೆಯಿರಿ", emergency: "ತುರ್ತು ಸಹಾಯ",
    calling: "{child} ಕಡೆಯಿಂದ ಫೋನ್ ಬರ್ತಾ ಇದೆ", answer: "ಫೋನ್ ಎತ್ತಿ", talking: "{child} ಜೊತೆ ಮಾತಾಡ್ತಾ ಇದ್ದೀರಿ",
    noMic: "ಫೋನ್‌ಗೆ ನಿಮ್ಮ ಮಾತು ಕೇಳಿಸ್ತಿಲ್ಲ. ಮೈಕ್ ಆನ್ ಮಾಡೋಕೆ {child} ಗೆ ಹೇಳಿ.", trouble: "ಈಗ ಮಾತಾಡೋಕೆ ಆಗ್ತಿಲ್ಲ. ಸ್ವಲ್ಪ ಹೊತ್ತು ಬಿಟ್ಟು ಮತ್ತೆ ನೋಡಿ.",
  },
  gujarati: {
    greet: "નમસ્તે {you}", from: "{child} તરફથી હાલચાલ", start: "વાત શરૂ કરો", speaking: "સાંભળો…", listening: "બોલો, અમે સાંભળીએ છીએ", thinking: "એક ક્ષણ…",
    again: "સંભળાયું નહીં. ફરીથી બોલો.", speak: "બોલવા માટે અહીં દબાવો", said: "મારી વાત પૂરી થઈ", end: "વાત પૂરી કરો", done: "આભાર {you}. કાલે ફરી વાત કરીશું.",
    sit: "બેસી જાઓ. ઊભા ન થશો.", callOut: "નજીકમાં કોઈ હોય તો બૂમ પાડીને બોલાવો.", ring: "{name} ને ફોન કરો", ambulance: "એમ્બ્યુલન્સ બોલાવો", emergency: "તાત્કાલિક મદદ",
    calling: "{child} નો ફોન આવે છે", answer: "ફોન ઉપાડો", talking: "{child} સાથે વાત ચાલે છે",
    noMic: "ફોનને તમારો અવાજ સંભળાતો નથી. {child} ને માઇક ચાલુ કરવાનું કહો.", trouble: "અત્યારે વાત થઈ શકતી નથી. થોડી વાર પછી ફરી પ્રયત્ન કરો.",
  },
  malayalam: {
    greet: "നമസ്കാരം {you}", from: "{child} ന് വേണ്ടി ഹാൽചാൽ", start: "സംസാരിച്ചു തുടങ്ങാം", speaking: "കേൾക്കൂ…", listening: "പറഞ്ഞോളൂ, ഞങ്ങൾ കേൾക്കുന്നുണ്ട്", thinking: "ഒരു നിമിഷം…",
    again: "കേട്ടില്ല. ഒന്നുകൂടി പറയൂ.", speak: "സംസാരിക്കാൻ ഇവിടെ അമർത്തൂ", said: "ഞാൻ പറഞ്ഞു കഴിഞ്ഞു", end: "സംസാരം നിർത്താം", done: "നന്ദി {you}. നാളെ വീണ്ടും സംസാരിക്കാം.",
    sit: "ഇരിക്കൂ. എഴുന്നേൽക്കരുത്.", callOut: "അടുത്ത് ആരെങ്കിലും ഉണ്ടെങ്കിൽ വിളിക്കൂ.", ring: "{name} നെ വിളിക്കൂ", ambulance: "ആംബുലൻസ് വിളിക്കൂ", emergency: "അടിയന്തര സഹായം",
    calling: "{child} വിളിക്കുന്നു", answer: "ഫോൺ എടുക്കൂ", talking: "{child} മായി സംസാരിക്കുന്നു",
    noMic: "ഫോണിന് കേൾക്കാൻ പറ്റുന്നില്ല. മൈക്ക് ഓണാക്കാൻ {child} നോട് പറയൂ.", trouble: "ഇപ്പോൾ സംസാരിക്കാൻ പറ്റുന്നില്ല. കുറച്ചു കഴിഞ്ഞ് വീണ്ടും നോക്കൂ.",
  },
  odia: {
    greet: "ନମସ୍କାର {you}", from: "{child} ଙ୍କ ତରଫରୁ ହାଲଚାଲ", start: "କଥା ଆରମ୍ଭ କରନ୍ତୁ", speaking: "ଶୁଣନ୍ତୁ…", listening: "କୁହନ୍ତୁ, ଆମେ ଶୁଣୁଛୁ", thinking: "ଗୋଟିଏ ମିନିଟ୍…",
    again: "ଶୁଣାଗଲା ନାହିଁ। ଆଉ ଥରେ କୁହନ୍ତୁ।", speak: "କହିବା ପାଇଁ ଏଠି ଦବାନ୍ତୁ", said: "ମୋ କଥା ସରିଲା", end: "କଥା ଶେଷ କରନ୍ତୁ", done: "ଧନ୍ୟବାଦ {you}। କାଲି ପୁଣି କଥା ହେବା।",
    sit: "ବସିଯାଆନ୍ତୁ। ଉଠନ୍ତୁ ନାହିଁ।", callOut: "ପାଖରେ କେହି ଥିଲେ ଡାକନ୍ତୁ।", ring: "{name} ଙ୍କୁ ଫୋନ୍ କରନ୍ତୁ", ambulance: "ଆମ୍ବୁଲାନ୍ସ ଡାକନ୍ତୁ", emergency: "ଜରୁରୀ ସାହାଯ୍ୟ",
    calling: "{child} ଙ୍କ ଫୋନ୍ ଆସୁଛି", answer: "ଫୋନ୍ ଉଠାନ୍ତୁ", talking: "{child} ଙ୍କ ସହ କଥା ଚାଲିଛି",
    noMic: "ଫୋନ୍‌କୁ ଆପଣଙ୍କ କଥା ଶୁଭୁନାହିଁ। {child} ଙ୍କୁ ମାଇକ୍ ଚାଲୁ କରିବାକୁ କୁହନ୍ତୁ।", trouble: "ଏବେ କଥା ହୋଇପାରୁନାହିଁ। ଟିକେ ପରେ ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।",
  },
  punjabi: {
    greet: "ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ {you}", from: "{child} ਵੱਲੋਂ ਹਾਲਚਾਲ", start: "ਗੱਲ ਸ਼ੁਰੂ ਕਰੋ", speaking: "ਸੁਣੋ…", listening: "ਬੋਲੋ, ਅਸੀਂ ਸੁਣ ਰਹੇ ਹਾਂ", thinking: "ਇੱਕ ਮਿੰਟ…",
    again: "ਸੁਣਿਆ ਨਹੀਂ। ਫਿਰ ਬੋਲੋ।", speak: "ਬੋਲਣ ਲਈ ਇੱਥੇ ਦਬਾਓ", said: "ਮੇਰੀ ਗੱਲ ਪੂਰੀ ਹੋ ਗਈ", end: "ਗੱਲ ਖ਼ਤਮ ਕਰੋ", done: "ਧੰਨਵਾਦ {you}। ਕੱਲ੍ਹ ਫਿਰ ਗੱਲ ਕਰਾਂਗੇ।",
    sit: "ਬੈਠ ਜਾਓ। ਉੱਠਣਾ ਨਹੀਂ।", callOut: "ਨੇੜੇ ਕੋਈ ਹੋਵੇ ਤਾਂ ਆਵਾਜ਼ ਮਾਰੋ।", ring: "{name} ਨੂੰ ਫ਼ੋਨ ਕਰੋ", ambulance: "ਐਂਬੂਲੈਂਸ ਬੁਲਾਓ", emergency: "ਐਮਰਜੈਂਸੀ ਮਦਦ",
    calling: "{child} ਦਾ ਫ਼ੋਨ ਆ ਰਿਹਾ ਹੈ", answer: "ਫ਼ੋਨ ਚੁੱਕੋ", talking: "{child} ਨਾਲ ਗੱਲ ਹੋ ਰਹੀ ਹੈ",
    noMic: "ਫ਼ੋਨ ਨੂੰ ਤੁਹਾਡੀ ਆਵਾਜ਼ ਨਹੀਂ ਸੁਣ ਰਹੀ। {child} ਨੂੰ ਮਾਈਕ ਚਾਲੂ ਕਰਨ ਲਈ ਕਹੋ।", trouble: "ਹੁਣ ਗੱਲ ਨਹੀਂ ਹੋ ਪਾ ਰਹੀ। ਥੋੜ੍ਹੀ ਦੇਰ ਬਾਅਦ ਫਿਰ ਕੋਸ਼ਿਸ਼ ਕਰੋ।",
  },
};

/** The sample family's names in the two scripts they are read in, so their screens hold no English letters. */
const NAMES: Record<string, Partial<Record<LanguageId, string>>> = Object.fromEntries(([
  ["Rohan", "रोहन", "ரோஹன்"], ["Kulkarni Kaku", "कुलकर्णी काकू", "குல்கர்னி காக்கு"], ["Dr. Meera Joshi", "डॉ. मीरा जोशी", "டாக்டர் மீரா ஜோஷி"],
  ["Mani", "मणि", "மணி"], ["Dr. S. Lakshmanan", "डॉ. एस. लक्ष्मणन", "டாக்டர் எஸ். லக்ஷ்மணன்"], ["Lakshmi", "लक्ष्मी", "லக்ஷ்மி"],
] as const).map(([name, nagari, tamil]) => [name, { hinglish: nagari, hindi: nagari, marathi: nagari, tamil }]));
NAMES.Rohan = { ...NAMES.Rohan, telugu: "రోహన్", bengali: "রোহন", kannada: "ರೋಹನ್", gujarati: "રોહન", malayalam: "രോഹൻ", odia: "ରୋହନ", punjabi: "ਰੋਹਨ" };
/** A name in the parent's script where it is known. Any other name is shown as the family typed it. */
export const nativeName = (name: string, language: LanguageId) => NAMES[name.trim()]?.[language] ?? name;

/** The screen's words with the names filled in. `ring` still has its {name}. */
export function parentUi(language: LanguageId, names: { address: string; child: string }): ParentUi {
  const you = nativeAddress(names.address, language), child = nativeName(names.child, language);
  return Object.fromEntries(Object.entries(PARENT_UI[language]).map(([key, text]: [string, string]) =>
    [key, text.replaceAll("{you}", () => you).replaceAll("{child}", () => child)])) as unknown as ParentUi;
}

/** Things to say in an unscripted call, for someone who wants to see what Prism does. Demo Mode understands each one. */
const TABLET = "I missed my BP tablet", DIZZY = "I'm feeling dizzy", LONELY = "It feels lonely today";
export const EXAMPLES: Record<LanguageId, { text: string; english: string }[]> = {
  hinglish: [{ text: "BP की गोली रह गई", english: TABLET }, { text: "मुझे चक्कर आ रहा है", english: DIZZY }, { text: "Aaj ghar mein bahut akela lag raha hai", english: LONELY }],
  hindi: [{ text: "बीपी की गोली रह गई", english: TABLET }, { text: "मुझे चक्कर आ रहा है", english: DIZZY }, { text: "आज बहुत अकेलापन लग रहा है", english: LONELY }],
  marathi: [{ text: "BP ची गोळी घ्यायची राहिली", english: TABLET }, { text: "मला चक्कर येतेय", english: DIZZY }, { text: "आज खूप एकटं वाटतंय", english: LONELY }],
  tamil: [{ text: "BP மாத்திரை போட மறந்துட்டேன்", english: TABLET }, { text: "எனக்கு தலை சுத்துது", english: DIZZY }, { text: "இன்னைக்கு ரொம்ப தனிமையா இருக்கு", english: LONELY }],
  telugu: [{ text: "BP మాత్ర వేసుకోవడం మర్చిపోయాను", english: TABLET }, { text: "నాకు కళ్ళు తిరుగుతున్నాయి", english: DIZZY }, { text: "ఈరోజు చాలా ఒంటరిగా అనిపిస్తోంది", english: LONELY }],
  bengali: [{ text: "BP র ওষুধ খেতে ভুলে গেছি", english: TABLET }, { text: "আমার মাথা ঘুরছে", english: DIZZY }, { text: "আজ খুব একা লাগছে", english: LONELY }],
  kannada: [{ text: "BP ಮಾತ್ರೆ ತಗೊಳ್ಳೋಕೆ ಮರೆತುಬಿಟ್ಟೆ", english: TABLET }, { text: "ನನಗೆ ತಲೆ ಸುತ್ತುತ್ತಿದೆ", english: DIZZY }, { text: "ಇವತ್ತು ತುಂಬಾ ಒಂಟಿ ಅನಿಸ್ತಿದೆ", english: LONELY }],
  gujarati: [{ text: "BP ની ગોળી લેવાનું ભૂલી જવાયું", english: TABLET }, { text: "મને ચક્કર આવે છે", english: DIZZY }, { text: "આજે બહુ એકલું લાગે છે", english: LONELY }],
  malayalam: [{ text: "BP ഗുളിക കഴിക്കാൻ മറന്നു", english: TABLET }, { text: "എനിക്ക് തല കറങ്ങുന്നു", english: DIZZY }, { text: "ഇന്ന് വല്ലാത്ത ഏകാന്തത തോന്നുന്നു", english: LONELY }],
  odia: [{ text: "BP ଔଷଧ ଖାଇବାକୁ ଭୁଲିଗଲି", english: TABLET }, { text: "ମୋର ମୁଣ୍ଡ ବୁଲାଉଛି", english: DIZZY }, { text: "ଆଜି ବହୁତ ଏକା ଲାଗୁଛି", english: LONELY }],
  punjabi: [{ text: "BP ਦੀ ਗੋਲੀ ਖਾਣੀ ਭੁੱਲ ਗਈ", english: TABLET }, { text: "ਮੈਨੂੰ ਚੱਕਰ ਆ ਰਹੇ ਹਨ", english: DIZZY }, { text: "ਅੱਜ ਬਹੁਤ ਇਕੱਲਾਪਣ ਲੱਗ ਰਿਹਾ ਹੈ", english: LONELY }],
};
