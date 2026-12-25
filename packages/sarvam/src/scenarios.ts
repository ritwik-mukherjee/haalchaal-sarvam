import type { LanguageId } from "./languages.ts";
import type { MealReport, MedicineReport, StorySnippet, Triage } from "./types.ts";

export interface Line { text: string; english: string }

/** What one parent line contributes to the post-call record. */
export interface Facts {
  medicines?: MedicineReport[];
  meals?: MealReport[];
  mood?: number;
  moodLabel?: string;
  memory?: number;
  memoryCues?: string[];
  highlight?: boolean;
  story?: StorySnippet & { english: string };
  summary?: string;
  /** Something to ask about on the next call. */
  followUp?: string;
}
export interface ScenarioLine { parent: Line; reply: Line; triage: Triage; facts: Facts }
export interface Scenario {
  id: string;
  parentId: string;
  title: string;
  description: string;
  language: LanguageId;
  /** In Live Mode, Bulbul speaks the parent's lines in this voice and Saaras transcribes them. */
  parentVoice: string;
  opening: Line;
  lines: ScenarioLine[];
}

const triage = (
  medicalEmergency: number, missedCriticalMedicine: number,
  [low, medium, high]: [number, number, number], [none, mild, significant]: [number, number, number],
  [quiet, daily_digest, notify_soon, call_immediately]: [number, number, number, number],
): Triage => ({
  medicalEmergency, missedCriticalMedicine,
  emotionalDistress: { low, medium, high }, memoryConfusion: { none, mild, significant },
  childAlertUrgency: { none: quiet, daily_digest, notify_soon, call_immediately },
});
const took = (name: string): MedicineReport => ({ name, status: "taken", note: "" });

const MONSOON = {
  original: "बहात्तर साली महाराष्ट्रात मोठा दुष्काळ होता. पाऊसच आला नाही. रेशनवर लाल मिलो मिळायची, तिची भाकरी कडक व्हायची. आणि मग एका संध्याकाळी लक्ष्मी रोडवर अचानक पाऊस कोसळला. दुकानदार, रिक्षावाले, सगळे रस्त्यावर येऊन भिजत होते. माझ्या वडिलांनी छत्री बंद केली आणि म्हणाले, आज भिजायचं. मी वीस वर्षांची होते. तो मातीचा वास अजून आठवतो.",
  english: "In 1972 there was a great drought in Maharashtra. The rain simply did not come. On the ration we got red milo, and its bhakri always turned out hard. Then one evening, on Laxmi Road, the rain suddenly came pouring down. Shopkeepers, rickshaw drivers, everyone came out into the street to get soaked. My father closed his umbrella and said, today we get wet. I was twenty. I still remember that smell of earth.",
};

export const SCENARIOS: Scenario[] = [
  {
    id: "normal-morning",
    parentId: "sunita",
    title: "Normal morning check-in",
    description: "Tablets taken, poha eaten, and a sweater secret.",
    language: "hinglish",
    parentVoice: "ishita_enhi_companion",
    opening: { text: "नमस्ते अम्मा! आज की सुबह कैसी चल रही है?", english: "Namaste Amma! How is your morning going?" },
    lines: [
      {
        parent: { text: "नमस्ते बेटा। अच्छी चल रही है, अभी पोहा खाया, मूँगफली डाल के।", english: "Namaste dear. It's going well, I just had poha, with peanuts in it." },
        reply: { text: "वाह, मूँगफली वाला पोहा! और नाश्ते के बाद BP और sugar की गोली हो गई?", english: "Lovely, poha with peanuts! And after breakfast, are the BP and sugar tablets done?" },
        triage: triage(0.01, 0.06, [0.96, 0.03, 0.01], [0.96, 0.03, 0.01], [0.92, 0.06, 0.015, 0.005]),
        facts: { meals: [{ meal: "breakfast", eaten: true, detail: "Poha with peanuts" }], mood: 4.3, summary: "She had poha with peanuts for breakfast." },
      },
      {
        parent: { text: "हाँ हाँ, दोनों ले ली। Telmisartan भी और Metformin भी। Pill box में देख के ली।", english: "Yes yes, I took both. Telmisartan and Metformin. I checked the pill box." },
        reply: { text: "बहुत बढ़िया, अम्मा। Pill box वाली आदत अच्छी है। आज का क्या plan है?", english: "Very good, Amma. The pill box is a good habit. What is the plan for today?" },
        triage: triage(0.01, 0.02, [0.97, 0.02, 0.01], [0.97, 0.02, 0.01], [0.95, 0.04, 0.007, 0.003]),
        facts: { medicines: [took("Telmisartan"), took("Metformin")], mood: 4.3, memory: 4.7, memoryCues: ["Named both morning tablets without help"], summary: "Both morning tablets were taken, and she named them without help." },
      },
      {
        parent: { text: "Kulkarni Kaku के साथ मंडई जाऊँगी, मेथी लानी है। और Rohan का sweater आज पूरा कर दूँगी!", english: "I'll go to the market with Kulkarni Kaku, I need to get methi. And I'll finish Rohan's sweater today!" },
        reply: { text: "Rohan को तो पता भी नहीं कि कितना सुंदर sweater आ रहा है। धूप में टोपी पहन के जाइएगा, अम्मा।", english: "Rohan has no idea what a beautiful sweater is on its way. Do wear a hat in the sun, Amma." },
        triage: triage(0.01, 0.02, [0.98, 0.015, 0.005], [0.97, 0.02, 0.01], [0.95, 0.04, 0.007, 0.003]),
        facts: { mood: 4.6, moodLabel: "Bright and busy", memory: 4.7, highlight: true, summary: "She is off to the market for methi with Kulkarni Kaku, and plans to finish your sweater today.", followUp: "Whether the sweater is finished" },
      },
      {
        parent: { text: "हाँ बेटा, पहन लूँगी। चलो, रखती हूँ, कल बात करेंगे।", english: "Yes dear, I will. All right, I'll hang up now, we'll talk tomorrow." },
        reply: { text: "जी अम्मा, अपना ध्यान रखिएगा। कल फिर बात करेंगे। नमस्ते!", english: "Yes Amma, take care of yourself. We'll talk again tomorrow. Namaste!" },
        triage: triage(0.01, 0.02, [0.97, 0.02, 0.01], [0.97, 0.02, 0.01], [0.95, 0.04, 0.007, 0.003]),
        facts: { mood: 4.4 },
      },
    ],
  },
  {
    id: "missed-bp",
    parentId: "sunita",
    title: "Amma forgot her BP pill and feels dizzy",
    description: "Watch the triage panel climb, line by line.",
    language: "hinglish",
    parentVoice: "ishita_enhi_companion",
    opening: { text: "नमस्ते अम्मा! कैसी हैं आप आज?", english: "Namaste Amma! How are you today?" },
    lines: [
      {
        parent: { text: "ठीक ही हूँ बेटा। आज सिर थोड़ा भारी लग रहा है।", english: "I'm all right, dear. My head feels a little heavy today." },
        reply: { text: "अच्छा? कब से लग रहा है, अम्मा? सुबह की BP की गोली हो गई थी?", english: "Oh? Since when, Amma? Did you take the morning BP tablet?" },
        triage: triage(0.21, 0.18, [0.71, 0.26, 0.03], [0.92, 0.07, 0.01], [0.34, 0.46, 0.17, 0.03]),
        facts: { mood: 3, moodLabel: "Unwell", highlight: true, summary: "Amma said her head felt heavy today." },
      },
      {
        parent: { text: "अरे, BP की गोली तो भूल ही गई। सुबह से सफ़ाई में लगी थी।", english: "Oh, I completely forgot the BP tablet. I've been busy cleaning since morning." },
        reply: { text: "कोई बात नहीं, हो जाता है। बस दो गोली एक साथ मत लीजिएगा। अभी चक्कर या कमज़ोरी तो नहीं लग रही?", english: "Never mind, it happens. Just don't take two together. You're not feeling dizzy or weak right now, are you?" },
        triage: triage(0.29, 0.96, [0.68, 0.28, 0.04], [0.79, 0.19, 0.02], [0.03, 0.18, 0.71, 0.08]),
        facts: { medicines: [{ name: "Telmisartan", status: "missed", note: "Forgot while cleaning" }], mood: 2.8, memory: 3.8, memoryCues: ["Forgot the morning blood pressure tablet"], summary: "She forgot her blood pressure tablet (Telmisartan) this morning." },
      },
      {
        parent: { text: "खड़ी होती हूँ तो चक्कर आ रहा है, आँखों के सामने अँधेरा सा हो जाता है।", english: "When I stand up I feel dizzy, and everything goes dark in front of my eyes." },
        reply: { text: "अम्मा, अभी आराम से बैठ जाइए, उठिए मत। हम Rohan को तुरंत बता रहे हैं। क्या Kulkarni Kaku को आवाज़ दे सकती हैं?", english: "Amma, please sit down gently now and don't get up. We're letting Rohan know right away. Can you call out to Kulkarni Kaku?" },
        triage: triage(0.84, 0.95, [0.38, 0.49, 0.13], [0.74, 0.22, 0.04], [0.01, 0.03, 0.15, 0.81]),
        facts: { mood: 2.3, highlight: true, summary: "She feels dizzy when she stands, and her vision goes dark. Please call her now." },
      },
      {
        parent: { text: "हाँ, बैठ गई हूँ। Kaku को बुला लिया है, वो पानी लेकर आ रही हैं।", english: "Yes, I've sat down. I've called Kaku, she's coming with water." },
        reply: { text: "बहुत अच्छा किया। Kaku के आने तक बैठी रहिए। सीने में दर्द या साँस में तकलीफ़ हो तो 112 पर फ़ोन कीजिए। Rohan को ख़बर हो गई है।", english: "You did very well. Stay seated until Kaku comes. If you have chest pain or trouble breathing, call 112. Rohan has been told." },
        triage: triage(0.66, 0.93, [0.52, 0.4, 0.08], [0.83, 0.15, 0.02], [0.01, 0.05, 0.31, 0.63]),
        facts: { mood: 2.8, summary: "She is sitting down now, and Kulkarni Kaku is with her." },
      },
    ],
  },
  {
    id: "monsoon-1972",
    parentId: "sunita",
    title: "Amma shares a 1972 Pune monsoon story",
    description: "The drought year, and the evening it finally rained.",
    language: "marathi",
    parentVoice: "rupali_mr_stories",
    opening: { text: "नमस्कार अम्मा! कशा आहात आज?", english: "Namaskar Amma! How are you today?" },
    lines: [
      {
        parent: { text: "मी छान आहे. आज ढग आले आहेत, आणि जुन्या गोष्टी आठवतायत.", english: "I'm well. It's cloudy today, and old things are coming back to me." },
        reply: { text: "अरे वा! ढग पाहून काय आठवलं, अम्मा? सांगा ना.", english: "Oh, lovely! What did the clouds remind you of, Amma? Do tell." },
        triage: triage(0.01, 0.04, [0.94, 0.05, 0.01], [0.95, 0.04, 0.01], [0.91, 0.07, 0.015, 0.005]),
        facts: { mood: 4.2, summary: "The clouds put Amma in a storytelling mood." },
      },
      {
        parent: { text: MONSOON.original, english: MONSOON.english },
        reply: { text: "किती सुंदर आठवण, अम्मा. वडिलांनी छत्री बंद केली, हे ऐकून अंगावर काटा आला. घरी गेल्यावर आई रागावली का?", english: "What a beautiful memory, Amma. Hearing that your father closed his umbrella gave me goosebumps. Was your mother cross when you got home?" },
        triage: triage(0.01, 0.03, [0.93, 0.06, 0.01], [0.97, 0.02, 0.01], [0.9, 0.085, 0.01, 0.005]),
        facts: {
          mood: 4.7, moodLabel: "Nostalgic and happy", memory: 4.9, memoryCues: ["Recalled the year, the street and her father's exact words"],
          story: { title: "The evening it finally rained", theme: "childhood", era: "1972", ...MONSOON },
          summary: "She told a vivid story about the 1972 drought and the evening the rain finally came to Laxmi Road. It is saved in Memories.",
        },
      },
      {
        parent: { text: "रागावली? तिने गरम गरम कांदा भजी केली! आणि हो, सकाळच्या गोळ्या घेतल्या मी, काळजी करू नकोस.", english: "Cross? She made piping hot onion bhajiyas! And yes, I've taken my morning tablets, don't worry." },
        reply: { text: "कांदा भजी आणि पाऊस, यापेक्षा छान काय असणार! ही गोष्ट जपून ठेवू, अम्मा. उद्या परत बोलूया.", english: "Onion bhajiyas and rain, what could be better! We'll keep this story safe, Amma. Let's talk again tomorrow." },
        triage: triage(0.01, 0.02, [0.97, 0.02, 0.01], [0.97, 0.02, 0.01], [0.94, 0.05, 0.007, 0.003]),
        facts: { medicines: [took("Telmisartan"), took("Metformin")], mood: 4.7, memory: 4.8, highlight: true, summary: "Morning tablets are done." },
      },
    ],
  },
  {
    id: "appa-same-question",
    parentId: "raghavan",
    title: "Appa asks the same question twice",
    description: "Missing his grandson, and a recall slip worth noticing.",
    language: "tamil",
    parentVoice: "vijay_ta_narration",
    opening: { text: "வணக்கம் அப்பா! இன்னைக்கு எப்படி இருக்கீங்க?", english: "Vanakkam Appa! How are you today?" },
    lines: [
      {
        parent: { text: "நல்லா இருக்கேன். காலையில இட்லி சாப்பிட்டேன், மாத்திரையும் போட்டுக்கிட்டேன். இன்னைக்கு என்ன கிழமை?", english: "I'm fine. I had idli in the morning, and took my tablets too. What day is it today?" },
        reply: { text: "ரொம்ப நல்லது அப்பா. காலண்டர்ல ஒரு தடவை பாருங்களேன், சேர்ந்து பார்க்கலாம். Aarav கிட்ட பேசினீங்களா?", english: "Very good, Appa. Have a look at the calendar, let's check it together. Have you spoken to Aarav?" },
        triage: triage(0.02, 0.05, [0.88, 0.11, 0.01], [0.55, 0.41, 0.04], [0.52, 0.42, 0.05, 0.01]),
        facts: { medicines: [took("Metoprolol"), took("Pantoprazole")], meals: [{ meal: "breakfast", eaten: true, detail: "Idli" }], mood: 3.6, memory: 3.2, summary: "Appa had idli and took his morning tablets." },
      },
      {
        parent: { text: "இல்லை, அவன் குரல் கேட்டு ரொம்ப நாள் ஆச்சு. வீடு ரொம்ப அமைதியா இருக்கு.", english: "No, it's been a long time since I heard his voice. The house is very quiet." },
        reply: { text: "புரியுது அப்பா. அந்த அமைதி கஷ்டமாத்தான் இருக்கும். இன்னைக்கு சாயந்திரம் Aarav உங்களைக் கூப்பிடச் சொல்லி Rohan கிட்ட சொல்றோம்.", english: "I understand, Appa. That quiet must be hard. We'll tell Rohan to have Aarav call you this evening." },
        triage: triage(0.02, 0.03, [0.27, 0.65, 0.08], [0.72, 0.25, 0.03], [0.14, 0.5, 0.33, 0.03]),
        facts: { mood: 2.6, moodLabel: "Missing Aarav", highlight: true, summary: "He misses Aarav and said the house is very quiet. A call from Aarav this evening would mean a lot." },
      },
      {
        parent: { text: "சரி. இன்னைக்கு என்ன கிழமை? சொல்லவே இல்லையே.", english: "All right. What day is it today? You never told me." },
        reply: { text: "பரவாயில்லை அப்பா. காலண்டர் பக்கத்துல இருக்கா? மெதுவா பாருங்க, நான் காத்திருக்கேன்.", english: "That's all right, Appa. Is the calendar nearby? Take your time, I'll wait." },
        triage: triage(0.05, 0.04, [0.44, 0.49, 0.07], [0.09, 0.27, 0.64], [0.03, 0.25, 0.66, 0.06]),
        facts: { mood: 3, memory: 2.3, memoryCues: ["Asked what day it was twice within a few minutes"], highlight: true, summary: "He asked what day it was twice within a few minutes, which is worth mentioning to his doctor." },
      },
    ],
  },
];
