import type { LanguageId } from "./languages.ts";
import { nativeAddress } from "./replies.ts";

const ENGLISH = "{you}, please put that phone down now. Don't give anyone an OTP or bank details, and don't send any money. I'm flagging this for {child} right now.";
// Written by an AI, like replies.ts. Each needs a native speaker's eye before real use.
const LINES: Record<LanguageId, string> = {
  hinglish: "{you}, वो phone अभी रख दीजिए। किसी को OTP या bank की जानकारी मत दीजिए, और पैसे मत भेजिए। हम {child} के लिए अभी यह note कर रहे हैं।",
  hindi: "{you}, वह फ़ोन अभी रख दीजिए। किसी को OTP या बैंक की जानकारी मत दीजिए, और पैसे मत भेजिए। हम {child} के लिए यह अभी दर्ज कर रहे हैं।",
  marathi: "{you}, तो फोन आत्ता ठेवून द्या. कोणालाही OTP किंवा बँकेची माहिती देऊ नका, आणि पैसे पाठवू नका. आम्ही {child} साठी हे आत्ता नोंदवतोय.",
  tamil: "{you}, அந்த ஃபோனை இப்பவே வெச்சிடுங்க. யாருக்கும் OTP-யோ பேங்க் விவரமோ சொல்லாதீங்க, பணமும் அனுப்பாதீங்க. {child} பார்க்கறதுக்காக இதை இப்பவே குறிச்சு வைக்கறோம்.",
  telugu: "{you}, ఆ ఫోన్ ఇప్పుడే పెట్టేయండి. ఎవరికీ OTP గానీ బ్యాంక్ వివరాలు గానీ చెప్పకండి, డబ్బు పంపకండి. {child} కోసం దీన్ని ఇప్పుడే నమోదు చేస్తున్నాం.",
  bengali: "{you}, ওই ফোনটা এখনই রেখে দিন। কাউকে OTP বা ব্যাংকের তথ্য দেবেন না, টাকাও পাঠাবেন না। আমরা {child} এর জন্য এটা এখনই লিখে রাখছি।",
  kannada: "{you}, ಆ ಫೋನ್ ಈಗಲೇ ಇಟ್ಟುಬಿಡಿ. ಯಾರಿಗೂ OTP ಅಥವಾ ಬ್ಯಾಂಕ್ ವಿವರ ಕೊಡಬೇಡಿ, ಹಣ ಕಳುಹಿಸಬೇಡಿ. {child} ಗಾಗಿ ಇದನ್ನು ಈಗಲೇ ದಾಖಲಿಸುತ್ತಿದ್ದೇವೆ.",
  gujarati: "{you}, એ ફોન હમણાં જ મૂકી દો. કોઈને OTP કે બેંકની વિગત ન આપશો, અને પૈસા ન મોકલશો. અમે {child} માટે આ હમણાં જ નોંધીએ છીએ.",
  malayalam: "{you}, ആ ഫോൺ ഇപ്പോൾത്തന്നെ വെച്ചോളൂ. ആർക്കും OTP യോ ബാങ്ക് വിവരങ്ങളോ കൊടുക്കരുത്, പണം അയക്കരുത്. ഞങ്ങൾ {child} ന് വേണ്ടി ഇത് ഇപ്പോൾത്തന്നെ രേഖപ്പെടുത്തുന്നു.",
  odia: "{you}, ସେ ଫୋନ୍ ଏବେ ରଖିଦିଅନ୍ତୁ। କାହାକୁ OTP କିମ୍ବା ବ୍ୟାଙ୍କ ତଥ୍ୟ ଦିଅନ୍ତୁ ନାହିଁ, ଟଙ୍କା ପଠାନ୍ତୁ ନାହିଁ। ଆମେ {child} ଙ୍କ ପାଇଁ ଏହା ଏବେ ଲେଖି ରଖୁଛୁ।",
  punjabi: "{you}, ਉਹ ਫ਼ੋਨ ਹੁਣੇ ਰੱਖ ਦਿਓ। ਕਿਸੇ ਨੂੰ OTP ਜਾਂ ਬੈਂਕ ਦੀ ਜਾਣਕਾਰੀ ਨਾ ਦਿਓ, ਤੇ ਪੈਸੇ ਨਾ ਭੇਜੋ। ਅਸੀਂ {child} ਲਈ ਇਹ ਹੁਣੇ ਨੋਟ ਕਰ ਰਹੇ ਹਾਂ।",
};
const fill = (line: string, you: string, child: string) => line.replace(/\{(you|child)\}/g, (_, key: string) => (key === "you" ? you : child));

const spoken = new Map<string, string>();

/** The prepared line for someone being pressed for money or an OTP. */
export function scamLine(language: LanguageId, names: { address: string; child: string }): string {
  const line = fill(LINES[language], nativeAddress(names.address, language), names.child);
  spoken.set(line, fill(ENGLISH, names.address, names.child));
  return line;
}
/** English for a line this module has produced, or null for any other text. */
export const scamLineToEnglish = (text: string): string | null => spoken.get(text) ?? null;
