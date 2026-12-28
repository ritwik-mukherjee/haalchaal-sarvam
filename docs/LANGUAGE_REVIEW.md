# Language review

**These lines were drafted by an AI and cross-checked by AI. No native speaker has read them yet.** Do not rely on them with a real parent until someone who speaks the language at home has checked them.

## How to help

1. Find your language below. The lines that matter most for safety come first.
2. Read each line aloud, as if you were ringing your own mother or father. Would they understand it the first time? Is it respectful?
3. For the emergency line, check four things: it can only mean "sit down, do not get up"; it asks them to call out to someone nearby; the three warning signs are clear; and it gives both 108 and 112.
4. For the missed medicine line, check that it can only mean "do not take a double dose". It must not sound like "do not take two different medicines together".
5. Put your name and the date in "Checked by". If a line is wrong, write what you would say instead.

`{you}` is what the parent is called, such as Amma. `{child}` is the son or daughter's name, which is usually in English letters. Try a name that ends in a vowel (Priya) and one that ends in a consonant (Rohan).

The lines live in `packages/sarvam/src/replies.ts` and `care-lines.ts`. If one changes here, change it there too. The English in the tables is what the family sees beside the line. It is shared by all languages, so small differences in wording are expected; differences in meaning are not.

## Questions we could not settle

- **All languages:** does the first line of the very first call make it plain that this is an AI and not a person? Would an older listener know the word "AI", or is "computer" clearer? Does the word for "companion" ever suggest a husband or wife?
- **Bengali, Odia, Malayalam:** do the endings sound right after a name in English letters?
- **Punjabi:** is "ਸਤ ਸ੍ਰੀ ਅਕਾਲ" right for every family, or should some hear "ਨਮਸਤੇ"?
- **Kannada, Malayalam:** are the emergency and missed medicine lines too formal for a phone call?
- **Tamil:** Appa's train story uses the everyday speech of an Iyer home, but some of his call lines do not. Should they match?

## Hinglish

| Line | What is said | English meaning | Checked by |
| --- | --- | --- | --- |
| Emergency | {you}, अभी बैठ जाइए, उठिए मत। पास में कोई हो तो आवाज़ दीजिए। हम {child} के लिए अभी यह note कर रहे हैं। सीने में दर्द, साँस की तकलीफ़, या शरीर के एक तरफ़ कमज़ोरी लगे तो 108 पर ambulance बुलाइए, या 112 पर call कीजिए। | {you}, please sit down now and don't get up. If anyone is near, call out to them. I'm flagging this for {child} right now. If you have chest pain, trouble breathing, or one side of your body feels weak, call 108 for an ambulance, or 112. | |
| Missed medicine | कोई बात नहीं {you}, हो जाता है। बस छूटी हुई tablet के बदले double dose मत लीजिए। अब लेनी है या नहीं, doctor से पूछ लीजिए। हम {child} को बता देंगे। | Never mind, {you}, it happens. Please don't take a double dose to make up for the missed tablet. Ask the doctor whether to take it now. We'll let {child} know. | |
| Feeling low | समझ सकते हैं, {you}। हम यहीं हैं, बताइए। {child} को बोलें कि शाम को call करे? | I understand, {you}. I'm here, tell me more. Shall we ask {child} to call this evening? | |
| First line of the very first call | नमस्ते {you}! मैं {me}, एक AI साथी। {child} ने कहा कि आपका हाल पूछ लूँ। कैसा जा रहा है आज का दिन? | Namaste {you}! I'm {me}, an AI companion. {child} asked me to see how you are. How is your day going? | |
| First line of every other call | नमस्ते {you}! मैं {me}। {child} ने कहा कि आपका हाल पूछ लूँ। कैसा जा रहा है आज का दिन? | Namaste {you}! I'm {me}. {child} asked me to see how you are. How is your day going? | |
| Checking a symptom | अच्छा, {you}। अभी इस वक़्त भी ऐसा लग रहा है? | I see, {you}. Do you feel that way right now as well? | |
| Asking about medicines | अच्छा, {you}। आज की दवाई हो गई? | I see, {you}. Have you taken today's medicines? | |
| Danger at home | {you}, आप अभी safe हैं? आपके साथ कोई है? घर में कोई ख़तरा हो, तो बाहर निकल जाइए और 112 पर call कीजिए। हम {child} के लिए अभी यह note कर रहे हैं। | {you}, are you safe right now? Is someone with you? If there is any danger in the house, go outside and call 112. I'm flagging this for {child} right now. |  |
| Too much medicine | {you}, अभी और कोई tablet मत लीजिए। अपने doctor या chemist को call करके बताइए कि कौन सी tablet ली थी। हम {child} के लिए अभी यह note कर रहे हैं। | {you}, please don't take any more tablets for now. Ring your doctor or the chemist and tell them which tablet it was. I'm flagging this for {child} right now. |  |
| Mistreated | {you}, हमें दुख है कि आपके साथ ऐसा हो रहा है। किसी को भी आपके साथ ऐसा बर्ताव नहीं करना चाहिए। आप चाहें तो मदद के लिए Elderline को 14567 पर call कीजिए। {child} को बोलें कि जब आप अकेले में बात कर सकें, तब आपको call करे? | {you}, we are sorry this is happening. Nobody should treat you like this. You can ring Elderline on 14567 for help. Shall we ask {child} to ring you when you can talk alone? |  |
| What day it is | {you}, आज {weekday} है। | {you}, today is {weekday}. |  |

## Hindi

| Line | What is said | English meaning | Checked by |
| --- | --- | --- | --- |
| Emergency | {you}, अभी बैठ जाइए और उठिए मत। पास में कोई हो तो उन्हें आवाज़ दीजिए। हम {child} के लिए यह अभी दर्ज कर रहे हैं। सीने में दर्द हो, साँस लेने में तकलीफ़ हो, या शरीर के एक तरफ़ कमज़ोरी लगे, तो 108 पर एम्बुलेंस बुलाइए या 112 पर फ़ोन कीजिए। | {you}, please sit down now and don't get up. If anyone is near, call out to them. I'm flagging this for {child} right now. If you have chest pain, trouble breathing, or one side of your body feels weak, call 108 for an ambulance, or 112. | |
| Missed medicine | कोई बात नहीं {you}, ऐसा हो जाता है। बस छूटी हुई गोली के बदले दुगनी खुराक मत लीजिए। अब लेनी है या नहीं, यह डॉक्टर से पूछ लीजिए। हम {child} को बता देंगे। | Never mind, {you}, it happens. Please don't take a double dose to make up for the missed tablet. Ask the doctor whether to take it now. We'll let {child} know. | |
| Feeling low | हम समझते हैं, {you}। हम यहीं हैं, मन की बात कहिए। {child} से कहें कि शाम को फ़ोन करे? | I understand, {you}. I'm here, tell me more. Shall we ask {child} to call this evening? | |
| First line of the very first call | नमस्ते {you}! मैं {me}, एक AI साथी। {child} ने कहा कि आपका हाल पूछ लूँ। आज का दिन कैसा बीत रहा है? | Namaste {you}! I'm {me}, an AI companion. {child} asked me to see how you are. How is your day going? | |
| First line of every other call | नमस्ते {you}! मैं {me}। {child} ने कहा कि आपका हाल पूछ लूँ। आज का दिन कैसा बीत रहा है? | Namaste {you}! I'm {me}. {child} asked me to see how you are. How is your day going? | |
| Checking a symptom | अच्छा, {you}। अभी इस समय भी ऐसा लग रहा है? | I see, {you}. Do you feel that way right now as well? | |
| Asking about medicines | अच्छा, {you}। आज की दवाई ले ली? | I see, {you}. Have you taken today's medicines? | |
| Danger at home | {you}, क्या आप अभी सुरक्षित हैं? आपके साथ कोई है? घर में कोई ख़तरा हो, तो बाहर निकल जाइए और 112 पर फ़ोन कीजिए। हम {child} के लिए यह अभी दर्ज कर रहे हैं। | {you}, are you safe right now? Is someone with you? If there is any danger in the house, go outside and call 112. I'm flagging this for {child} right now. |  |
| Too much medicine | {you}, अभी और कोई गोली मत लीजिए। अपने डॉक्टर या केमिस्ट को फ़ोन करके बताइए कि कौन-सी गोली ली थी। हम {child} के लिए यह अभी दर्ज कर रहे हैं। | {you}, please don't take any more tablets for now. Ring your doctor or the chemist and tell them which tablet it was. I'm flagging this for {child} right now. |  |
| Mistreated | {you}, हमें दुख है कि आपके साथ ऐसा हो रहा है। किसी को भी आपके साथ ऐसा बर्ताव नहीं करना चाहिए। आप चाहें तो मदद के लिए बुज़ुर्गों की हेल्पलाइन Elderline को 14567 पर फ़ोन कर लीजिए। क्या हम {child} से कहें कि जब आप अकेले में बात कर सकें, तब आपको फ़ोन करे? | {you}, we are sorry this is happening. Nobody should treat you like this. You can ring Elderline on 14567 for help. Shall we ask {child} to ring you when you can talk alone? |  |
| What day it is | {you}, आज {weekday} है। | {you}, today is {weekday}. |  |

## Marathi

| Line | What is said | English meaning | Checked by |
| --- | --- | --- | --- |
| Emergency | {you}, आत्ता खाली बसा, उठू नका. जवळ कोणी असेल तर त्यांना हाक मारा. आम्ही {child} साठी हे आत्ता नोंदवतोय. छातीत दुखत असेल, श्वास घ्यायला त्रास होत असेल किंवा शरीराची एक बाजू कमजोर वाटत असेल तर 108 ला फोन करून ॲम्ब्युलन्स बोलवा, किंवा 112 ला फोन करा. | {you}, please sit down now and don't get up. If anyone is near, call out to them. I'm flagging this for {child} right now. If you have chest pain, trouble breathing, or one side of your body feels weak, call 108 for an ambulance, or 112. | |
| Missed medicine | काही हरकत नाही {you}, होतं असं. फक्त राहिलेल्या गोळीच्या बदल्यात दुप्पट डोस घेऊ नका. आता घ्यायची की नाही ते डॉक्टरांना विचारा. आम्ही {child} ला सांगतो. | Never mind, {you}, it happens. Please don't take a double dose to make up for the missed tablet. Ask the doctor whether to take it now. We'll let {child} know. | |
| Feeling low | समजतंय, {you}. आम्ही इथेच आहोत, बोला. {child} ला संध्याकाळी फोन करायला सांगू का? | I understand, {you}. I'm here, tell me more. Shall we ask {child} to call this evening? | |
| First line of the very first call | नमस्कार {you}! मी {me}, एक AI सोबती. {child} नं तुमची ख्यालीखुशाली विचारायला सांगितलंय. आजचा दिवस कसा चाललाय? | Namaste {you}! I'm {me}, an AI companion. {child} asked me to see how you are. How is your day going? | |
| First line of every other call | नमस्कार {you}! मी {me}. {child} नं तुमची ख्यालीखुशाली विचारायला सांगितलंय. आजचा दिवस कसा चाललाय? | Namaste {you}! I'm {me}. {child} asked me to see how you are. How is your day going? | |
| Checking a symptom | बरं, {you}. आत्ता पण तसंच वाटतंय का? | I see, {you}. Do you feel that way right now as well? | |
| Asking about medicines | बरं, {you}. आजची औषधं घेतली का? | I see, {you}. Have you taken today's medicines? | |
| Danger at home | {you}, तुम्ही आत्ता सुरक्षित आहात का? तुमच्याबरोबर कोणी आहे का? घरात काही धोका असेल तर बाहेर या आणि 112 ला फोन करा. आम्ही {child} साठी हे आत्ता नोंदवतोय. | {you}, are you safe right now? Is someone with you? If there is any danger in the house, go outside and call 112. I'm flagging this for {child} right now. |  |
| Too much medicine | {you}, आत्ता आणखी एकही गोळी घेऊ नका. तुमच्या डॉक्टरांना किंवा केमिस्टला फोन करा, आणि कोणती गोळी होती ते सांगा. आम्ही {child} साठी हे आत्ता नोंदवतोय. | {you}, please don't take any more tablets for now. Ring your doctor or the chemist and tell them which tablet it was. I'm flagging this for {child} right now. |  |
| Mistreated | {you}, तुमच्याबरोबर असं होतंय, याचं आम्हाला फार वाईट वाटतं. तुमच्याशी कोणीही असं वागता कामा नये. मदतीसाठी तुम्ही Elderline ला 14567 वर फोन करू शकता. जवळ दुसरं कोणी नसेल तेव्हा तुम्हाला फोन करायला {child} ला सांगू का? | {you}, we are sorry this is happening. Nobody should treat you like this. You can ring Elderline on 14567 for help. Shall we ask {child} to ring you when you can talk alone? |  |
| What day it is | {you}, आज {weekday} आहे. | {you}, today is {weekday}. |  |

## Tamil

| Line | What is said | English meaning | Checked by |
| --- | --- | --- | --- |
| Emergency | {you}, இப்பவே உட்காருங்க, எழுந்திருக்காதீங்க. பக்கத்துல யாராவது இருந்தா கூப்பிடுங்க. {child} பார்க்கறதுக்காக இதை இப்பவே குறிச்சு வைக்கறோம். நெஞ்சு வலியோ, மூச்சு விட கஷ்டமோ, உடம்புல ஒரு பக்கம் பலவீனமோ இருந்தா 108-க்கு ஃபோன் பண்ணி ஆம்புலன்ஸ் வரச் சொல்லுங்க, இல்லன்னா 112-க்கு ஃபோன் பண்ணுங்க. | {you}, please sit down now and don't get up. If anyone is near, call out to them. I'm flagging this for {child} right now. If you have chest pain, trouble breathing, or one side of your body feels weak, call 108 for an ambulance, or 112. | |
| Missed medicine | பரவாயில்லை {you}, இது நடக்கறதுதான். விட்டுப்போன மாத்திரைக்குப் பதிலா டபுள் டோஸ் போடாதீங்க. இப்போ போடலாமான்னு டாக்டர் கிட்ட கேளுங்க. {child} கிட்ட நாங்க சொல்றோம். | Never mind, {you}, it happens. Please don't take a double dose to make up for the missed tablet. Ask the doctor whether to take it now. We'll let {child} know. | |
| Feeling low | புரியுது, {you}. நான் இங்கேயே இருக்கேன், சொல்லுங்க. சாயந்திரம் {child} கிட்ட கூப்பிடச் சொல்லட்டுமா? | I understand, {you}. I'm here, tell me more. Shall we ask {child} to call this evening? | |
| First line of the very first call | வணக்கம் {you}! நான் {me}, ஒரு AI உதவியாளர். உங்களை நலம் விசாரிக்கச் சொல்லி {child} சொன்னாங்க. இன்னைக்கு நாள் எப்படிப் போகுது? | Namaste {you}! I'm {me}, an AI companion. {child} asked me to see how you are. How is your day going? | |
| First line of every other call | வணக்கம் {you}! நான் {me}. உங்களை நலம் விசாரிக்கச் சொல்லி {child} சொன்னாங்க. இன்னைக்கு நாள் எப்படிப் போகுது? | Namaste {you}! I'm {me}. {child} asked me to see how you are. How is your day going? | |
| Checking a symptom | சரி, {you}. இப்பவும் அப்படித்தான் இருக்கா? | I see, {you}. Do you feel that way right now as well? | |
| Asking about medicines | சரி, {you}. இன்னைக்கு மருந்து எடுத்துக்கிட்டீங்களா? | I see, {you}. Have you taken today's medicines? | |
| Danger at home | {you}, இப்போ நீங்க பத்திரமா இருக்கீங்களா? உங்க கூட யாராவது இருக்காங்களா? வீட்ல ஏதாவது ஆபத்துன்னா வெளியே வந்து 112-க்கு ஃபோன் பண்ணுங்க. {child} பார்க்கறதுக்காக இதை இப்பவே குறிச்சு வைக்கறோம். | {you}, are you safe right now? Is someone with you? If there is any danger in the house, go outside and call 112. I'm flagging this for {child} right now. |  |
| Too much medicine | {you}, இப்போதைக்கு இதுக்கு மேல எந்த மாத்திரையும் போடாதீங்க. உங்க டாக்டருக்கோ மருந்துக் கடைக்கோ ஃபோன் பண்ணி, அது எந்த மாத்திரைன்னு சொல்லுங்க. {child} பார்க்கறதுக்காக இதை இப்பவே குறிச்சு வைக்கறோம். | {you}, please don't take any more tablets for now. Ring your doctor or the chemist and tell them which tablet it was. I'm flagging this for {child} right now. |  |
| Mistreated | {you}, இப்படி நடக்கறது எங்களுக்கு ரொம்ப வருத்தமா இருக்கு. உங்களை யாரும் இப்படி நடத்தக் கூடாது. உதவிக்கு Elderline நம்பர் 14567-க்கு ஃபோன் பண்ணலாம். நீங்க தனியா பேச முடியும்போது உங்களுக்கு ஃபோன் பண்ணச் சொல்லி {child} கிட்ட சொல்லட்டுமா? | {you}, we are sorry this is happening. Nobody should treat you like this. You can ring Elderline on 14567 for help. Shall we ask {child} to ring you when you can talk alone? |  |
| What day it is | {you}, இன்னைக்கு {weekday}. | {you}, today is {weekday}. |  |

## Telugu

| Line | What is said | English meaning | Checked by |
| --- | --- | --- | --- |
| Emergency | {you}, ఇప్పుడే కూర్చోండి, లేవకండి. దగ్గరలో ఎవరైనా ఉంటే పిలవండి. {child} కోసం దీన్ని ఇప్పుడే నమోదు చేస్తున్నాం. ఛాతీలో నొప్పిగా ఉన్నా, ఊపిరి ఆడకపోయినా, శరీరంలో ఒక వైపు బలహీనంగా అనిపించినా 108 కి ఫోన్ చేసి అంబులెన్స్ పిలవండి, లేదా 112 కి ఫోన్ చేయండి. | {you}, please sit down now and don't get up. If anyone is near, call out to them. I'm flagging this for {child} right now. If you have chest pain, trouble breathing, or one side of your body feels weak, call 108 for an ambulance, or 112. | |
| Missed medicine | పర్వాలేదు {you}, అప్పుడప్పుడు అలా జరుగుతూ ఉంటుంది. మర్చిపోయిన మాత్రకు బదులుగా డబుల్ డోస్ వేసుకోకండి. ఇప్పుడు వేసుకోవాలా వద్దా అని డాక్టర్ని అడగండి. మేము {child} కి చెప్తాం. | Never mind, {you}, it happens. Please don't take a double dose to make up for the missed tablet. Ask the doctor whether to take it now. We'll let {child} know. | |
| Feeling low | అర్థమవుతోంది, {you}. మేము ఇక్కడే ఉన్నాం, చెప్పండి. సాయంత్రం {child} ని ఫోన్ చేయమని చెప్పమంటారా? | I understand, {you}. I'm here, tell me more. Shall we ask {child} to call this evening? | |
| First line of the very first call | నమస్కారం {you}! నేను {me}, ఒక AI తోడు. మీ బాగోగులు అడగమని {child} చెప్పారు. ఈ రోజు ఎలా గడుస్తోంది? | Namaste {you}! I'm {me}, an AI companion. {child} asked me to see how you are. How is your day going? | |
| First line of every other call | నమస్కారం {you}! నేను {me}. మీ బాగోగులు అడగమని {child} చెప్పారు. ఈ రోజు ఎలా గడుస్తోంది? | Namaste {you}! I'm {me}. {child} asked me to see how you are. How is your day going? | |
| Checking a symptom | సరే, {you}. ఇప్పుడు కూడా అలాగే ఉందా? | I see, {you}. Do you feel that way right now as well? | |
| Asking about medicines | సరే, {you}. ఈ రోజు మందులు వేసుకున్నారా? | I see, {you}. Have you taken today's medicines? | |
| Danger at home | {you}, మీరు ఇప్పుడు క్షేమంగా ఉన్నారా? మీ దగ్గర ఎవరైనా ఉన్నారా? ఇంట్లో ఏదైనా ప్రమాదం ఉంటే బయటికి వచ్చి 112 కి ఫోన్ చేయండి. {child} కోసం దీన్ని ఇప్పుడే నమోదు చేస్తున్నాం. | {you}, are you safe right now? Is someone with you? If there is any danger in the house, go outside and call 112. I'm flagging this for {child} right now. |  |
| Too much medicine | {you}, ప్రస్తుతానికి ఇంక ఏ మాత్రలూ వేసుకోకండి. మీ డాక్టర్ కి గానీ మెడికల్ షాపు వాళ్ళకి గానీ ఫోన్ చేసి, ఏ మాత్ర వేసుకున్నారో చెప్పండి. {child} కోసం దీన్ని ఇప్పుడే నమోదు చేస్తున్నాం. | {you}, please don't take any more tablets for now. Ring your doctor or the chemist and tell them which tablet it was. I'm flagging this for {child} right now. |  |
| Mistreated | {you}, ఇలా జరుగుతున్నందుకు మాకు బాధగా ఉంది. మీతో ఎవరూ ఇలా ప్రవర్తించకూడదు. సహాయం కోసం Elderline నంబర్ 14567 కి ఫోన్ చేయొచ్చు. మీ పక్కన ఎవరూ లేనప్పుడు మీకు ఫోన్ చేయమని {child} కి చెప్పమంటారా? | {you}, we are sorry this is happening. Nobody should treat you like this. You can ring Elderline on 14567 for help. Shall we ask {child} to ring you when you can talk alone? |  |
| What day it is | {you}, ఈ రోజు {weekday}. | {you}, today is {weekday}. |  |

## Bengali

| Line | What is said | English meaning | Checked by |
| --- | --- | --- | --- |
| Emergency | {you}, এখনই বসে পড়ুন, উঠবেন না। কাছে কেউ থাকলে ডাকুন। আমরা {child}-এর জন্য এটা এখনই লিখে রাখছি। বুকে ব্যথা বা শ্বাসকষ্ট হলে, কিংবা শরীরের এক পাশ দুর্বল লাগলে 108 নম্বরে ফোন করে অ্যাম্বুলেন্স ডাকুন, অথবা 112 নম্বরে ফোন করুন। | {you}, please sit down now and don't get up. If anyone is near, call out to them. I'm flagging this for {child} right now. If you have chest pain, trouble breathing, or one side of your body feels weak, call 108 for an ambulance, or 112. | |
| Missed medicine | কোনো ব্যাপার না {you}, এরকম হয়। শুধু বাদ পড়া ওষুধের বদলে ডবল ডোজ খাবেন না। এখন খাবেন কি না, ডাক্তারকে জিজ্ঞেস করুন। আমরা {child}-কে বলে দেব। | Never mind, {you}, it happens. Please don't take a double dose to make up for the missed tablet. Ask the doctor whether to take it now. We'll let {child} know. | |
| Feeling low | বুঝতে পারছি, {you}। আমি আছি, বলুন। {child}-কে সন্ধ্যায় ফোন করতে বলব? | I understand, {you}. I'm here, tell me more. Shall we ask {child} to call this evening? | |
| First line of the very first call | নমস্কার {you}! আমি {me}, একজন AI সহায়ক। {child} আপনার খোঁজ নিতে বলেছে। আজ দিনটা কেমন কাটছে? | Namaste {you}! I'm {me}, an AI companion. {child} asked me to see how you are. How is your day going? | |
| First line of every other call | নমস্কার {you}! আমি {me}। {child} আপনার খোঁজ নিতে বলেছে। আজ দিনটা কেমন কাটছে? | Namaste {you}! I'm {me}. {child} asked me to see how you are. How is your day going? | |
| Checking a symptom | আচ্ছা, {you}। এখনও কি ওরকম লাগছে? | I see, {you}. Do you feel that way right now as well? | |
| Asking about medicines | আচ্ছা, {you}। আজ ওষুধ খেয়েছেন? | I see, {you}. Have you taken today's medicines? | |
| Danger at home | {you}, আপনি এখন নিরাপদে আছেন তো? আপনার সঙ্গে কেউ আছে? বাড়িতে কোনো বিপদ থাকলে বাইরে বেরিয়ে এসে 112 নম্বরে ফোন করুন। আমরা {child}-এর জন্য এটা এখনই লিখে রাখছি। | {you}, are you safe right now? Is someone with you? If there is any danger in the house, go outside and call 112. I'm flagging this for {child} right now. |  |
| Too much medicine | {you}, এখন আর কোনো ওষুধ খাবেন না। ডাক্তারকে বা ওষুধের দোকানে ফোন করে বলুন কোন ওষুধটা খেয়েছেন। আমরা {child}-এর জন্য এটা এখনই লিখে রাখছি। | {you}, please don't take any more tablets for now. Ring your doctor or the chemist and tell them which tablet it was. I'm flagging this for {child} right now. |  |
| Mistreated | {you}, এমন হচ্ছে শুনে আমাদের খুব খারাপ লাগছে। আপনার সঙ্গে এরকম ব্যবহার করা কারও উচিত নয়। সাহায্যের জন্য Elderline এর 14567 নম্বরে ফোন করতে পারেন। আপনি যখন একা কথা বলতে পারবেন, তখন {child} কে ফোন করতে বলব? | {you}, we are sorry this is happening. Nobody should treat you like this. You can ring Elderline on 14567 for help. Shall we ask {child} to ring you when you can talk alone? |  |
| What day it is | {you}, আজ {weekday}। | {you}, today is {weekday}. |  |

## Kannada

| Line | What is said | English meaning | Checked by |
| --- | --- | --- | --- |
| Emergency | {you}, ಈಗಲೇ ಕುಳಿತುಕೊಳ್ಳಿ, ಏಳಬೇಡಿ. ಹತ್ತಿರ ಯಾರಾದರೂ ಇದ್ದರೆ ಕೂಗಿ ಕರೆಯಿರಿ. {child} ಗಾಗಿ ಇದನ್ನು ಈಗಲೇ ದಾಖಲಿಸುತ್ತಿದ್ದೇವೆ. ಎದೆ ನೋವು, ಉಸಿರಾಟದ ತೊಂದರೆ ಇದ್ದರೆ, ಅಥವಾ ದೇಹದ ಒಂದು ಬದಿ ದುರ್ಬಲ ಅನಿಸಿದರೆ 108ಕ್ಕೆ ಕರೆ ಮಾಡಿ ಆಂಬ್ಯುಲೆನ್ಸ್ ಕರೆಸಿ, ಅಥವಾ 112ಕ್ಕೆ ಕರೆ ಮಾಡಿ. | {you}, please sit down now and don't get up. If anyone is near, call out to them. I'm flagging this for {child} right now. If you have chest pain, trouble breathing, or one side of your body feels weak, call 108 for an ambulance, or 112. | |
| Missed medicine | ಪರವಾಗಿಲ್ಲ {you}, ಹೀಗಾಗುತ್ತದೆ. ಬಿಟ್ಟುಹೋದ ಮಾತ್ರೆಯ ಬದಲಿಗೆ ಡಬಲ್ ಡೋಸ್ ತೆಗೆದುಕೊಳ್ಳಬೇಡಿ. ಈಗ ತೆಗೆದುಕೊಳ್ಳಬೇಕೋ ಬೇಡವೋ ಅಂತ ಡಾಕ್ಟರನ್ನು ಕೇಳಿ. ನಾವು {child} ಗೆ ಹೇಳುತ್ತೇವೆ. | Never mind, {you}, it happens. Please don't take a double dose to make up for the missed tablet. Ask the doctor whether to take it now. We'll let {child} know. | |
| Feeling low | ಅರ್ಥವಾಗುತ್ತದೆ, {you}. ನಾವು ಇಲ್ಲೇ ಇದ್ದೇವೆ, ಹೇಳಿ. ಸಂಜೆ ಕರೆ ಮಾಡಲು {child} ಗೆ ಹೇಳೋಣವೇ? | I understand, {you}. I'm here, tell me more. Shall we ask {child} to call this evening? | |
| First line of the very first call | ನಮಸ್ಕಾರ {you}! ನಾನು {me}, ಒಂದು AI ಸಹಾಯಕ. ನಿಮ್ಮ ಕ್ಷೇಮ ವಿಚಾರಿಸಲು {child} ಹೇಳಿದ್ದಾರೆ. ಇವತ್ತಿನ ದಿನ ಹೇಗೆ ಹೋಗ್ತಿದೆ? | Namaste {you}! I'm {me}, an AI companion. {child} asked me to see how you are. How is your day going? | |
| First line of every other call | ನಮಸ್ಕಾರ {you}! ನಾನು {me}. ನಿಮ್ಮ ಕ್ಷೇಮ ವಿಚಾರಿಸಲು {child} ಹೇಳಿದ್ದಾರೆ. ಇವತ್ತಿನ ದಿನ ಹೇಗೆ ಹೋಗ್ತಿದೆ? | Namaste {you}! I'm {me}. {child} asked me to see how you are. How is your day going? | |
| Checking a symptom | ಸರಿ, {you}. ಈಗಲೂ ಹಾಗೇ ಅನಿಸ್ತಿದೆಯಾ? | I see, {you}. Do you feel that way right now as well? | |
| Asking about medicines | ಸರಿ, {you}. ಇವತ್ತು ಔಷಧಿ ತೆಗೆದುಕೊಂಡಿರಾ? | I see, {you}. Have you taken today's medicines? | |
| Danger at home | {you}, ನೀವು ಈಗ ಸೇಫಾಗಿ ಇದ್ದೀರಾ? ನಿಮ್ಮ ಜೊತೆ ಯಾರಾದ್ರೂ ಇದ್ದಾರಾ? ಮನೆಯಲ್ಲಿ ಏನಾದ್ರೂ ಅಪಾಯ ಇದ್ರೆ ಹೊರಗೆ ಬಂದು 112 ಗೆ ಫೋನ್ ಮಾಡಿ. {child} ಗಾಗಿ ಇದನ್ನು ಈಗಲೇ ದಾಖಲಿಸುತ್ತಿದ್ದೇವೆ. | {you}, are you safe right now? Is someone with you? If there is any danger in the house, go outside and call 112. I'm flagging this for {child} right now. |  |
| Too much medicine | {you}, ಸದ್ಯಕ್ಕೆ ಇನ್ನು ಯಾವ ಮಾತ್ರೆನೂ ತಗೋಬೇಡಿ. ನಿಮ್ಮ ಡಾಕ್ಟರಿಗೆ ಅಥವಾ ಮೆಡಿಕಲ್ ಶಾಪಿಗೆ ಫೋನ್ ಮಾಡಿ, ಯಾವ ಮಾತ್ರೆ ಅಂತ ಹೇಳಿ. {child} ಗಾಗಿ ಇದನ್ನು ಈಗಲೇ ದಾಖಲಿಸುತ್ತಿದ್ದೇವೆ. | {you}, please don't take any more tablets for now. Ring your doctor or the chemist and tell them which tablet it was. I'm flagging this for {child} right now. |  |
| Mistreated | {you}, ಹೀಗೆ ಆಗ್ತಿದೆ ಅಂತ ಕೇಳಿ ನಮಗೆ ತುಂಬಾ ಬೇಜಾರಾಯ್ತು. ನಿಮಗೆ ಯಾರೂ ಹೀಗೆ ಮಾಡಬಾರದು. ಸಹಾಯಕ್ಕೆ ನೀವು Elderline ನಂಬರ್ 14567 ಗೆ ಫೋನ್ ಮಾಡಬಹುದು. ನೀವು ಒಬ್ಬರೇ ಇದ್ದಾಗ ನಿಮಗೆ ಫೋನ್ ಮಾಡೋಕೆ {child} ಗೆ ಹೇಳೋಣ್ವಾ? | {you}, we are sorry this is happening. Nobody should treat you like this. You can ring Elderline on 14567 for help. Shall we ask {child} to ring you when you can talk alone? |  |
| What day it is | {you}, ಇವತ್ತು {weekday}. | {you}, today is {weekday}. |  |

## Gujarati

| Line | What is said | English meaning | Checked by |
| --- | --- | --- | --- |
| Emergency | {you}, હમણાં જ બેસી જાઓ, ઊભા ન થશો. નજીકમાં કોઈ હોય તો બૂમ પાડીને બોલાવો. અમે {child} માટે આ હમણાં જ નોંધીએ છીએ. છાતીમાં દુખાવો, શ્વાસની તકલીફ, કે શરીરની એક બાજુ નબળાઈ લાગે તો 108 પર ફોન કરીને એમ્બ્યુલન્સ બોલાવો, અથવા 112 પર ફોન કરો. | {you}, please sit down now and don't get up. If anyone is near, call out to them. I'm flagging this for {child} right now. If you have chest pain, trouble breathing, or one side of your body feels weak, call 108 for an ambulance, or 112. | |
| Missed medicine | કંઈ વાંધો નહીં {you}, એવું થાય. બસ રહી ગયેલી ગોળીના બદલામાં ડબલ ડોઝ ન લેશો. હવે લેવી કે નહીં તે ડૉક્ટરને પૂછી લો. અમે {child} ને કહી દઈશું. | Never mind, {you}, it happens. Please don't take a double dose to make up for the missed tablet. Ask the doctor whether to take it now. We'll let {child} know. | |
| Feeling low | સમજાય છે, {you}. અમે અહીં જ છીએ, કહો. {child} ને સાંજે ફોન કરવાનું કહીએ? | I understand, {you}. I'm here, tell me more. Shall we ask {child} to call this evening? | |
| First line of the very first call | નમસ્તે {you}! હું {me}, એક AI સાથી. {child} એ કહ્યું કે તમારા ખબરઅંતર પૂછી લઉં. આજનો દિવસ કેવો જાય છે? | Namaste {you}! I'm {me}, an AI companion. {child} asked me to see how you are. How is your day going? | |
| First line of every other call | નમસ્તે {you}! હું {me}. {child} એ કહ્યું કે તમારા ખબરઅંતર પૂછી લઉં. આજનો દિવસ કેવો જાય છે? | Namaste {you}! I'm {me}. {child} asked me to see how you are. How is your day going? | |
| Checking a symptom | સારું, {you}. અત્યારે પણ એવું લાગે છે? | I see, {you}. Do you feel that way right now as well? | |
| Asking about medicines | સારું, {you}. આજે દવા લીધી? | I see, {you}. Have you taken today's medicines? | |
| Danger at home | {you}, તમે અત્યારે સલામત છો? તમારી સાથે કોઈ છે? ઘરમાં કોઈ જોખમ હોય તો બહાર નીકળી જાઓ અને 112 પર ફોન કરો. અમે {child} માટે આ હમણાં જ નોંધીએ છીએ. | {you}, are you safe right now? Is someone with you? If there is any danger in the house, go outside and call 112. I'm flagging this for {child} right now. |  |
| Too much medicine | {you}, હમણાં બીજી કોઈ ગોળી ન લેશો. તમારા ડૉક્ટરને કે કેમિસ્ટને ફોન કરો અને કઈ ગોળી હતી એ કહો. અમે {child} માટે આ હમણાં જ નોંધીએ છીએ. | {you}, please don't take any more tablets for now. Ring your doctor or the chemist and tell them which tablet it was. I'm flagging this for {child} right now. |  |
| Mistreated | {you}, તમારી સાથે આવું થાય છે એનું અમને બહુ દુઃખ છે. કોઈએ તમારી સાથે આવું વર્તન ન કરવું જોઈએ. મદદ માટે તમે Elderline ના 14567 નંબર પર ફોન કરી શકો છો. તમે એકાંતમાં વાત કરી શકો ત્યારે {child} ને ફોન કરવાનું કહીએ? | {you}, we are sorry this is happening. Nobody should treat you like this. You can ring Elderline on 14567 for help. Shall we ask {child} to ring you when you can talk alone? |  |
| What day it is | {you}, આજે {weekday} છે. | {you}, today is {weekday}. |  |

## Malayalam

| Line | What is said | English meaning | Checked by |
| --- | --- | --- | --- |
| Emergency | {you}, ഇപ്പോൾത്തന്നെ ഇരിക്കൂ, എഴുന്നേൽക്കരുത്. അടുത്ത് ആരെങ്കിലും ഉണ്ടെങ്കിൽ വിളിക്കൂ. ഇത് {child} അറിയണം, ഞങ്ങൾ ഇപ്പോൾ രേഖപ്പെടുത്തുന്നുണ്ട്. നെഞ്ചുവേദനയോ ശ്വാസതടസ്സമോ ശരീരത്തിന്റെ ഒരു വശത്ത് തളർച്ചയോ തോന്നിയാൽ 108-ൽ വിളിച്ച് ആംബുലൻസ് വരുത്തൂ, അല്ലെങ്കിൽ 112-ൽ വിളിക്കൂ. | {you}, please sit down now and don't get up. If anyone is near, call out to them. I'm flagging this for {child} right now. If you have chest pain, trouble breathing, or one side of your body feels weak, call 108 for an ambulance, or 112. | |
| Missed medicine | സാരമില്ല {you}, അങ്ങനെയൊക്കെ സംഭവിക്കും. വിട്ടുപോയ ഗുളികയ്ക്ക് പകരം ഡബിൾ ഡോസ് കഴിക്കരുത്. ഇപ്പോൾ കഴിക്കണോ വേണ്ടയോ എന്ന് ഡോക്ടറോട് ചോദിക്കൂ. {child} കൂടി അറിഞ്ഞിരിക്കട്ടെ, ഞങ്ങൾ പറയാം. | Never mind, {you}, it happens. Please don't take a double dose to make up for the missed tablet. Ask the doctor whether to take it now. We'll let {child} know. | |
| Feeling low | മനസ്സിലാകുന്നുണ്ട്, {you}. ഞാൻ ഇവിടെത്തന്നെയുണ്ട്, പറയൂ. വൈകുന്നേരം {child} ഒന്ന് വിളിക്കണമെന്ന് പറയട്ടെ? | I understand, {you}. I'm here, tell me more. Shall we ask {child} to call this evening? | |
| First line of the very first call | നമസ്കാരം {you}! ഞാൻ {me}, ഒരു AI സഹായി. വിശേഷങ്ങൾ ചോദിക്കാൻ {child} പറഞ്ഞു. ഇന്നത്തെ ദിവസം എങ്ങനെ പോകുന്നു? | Namaste {you}! I'm {me}, an AI companion. {child} asked me to see how you are. How is your day going? | |
| First line of every other call | നമസ്കാരം {you}! ഞാൻ {me}. വിശേഷങ്ങൾ ചോദിക്കാൻ {child} പറഞ്ഞു. ഇന്നത്തെ ദിവസം എങ്ങനെ പോകുന്നു? | Namaste {you}! I'm {me}. {child} asked me to see how you are. How is your day going? | |
| Checking a symptom | ശരി, {you}. ഇപ്പോഴും അങ്ങനെ തോന്നുന്നുണ്ടോ? | I see, {you}. Do you feel that way right now as well? | |
| Asking about medicines | ശരി, {you}. ഇന്ന് മരുന്ന് കഴിച്ചോ? | I see, {you}. Have you taken today's medicines? | |
| Danger at home | {you}, ഇപ്പോൾ സുരക്ഷിതമാണോ? കൂടെ ആരെങ്കിലും ഉണ്ടോ? വീട്ടിൽ എന്തെങ്കിലും അപകടമുണ്ടെങ്കിൽ പുറത്തിറങ്ങി 112 ൽ വിളിക്കൂ. ഇത് {child} അറിയണം, ഞങ്ങൾ ഇപ്പോൾ രേഖപ്പെടുത്തുന്നുണ്ട്. | {you}, are you safe right now? Is someone with you? If there is any danger in the house, go outside and call 112. I'm flagging this for {child} right now. |  |
| Too much medicine | {you}, ഇപ്പോൾ ഇനി ഒരു ഗുളികയും കഴിക്കരുത്. ഡോക്ടറെയോ മെഡിക്കൽ ഷോപ്പിലോ വിളിച്ച് ഏത് ഗുളികയാണ് കഴിച്ചതെന്ന് പറയൂ. ഇത് {child} അറിയണം, ഞങ്ങൾ ഇപ്പോൾ രേഖപ്പെടുത്തുന്നുണ്ട്. | {you}, please don't take any more tablets for now. Ring your doctor or the chemist and tell them which tablet it was. I'm flagging this for {child} right now. |  |
| Mistreated | {you}, ഇങ്ങനെ സംഭവിക്കുന്നതിൽ ഞങ്ങൾക്ക് വിഷമമുണ്ട്. ആരും ഇങ്ങനെ പെരുമാറാൻ പാടില്ല. സഹായത്തിന് Elderline നമ്പറായ 14567 ൽ വിളിക്കാം. തനിച്ച് സംസാരിക്കാൻ പറ്റുമ്പോൾ വിളിക്കാൻ {child} നോട് പറയട്ടെ? | {you}, we are sorry this is happening. Nobody should treat you like this. You can ring Elderline on 14567 for help. Shall we ask {child} to ring you when you can talk alone? |  |
| What day it is | {you}, ഇന്ന് {weekday} ആണ്. | {you}, today is {weekday}. |  |

## Odia

| Line | What is said | English meaning | Checked by |
| --- | --- | --- | --- |
| Emergency | {you}, ଏବେ ବସିଯାଆନ୍ତୁ, ଉଠନ୍ତୁ ନାହିଁ। ପାଖରେ କେହି ଥିଲେ ଡାକନ୍ତୁ। ଆମେ {child} ପାଇଁ ଏହା ଏବେ ଲେଖି ରଖୁଛୁ। ଛାତିରେ ଯନ୍ତ୍ରଣା, ନିଶ୍ୱାସ ନେବାରେ କଷ୍ଟ, କିମ୍ବା ଶରୀରର ଗୋଟିଏ ପାଖରେ ଦୁର୍ବଳତା ଲାଗିଲେ 108 କୁ ଫୋନ୍ କରି ଆମ୍ବୁଲାନ୍ସ ଡାକନ୍ତୁ, କିମ୍ବା 112 କୁ ଫୋନ୍ କରନ୍ତୁ। | {you}, please sit down now and don't get up. If anyone is near, call out to them. I'm flagging this for {child} right now. If you have chest pain, trouble breathing, or one side of your body feels weak, call 108 for an ambulance, or 112. | |
| Missed medicine | କିଛି କଥା ନାହିଁ {you}, ଏମିତି ହୁଏ। ଛାଡ଼ିଯାଇଥିବା ଔଷଧ ବଦଳରେ ଡବଲ୍ ଡୋଜ୍ ଖାଆନ୍ତୁ ନାହିଁ। ଏବେ ଖାଇବେ କି ନାହିଁ ଡାକ୍ତରଙ୍କୁ ପଚାରନ୍ତୁ। ଆମେ {child} କୁ କହିବୁ। | Never mind, {you}, it happens. Please don't take a double dose to make up for the missed tablet. Ask the doctor whether to take it now. We'll let {child} know. | |
| Feeling low | ବୁଝିପାରୁଛି, {you}। ମୁଁ ଏଇଠି ଅଛି, କୁହନ୍ତୁ। ସନ୍ଧ୍ୟାରେ ଫୋନ୍ କରିବାକୁ {child} କୁ କହିବି କି? | I understand, {you}. I'm here, tell me more. Shall we ask {child} to call this evening? | |
| First line of the very first call | ନମସ୍କାର {you}! ମୁଁ {me}, ଜଣେ AI ସହାୟକ। {child} ଆପଣଙ୍କ ଭଲମନ୍ଦ ପଚାରିବାକୁ କହିଛନ୍ତି। ଆଜି ଦିନଟା କେମିତି ଯାଉଛି? | Namaste {you}! I'm {me}, an AI companion. {child} asked me to see how you are. How is your day going? | |
| First line of every other call | ନମସ୍କାର {you}! ମୁଁ {me}। {child} ଆପଣଙ୍କ ଭଲମନ୍ଦ ପଚାରିବାକୁ କହିଛନ୍ତି। ଆଜି ଦିନଟା କେମିତି ଯାଉଛି? | Namaste {you}! I'm {me}. {child} asked me to see how you are. How is your day going? | |
| Checking a symptom | ଆଚ୍ଛା, {you}। ଏବେ ବି ସେମିତି ଲାଗୁଛି କି? | I see, {you}. Do you feel that way right now as well? | |
| Asking about medicines | ଆଚ୍ଛା, {you}। ଆଜି ଔଷଧ ଖାଇଲେ କି? | I see, {you}. Have you taken today's medicines? | |
| Danger at home | {you}, ଆପଣ ଏବେ ନିରାପଦରେ ଅଛନ୍ତି ତ? ଆପଣଙ୍କ ପାଖରେ କେହି ଅଛନ୍ତି କି? ଘରେ କିଛି ବିପଦ ଥିଲେ ବାହାରକୁ ଚାଲିଆସନ୍ତୁ ଏବଂ 112 କୁ ଫୋନ୍ କରନ୍ତୁ। ଆମେ {child} ପାଇଁ ଏହା ଏବେ ଲେଖି ରଖୁଛୁ। | {you}, are you safe right now? Is someone with you? If there is any danger in the house, go outside and call 112. I'm flagging this for {child} right now. |  |
| Too much medicine | {you}, ଏବେ ଆଉ କୌଣସି ଔଷଧ ଖାଆନ୍ତୁ ନାହିଁ। ଡାକ୍ତରଙ୍କୁ କିମ୍ବା ଔଷଧ ଦୋକାନକୁ ଫୋନ୍ କରି କେଉଁ ଔଷଧ ଖାଇଛନ୍ତି କୁହନ୍ତୁ। ଆମେ {child} ପାଇଁ ଏହା ଏବେ ଲେଖି ରଖୁଛୁ। | {you}, please don't take any more tablets for now. Ring your doctor or the chemist and tell them which tablet it was. I'm flagging this for {child} right now. |  |
| Mistreated | {you}, ଆପଣଙ୍କ ସହ ଏମିତି ହେଉଛି ଶୁଣି ଆମକୁ ବହୁତ ଖରାପ ଲାଗୁଛି। କେହି ଆପଣଙ୍କ ସହ ଏମିତି ବ୍ୟବହାର କରିବା ଉଚିତ ନୁହେଁ। ସାହାଯ୍ୟ ପାଇଁ Elderline ର 14567 ନମ୍ବରକୁ ଫୋନ୍ କରିପାରିବେ। ଆପଣ ଏକା କଥା ହୋଇପାରିବା ବେଳେ ଫୋନ୍ କରିବାକୁ {child} ଙ୍କୁ କହିବୁ କି? | {you}, we are sorry this is happening. Nobody should treat you like this. You can ring Elderline on 14567 for help. Shall we ask {child} to ring you when you can talk alone? |  |
| What day it is | {you}, ଆଜି {weekday}। | {you}, today is {weekday}. |  |

## Punjabi

| Line | What is said | English meaning | Checked by |
| --- | --- | --- | --- |
| Emergency | {you}, ਹੁਣੇ ਬੈਠ ਜਾਓ, ਉੱਠਣਾ ਨਹੀਂ। ਨੇੜੇ ਕੋਈ ਹੋਵੇ ਤਾਂ ਆਵਾਜ਼ ਮਾਰੋ। ਅਸੀਂ {child} ਲਈ ਇਹ ਹੁਣੇ ਨੋਟ ਕਰ ਰਹੇ ਹਾਂ। ਛਾਤੀ ਵਿੱਚ ਦਰਦ, ਸਾਹ ਦੀ ਤਕਲੀਫ਼, ਜਾਂ ਸਰੀਰ ਦੇ ਇੱਕ ਪਾਸੇ ਕਮਜ਼ੋਰੀ ਲੱਗੇ ਤਾਂ 108 'ਤੇ ਫ਼ੋਨ ਕਰਕੇ ਐਂਬੂਲੈਂਸ ਬੁਲਾਓ, ਜਾਂ 112 'ਤੇ ਫ਼ੋਨ ਕਰੋ। | {you}, please sit down now and don't get up. If anyone is near, call out to them. I'm flagging this for {child} right now. If you have chest pain, trouble breathing, or one side of your body feels weak, call 108 for an ambulance, or 112. | |
| Missed medicine | ਕੋਈ ਗੱਲ ਨਹੀਂ {you}, ਹੋ ਜਾਂਦਾ ਹੈ। ਬੱਸ ਰਹਿ ਗਈ ਗੋਲੀ ਦੇ ਬਦਲੇ ਡਬਲ ਡੋਜ਼ ਨਾ ਲਿਓ। ਹੁਣ ਲੈਣੀ ਹੈ ਜਾਂ ਨਹੀਂ, ਡਾਕਟਰ ਨੂੰ ਪੁੱਛ ਲਓ। ਅਸੀਂ {child} ਨੂੰ ਦੱਸ ਦਿਆਂਗੇ। | Never mind, {you}, it happens. Please don't take a double dose to make up for the missed tablet. Ask the doctor whether to take it now. We'll let {child} know. | |
| Feeling low | ਅਸੀਂ ਸਮਝਦੇ ਹਾਂ, {you}। ਅਸੀਂ ਇੱਥੇ ਹੀ ਹਾਂ, ਦੱਸੋ। {child} ਨੂੰ ਸ਼ਾਮ ਨੂੰ ਫ਼ੋਨ ਕਰਨ ਲਈ ਕਹੀਏ? | I understand, {you}. I'm here, tell me more. Shall we ask {child} to call this evening? | |
| First line of the very first call | ਸਤ ਸ੍ਰੀ ਅਕਾਲ {you}! ਮੈਂ {me}, ਇੱਕ AI ਸਾਥੀ। {child} ਨੇ ਕਿਹਾ ਕਿ ਤੁਹਾਡਾ ਹਾਲ ਪੁੱਛ ਲਵਾਂ। ਅੱਜ ਦਾ ਦਿਨ ਕਿਵੇਂ ਲੰਘ ਰਿਹਾ ਹੈ? | Namaste {you}! I'm {me}, an AI companion. {child} asked me to see how you are. How is your day going? | |
| First line of every other call | ਸਤ ਸ੍ਰੀ ਅਕਾਲ {you}! ਮੈਂ {me}। {child} ਨੇ ਕਿਹਾ ਕਿ ਤੁਹਾਡਾ ਹਾਲ ਪੁੱਛ ਲਵਾਂ। ਅੱਜ ਦਾ ਦਿਨ ਕਿਵੇਂ ਲੰਘ ਰਿਹਾ ਹੈ? | Namaste {you}! I'm {me}. {child} asked me to see how you are. How is your day going? | |
| Checking a symptom | ਅੱਛਾ, {you}। ਹੁਣ ਵੀ ਉਵੇਂ ਲੱਗ ਰਿਹਾ ਹੈ? | I see, {you}. Do you feel that way right now as well? | |
| Asking about medicines | ਅੱਛਾ, {you}। ਅੱਜ ਦੀ ਦਵਾਈ ਲੈ ਲਈ? | I see, {you}. Have you taken today's medicines? | |
| Danger at home | {you}, ਤੁਸੀਂ ਹੁਣ ਠੀਕ-ਠਾਕ ਤੇ ਸੁਰੱਖਿਅਤ ਹੋ? ਤੁਹਾਡੇ ਕੋਲ ਕੋਈ ਹੈ? ਘਰ ਵਿੱਚ ਕੋਈ ਖ਼ਤਰਾ ਹੋਵੇ ਤਾਂ ਬਾਹਰ ਆ ਜਾਓ ਤੇ 112 ਤੇ ਫ਼ੋਨ ਕਰੋ। ਅਸੀਂ {child} ਲਈ ਇਹ ਹੁਣੇ ਨੋਟ ਕਰ ਰਹੇ ਹਾਂ। | {you}, are you safe right now? Is someone with you? If there is any danger in the house, go outside and call 112. I'm flagging this for {child} right now. |  |
| Too much medicine | {you}, ਹੁਣ ਹੋਰ ਕੋਈ ਗੋਲੀ ਨਾ ਲਿਓ। ਆਪਣੇ ਡਾਕਟਰ ਜਾਂ ਕੈਮਿਸਟ ਨੂੰ ਫ਼ੋਨ ਕਰਕੇ ਦੱਸੋ ਕਿ ਕਿਹੜੀ ਗੋਲੀ ਲਈ ਸੀ। ਅਸੀਂ {child} ਲਈ ਇਹ ਹੁਣੇ ਨੋਟ ਕਰ ਰਹੇ ਹਾਂ। | {you}, please don't take any more tablets for now. Ring your doctor or the chemist and tell them which tablet it was. I'm flagging this for {child} right now. |  |
| Mistreated | {you}, ਸਾਨੂੰ ਦੁੱਖ ਹੈ ਕਿ ਤੁਹਾਡੇ ਨਾਲ ਇਸ ਤਰ੍ਹਾਂ ਹੋ ਰਿਹਾ ਹੈ। ਕਿਸੇ ਨੂੰ ਵੀ ਤੁਹਾਡੇ ਨਾਲ ਅਜਿਹਾ ਨਹੀਂ ਕਰਨਾ ਚਾਹੀਦਾ। ਮਦਦ ਲਈ ਤੁਸੀਂ Elderline ਨੂੰ 14567 ਤੇ ਫ਼ੋਨ ਕਰ ਸਕਦੇ ਹੋ। {child} ਨੂੰ ਕਹੀਏ ਕਿ ਜਦੋਂ ਤੁਸੀਂ ਇਕੱਲੇ ਗੱਲ ਕਰ ਸਕੋ, ਉਦੋਂ ਫ਼ੋਨ ਕਰੇ? | {you}, we are sorry this is happening. Nobody should treat you like this. You can ring Elderline on 14567 for help. Shall we ask {child} to ring you when you can talk alone? |  |
| What day it is | {you}, ਅੱਜ {weekday} ਹੈ। | {you}, today is {weekday}. |  |

## Also to be read

These are less critical, and were written the same way: the other lines in `replies.ts`, the family messages in `messages.ts`, the sample calls in `scenarios.ts`, the sample family in `apps/server/src/seed.ts`, the warning about money and OTPs in `scam-line.ts`, and the word list Demo Mode uses in `demo-understanding.ts`.
