import type { LanguageId } from "./languages.ts";

/** A family message with a translation written by hand, so Demo Mode can read it out without inventing one. */
export interface PresetMessage { from: string; text: string; language: LanguageId; spoken: string }

// Drafted by an AI, like replies.ts. A native speaker should read each line. The first one for each parent is the sample.
export const DEMO_MESSAGES: Record<string, PresetMessage[]> = {
  sunita: [
    { from: "Rohan", language: "hinglish", text: "Amma, I made poha your way on Sunday. It came out well, but it was not like yours.", spoken: "अम्मा, Sunday को मैंने आपके तरीके से पोहा बनाया। अच्छा बना, पर आपके हाथ वाली बात नहीं आई।" },
    { from: "Rohan", language: "hinglish", text: "Amma, I saw an old scooter on the road and thought of you and Papa.", spoken: "अम्मा, रास्ते में एक पुराना scooter देखा तो आपकी और पापा की याद आ गई।" },
    { from: "Rohan", language: "hinglish", text: "Amma, I will ring you on Sunday after your lunch. Keep a story ready for me.", spoken: "अम्मा, Sunday को आपके खाने के बाद फ़ोन करूँगा। मेरे लिए एक कहानी तैयार रखिएगा।" },
  ],
  raghavan: [
    { from: "Aarav", language: "tamil", text: "Thatha, I scored a goal in my school match! Will you watch the next one on video?", spoken: "தாத்தா, ஸ்கூல் மேட்ச்ல நான் ஒரு கோல் போட்டேன்! அடுத்த மேட்சை வீடியோல பார்ப்பீங்களா?" },
    { from: "Aarav", language: "tamil", text: "Thatha, I learnt a new song in music class. I want to sing it for you.", spoken: "தாத்தா, மியூசிக் கிளாஸ்ல ஒரு புதுப் பாட்டு கத்துக்கிட்டேன். உங்களுக்குப் பாடிக் காட்டணும்." },
    { from: "Aarav", language: "tamil", text: "Thatha, what games did you play when you were nine like me?", spoken: "தாத்தா, என்னை மாதிரி ஒன்பது வயசுல நீங்க என்ன விளையாட்டு விளையாடுவீங்க?" },
  ],
};
