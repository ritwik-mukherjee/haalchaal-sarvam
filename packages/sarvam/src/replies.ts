import { ADDRESS, nativeAddress } from "./address.ts";
import type { LanguageId } from "./languages.ts";

export { nativeAddress } from "./address.ts";

/** What the companion is called, to match its voice. A plain first name in every language, easier on the ear than a brand. */
export type VoiceGender = "female" | "male" | undefined;
const NAMES: Record<LanguageId | "english", [female: string, male: string]> = {
  english: ["Meena", "Mohan"], hinglish: ["मीना", "मोहन"], hindi: ["मीना", "मोहन"], marathi: ["मीना", "मोहन"], tamil: ["மீனா", "மோகன்"],
  telugu: ["మీనా", "మోహన్"], bengali: ["মীনা", "মোহন"], kannada: ["ಮೀನಾ", "ಮೋಹನ್"], gujarati: ["મીના", "મોહન"],
  malayalam: ["മീന", "മോഹൻ"], odia: ["ମୀନା", "ମୋହନ"], punjabi: ["ਮੀਨਾ", "ਮੋਹਨ"],
};
export const companionName = (language: LanguageId | "english", voice?: VoiceGender): string => NAMES[language][voice === "male" ? 1 : 0];

/** Demo Mode's fallback lines for unscripted talk. {you} is the parent's address, {child} the child's name, {me} the companion's. */
export type Intent = "opening" | "firstOpening" | "urgent" | "missed" | "good" | "low" | "story" | "check" | "askFood" | "askMedicine" | "askSleep" | "askMemory" | "more" | "bye";

export const REPLY_ENGLISH: Record<Intent, string> = {
  opening: "Namaste {you}! I'm {me}. {child} asked me to see how you are. How is your day going?",
  firstOpening: "Namaste {you}! I'm {me}, an AI companion. {child} asked me to see how you are. How is your day going?",
  urgent: "{you}, please sit down now and don't get up. If anyone is near, call out to them. I'm flagging this for {child} right now. If you have chest pain, trouble breathing, or one side of your body feels weak, call 108 for an ambulance, or 112.",
  missed: "Never mind, {you}, it happens. Please don't take a double dose to make up for the missed tablet. Ask the doctor whether to take it now. We'll let {child} know.",
  good: "That's very good to hear, {you}. What else happened today?",
  low: "I understand, {you}. I'm here, tell me more. Shall we ask {child} to call this evening?",
  story: "What a lovely memory, {you}! What happened next?",
  askFood: "I see, {you}. Have you eaten today?",
  askMedicine: "I see, {you}. Have you taken today's medicines?",
  askSleep: "I see, {you}. Did you sleep well last night?",
  askMemory: "{you}, is anything from your childhood on your mind today? Do tell me.",
  more: "I see, {you}. Tell me more.",
  check: "I see, {you}. Do you feel that way right now as well?",
  bye: "Take care, {you}. We'll talk again tomorrow.",
};

// Written by an AI. The openings, "urgent" and "missed" matter most: each needs a native speaker's eye before real use.
export const REPLIES: Record<LanguageId, Record<Intent, string>> = {
  hinglish: {
    opening: "नमस्ते {you}! मैं {me}। {child} ने कहा कि आपका हाल पूछ लूँ। कैसा जा रहा है आज का दिन?",
    firstOpening: "नमस्ते {you}! मैं {me}, एक AI साथी। {child} ने कहा कि आपका हाल पूछ लूँ। कैसा जा रहा है आज का दिन?",
    urgent: "{you}, अभी बैठ जाइए, उठिए मत। पास में कोई हो तो आवाज़ दीजिए। हम {child} के लिए अभी यह note कर रहे हैं। सीने में दर्द, साँस की तकलीफ़, या शरीर के एक तरफ़ कमज़ोरी लगे तो 108 पर ambulance बुलाइए, या 112 पर call कीजिए।",
    missed: "कोई बात नहीं {you}, हो जाता है। बस छूटी हुई tablet के बदले double dose मत लीजिए। अब लेनी है या नहीं, doctor से पूछ लीजिए। हम {child} को बता देंगे।",
    good: "ये तो बहुत अच्छी बात है, {you}। और आज क्या-क्या हुआ?",
    low: "समझ सकते हैं, {you}। हम यहीं हैं, बताइए। {child} को बोलें कि शाम को call करे?",
    story: "कितनी प्यारी याद है, {you}! फिर क्या हुआ?",
    askFood: "अच्छा, {you}। खाना खा लिया?",
    askMedicine: "अच्छा, {you}। आज की दवाई हो गई?",
    askSleep: "अच्छा, {you}। रात को नींद ठीक से आई?",
    askMemory: "{you}, आज बचपन की कोई बात याद आ रही है? सुनाइए ना।",
    more: "अच्छा, {you}। और बताइए।",
    check: "अच्छा, {you}। अभी इस वक़्त भी ऐसा लग रहा है?",
    bye: "अपना ध्यान रखिए, {you}। कल फिर बात करेंगे।",
  },
  hindi: {
    opening: "नमस्ते {you}! मैं {me}। {child} ने कहा कि आपका हाल पूछ लूँ। आज का दिन कैसा बीत रहा है?",
    firstOpening: "नमस्ते {you}! मैं {me}, एक AI साथी। {child} ने कहा कि आपका हाल पूछ लूँ। आज का दिन कैसा बीत रहा है?",
    urgent: "{you}, अभी बैठ जाइए और उठिए मत। पास में कोई हो तो उन्हें आवाज़ दीजिए। हम {child} के लिए यह अभी दर्ज कर रहे हैं। सीने में दर्द हो, साँस लेने में तकलीफ़ हो, या शरीर के एक तरफ़ कमज़ोरी लगे, तो 108 पर एम्बुलेंस बुलाइए या 112 पर फ़ोन कीजिए।",
    missed: "कोई बात नहीं {you}, ऐसा हो जाता है। बस छूटी हुई गोली के बदले दुगनी खुराक मत लीजिए। अब लेनी है या नहीं, यह डॉक्टर से पूछ लीजिए। हम {child} को बता देंगे।",
    good: "यह सुनकर बहुत अच्छा लगा, {you}। आज और क्या हुआ?",
    low: "हम समझते हैं, {you}। हम यहीं हैं, मन की बात कहिए। {child} से कहें कि शाम को फ़ोन करे?",
    story: "कितनी सुंदर याद है, {you}! फिर क्या हुआ?",
    askFood: "अच्छा, {you}। आज खाना खा लिया?",
    askMedicine: "अच्छा, {you}। आज की दवाई ले ली?",
    askSleep: "अच्छा, {you}। रात को नींद ठीक से आई?",
    askMemory: "{you}, आज बचपन की कोई बात याद आ रही है? सुनाइए ना।",
    more: "अच्छा, {you}। और बताइए।",
    check: "अच्छा, {you}। अभी इस समय भी ऐसा लग रहा है?",
    bye: "अपना ख़याल रखिए, {you}। कल फिर बात करेंगे।",
  },
  marathi: {
    opening: "नमस्कार {you}! मी {me}. {child} नं तुमची ख्यालीखुशाली विचारायला सांगितलंय. आजचा दिवस कसा चाललाय?",
    firstOpening: "नमस्कार {you}! मी {me}, एक AI सोबती. {child} नं तुमची ख्यालीखुशाली विचारायला सांगितलंय. आजचा दिवस कसा चाललाय?",
    urgent: "{you}, आत्ता खाली बसा, उठू नका. जवळ कोणी असेल तर त्यांना हाक मारा. आम्ही {child} साठी हे आत्ता नोंदवतोय. छातीत दुखत असेल, श्वास घ्यायला त्रास होत असेल किंवा शरीराची एक बाजू कमजोर वाटत असेल तर 108 ला फोन करून ॲम्ब्युलन्स बोलवा, किंवा 112 ला फोन करा.",
    missed: "काही हरकत नाही {you}, होतं असं. फक्त राहिलेल्या गोळीच्या बदल्यात दुप्पट डोस घेऊ नका. आता घ्यायची की नाही ते डॉक्टरांना विचारा. आम्ही {child} ला सांगतो.",
    good: "हे ऐकून खूप छान वाटलं, {you}. आज अजून काय काय झालं?",
    low: "समजतंय, {you}. आम्ही इथेच आहोत, बोला. {child} ला संध्याकाळी फोन करायला सांगू का?",
    story: "किती सुंदर आठवण, {you}! मग पुढे काय झालं?",
    askFood: "बरं, {you}. आज जेवण झालं का?",
    askMedicine: "बरं, {you}. आजची औषधं घेतली का?",
    askSleep: "बरं, {you}. रात्री झोप नीट लागली का?",
    askMemory: "{you}, लहानपणीची एखादी आठवण सांगा ना?",
    more: "बरं, {you}. अजून सांगा.",
    check: "बरं, {you}. आत्ता पण तसंच वाटतंय का?",
    bye: "काळजी घ्या, {you}. उद्या परत बोलूया.",
  },
  tamil: {
    opening: "வணக்கம் {you}! நான் {me}. உங்களை நலம் விசாரிக்கச் சொல்லி {child} சொன்னாங்க. இன்னைக்கு நாள் எப்படிப் போகுது?",
    firstOpening: "வணக்கம் {you}! நான் {me}, ஒரு AI உதவியாளர். உங்களை நலம் விசாரிக்கச் சொல்லி {child} சொன்னாங்க. இன்னைக்கு நாள் எப்படிப் போகுது?",
    urgent: "{you}, இப்பவே உட்காருங்க, எழுந்திருக்காதீங்க. பக்கத்துல யாராவது இருந்தா கூப்பிடுங்க. {child} பார்க்கறதுக்காக இதை இப்பவே குறிச்சு வைக்கறோம். நெஞ்சு வலியோ, மூச்சு விட கஷ்டமோ, உடம்புல ஒரு பக்கம் பலவீனமோ இருந்தா 108-க்கு ஃபோன் பண்ணி ஆம்புலன்ஸ் வரச் சொல்லுங்க, இல்லன்னா 112-க்கு ஃபோன் பண்ணுங்க.",
    missed: "பரவாயில்லை {you}, இது நடக்கறதுதான். விட்டுப்போன மாத்திரைக்குப் பதிலா டபுள் டோஸ் போடாதீங்க. இப்போ போடலாமான்னு டாக்டர் கிட்ட கேளுங்க. {child} கிட்ட நாங்க சொல்றோம்.",
    good: "கேட்கவே சந்தோஷமா இருக்கு, {you}. இன்னைக்கு வேற என்ன நடந்தது?",
    low: "புரியுது, {you}. நான் இங்கேயே இருக்கேன், சொல்லுங்க. சாயந்திரம் {child} கிட்ட கூப்பிடச் சொல்லட்டுமா?",
    story: "எவ்வளவு அழகான நினைவு, {you}! அப்புறம் என்ன ஆச்சு?",
    askFood: "சரி, {you}. சாப்பிட்டீங்களா?",
    askMedicine: "சரி, {you}. இன்னைக்கு மருந்து எடுத்துக்கிட்டீங்களா?",
    askSleep: "சரி, {you}. ராத்திரி நல்லா தூங்கினீங்களா?",
    askMemory: "{you}, சின்ன வயசு ஞாபகம் ஏதாவது சொல்லுங்களேன்?",
    more: "சரி, {you}. இன்னும் சொல்லுங்க.",
    check: "சரி, {you}. இப்பவும் அப்படித்தான் இருக்கா?",
    bye: "உடம்பைப் பார்த்துக்கோங்க, {you}. நாளைக்கு மறுபடியும் பேசலாம்.",
  },
  telugu: {
    opening: "నమస్కారం {you}! నేను {me}. మీ బాగోగులు అడగమని {child} చెప్పారు. ఈ రోజు ఎలా గడుస్తోంది?",
    firstOpening: "నమస్కారం {you}! నేను {me}, ఒక AI తోడు. మీ బాగోగులు అడగమని {child} చెప్పారు. ఈ రోజు ఎలా గడుస్తోంది?",
    urgent: "{you}, ఇప్పుడే కూర్చోండి, లేవకండి. దగ్గరలో ఎవరైనా ఉంటే పిలవండి. {child} కోసం దీన్ని ఇప్పుడే నమోదు చేస్తున్నాం. ఛాతీలో నొప్పిగా ఉన్నా, ఊపిరి ఆడకపోయినా, శరీరంలో ఒక వైపు బలహీనంగా అనిపించినా 108 కి ఫోన్ చేసి అంబులెన్స్ పిలవండి, లేదా 112 కి ఫోన్ చేయండి.",
    missed: "పర్వాలేదు {you}, అప్పుడప్పుడు అలా జరుగుతూ ఉంటుంది. మర్చిపోయిన మాత్రకు బదులుగా డబుల్ డోస్ వేసుకోకండి. ఇప్పుడు వేసుకోవాలా వద్దా అని డాక్టర్ని అడగండి. మేము {child} కి చెప్తాం.",
    good: "వినడానికి చాలా సంతోషంగా ఉంది, {you}. ఈ రోజు ఇంకేం జరిగింది?",
    low: "అర్థమవుతోంది, {you}. మేము ఇక్కడే ఉన్నాం, చెప్పండి. సాయంత్రం {child} ని ఫోన్ చేయమని చెప్పమంటారా?",
    story: "ఎంత అందమైన జ్ఞాపకం, {you}! తర్వాత ఏమైంది?",
    askFood: "సరే, {you}. భోజనం చేశారా?",
    askMedicine: "సరే, {you}. ఈ రోజు మందులు వేసుకున్నారా?",
    askSleep: "సరే, {you}. రాత్రి నిద్ర బాగా పట్టిందా?",
    askMemory: "{you}, మీ చిన్నప్పటి జ్ఞాపకం ఏదైనా చెప్తారా?",
    more: "సరే, {you}. ఇంకా చెప్పండి.",
    check: "సరే, {you}. ఇప్పుడు కూడా అలాగే ఉందా?",
    bye: "జాగ్రత్తగా ఉండండి, {you}. రేపు మళ్ళీ మాట్లాడుకుందాం.",
  },
  bengali: {
    opening: "নমস্কার {you}! আমি {me}। {child} আপনার খোঁজ নিতে বলেছে। আজ দিনটা কেমন কাটছে?",
    firstOpening: "নমস্কার {you}! আমি {me}, একজন AI সহায়ক। {child} আপনার খোঁজ নিতে বলেছে। আজ দিনটা কেমন কাটছে?",
    urgent: "{you}, এখনই বসে পড়ুন, উঠবেন না। কাছে কেউ থাকলে ডাকুন। আমরা {child}-এর জন্য এটা এখনই লিখে রাখছি। বুকে ব্যথা বা শ্বাসকষ্ট হলে, কিংবা শরীরের এক পাশ দুর্বল লাগলে 108 নম্বরে ফোন করে অ্যাম্বুলেন্স ডাকুন, অথবা 112 নম্বরে ফোন করুন।",
    missed: "কোনো ব্যাপার না {you}, এরকম হয়। শুধু বাদ পড়া ওষুধের বদলে ডবল ডোজ খাবেন না। এখন খাবেন কি না, ডাক্তারকে জিজ্ঞেস করুন। আমরা {child}-কে বলে দেব।",
    good: "শুনে খুব ভালো লাগল, {you}। আজ আর কী কী হলো?",
    low: "বুঝতে পারছি, {you}। আমি আছি, বলুন। {child}-কে সন্ধ্যায় ফোন করতে বলব?",
    story: "কী সুন্দর স্মৃতি, {you}! তারপর কী হলো?",
    askFood: "আচ্ছা, {you}। আজ খাওয়া হয়েছে?",
    askMedicine: "আচ্ছা, {you}। আজ ওষুধ খেয়েছেন?",
    askSleep: "আচ্ছা, {you}। রাতে ঘুম ভালো হয়েছে?",
    askMemory: "{you}, ছোটবেলার কোনো গল্প বলুন না?",
    more: "আচ্ছা, {you}। আরও বলুন।",
    check: "আচ্ছা, {you}। এখনও কি ওরকম লাগছে?",
    bye: "নিজের খেয়াল রাখবেন, {you}। কাল আবার কথা হবে।",
  },
  kannada: {
    opening: "ನಮಸ್ಕಾರ {you}! ನಾನು {me}. ನಿಮ್ಮ ಕ್ಷೇಮ ವಿಚಾರಿಸಲು {child} ಹೇಳಿದ್ದಾರೆ. ಇವತ್ತಿನ ದಿನ ಹೇಗೆ ಹೋಗ್ತಿದೆ?",
    firstOpening: "ನಮಸ್ಕಾರ {you}! ನಾನು {me}, ಒಂದು AI ಸಹಾಯಕ. ನಿಮ್ಮ ಕ್ಷೇಮ ವಿಚಾರಿಸಲು {child} ಹೇಳಿದ್ದಾರೆ. ಇವತ್ತಿನ ದಿನ ಹೇಗೆ ಹೋಗ್ತಿದೆ?",
    urgent: "{you}, ಈಗಲೇ ಕುಳಿತುಕೊಳ್ಳಿ, ಏಳಬೇಡಿ. ಹತ್ತಿರ ಯಾರಾದರೂ ಇದ್ದರೆ ಕೂಗಿ ಕರೆಯಿರಿ. {child} ಗಾಗಿ ಇದನ್ನು ಈಗಲೇ ದಾಖಲಿಸುತ್ತಿದ್ದೇವೆ. ಎದೆ ನೋವು, ಉಸಿರಾಟದ ತೊಂದರೆ ಇದ್ದರೆ, ಅಥವಾ ದೇಹದ ಒಂದು ಬದಿ ದುರ್ಬಲ ಅನಿಸಿದರೆ 108ಕ್ಕೆ ಕರೆ ಮಾಡಿ ಆಂಬ್ಯುಲೆನ್ಸ್ ಕರೆಸಿ, ಅಥವಾ 112ಕ್ಕೆ ಕರೆ ಮಾಡಿ.",
    missed: "ಪರವಾಗಿಲ್ಲ {you}, ಹೀಗಾಗುತ್ತದೆ. ಬಿಟ್ಟುಹೋದ ಮಾತ್ರೆಯ ಬದಲಿಗೆ ಡಬಲ್ ಡೋಸ್ ತೆಗೆದುಕೊಳ್ಳಬೇಡಿ. ಈಗ ತೆಗೆದುಕೊಳ್ಳಬೇಕೋ ಬೇಡವೋ ಅಂತ ಡಾಕ್ಟರನ್ನು ಕೇಳಿ. ನಾವು {child} ಗೆ ಹೇಳುತ್ತೇವೆ.",
    good: "ಕೇಳಿ ತುಂಬಾ ಸಂತೋಷವಾಯಿತು, {you}. ಇವತ್ತು ಇನ್ನೇನು ನಡೆಯಿತು?",
    low: "ಅರ್ಥವಾಗುತ್ತದೆ, {you}. ನಾವು ಇಲ್ಲೇ ಇದ್ದೇವೆ, ಹೇಳಿ. ಸಂಜೆ ಕರೆ ಮಾಡಲು {child} ಗೆ ಹೇಳೋಣವೇ?",
    story: "ಎಷ್ಟು ಸುಂದರವಾದ ನೆನಪು, {you}! ಆಮೇಲೆ ಏನಾಯಿತು?",
    askFood: "ಸರಿ, {you}. ಊಟ ಆಯ್ತಾ?",
    askMedicine: "ಸರಿ, {you}. ಇವತ್ತು ಔಷಧಿ ತೆಗೆದುಕೊಂಡಿರಾ?",
    askSleep: "ಸರಿ, {you}. ರಾತ್ರಿ ನಿದ್ದೆ ಚೆನ್ನಾಗಿ ಬಂತಾ?",
    askMemory: "{you}, ನಿಮ್ಮ ಚಿಕ್ಕಂದಿನ ನೆನಪು ಏನಾದರೂ ಹೇಳ್ತೀರಾ?",
    more: "ಸರಿ, {you}. ಇನ್ನೂ ಹೇಳಿ.",
    check: "ಸರಿ, {you}. ಈಗಲೂ ಹಾಗೇ ಅನಿಸ್ತಿದೆಯಾ?",
    bye: "ಆರೋಗ್ಯ ನೋಡಿಕೊಳ್ಳಿ, {you}. ನಾಳೆ ಮತ್ತೆ ಮಾತಾಡೋಣ.",
  },
  gujarati: {
    opening: "નમસ્તે {you}! હું {me}. {child} એ કહ્યું કે તમારા ખબરઅંતર પૂછી લઉં. આજનો દિવસ કેવો જાય છે?",
    firstOpening: "નમસ્તે {you}! હું {me}, એક AI સાથી. {child} એ કહ્યું કે તમારા ખબરઅંતર પૂછી લઉં. આજનો દિવસ કેવો જાય છે?",
    urgent: "{you}, હમણાં જ બેસી જાઓ, ઊભા ન થશો. નજીકમાં કોઈ હોય તો બૂમ પાડીને બોલાવો. અમે {child} માટે આ હમણાં જ નોંધીએ છીએ. છાતીમાં દુખાવો, શ્વાસની તકલીફ, કે શરીરની એક બાજુ નબળાઈ લાગે તો 108 પર ફોન કરીને એમ્બ્યુલન્સ બોલાવો, અથવા 112 પર ફોન કરો.",
    missed: "કંઈ વાંધો નહીં {you}, એવું થાય. બસ રહી ગયેલી ગોળીના બદલામાં ડબલ ડોઝ ન લેશો. હવે લેવી કે નહીં તે ડૉક્ટરને પૂછી લો. અમે {child} ને કહી દઈશું.",
    good: "સાંભળીને ખૂબ આનંદ થયો, {you}. આજે બીજું શું થયું?",
    low: "સમજાય છે, {you}. અમે અહીં જ છીએ, કહો. {child} ને સાંજે ફોન કરવાનું કહીએ?",
    story: "કેટલી સુંદર યાદ છે, {you}! પછી શું થયું?",
    askFood: "સારું, {you}. આજે જમ્યા?",
    askMedicine: "સારું, {you}. આજે દવા લીધી?",
    askSleep: "સારું, {you}. રાત્રે ઊંઘ બરાબર આવી?",
    askMemory: "{you}, નાનપણની કોઈ વાત કહો ને?",
    more: "સારું, {you}. બીજું કહો.",
    check: "સારું, {you}. અત્યારે પણ એવું લાગે છે?",
    bye: "ધ્યાન રાખજો, {you}. કાલે ફરી વાત કરીશું.",
  },
  malayalam: {
    opening: "നമസ്കാരം {you}! ഞാൻ {me}. വിശേഷങ്ങൾ ചോദിക്കാൻ {child} പറഞ്ഞു. ഇന്നത്തെ ദിവസം എങ്ങനെ പോകുന്നു?",
    firstOpening: "നമസ്കാരം {you}! ഞാൻ {me}, ഒരു AI സഹായി. വിശേഷങ്ങൾ ചോദിക്കാൻ {child} പറഞ്ഞു. ഇന്നത്തെ ദിവസം എങ്ങനെ പോകുന്നു?",
    urgent: "{you}, ഇപ്പോൾത്തന്നെ ഇരിക്കൂ, എഴുന്നേൽക്കരുത്. അടുത്ത് ആരെങ്കിലും ഉണ്ടെങ്കിൽ വിളിക്കൂ. ഇത് {child} അറിയണം, ഞങ്ങൾ ഇപ്പോൾ രേഖപ്പെടുത്തുന്നുണ്ട്. നെഞ്ചുവേദനയോ ശ്വാസതടസ്സമോ ശരീരത്തിന്റെ ഒരു വശത്ത് തളർച്ചയോ തോന്നിയാൽ 108-ൽ വിളിച്ച് ആംബുലൻസ് വരുത്തൂ, അല്ലെങ്കിൽ 112-ൽ വിളിക്കൂ.",
    missed: "സാരമില്ല {you}, അങ്ങനെയൊക്കെ സംഭവിക്കും. വിട്ടുപോയ ഗുളികയ്ക്ക് പകരം ഡബിൾ ഡോസ് കഴിക്കരുത്. ഇപ്പോൾ കഴിക്കണോ വേണ്ടയോ എന്ന് ഡോക്ടറോട് ചോദിക്കൂ. {child} കൂടി അറിഞ്ഞിരിക്കട്ടെ, ഞങ്ങൾ പറയാം.",
    good: "കേട്ടിട്ട് വളരെ സന്തോഷം, {you}. ഇന്ന് വേറെ എന്തൊക്കെ ഉണ്ടായി?",
    low: "മനസ്സിലാകുന്നുണ്ട്, {you}. ഞാൻ ഇവിടെത്തന്നെയുണ്ട്, പറയൂ. വൈകുന്നേരം {child} ഒന്ന് വിളിക്കണമെന്ന് പറയട്ടെ?",
    story: "എത്ര മനോഹരമായ ഓർമ്മ, {you}! പിന്നെ എന്തുണ്ടായി?",
    askFood: "ശരി, {you}. ഭക്ഷണം കഴിച്ചോ?",
    askMedicine: "ശരി, {you}. ഇന്ന് മരുന്ന് കഴിച്ചോ?",
    askSleep: "ശരി, {you}. രാത്രി നന്നായി ഉറങ്ങിയോ?",
    askMemory: "{you}, കുട്ടിക്കാലത്തെ ഒരു ഓർമ്മ പറയാമോ?",
    more: "ശരി, {you}. ഇനിയും പറയൂ.",
    check: "ശരി, {you}. ഇപ്പോഴും അങ്ങനെ തോന്നുന്നുണ്ടോ?",
    bye: "ശ്രദ്ധിക്കണേ, {you}. നാളെ വീണ്ടും സംസാരിക്കാം.",
  },
  odia: {
    opening: "ନମସ୍କାର {you}! ମୁଁ {me}। {child} ଆପଣଙ୍କ ଭଲମନ୍ଦ ପଚାରିବାକୁ କହିଛନ୍ତି। ଆଜି ଦିନଟା କେମିତି ଯାଉଛି?",
    firstOpening: "ନମସ୍କାର {you}! ମୁଁ {me}, ଜଣେ AI ସହାୟକ। {child} ଆପଣଙ୍କ ଭଲମନ୍ଦ ପଚାରିବାକୁ କହିଛନ୍ତି। ଆଜି ଦିନଟା କେମିତି ଯାଉଛି?",
    urgent: "{you}, ଏବେ ବସିଯାଆନ୍ତୁ, ଉଠନ୍ତୁ ନାହିଁ। ପାଖରେ କେହି ଥିଲେ ଡାକନ୍ତୁ। ଆମେ {child} ପାଇଁ ଏହା ଏବେ ଲେଖି ରଖୁଛୁ। ଛାତିରେ ଯନ୍ତ୍ରଣା, ନିଶ୍ୱାସ ନେବାରେ କଷ୍ଟ, କିମ୍ବା ଶରୀରର ଗୋଟିଏ ପାଖରେ ଦୁର୍ବଳତା ଲାଗିଲେ 108 କୁ ଫୋନ୍ କରି ଆମ୍ବୁଲାନ୍ସ ଡାକନ୍ତୁ, କିମ୍ବା 112 କୁ ଫୋନ୍ କରନ୍ତୁ।",
    missed: "କିଛି କଥା ନାହିଁ {you}, ଏମିତି ହୁଏ। ଛାଡ଼ିଯାଇଥିବା ଔଷଧ ବଦଳରେ ଡବଲ୍ ଡୋଜ୍ ଖାଆନ୍ତୁ ନାହିଁ। ଏବେ ଖାଇବେ କି ନାହିଁ ଡାକ୍ତରଙ୍କୁ ପଚାରନ୍ତୁ। ଆମେ {child} କୁ କହିବୁ।",
    good: "ଶୁଣି ବହୁତ ଖୁସି ଲାଗିଲା, {you}। ଆଜି ଆଉ କ'ଣ ହେଲା?",
    low: "ବୁଝିପାରୁଛି, {you}। ମୁଁ ଏଇଠି ଅଛି, କୁହନ୍ତୁ। ସନ୍ଧ୍ୟାରେ ଫୋନ୍ କରିବାକୁ {child} କୁ କହିବି କି?",
    story: "କେତେ ସୁନ୍ଦର ସ୍ମୃତି, {you}! ତା'ପରେ କ'ଣ ହେଲା?",
    askFood: "ଆଚ୍ଛା, {you}। ଆଜି ଖାଇଲେ କି?",
    askMedicine: "ଆଚ୍ଛା, {you}। ଆଜି ଔଷଧ ଖାଇଲେ କି?",
    askSleep: "ଆଚ୍ଛା, {you}। ରାତିରେ ନିଦ ଭଲ ହେଲା କି?",
    askMemory: "{you}, ପିଲାଦିନର କିଛି କଥା କୁହନ୍ତୁ ନା?",
    more: "ଆଚ୍ଛା, {you}। ଆଉ କୁହନ୍ତୁ।",
    check: "ଆଚ୍ଛା, {you}। ଏବେ ବି ସେମିତି ଲାଗୁଛି କି?",
    bye: "ନିଜର ଯତ୍ନ ନିଅନ୍ତୁ, {you}। କାଲି ପୁଣି କଥା ହେବା।",
  },
  punjabi: {
    opening: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ {you}! ਮੈਂ {me}। {child} ਨੇ ਕਿਹਾ ਕਿ ਤੁਹਾਡਾ ਹਾਲ ਪੁੱਛ ਲਵਾਂ। ਅੱਜ ਦਾ ਦਿਨ ਕਿਵੇਂ ਲੰਘ ਰਿਹਾ ਹੈ?",
    firstOpening: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ {you}! ਮੈਂ {me}, ਇੱਕ AI ਸਾਥੀ। {child} ਨੇ ਕਿਹਾ ਕਿ ਤੁਹਾਡਾ ਹਾਲ ਪੁੱਛ ਲਵਾਂ। ਅੱਜ ਦਾ ਦਿਨ ਕਿਵੇਂ ਲੰਘ ਰਿਹਾ ਹੈ?",
    urgent: "{you}, ਹੁਣੇ ਬੈਠ ਜਾਓ, ਉੱਠਣਾ ਨਹੀਂ। ਨੇੜੇ ਕੋਈ ਹੋਵੇ ਤਾਂ ਆਵਾਜ਼ ਮਾਰੋ। ਅਸੀਂ {child} ਲਈ ਇਹ ਹੁਣੇ ਨੋਟ ਕਰ ਰਹੇ ਹਾਂ। ਛਾਤੀ ਵਿੱਚ ਦਰਦ, ਸਾਹ ਦੀ ਤਕਲੀਫ਼, ਜਾਂ ਸਰੀਰ ਦੇ ਇੱਕ ਪਾਸੇ ਕਮਜ਼ੋਰੀ ਲੱਗੇ ਤਾਂ 108 'ਤੇ ਫ਼ੋਨ ਕਰਕੇ ਐਂਬੂਲੈਂਸ ਬੁਲਾਓ, ਜਾਂ 112 'ਤੇ ਫ਼ੋਨ ਕਰੋ।",
    missed: "ਕੋਈ ਗੱਲ ਨਹੀਂ {you}, ਹੋ ਜਾਂਦਾ ਹੈ। ਬੱਸ ਰਹਿ ਗਈ ਗੋਲੀ ਦੇ ਬਦਲੇ ਡਬਲ ਡੋਜ਼ ਨਾ ਲਿਓ। ਹੁਣ ਲੈਣੀ ਹੈ ਜਾਂ ਨਹੀਂ, ਡਾਕਟਰ ਨੂੰ ਪੁੱਛ ਲਓ। ਅਸੀਂ {child} ਨੂੰ ਦੱਸ ਦਿਆਂਗੇ।",
    good: "ਸੁਣ ਕੇ ਬਹੁਤ ਚੰਗਾ ਲੱਗਾ, {you}। ਅੱਜ ਹੋਰ ਕੀ ਹੋਇਆ?",
    low: "ਅਸੀਂ ਸਮਝਦੇ ਹਾਂ, {you}। ਅਸੀਂ ਇੱਥੇ ਹੀ ਹਾਂ, ਦੱਸੋ। {child} ਨੂੰ ਸ਼ਾਮ ਨੂੰ ਫ਼ੋਨ ਕਰਨ ਲਈ ਕਹੀਏ?",
    story: "ਕਿੰਨੀ ਸੋਹਣੀ ਯਾਦ ਹੈ, {you}! ਫਿਰ ਕੀ ਹੋਇਆ?",
    askFood: "ਅੱਛਾ, {you}। ਅੱਜ ਰੋਟੀ ਖਾ ਲਈ?",
    askMedicine: "ਅੱਛਾ, {you}। ਅੱਜ ਦੀ ਦਵਾਈ ਲੈ ਲਈ?",
    askSleep: "ਅੱਛਾ, {you}। ਰਾਤ ਨੂੰ ਨੀਂਦ ਠੀਕ ਆਈ?",
    askMemory: "{you}, ਬਚਪਨ ਦੀ ਕੋਈ ਗੱਲ ਸੁਣਾਓ ਨਾ?",
    more: "ਅੱਛਾ, {you}। ਹੋਰ ਦੱਸੋ।",
    check: "ਅੱਛਾ, {you}। ਹੁਣ ਵੀ ਉਵੇਂ ਲੱਗ ਰਿਹਾ ਹੈ?",
    bye: "ਆਪਣਾ ਖ਼ਿਆਲ ਰੱਖਿਓ, {you}। ਕੱਲ੍ਹ ਫਿਰ ਗੱਲ ਕਰਾਂਗੇ।",
  },
};

const fill = (template: string, you: string, child: string, me = "") => template.replaceAll("{you}", () => you).replaceAll("{child}", () => child).replaceAll("{me}", () => me);

export const renderReply = (language: LanguageId, intent: Intent, names: { address: string; child: string; voice?: VoiceGender }): string =>
  fill(REPLIES[language][intent], nativeAddress(names.address, language), names.child, companionName(language, names.voice));

/** The first line of an unscripted call: who is calling, who asked it to, then their day. On the very first call it also says, once, that it is an AI.
 *  A fixed line, so the call starts without waiting for the model. The default name is for voice checks only. */
export const openingLine = (language: LanguageId, address: string, child = "Rohan", voice?: VoiceGender, first = false): string =>
  renderReply(language, first ? "firstOpening" : "opening", { address, child, voice });

export const openingEnglish = (address: string, child: string, voice?: VoiceGender, first = false): string =>
  fill(REPLY_ENGLISH[first ? "firstOpening" : "opening"], address, child, companionName("english", voice));

/** How a family message is read out. Fixed text, so the language model never touches the family's words. */
export const MESSAGE_ENGLISH = "There is a message from {from}: {text} Would you like to say something back?";
// Written by an AI, and it speaks for the family: each needs a native speaker's eye before real use.
export const MESSAGE_LINES: Record<LanguageId, string> = {
  hinglish: "आपके लिए {from} का एक message है: {text} जवाब में कुछ कहना है आपको?",
  hindi: "आपके लिए {from} का एक संदेश है: {text} क्या आपको जवाब में कुछ कहना है?",
  marathi: "तुमच्यासाठी {from} कडून एक निरोप आहे: {text} तुम्हाला उत्तरात काही सांगायचं आहे का?",
  tamil: "உங்களுக்கு {from} கிட்ட இருந்து ஒரு செய்தி வந்திருக்கு: {text} பதிலுக்கு ஏதாவது சொல்றீங்களா?",
  telugu: "మీ కోసం {from} నుంచి ఒక సందేశం వచ్చింది: {text} జవాబుగా ఏమైనా చెప్తారా?",
  bengali: "আপনার জন্য {from}-এর একটা বার্তা আছে: {text} উত্তরে কিছু বলবেন?",
  kannada: "ನಿಮಗೆ {from} ಕಡೆಯಿಂದ ಒಂದು ಸಂದೇಶ ಬಂದಿದೆ: {text} ಉತ್ತರವಾಗಿ ಏನಾದರೂ ಹೇಳ್ತೀರಾ?",
  gujarati: "તમારા માટે {from} નો એક સંદેશો છે: {text} તમારે જવાબમાં કંઈ કહેવું છે?",
  malayalam: "{from} ഒരു സന്ദേശം അയച്ചിട്ടുണ്ട്: {text} മറുപടിയായി എന്തെങ്കിലും പറയണോ?",
  odia: "ଆପଣଙ୍କ ପାଇଁ {from} ପାଖରୁ ଗୋଟିଏ ବାର୍ତ୍ତା ଆସିଛି: {text} ଉତ୍ତରରେ କିଛି କହିବେ କି?",
  punjabi: "ਤੁਹਾਡੇ ਲਈ {from} ਦਾ ਇੱਕ ਸੁਨੇਹਾ ਹੈ: {text} ਤੁਸੀਂ ਜਵਾਬ ਵਿੱਚ ਕੁਝ ਕਹਿਣਾ ਹੈ?",
};
/** The opening with a message in it. The message takes the place of the opening's own question, so only one thing is asked. */
function addMessage(opening: string, template: string, stop: string, from: string, text: string): string {
  const words = /[.!?।॥…]["”'’)]?$/.test(text) ? text : `${text}${stop}`;
  const line = template.replace(/\{(from|text)\}/g, (_, key: string) => (key === "from" ? from : words));
  return `${opening.replace(/[^।॥.!?]+\?\s*$/, "").trim()} ${line}`;
}
export function openingWithMessage(language: LanguageId, opening: { text: string; english: string }, message: { from: string; text: string; spoken: string | null }): { text: string; english: string } {
  const stop = ["hinglish", "hindi", "bengali", "odia", "punjabi"].includes(language) ? "।" : ".";
  return {
    text: addMessage(opening.text, MESSAGE_LINES[language], stop, message.from, message.spoken ?? message.text),
    // The family typed it, so the English needs no translating back.
    english: addMessage(opening.english, MESSAGE_ENGLISH, ".", message.from, message.text),
  };
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const patterns = (Object.keys(REPLIES) as LanguageId[]).flatMap((language) =>
  (Object.keys(REPLIES[language]) as Intent[]).map((intent) => {
    const order: string[] = [];
    const source = REPLIES[language][intent].split(/(\{you\}|\{child\}|\{me\})/).map((part) => {
      if (!/^\{(?:you|child|me)\}$/.test(part)) return escape(part);
      order.push(part);
      return "(.+?)";
    }).join("");
    return { language, intent, order, regex: new RegExp(`^${source}$`) };
  }));

/** English for a line this module produced, or null for any other text. */
export function replyToEnglish(text: string): string | null {
  for (const { language, intent, order, regex } of patterns) {
    const match = regex.exec(text);
    if (!match) continue;
    const value = (name: string) => match[order.indexOf(name) + 1] ?? "";
    const you = value("{you}");
    const latin = Object.keys(ADDRESS).find((key) => ADDRESS[key]![language] === you);
    return fill(REPLY_ENGLISH[intent], latin ? latin[0]!.toUpperCase() + latin.slice(1) : you, value("{child}"), companionName("english", value("{me}") === companionName(language, "male") ? "male" : "female"));
  }
  return null;
}
