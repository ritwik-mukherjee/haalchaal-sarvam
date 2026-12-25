import type { LanguageId } from "./languages.ts";

/** Demo Mode's fallback lines for unscripted talk. {you} is the parent's address, {child} the child's name. */
export type Intent = "opening" | "urgent" | "missed" | "good" | "low" | "story" | "check" | "askFood" | "askMedicine" | "askSleep" | "askMemory" | "more" | "bye";

export const REPLY_ENGLISH: Record<Intent, string> = {
  opening: "Namaste {you}! How are you today?",
  urgent: "{you}, please sit down now and don't get up. We're letting {child} know. If you have chest pain or trouble breathing, call 112.",
  missed: "Never mind, {you}, it happens. Please don't take two tablets together. Ask the doctor, and we'll tell {child}.",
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

export const REPLIES: Record<LanguageId, Record<Intent, string>> = {
  hinglish: {
    opening: "नमस्ते {you}! आज कैसी तबीयत है?",
    urgent: "{you}, अभी बैठ जाइए, उठिए मत। हम {child} को बता रहे हैं। सीने में दर्द या साँस की तकलीफ़ हो तो 112 पर call कीजिए।",
    missed: "कोई बात नहीं {you}, हो जाता है। बस दो tablet एक साथ मत लीजिए। Doctor से पूछ लीजिए, हम {child} को बता देंगे।",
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
    opening: "नमस्ते {you}! आज आपकी तबीयत कैसी है?",
    urgent: "{you}, अभी बैठ जाइए और उठिए मत। हम {child} को ख़बर दे रहे हैं। सीने में दर्द या साँस लेने में तकलीफ़ हो तो 112 पर फ़ोन कीजिए।",
    missed: "कोई बात नहीं {you}, ऐसा हो जाता है। बस दो गोलियाँ एक साथ मत लीजिए। डॉक्टर से पूछ लीजिए, हम {child} को बता देंगे।",
    good: "यह सुनकर बहुत अच्छा लगा, {you}। आज और क्या हुआ?",
    low: "हम समझते हैं, {you}। हम यहीं हैं, मन की बात कहिए। {child} से कहें कि शाम को फ़ोन करे?",
    story: "कितनी सुंदर याद है, {you}! फिर क्या हुआ?",
    askFood: "अच्छा, {you}। आज खाना खा लिया?",
    askMedicine: "अच्छा, {you}। दवाई ले ली?",
    askSleep: "अच्छा, {you}। रात को नींद ठीक से आई?",
    askMemory: "{you}, आज बचपन की कोई बात याद आ रही है? सुनाइए ना।",
    more: "अच्छा, {you}। और बताइए।",
    check: "अच्छा, {you}। अभी इस समय भी ऐसा लग रहा है?",
    bye: "अपना ख़याल रखिए, {you}। कल फिर बात करेंगे।",
  },
  marathi: {
    opening: "नमस्कार {you}! आज तब्येत कशी आहे?",
    urgent: "{you}, आत्ता खाली बसा, उठू नका. आम्ही {child} ला कळवतोय. छातीत दुखत असेल किंवा श्वास घ्यायला त्रास होत असेल तर 112 ला फोन करा.",
    missed: "काही हरकत नाही {you}, होतं असं. फक्त दोन गोळ्या एकदम घेऊ नका. डॉक्टरांना विचारा, आम्ही {child} ला सांगतो.",
    good: "हे ऐकून खूप छान वाटलं, {you}. आज अजून काय काय झालं?",
    low: "समजतंय, {you}. आम्ही इथेच आहोत, बोला. {child} ला संध्याकाळी फोन करायला सांगू का?",
    story: "किती सुंदर आठवण, {you}! मग पुढे काय झालं?",
    askFood: "बरं, {you}. आज जेवण झालं का?",
    askMedicine: "बरं, {you}. औषधं घेतली का?",
    askSleep: "बरं, {you}. रात्री झोप नीट लागली का?",
    askMemory: "{you}, लहानपणीची एखादी आठवण सांगा ना?",
    more: "बरं, {you}. अजून सांगा.",
    check: "बरं, {you}. आत्ता पण तसंच वाटतंय का?",
    bye: "काळजी घ्या, {you}. उद्या परत बोलूया.",
  },
  tamil: {
    opening: "வணக்கம் {you}! இன்னைக்கு எப்படி இருக்கீங்க?",
    urgent: "{you}, இப்பவே உட்காருங்க, எழுந்திருக்காதீங்க. {child} கிட்ட சொல்றோம். நெஞ்சு வலி அல்லது மூச்சு விட கஷ்டமா இருந்தா 112-க்கு கூப்பிடுங்க.",
    missed: "பரவாயில்லை {you}, இது நடக்கறதுதான். ரெண்டு மாத்திரை சேர்த்து போடாதீங்க. டாக்டர் கிட்ட கேளுங்க, {child} கிட்ட நாங்க சொல்றோம்.",
    good: "கேட்கவே சந்தோஷமா இருக்கு, {you}. இன்னைக்கு வேற என்ன நடந்தது?",
    low: "புரியுது, {you}. நாங்க இங்கேயே இருக்கோம், சொல்லுங்க. சாயந்திரம் {child} கூப்பிடச் சொல்லட்டுமா?",
    story: "எவ்வளவு அழகான நினைவு, {you}! அப்புறம் என்ன ஆச்சு?",
    askFood: "சரி, {you}. சாப்பிட்டீங்களா?",
    askMedicine: "சரி, {you}. இன்னைக்கு மருந்து எடுத்துக்கிட்டீங்களா?",
    askSleep: "சரி, {you}. ராத்திரி நல்லா தூங்கினீங்களா?",
    askMemory: "{you}, சின்ன வயசு ஞாபகம் ஏதாவது சொல்லுங்களேன்?",
    more: "சரி, {you}. அப்புறம் சொல்லுங்க.",
    check: "சரி, {you}. இப்பவும் அப்படித்தான் இருக்கா?",
    bye: "உடம்பைப் பார்த்துக்கோங்க, {you}. நாளைக்கு மறுபடியும் பேசலாம்.",
  },
  telugu: {
    opening: "నమస్కారం {you}! ఈ రోజు ఎలా ఉన్నారు?",
    urgent: "{you}, ఇప్పుడే కూర్చోండి, లేవకండి. మేము {child} కి చెప్తున్నాం. ఛాతీ నొప్పి గానీ ఊపిరి ఇబ్బంది గానీ ఉంటే 112 కి ఫోన్ చేయండి.",
    missed: "పర్వాలేదు {you}, అలా జరుగుతుంది. రెండు మాత్రలు ఒకేసారి వేసుకోకండి. డాక్టర్ని అడగండి, మేము {child} కి చెప్తాం.",
    good: "వినడానికి చాలా సంతోషంగా ఉంది, {you}. ఈ రోజు ఇంకేం జరిగింది?",
    low: "అర్థమైంది, {you}. మేము ఇక్కడే ఉన్నాం, చెప్పండి. సాయంత్రం {child} ని ఫోన్ చేయమని చెప్పమంటారా?",
    story: "ఎంత అందమైన జ్ఞాపకం, {you}! తర్వాత ఏమైంది?",
    askFood: "సరే, {you}. భోజనం చేశారా?",
    askMedicine: "సరే, {you}. ఈ రోజు మందులు వేసుకున్నారా?",
    askSleep: "సరే, {you}. రాత్రి నిద్ర బాగా పట్టిందా?",
    askMemory: "{you}, మీ చిన్నప్పటి జ్ఞాపకం ఏదైనా చెప్పండి?",
    more: "సరే, {you}. ఇంకా చెప్పండి.",
    check: "సరే, {you}. ఇప్పుడు కూడా అలాగే ఉందా?",
    bye: "జాగ్రత్తగా ఉండండి, {you}. రేపు మళ్ళీ మాట్లాడుకుందాం.",
  },
  bengali: {
    opening: "নমস্কার {you}! আজ কেমন আছেন?",
    urgent: "{you}, এখনই বসে পড়ুন, উঠবেন না। আমরা {child} কে জানাচ্ছি। বুকে ব্যথা বা শ্বাসকষ্ট হলে 112 নম্বরে ফোন করুন।",
    missed: "কোনো ব্যাপার না {you}, এরকম হয়। শুধু দুটো ওষুধ একসঙ্গে খাবেন না। ডাক্তারকে জিজ্ঞেস করুন, আমরা {child} কে বলে দেব।",
    good: "শুনে খুব ভালো লাগল, {you}। আজ আর কী কী হলো?",
    low: "বুঝতে পারছি, {you}। আমরা এখানেই আছি, বলুন। {child} কে সন্ধ্যায় ফোন করতে বলব?",
    story: "কী সুন্দর স্মৃতি, {you}! তারপর কী হলো?",
    askFood: "আচ্ছা, {you}। আজ খাওয়া হয়েছে?",
    askMedicine: "আচ্ছা, {you}। ওষুধ খেয়েছেন?",
    askSleep: "আচ্ছা, {you}। রাতে ঘুম ভালো হয়েছে?",
    askMemory: "{you}, ছোটবেলার কোনো গল্প বলুন না?",
    more: "আচ্ছা, {you}। আর বলুন।",
    check: "আচ্ছা, {you}। এখনও কি ওরকম লাগছে?",
    bye: "নিজের খেয়াল রাখবেন, {you}। কাল আবার কথা হবে।",
  },
  kannada: {
    opening: "ನಮಸ್ಕಾರ {you}! ಇವತ್ತು ಹೇಗಿದ್ದೀರಿ?",
    urgent: "{you}, ಈಗಲೇ ಕುಳಿತುಕೊಳ್ಳಿ, ಏಳಬೇಡಿ. ನಾವು {child} ಗೆ ತಿಳಿಸುತ್ತಿದ್ದೇವೆ. ಎದೆ ನೋವು ಅಥವಾ ಉಸಿರಾಟದ ತೊಂದರೆ ಇದ್ದರೆ 112 ಗೆ ಕರೆ ಮಾಡಿ.",
    missed: "ಪರವಾಗಿಲ್ಲ {you}, ಹೀಗಾಗುತ್ತದೆ. ಎರಡು ಮಾತ್ರೆ ಒಟ್ಟಿಗೆ ತೆಗೆದುಕೊಳ್ಳಬೇಡಿ. ಡಾಕ್ಟರನ್ನು ಕೇಳಿ, ನಾವು {child} ಗೆ ಹೇಳುತ್ತೇವೆ.",
    good: "ಕೇಳಿ ತುಂಬಾ ಸಂತೋಷವಾಯಿತು, {you}. ಇವತ್ತು ಇನ್ನೇನು ನಡೆಯಿತು?",
    low: "ಅರ್ಥವಾಗುತ್ತದೆ, {you}. ನಾವು ಇಲ್ಲೇ ಇದ್ದೇವೆ, ಹೇಳಿ. ಸಂಜೆ ಕರೆ ಮಾಡಲು {child} ಗೆ ಹೇಳೋಣವೇ?",
    story: "ಎಷ್ಟು ಸುಂದರವಾದ ನೆನಪು, {you}! ಆಮೇಲೆ ಏನಾಯಿತು?",
    askFood: "ಸರಿ, {you}. ಊಟ ಆಯ್ತಾ?",
    askMedicine: "ಸರಿ, {you}. ಇವತ್ತು ಔಷಧಿ ತೆಗೆದುಕೊಂಡಿರಾ?",
    askSleep: "ಸರಿ, {you}. ರಾತ್ರಿ ನಿದ್ದೆ ಚೆನ್ನಾಗಿ ಬಂತಾ?",
    askMemory: "{you}, ನಿಮ್ಮ ಚಿಕ್ಕಂದಿನ ನೆನಪು ಏನಾದರೂ ಹೇಳಿ?",
    more: "ಸರಿ, {you}. ಇನ್ನೂ ಹೇಳಿ.",
    check: "ಸರಿ, {you}. ಈಗಲೂ ಹಾಗೇ ಅನಿಸ್ತಿದೆಯಾ?",
    bye: "ಆರೋಗ್ಯ ನೋಡಿಕೊಳ್ಳಿ, {you}. ನಾಳೆ ಮತ್ತೆ ಮಾತಾಡೋಣ.",
  },
  gujarati: {
    opening: "નમસ્તે {you}! આજે તબિયત કેમ છે?",
    urgent: "{you}, હમણાં જ બેસી જાઓ, ઊભા ન થશો. અમે {child} ને જણાવીએ છીએ. છાતીમાં દુખાવો કે શ્વાસની તકલીફ હોય તો 112 પર ફોન કરો.",
    missed: "કંઈ વાંધો નહીં {you}, એવું થાય. બસ બે ગોળી સાથે ન લેશો. ડૉક્ટરને પૂછી લો, અમે {child} ને કહી દઈશું.",
    good: "સાંભળીને ખૂબ આનંદ થયો, {you}. આજે બીજું શું થયું?",
    low: "સમજાય છે, {you}. અમે અહીં જ છીએ, કહો. {child} ને સાંજે ફોન કરવાનું કહીએ?",
    story: "કેટલી સુંદર યાદ છે, {you}! પછી શું થયું?",
    askFood: "સારું, {you}. આજે જમ્યા?",
    askMedicine: "સારું, {you}. દવા લીધી?",
    askSleep: "સારું, {you}. રાત્રે ઊંઘ બરાબર આવી?",
    askMemory: "{you}, નાનપણની કોઈ વાત કહો ને?",
    more: "સારું, {you}. બીજું કહો.",
    check: "સારું, {you}. અત્યારે પણ એવું લાગે છે?",
    bye: "ધ્યાન રાખજો, {you}. કાલે ફરી વાત કરીશું.",
  },
  malayalam: {
    opening: "നമസ്കാരം {you}! ഇന്ന് എങ്ങനെയുണ്ട്?",
    urgent: "{you}, ഇപ്പോൾത്തന്നെ ഇരിക്കൂ, എഴുന്നേൽക്കരുത്. ഞങ്ങൾ {child} നെ അറിയിക്കുന്നുണ്ട്. നെഞ്ചുവേദനയോ ശ്വാസതടസ്സമോ ഉണ്ടെങ്കിൽ 112 ൽ വിളിക്കൂ.",
    missed: "സാരമില്ല {you}, അങ്ങനെ സംഭവിക്കും. രണ്ട് ഗുളിക ഒരുമിച്ച് കഴിക്കരുത്. ഡോക്ടറോട് ചോദിക്കൂ, ഞങ്ങൾ {child} നോട് പറയാം.",
    good: "കേട്ടിട്ട് വളരെ സന്തോഷം, {you}. ഇന്ന് വേറെ എന്തൊക്കെ ഉണ്ടായി?",
    low: "മനസ്സിലാകുന്നു, {you}. ഞങ്ങൾ ഇവിടെയുണ്ട്, പറയൂ. വൈകുന്നേരം വിളിക്കാൻ {child} നോട് പറയട്ടെ?",
    story: "എത്ര മനോഹരമായ ഓർമ്മ, {you}! പിന്നെ എന്തുണ്ടായി?",
    askFood: "ശരി, {you}. ഭക്ഷണം കഴിച്ചോ?",
    askMedicine: "ശരി, {you}. ഇന്ന് മരുന്ന് കഴിച്ചോ?",
    askSleep: "ശരി, {you}. രാത്രി നന്നായി ഉറങ്ങിയോ?",
    askMemory: "{you}, കുട്ടിക്കാലത്തെ ഒരു ഓർമ്മ പറയാമോ?",
    more: "ശരി, {you}. പിന്നെ പറയൂ.",
    check: "ശരി, {you}. ഇപ്പോഴും അങ്ങനെ തോന്നുന്നുണ്ടോ?",
    bye: "ശ്രദ്ധിക്കണേ, {you}. നാളെ വീണ്ടും സംസാരിക്കാം.",
  },
  odia: {
    opening: "ନମସ୍କାର {you}! ଆଜି କେମିତି ଅଛନ୍ତି?",
    urgent: "{you}, ଏବେ ବସିଯାଆନ୍ତୁ, ଉଠନ୍ତୁ ନାହିଁ। ଆମେ {child} ଙ୍କୁ ଜଣାଉଛୁ। ଛାତିରେ ଯନ୍ତ୍ରଣା କିମ୍ବା ନିଶ୍ୱାସ ନେବାରେ କଷ୍ଟ ହେଲେ 112 କୁ ଫୋନ୍ କରନ୍ତୁ।",
    missed: "କିଛି କଥା ନାହିଁ {you}, ଏମିତି ହୁଏ। ଦୁଇଟି ଔଷଧ ଏକାଠି ଖାଆନ୍ତୁ ନାହିଁ। ଡାକ୍ତରଙ୍କୁ ପଚାରନ୍ତୁ, ଆମେ {child} ଙ୍କୁ କହିବୁ।",
    good: "ଶୁଣି ବହୁତ ଖୁସି ଲାଗିଲା, {you}। ଆଜି ଆଉ କ'ଣ ହେଲା?",
    low: "ବୁଝୁଛୁ, {you}। ଆମେ ଏଠି ଅଛୁ, କୁହନ୍ତୁ। ସନ୍ଧ୍ୟାରେ ଫୋନ୍ କରିବାକୁ {child} ଙ୍କୁ କହିବୁ କି?",
    story: "କେତେ ସୁନ୍ଦର ସ୍ମୃତି, {you}! ତା'ପରେ କ'ଣ ହେଲା?",
    askFood: "ଆଚ୍ଛା, {you}। ଆଜି ଖାଇଲେ କି?",
    askMedicine: "ଆଚ୍ଛା, {you}। ଔଷଧ ଖାଇଲେ କି?",
    askSleep: "ଆଚ୍ଛା, {you}। ରାତିରେ ନିଦ ଭଲ ହେଲା କି?",
    askMemory: "{you}, ପିଲାଦିନର କିଛି କଥା କୁହନ୍ତୁ ନା?",
    more: "ଆଚ୍ଛା, {you}। ଆଉ କୁହନ୍ତୁ।",
    check: "ଆଚ୍ଛା, {you}। ଏବେ ବି ସେମିତି ଲାଗୁଛି କି?",
    bye: "ନିଜର ଯତ୍ନ ନିଅନ୍ତୁ, {you}। କାଲି ପୁଣି କଥା ହେବା।",
  },
  punjabi: {
    opening: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ {you}! ਅੱਜ ਕੀ ਹਾਲ ਹੈ?",
    urgent: "{you}, ਹੁਣੇ ਬੈਠ ਜਾਓ, ਉੱਠੋ ਨਾ। ਅਸੀਂ {child} ਨੂੰ ਦੱਸ ਰਹੇ ਹਾਂ। ਛਾਤੀ ਵਿੱਚ ਦਰਦ ਜਾਂ ਸਾਹ ਦੀ ਤਕਲੀਫ਼ ਹੋਵੇ ਤਾਂ 112 ਤੇ ਫ਼ੋਨ ਕਰੋ।",
    missed: "ਕੋਈ ਗੱਲ ਨਹੀਂ {you}, ਹੋ ਜਾਂਦਾ ਹੈ। ਬੱਸ ਦੋ ਗੋਲੀਆਂ ਇਕੱਠੀਆਂ ਨਾ ਲਿਓ। ਡਾਕਟਰ ਨੂੰ ਪੁੱਛ ਲਓ, ਅਸੀਂ {child} ਨੂੰ ਦੱਸ ਦਿਆਂਗੇ।",
    good: "ਸੁਣ ਕੇ ਬਹੁਤ ਚੰਗਾ ਲੱਗਾ, {you}। ਅੱਜ ਹੋਰ ਕੀ ਹੋਇਆ?",
    low: "ਅਸੀਂ ਸਮਝਦੇ ਹਾਂ, {you}। ਅਸੀਂ ਇੱਥੇ ਹੀ ਹਾਂ, ਦੱਸੋ। {child} ਨੂੰ ਸ਼ਾਮ ਨੂੰ ਫ਼ੋਨ ਕਰਨ ਲਈ ਕਹੀਏ?",
    story: "ਕਿੰਨੀ ਸੋਹਣੀ ਯਾਦ ਹੈ, {you}! ਫਿਰ ਕੀ ਹੋਇਆ?",
    askFood: "ਅੱਛਾ, {you}। ਅੱਜ ਰੋਟੀ ਖਾ ਲਈ?",
    askMedicine: "ਅੱਛਾ, {you}। ਦਵਾਈ ਲੈ ਲਈ?",
    askSleep: "ਅੱਛਾ, {you}। ਰਾਤ ਨੂੰ ਨੀਂਦ ਠੀਕ ਆਈ?",
    askMemory: "{you}, ਬਚਪਨ ਦੀ ਕੋਈ ਗੱਲ ਸੁਣਾਓ ਨਾ?",
    more: "ਅੱਛਾ, {you}। ਹੋਰ ਦੱਸੋ।",
    check: "ਅੱਛਾ, {you}। ਹੁਣ ਵੀ ਉਵੇਂ ਲੱਗ ਰਿਹਾ ਹੈ?",
    bye: "ਆਪਣਾ ਖ਼ਿਆਲ ਰੱਖਿਓ, {you}। ਕੱਲ੍ਹ ਫਿਰ ਗੱਲ ਕਰਾਂਗੇ।",
  },
};

/** Common forms of address in each script, so Bulbul pronounces them natively. */
const ADDRESS: Record<string, Partial<Record<LanguageId, string>>> = {
  amma: { hinglish: "अम्मा", hindi: "अम्मा", marathi: "अम्मा", tamil: "அம்மா", telugu: "అమ్మా", bengali: "আম্মা", kannada: "ಅಮ್ಮ", gujarati: "અમ્મા", malayalam: "അമ്മേ", odia: "ଅମ୍ମା", punjabi: "ਅੰਮਾ" },
  appa: { hinglish: "अप्पा", hindi: "अप्पा", marathi: "अप्पा", tamil: "அப்பா", telugu: "అప్పా", bengali: "আপ্পা", kannada: "ಅಪ್ಪ", gujarati: "અપ્પા", malayalam: "അപ്പാ", odia: "ଅପ୍ପା", punjabi: "ਅੱਪਾ" },
  maa: { hinglish: "माँ", hindi: "माँ", marathi: "आई", tamil: "அம்மா", telugu: "అమ్మా", bengali: "মা", kannada: "ಅಮ್ಮ", gujarati: "મા", malayalam: "അമ്മേ", odia: "ମା", punjabi: "ਮਾਂ" },
  papa: { hinglish: "पापा", hindi: "पापा", marathi: "बाबा", tamil: "அப்பா", telugu: "నాన్నా", bengali: "বাবা", kannada: "ಅಪ್ಪ", gujarati: "પપ્પા", malayalam: "അച്ഛാ", odia: "ବାପା", punjabi: "ਪਾਪਾ" },
};
/** "Amma" in the script of the call, so it is spoken natively. Other names are returned as given. */
export const nativeAddress = (address: string, language: LanguageId) => ADDRESS[address.trim().toLowerCase()]?.[language] ?? address;
const fill = (template: string, you: string, child: string) => template.replaceAll("{you}", you).replaceAll("{child}", child);

export const renderReply = (language: LanguageId, intent: Intent, names: { address: string; child: string }): string =>
  fill(REPLIES[language][intent], nativeAddress(names.address, language), names.child);

/** The first line of an unscripted call. A fixed greeting starts the call without waiting for the model. */
export const openingLine = (language: LanguageId, address: string): string =>
  renderReply(language, "opening", { address, child: "" });

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const patterns = (Object.keys(REPLIES) as LanguageId[]).flatMap((language) =>
  (Object.keys(REPLIES[language]) as Intent[]).map((intent) => {
    const order: string[] = [];
    const source = REPLIES[language][intent].split(/(\{you\}|\{child\})/).map((part) => {
      if (part !== "{you}" && part !== "{child}") return escape(part);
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
    return fill(REPLY_ENGLISH[intent], latin ? latin[0]!.toUpperCase() + latin.slice(1) : you, value("{child}"));
  }
  return null;
}
