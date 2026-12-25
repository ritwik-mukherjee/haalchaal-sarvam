/**
 * Openers in English letters, written by hand, so a child who cannot read the script can say them aloud.
 * Keyed by the opener exactly as it stands in scenarios.ts and the server's seed.ts. A test fails when one has no entry.
 * Drafted by an AI. A native speaker should read each line.
 */
const OPENER_LATIN: Record<string, string> = {
  // Scenarios
  "अम्मा, आपका मूँगफली वाला पोहा कैसे बनता है?": "Amma, aapka moongphali wala poha kaise banta hai?",
  "अम्मा, Kulkarni Kaku के साथ मंडई से क्या-क्या लाईं?": "Amma, Kulkarni Kaku ke saath Mandai se kya-kya laayin?",
  "अम्मा, सफ़ाई में कोई पुरानी चीज़ मिली क्या?": "Amma, safaai mein koi purani cheez mili kya?",
  "अम्मा, त्या संध्याकाळी लक्ष्मी रोडवर तुमच्यासोबत अजून कोण होतं?": "Amma, tya sandhyakali Laxmi Road-var tumchyasobat ajun kon hota?",
  "अम्मा, आजीची कांदा भजी कशी असायची?": "Amma, aajichi kanda bhaji kashi asaychi?",
  "அப்பா, ஃபோனை Aarav கிட்ட குடுக்கட்டுமா?": "Appa, phone-ai Aarav kitta kudukkattuma?",
  "அப்பா, தெருவுல ஃபுட்பால் விளையாடும்போது உங்க கூட யாரெல்லாம் இருப்பாங்க?": "Appa, theruvula football vilaiyaadumbodhu unga kooda yaarellaam iruppaanga?",
  // The sample family
  "अम्मा, मंडल में कौन सा अभंग गाया आपने?": "Amma, mandal mein kaun sa abhang gaaya aapne?",
  "अम्मा, संक्रांति पर नासिक जाने का क्या plan है?": "Amma, Sankranti par Nashik jaane ka kya plan hai?",
  "अम्मा, थालीपीठ में आप क्या-क्या डालती हैं?": "Amma, thalipeeth mein aap kya-kya daalti hain?",
  "अम्मा, मंडई वाली मेथी की सब्ज़ी कैसी बनी?": "Amma, Mandai wali methi ki sabzi kaisi bani?",
  "अम्मा, मंडई में ताज़ी मेथी मिली क्या?": "Amma, Mandai mein taazi methi mili kya?",
  "அப்பா, கோவில்ல புளியோதரை எப்படி இருந்தது?": "Appa, kovilla puliyodarai eppadi irundhadhu?",
  "அப்பா, மாடியில என்னென்ன செடி வெச்சிருக்கீங்க?": "Appa, maadiyila ennenna chedi vechirukkeenga?",
  "அப்பா, மார்கழி கச்சேரியில யார் பாடினாங்க?": "Appa, Margazhi kacheriyila yaar paadinaanga?",
  "அப்பா, நடந்துட்டு வந்து காபி நீங்களே போட்டீங்களா?": "Appa, nadandhuttu vandhu kaapi neengale potteengala?",
};
const byText = new Map(Object.entries(OPENER_LATIN).map(([text, latin]) => [text.normalize("NFC"), latin]));

/** Null when nobody has written this one down. Nothing is guessed. */
export const openerLatin = (text: string): string | null => byText.get(text.trim().normalize("NFC")) ?? null;
/** True when some of the text is in an Indian script, so there is something to write in English letters. */
export const hasIndianScript = (text: string): boolean => /[\u0900-\u0D7F]/.test(text);
