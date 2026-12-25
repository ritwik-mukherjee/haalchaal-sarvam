import type { CallExtraction, FamilyContact, MealReport, Slot, StorySnippet, Triage } from "@haalchaal/sarvam";
import { type Db, transaction } from "./db.ts";
import { alertsFor } from "./policy.ts";
import { addDays, dateRange, istDate, istInstant } from "./time.ts";
import type { Ask, TalkingPoint } from "./types.ts";

// Everyone and everything here is made up. Phone numbers are deliberately unusable.

interface SeedMedicine {
  id: string; name: string; dosage: string; purpose: string; aliases: string[]; slots: Slot[]; food: string; critical: boolean;
}
interface SeedTurn { role: "agent" | "parent"; text: string; english: string }

interface SeedDay {
  mood: number;
  moodLabel: string;
  /** null when the day's call did not touch on anything that tests recall. */
  memory: number | null;
  cues?: string[];
  /** IDs of medicines missed that morning or afternoon. */
  missed?: string[];
  /** IDs of medicines missed the night before, as told on this call. */
  missedLastNight?: string[];
  /** What they ate the evening before, as told on this call. Missing when it did not come up. */
  dinner?: string;
  meals: [MealReport["meal"], string][];
  skipped?: [MealReport["meal"], string][];
  summary: string;
  highlight?: { original: string; english: string };
  /** Aches and symptoms they spoke of. */
  complaints?: string[];
  sleep?: "poor";
  /** What Prism made of the day, where it was not calm. policy.ts turns this into the sample alerts. */
  triage?: Triage;
  /** What the family sees on that day's alert, which quotes the highlight. */
  alert?: { detail: string; resolution: "called" | "reviewed" | null; /** Dealt with before the next day's call, not that evening. */ nextDay?: true };
  talkingPoints?: TalkingPoint[];
  ask?: Pick<Ask, "what" | "who" | "quote"> & { /** Done that evening. */ done?: true };
  /** A real family call the parent spoke of. */
  familyContact?: FamilyContact;
  /** The conversation, for the latest call only. */
  turns?: SeedTurn[];
  /** The latest day as it looks before lunch. */
  morning?: Partial<Omit<SeedDay, "morning">>;
}

const calm: Triage = {
  medicalEmergency: 0.02,
  missedCriticalMedicine: 0.04,
  emotionalDistress: { low: 0.93, medium: 0.06, high: 0.01 },
  memoryConfusion: { none: 0.94, mild: 0.05, significant: 0.01 },
  childAlertUrgency: { none: 0.86, daily_digest: 0.12, notify_soon: 0.015, call_immediately: 0.005 },
};

const missedImportant: Triage = {
  ...calm, medicalEmergency: 0.07, missedCriticalMedicine: 0.94,
  memoryConfusion: { none: 0.41, mild: 0.52, significant: 0.07 }, childAlertUrgency: { none: 0.03, daily_digest: 0.2, notify_soon: 0.72, call_immediately: 0.05 },
};

const SUNITA_MEDICINES: SeedMedicine[] = [
  { id: "sunita-telmisartan", name: "Telmisartan", dosage: "40 mg", purpose: "Blood pressure", aliases: ["Telma 40", "BP की गोली"], slots: ["morning"], food: "after_food", critical: true },
  { id: "sunita-metformin", name: "Metformin", dosage: "500 mg", purpose: "Diabetes", aliases: ["Glycomet 500", "sugar की गोली"], slots: ["morning"], food: "after_food", critical: true },
  { id: "sunita-shelcal", name: "Shelcal", dosage: "500 mg", purpose: "Calcium", aliases: ["Calcium with vitamin D3", "calcium वाली गोली"], slots: ["afternoon"], food: "after_food", critical: false },
  { id: "sunita-atorvastatin", name: "Atorvastatin", dosage: "10 mg", purpose: "Cholesterol", aliases: ["Atorva 10", "cholesterol की गोली"], slots: ["night"], food: "after_food", critical: false },
];
const RAGHAVAN_MEDICINES: SeedMedicine[] = [
  { id: "raghavan-pantoprazole", name: "Pantoprazole", dosage: "40 mg", purpose: "Acidity", aliases: ["Pan 40"], slots: ["morning"], food: "before_food", critical: false },
  { id: "raghavan-metoprolol", name: "Metoprolol XL", dosage: "25 mg", purpose: "Heart rate", aliases: ["Met XL 25"], slots: ["morning"], food: "after_food", critical: true },
  { id: "raghavan-apixaban", name: "Apixaban", dosage: "5 mg", purpose: "Blood thinner", aliases: ["Eliquis"], slots: ["morning", "night"], food: "any", critical: true },
  { id: "raghavan-donepezil", name: "Donepezil", dosage: "5 mg", purpose: "Memory", aliases: ["Donep 5"], slots: ["night"], food: "any", critical: false },
];

// Oldest first. The last entry is today, or yesterday when the family is seeded before the day has started in India.
const SUNITA_DAYS: SeedDay[] = [
  { mood: 3.8, moodLabel: "Settled", memory: 4.5, meals: [["breakfast", "Poha"], ["lunch", "Dal, rice and bhindi"]], summary: "An easy, ordinary day. She walked to the garden with Kulkarni Kaku and grumbled fondly about the new watchman." },
  { mood: 4.0, moodLabel: "Cheerful", memory: 4.6, dinner: "Khichdi", meals: [["breakfast", "Upma"], ["lunch", "Jowar bhakri and pithla"]], summary: "In good spirits. She has started knitting something new and will not say who it is for." },
  { mood: 3.6, moodLabel: "A little tired", memory: 4.4, dinner: "Dudh-bhakri", missed: ["sunita-shelcal"], meals: [["breakfast", "Toast and tea"], ["lunch", "Curd rice"]], sleep: "poor", summary: "She slept badly because of a wedding band next door, and forgot her calcium tablet after lunch." },
  { mood: 4.1, moodLabel: "Cheerful", memory: 4.5, dinner: "Varan bhaat", meals: [["breakfast", "Idli"], ["lunch", "Varan bhaat"]], summary: "Laughed a lot about the neighbour's parrot, which has learnt to copy the pressure cooker." },
  { mood: 4.3, moodLabel: "Nostalgic", memory: 4.8, dinner: "Thalipeeth", meals: [["breakfast", "Poha"], ["lunch", "Puran poli"]], summary: "She made puran poli and told the whole story of how her mother taught her, step by step." },
  {
    mood: 3.2, moodLabel: "Missing family", memory: 4.3, dinner: "Khichdi", meals: [["breakfast", "Tea and biscuits"]], skipped: [["lunch", "Skipped"]],
    summary: "A quieter day. She said the house feels big, and skipped lunch because cooking for one felt pointless.",
    triage: {
      medicalEmergency: 0.03, missedCriticalMedicine: 0.05, emotionalDistress: { low: 0.27, medium: 0.64, high: 0.09 },
      memoryConfusion: { none: 0.92, mild: 0.07, significant: 0.01 }, childAlertUrgency: { none: 0.1, daily_digest: 0.5, notify_soon: 0.37, call_immediately: 0.03 },
    },
    highlight: { original: "एक आदमी के लिए क्या खाना बनाना, बेटा।", english: "What is the point of cooking for one person, dear." },
    alert: { detail: "She skipped lunch and said the house feels big.", resolution: "called", nextDay: true },
  },
  { mood: 3.5, moodLabel: "Steadier", memory: 4.2, dinner: "Tea and toast", meals: [["breakfast", "Poha"], ["lunch", "Khichdi"]], summary: "Better than yesterday. Your call before lunch cheered her up, and Kulkarni Kaku came over for lunch." },
  { mood: 3.9, moodLabel: "Settled", memory: 4.4, dinner: "Pithla-bhakri", meals: [["breakfast", "Dosa"], ["lunch", "Dal and roti"]], complaints: ["Knee pain on the stairs, eased with a warm compress"], summary: "Her knee hurt on the stairs but eased with a warm compress. She is looking forward to the bhajani mandal later this week." },
  {
    mood: 2.9, moodLabel: "Worried", memory: 3.6, cues: ["Unsure whether she had taken the morning tablets"], dinner: "Dal and roti", missed: ["sunita-telmisartan"],
    meals: [["lunch", "Dal and rice"]], skipped: [["breakfast", "Only tea"]],
    summary: "She missed her blood pressure tablet and was not sure whether she had taken it. She felt fine otherwise.",
    highlight: { original: "BP की गोली ली थी कि नहीं, अब याद नहीं आ रहा।", english: "I can't remember now whether I took the BP tablet or not." },
    alert: { detail: "Amma was unsure whether she had taken Telmisartan.", resolution: "called" },
  },
  { mood: 3.7, moodLabel: "Settled", memory: 4.1, dinner: "Upma", meals: [["breakfast", "Upma"], ["lunch", "Bhakri and thecha"]], summary: "All medicines taken. The new pill box from the chemist is on the kitchen counter and she likes it." },
  { mood: 4.0, moodLabel: "Cheerful", memory: 4.4, dinner: "Khichdi", meals: [["breakfast", "Poha"], ["lunch", "Masala bhaat"]], summary: "The bhajani mandal met today. She sang the opening abhang and was proud of it. She also told the story of the borrowed scooter, and said you had rung in the morning.",
    familyContact: { who: "Rohan", when: "today", quote: "सुबह Rohan का फ़ोन आया था, मन खुश हो गया।" },
    talkingPoints: [{ topic: "The opening abhang", why: "She sang it at the bhajani mandal and was proud of it.", opener: { original: "अम्मा, मंडल में कौन सा अभंग गाया आपने?", english: "Amma, which abhang did you sing at the mandal?" } }] },
  { mood: 4.2, moodLabel: "Cheerful", memory: 4.5, dinner: "Varan bhaat", meals: [["breakfast", "Idli"], ["lunch", "Sol kadhi and rice"]], summary: "She video-called her sister in Nashik and planned a Sankranti visit.",
    talkingPoints: [{ topic: "Sankranti in Nashik", why: "She is planning a visit to her sister.", opener: { original: "अम्मा, संक्रांति पर नासिक जाने का क्या plan है?", english: "Amma, what is the plan for going to Nashik at Sankranti?" } }] },
  { mood: 3.9, moodLabel: "Settled", memory: 4.5, dinner: "Thalipeeth", missedLastNight: ["sunita-atorvastatin"], meals: [["breakfast", "Toast and tea"], ["lunch", "Palak dal"]], summary: "A calm day. She fell asleep in front of the television last night and missed her night tablet. She asked for a photo of your balcony plants.",
    ask: { what: "A photo of your balcony plants", who: "Rohan", quote: { original: "Rohan से कहना, अपनी balcony के पौधों की एक photo भेज दे।", english: "Tell Rohan to send a photo of the plants on his balcony." } },
    talkingPoints: [{ topic: "Thalipeeth for dinner", why: "She made it herself the evening before.", opener: { original: "अम्मा, थालीपीठ में आप क्या-क्या डालती हैं?", english: "Amma, what do you put in your thalipeeth?" } }] },
  {
    mood: 4.2, moodLabel: "Warm and cheerful", memory: 4.5, dinner: "Dal and roti", meals: [["breakfast", "Poha with peanuts"], ["lunch", "Dal, rice and methi sabzi"]],
    summary: "Amma sounded bright. She had poha for breakfast and a full lunch, and took her blood pressure, diabetes and calcium tablets. She is busy with a surprise.",
    highlight: { original: "मेथी आज मंडई में एकदम ताज़ी मिली।", english: "The methi at Mandai was so fresh today." },
    talkingPoints: [{ topic: "Fresh methi from Mandai", why: "She was delighted with how fresh it was.", opener: { original: "अम्मा, मंडई वाली मेथी की सब्ज़ी कैसी बनी?", english: "Amma, how did the methi from Mandai turn out?" } }, { topic: "Poha with peanuts", why: "She made it for breakfast.", opener: { original: "अम्मा, आपका मूँगफली वाला पोहा कैसे बनता है?", english: "Amma, how do you make your poha with peanuts?" } }],
    turns: [
      { role: "agent", text: "नमस्ते अम्मा! हम हालचाल हैं, Rohan की तरफ़ से call करने वाले computer सहायक। कैसी हैं आप? खाना खा लिया?", english: "Namaste Amma! This is HaalChaal, the computer helper calling for Rohan. How are you? Have you eaten?" },
      { role: "parent", text: "हाँ बेटा, सुबह पोहा खाया था, और अभी दाल चावल और मेथी की सब्ज़ी। मेथी आज मंडई में एकदम ताज़ी मिली।", english: "Yes dear, I had poha in the morning, and just now dal, rice and methi sabzi. The methi at Mandai was so fresh today." },
      { role: "agent", text: "वाह, मेथी तो सर्दियों में ही अच्छी मिलती है। और कल रात की गोली?", english: "Lovely, methi is only good in winter. And last night's tablet?" },
      { role: "parent", text: "हाँ, वो भी ले ली थी। रात को दाल रोटी खाई, फिर गोली।", english: "Yes, I took that too. I had dal and roti last night, then the tablet." },
      { role: "agent", text: "बहुत अच्छा। और आज की BP और sugar की गोली हो गई?", english: "Very good. And are today's BP and sugar tablets done?" },
      { role: "parent", text: "सब ले लीं, calcium वाली भी। और सुनो, Rohan के लिए एक surprise बन रहा है। क्या है, ये उसको मत बताना!", english: "I took them all, the calcium one too. And listen, there's a surprise in the making for Rohan. Don't tell him what it is!" },
      { role: "agent", text: "Surprise आपका ही रहेगा, अम्मा। रात की गोली याद रखिएगा। कल फिर बात करेंगे।", english: "The surprise stays yours, Amma. Remember tonight's tablet. We'll talk again tomorrow." },
    ],
    morning: {
      meals: [["breakfast", "Poha with peanuts"]],
      summary: "Amma sounded bright this morning. She had poha with peanuts and took her blood pressure and diabetes tablets. She is off to Mandai with Kulkarni Kaku for fresh methi, and is busy with a surprise.",
      highlight: { original: "अभी Kulkarni Kaku के साथ मंडई जाऊँगी, ताज़ी मेथी लेने।", english: "I'm off to Mandai with Kulkarni Kaku now, for fresh methi." },
      talkingPoints: [{ topic: "Mandai with Kulkarni Kaku", why: "The two of them were off to find fresh methi.", opener: { original: "अम्मा, मंडई में ताज़ी मेथी मिली क्या?", english: "Amma, did you find fresh methi at Mandai?" } }, { topic: "Poha with peanuts", why: "She made it for breakfast.", opener: { original: "अम्मा, आपका मूँगफली वाला पोहा कैसे बनता है?", english: "Amma, how do you make your poha with peanuts?" } }],
      turns: [
        { role: "agent", text: "नमस्ते अम्मा! हम हालचाल हैं, Rohan की तरफ़ से call करने वाले computer सहायक। कैसी हैं आप? नाश्ता हो गया?", english: "Namaste Amma! This is HaalChaal, the computer helper calling for Rohan. How are you? Have you had breakfast?" },
        { role: "parent", text: "हाँ बेटा, अभी पोहा खाया, मूँगफली डाल के। अभी Kulkarni Kaku के साथ मंडई जाऊँगी, ताज़ी मेथी लेने।", english: "Yes dear, I just had poha, with peanuts in it. I'm off to Mandai with Kulkarni Kaku now, for fresh methi." },
        { role: "agent", text: "वाह! और कल रात की गोली?", english: "Lovely! And last night's tablet?" },
        { role: "parent", text: "हाँ, वो भी ले ली थी। रात को दाल रोटी खाई, फिर गोली।", english: "Yes, I took that too. I had dal and roti last night, then the tablet." },
        { role: "agent", text: "बहुत अच्छा। और आज की BP और sugar की गोली हो गई?", english: "Very good. And are today's BP and sugar tablets done?" },
        { role: "parent", text: "दोनों ले लीं। और सुनो, Rohan के लिए एक surprise बन रहा है। क्या है, ये उसको मत बताना!", english: "I took both. And listen, there's a surprise in the making for Rohan. Don't tell him what it is!" },
        { role: "agent", text: "Surprise आपका ही रहेगा, अम्मा। दोपहर की calcium वाली गोली याद रखिएगा। कल फिर बात करेंगे।", english: "The surprise stays yours, Amma. Remember the calcium tablet after lunch. We'll talk again tomorrow." },
      ],
    },
  },
];
/** What her sample prescriptions say happened. Added to the day's summary when that date is one of the 14. */
const SUNITA_VISITS: Record<string, string> = {
  "2026-12-15": "She saw Dr. Kavita Nair about her knees and has started warm compresses.",
  "2026-12-18": "Dr. Meera Joshi found her BP at 148/92 and changed her tablets. Scan the new prescription to update the schedule.",
};

const RAGHAVAN_DAYS: SeedDay[] = [
  { mood: 3.6, moodLabel: "Settled", memory: 3.9, meals: [["breakfast", "Idli"], ["lunch", "Sambar rice"]], summary: "He read the paper cover to cover and had opinions about the cricket." },
  { mood: 3.7, moodLabel: "Settled", memory: 3.8, dinner: "Idli", meals: [["breakfast", "Dosa"], ["lunch", "Rasam rice"]], summary: "A good morning walk on the beach road with his friend Mani." },
  { mood: 3.5, moodLabel: "Quiet", memory: null, dinner: "Dosa", meals: [["breakfast", "Pongal"], ["lunch", "Curd rice"]], summary: "A quiet day at home. He listened to old Carnatic recordings." },
  { mood: 3.8, moodLabel: "Cheerful", memory: 3.8, dinner: "Upma", meals: [["breakfast", "Idli"], ["lunch", "Vatha kuzhambu"]], summary: "The Margazhi concerts have started and he has marked six in his diary." },
  {
    mood: 3.4, moodLabel: "Quiet", memory: 3.4, cues: ["Asked twice what day it was"], dinner: "Curd rice", meals: [["breakfast", "Upma"], ["lunch", "Sambar rice"]],
    summary: "He asked what day it was twice, then laughed it off.",
    triage: {
      medicalEmergency: 0.03, missedCriticalMedicine: 0.04, emotionalDistress: { low: 0.86, medium: 0.12, high: 0.02 },
      memoryConfusion: { none: 0.32, mild: 0.55, significant: 0.13 }, childAlertUrgency: { none: 0.28, daily_digest: 0.55, notify_soon: 0.16, call_immediately: 0.01 },
    },
    highlight: { original: "இன்னைக்கு என்ன கிழமை?", english: "What day is it today?" },
    alert: { detail: "Appa asked twice what day it was.", resolution: null },
  },
  { mood: 3.6, moodLabel: "Settled", memory: 3.6, dinner: "Dosa", meals: [["breakfast", "Dosa"], ["lunch", "Lemon rice"]], summary: "Went to a morning concert and hummed the raga for most of the call. He told the story of Margazhi mornings as a boy." },
  {
    mood: 2.9, moodLabel: "Low", memory: 3.4, dinner: "Idli", meals: [["lunch", "Curd rice"]], skipped: [["breakfast", "Only coffee"]],
    summary: "He misses Aarav and did not feel like breakfast; he had only coffee.",
    triage: {
      medicalEmergency: 0.02, missedCriticalMedicine: 0.04, emotionalDistress: { low: 0.3, medium: 0.61, high: 0.09 },
      memoryConfusion: { none: 0.85, mild: 0.13, significant: 0.02 }, childAlertUrgency: { none: 0.12, daily_digest: 0.5, notify_soon: 0.35, call_immediately: 0.03 },
    },
    highlight: { original: "Aarav குரல் கேட்டு நாளாச்சு. காலையில காபி மட்டும் போதும்னு விட்டுட்டேன்.", english: "It's been days since I heard Aarav's voice. I left it at just coffee this morning." },
    alert: { detail: "He misses Aarav, and had only coffee for breakfast.", resolution: "called" },
    ask: { what: "A call from Aarav", who: "Aarav", quote: { original: "Aarav குரல் கேட்டு நாளாச்சு.", english: "It's been days since I heard Aarav's voice." }, done: true },
  },
  {
    mood: 3.5, moodLabel: "Settled", memory: 3.5, dinner: "Upma", missedLastNight: ["raghavan-apixaban"], meals: [["breakfast", "Idli"], ["lunch", "Rasam rice"]],
    familyContact: { who: "Aarav", when: "yesterday", quote: "நேத்து சாயந்திரம் Aarav வீடியோ கால் பண்ணினான்." },
    summary: "Brighter after Aarav's video call last evening. Last night's tablet was still in the box this morning.",
    highlight: { original: "ராத்திரி மாத்திரை டப்பாவுலேயே இருக்கு, மறந்துட்டேன்.", english: "Last night's tablet is still in the box, I forgot it." },
    alert: { detail: "Appa found last night's Apixaban still in its box.", resolution: "called" },
  },
  { mood: 3.7, moodLabel: "Settled", memory: 3.6, dinner: "Curd rice", meals: [["breakfast", "Pongal"], ["lunch", "Avial and rice"]], summary: "He repaired the old radio himself and it works." },
  { mood: 3.6, moodLabel: "Settled", memory: 3.4, dinner: "Dosa", meals: [["breakfast", "Dosa"], ["lunch", "Sambar rice"]], summary: "Mani visited. They argued about filter coffee ratios." },
  { mood: 3.5, moodLabel: "Quiet", memory: 3.3, cues: ["Could not recall what he ate the evening before"], meals: [["breakfast", "Idli"], ["lunch", "Curd rice"]], summary: "He could not recall last night's dinner but remembered a 1970 train journey in detail." },
  { mood: 3.8, moodLabel: "Cheerful", memory: 3.5, dinner: "Idli", meals: [["breakfast", "Pongal"], ["lunch", "Puliyodarai"]], summary: "Temple in the morning and tamarind rice after. A happy day.",
    talkingPoints: [{ topic: "Tamarind rice after the temple", why: "He called it a happy day.", opener: { original: "அப்பா, கோவில்ல புளியோதரை எப்படி இருந்தது?", english: "Appa, how was the tamarind rice at the temple?" } }] },
  { mood: 3.6, moodLabel: "Settled", memory: 3.4, dinner: "Dosa", meals: [["breakfast", "Idli"], ["lunch", "Rasam rice"]], summary: "All medicines taken. He watered the terrace plants.",
    talkingPoints: [{ topic: "His terrace plants", why: "He looks after them himself.", opener: { original: "அப்பா, மாடியில என்னென்ன செடி வெச்சிருக்கீங்க?", english: "Appa, what plants have you got on the terrace?" } }] },
  {
    mood: 3.7, moodLabel: "Settled", memory: 3.5, dinner: "Upma", meals: [["breakfast", "Dosa and filter coffee"], ["lunch", "Sambar rice"]],
    summary: "Appa was in good form after his walk. His morning medicines were taken, and he is planning to hear a Margazhi concert this evening.",
    highlight: { original: "காலையில நடந்துட்டு வந்தேன். காபி நல்லா இருந்தது.", english: "I went for my walk this morning. The coffee was good." },
    talkingPoints: [{ topic: "The Margazhi concert", why: "He was planning to go to one in the evening.", opener: { original: "அப்பா, மார்கழி கச்சேரியில யார் பாடினாங்க?", english: "Appa, who sang at the Margazhi concert?" } }, { topic: "Filter coffee after his walk", why: "He came back from the beach road and enjoyed it.", opener: { original: "அப்பா, நடந்துட்டு வந்து காபி நீங்களே போட்டீங்களா?", english: "Appa, did you make the coffee yourself after your walk?" } }],
    turns: raghavanToday("சாப்பிட்டீங்களா?", "Have you eaten?", "காலையில தோசை, இப்போ சாம்பார் சாதம்.", "Dosa in the morning, and sambar rice just now."),
    morning: {
      meals: [["breakfast", "Dosa and filter coffee"]],
      turns: raghavanToday("காலையில சாப்பிட்டீங்களா?", "Have you had breakfast?", "இப்பதான் தோசை சாப்பிட்டேன்.", "I've just had dosa."),
    },
  },
];
function raghavanToday(asked: string, askedEnglish: string, ate: string, ateEnglish: string): SeedTurn[] {
  return [
    { role: "agent", text: `வணக்கம் அப்பா! இது ஹால்ச்சால், Rohan சார்பா பேசற கம்ப்யூட்டர் உதவியாளர். ${asked}`, english: `Vanakkam Appa! This is HaalChaal, the computer helper calling for Rohan. ${askedEnglish}` },
    { role: "parent", text: `${ate} காலையில நடந்துட்டு வந்தேன். காபி நல்லா இருந்தது.`, english: `${ateEnglish} I went for my walk this morning. The coffee was good.` },
    { role: "agent", text: "ரொம்ப நல்லது அப்பா. காலை மாத்திரை எல்லாம் போட்டுக்கிட்டீங்களா?", english: "Very good, Appa. Have you taken all the morning tablets?" },
    { role: "parent", text: "போட்டுக்கிட்டேன். நேத்து ராத்திரி உப்புமா சாப்பிட்டு அந்த மாத்திரையும் போட்டுக்கிட்டேன். சாயந்திரம் மார்கழி கச்சேரிக்குப் போகலாம்னு இருக்கேன்.", english: "I have. I had upma last night and took those tablets too. I'm thinking of going to a Margazhi concert this evening." },
    { role: "agent", text: "அருமை அப்பா! ராத்திரி மாத்திரையை ஞாபகம் வெச்சுக்கோங்க. நாளைக்கு மறுபடியும் பேசலாம்.", english: "Wonderful, Appa! Do remember tonight's tablets. We'll talk again tomorrow." },
  ];
}

interface SeedMemory { dayIndex: number; language: string; english: string; story: StorySnippet }
const SUNITA_MEMORIES: SeedMemory[] = [
  {
    dayIndex: 4, language: "marathi",
    english: "My mother would say, a puran poli tears when you are in a hurry. Cook the chana dal soft, add the jaggery, and stir until the spoon stands up straight in it. Then a pinch of nutmeg. When I was ten years old my first poli tore, and Baba ate that very one and said it was the best of all.",
    story: { title: "The first puran poli", theme: "recipe", era: "1962", original: "आई म्हणायची, घाई केली की पुरणपोळी फाटते. चणाडाळ मऊ शिजवायची, गूळ घालायचा, आणि चमचा उभा राहीपर्यंत ढवळायचं. मग चिमूटभर जायफळ. मी दहा वर्षांची असताना माझी पहिली पोळी फाटली, आणि बाबांनी तीच खाल्ली आणि म्हणाले, हीच सगळ्यात छान आहे." },
  },
  {
    dayIndex: 10, language: "hinglish",
    english: "Rohan's father had borrowed a scooter to meet me the first time. On the way back the petrol ran out, and the two of us pushed it all the way to Deccan. That day I understood that this man does not get flustered.",
    story: { title: "The borrowed scooter", theme: "family", era: "1974", original: "Rohan के पापा पहली बार मिलने आए थे तो scooter उधार का था। वापसी में petrol खत्म हो गया, और हम दोनों ने Deccan तक धक्का लगाया। उसी दिन समझ गई थी कि ये आदमी घबराता नहीं है।" },
  },
];
const RAGHAVAN_MEMORIES: SeedMemory[] = [
  {
    dayIndex: 5, language: "tamil",
    english: "In Margazhi, Amma would wake us at four in the morning. Shivering in the cold, we walked to the bhajanai on the temple streets. When it was over they gave us hot ven pongal at the temple. I got up only for the smell of that ghee.",
    story: { title: "Margazhi mornings", theme: "festival", era: "1958", original: "மார்கழி மாசம் விடியற்காலை நாலு மணிக்கே அம்மா எழுப்பிடுவா. குளிர்ல நடுங்கிண்டே மாட வீதி பஜனைக்குப் போவோம். பஜனை முடிஞ்சதும் கோவில்ல சூடா வெண்பொங்கல் தருவா. அந்த நெய் வாசனைக்காகவே நான் எழுந்திருப்பேன்." },
  },
  {
    dayIndex: 10, language: "tamil",
    english: "In 1970 I went by train from Madras to Madurai for my first job. My mother had packed tamarind rice in a banana leaf. When I opened it, the whole compartment smelled of it. I shared it with everyone. By the time we reached Madurai I had five friends.",
    story: { title: "Tamarind rice on the Madurai train", theme: "work", era: "1970", original: "1970-ல முதல் வேலைக்காக மெட்ராஸ்லேர்ந்து மதுரைக்கு ரயில்ல போனேன். அம்மா வாழை இலையில புளியோதரை கட்டிக் குடுத்தா. அதைத் திறந்ததும் பெட்டி முழுக்க வாசனை. எல்லாருக்கும் பகிர்ந்து குடுத்தேன். மதுரை வர்றதுக்குள்ள அஞ்சு பேர் ஃப்ரெண்ட்ஸ் ஆயிட்டா." },
  },
];

interface SeedMessage { /** The day it was read out. It was written the evening before. */ dayIndex: number; from: string; text: string; spoken: string; reply: { original: string; english: string } }
const RAGHAVAN_MESSAGES: SeedMessage[] = [
  {
    dayIndex: 11, from: "Aarav", text: "Thatha, I drew a steam engine for you at school.", spoken: "தாத்தா, ஸ்கூல்ல உங்களுக்காக ஒரு ஸ்டீம் இன்ஜின் வரைஞ்சேன்.",
    reply: { original: "சபாஷ் கண்ணா! அதை பத்திரமா வெச்சிரு, நான் பார்க்கணும்.", english: "Well done, dear boy! Keep it safe, I want to see it." },
  },
];

/** Minutes after the usual call time, and how long each call lasted. Story days run longest, low days shortest. */
interface Rhythm { offsets: number[]; lengths: number[] }
const SUNITA_RHYTHM: Rhythm = { offsets: [3, -5, 12, 0, 8, 25, -2, 6, 17, 1, -7, 10, 4, 0], lengths: [6, 8, 5, 7, 13, 4, 6, 7, 9, 5, 12, 8, 6, 6] };
const RAGHAVAN_RHYTHM: Rhythm = { offsets: [0, 6, -4, 9, 2, 14, -3, 5, 0, 11, 7, -6, 3, 0], lengths: [5, 6, 4, 7, 6, 8, 3, 5, 6, 7, 11, 6, 5, 6] };

/** What can have happened by now in India. Before 8 am there has been no call today; before 12:30 there has been no lunch. */
type Phase = "overnight" | "morning" | "afternoon";
function phaseOf(now: Date): Phase {
  const [hour, minute] = now.toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" }).split(":").map(Number) as [number, number];
  const at = hour * 60 + minute;
  return at < 8 * 60 ? "overnight" : at < 12 * 60 + 30 ? "morning" : "afternoon";
}

interface SeedParent { id: string; calledAs: string; childName: string; language: string; callTime: string; medicines: SeedMedicine[]; days: SeedDay[]; memories: SeedMemory[]; rhythm: Rhythm; familyCalls?: { dayIndex: number; who: string }[]; messages?: SeedMessage[]; visits?: Record<string, string> }

function insertHistory(db: Db, now: Date, parent: SeedParent): void {
  const { medicines, memories, rhythm } = parent;
  const today = istDate(now), phase = phaseOf(now);
  const dates = dateRange(phase === "overnight" ? addDays(today, -1) : today, parent.days.length);
  const last = parent.days.length - 1;
  const days = parent.days.map((day, i): SeedDay => (i === last && phase === "morning" ? { ...day, ...day.morning } : day));

  const addMedicine = db.prepare("INSERT INTO medicines (id,parent_id,name,dosage,purpose,aliases,slots,food,critical,start_date) VALUES (?,?,?,?,?,?,?,?,?,?)");
  for (const m of medicines) {
    addMedicine.run(m.id, parent.id, m.name, m.dosage, m.purpose, JSON.stringify(m.aliases), JSON.stringify(m.slots), m.food, m.critical ? 1 : 0, dates[0]!);
  }
  const addCall = db.prepare("INSERT INTO calls (id,parent_id,date,language,status,simulated,started_at,ended_at,extraction,highlights,triage,talking_points) VALUES (?,?,?,?,'completed',1,?,?,?,?,?,?)");
  const addTurn = db.prepare("INSERT INTO turns (call_id,role,text,english,triage,created_at) VALUES (?,?,?,?,?,?)");
  const addDose = db.prepare("INSERT INTO doses (parent_id,medicine_id,date,slot,status,call_id) VALUES (?,?,?,?,?,?)");
  const addMeal = db.prepare("INSERT INTO meals (parent_id,date,meal,eaten,detail,call_id) VALUES (?,?,?,?,?,?)");
  const addMemory = db.prepare("INSERT INTO memories (id,parent_id,call_id,title,theme,era,language,original,translations,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)");
  const addAsk = db.prepare("INSERT INTO asks (id,parent_id,call_id,what,who,quote,quote_english,created_at,done_at) VALUES (?,?,?,?,?,?,?,?,?)");
  const addMessage = db.prepare("INSERT INTO messages (id,parent_id,from_name,text,spoken,language,created_at,call_id,delivered_at,reply,reply_english) VALUES (?,?,?,?,?,?,?,?,?,?,?)");
  const addFamilyCall = db.prepare("INSERT OR IGNORE INTO family_calls (parent_id,date,who,source,created_at) VALUES (?,?,?,?,?)");
  const addAlert = db.prepare("INSERT INTO alerts (id,parent_id,call_id,kind,severity,title,detail,probability,excerpt,excerpt_english,created_at,resolution,resolved_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)");

  days.forEach((day, index) => {
    const date = dates[index]!, lastEvening = dates[index - 1];
    const callId = `${parent.id}-${date}`;
    let start = istInstant(date, parent.callTime).getTime() + rhythm.offsets[index]! * 60_000;
    // Seeding before today's call time must not produce a call in the future.
    if (date === today) start = Math.min(start, now.getTime() - 12 * 60_000);
    const end = Math.min(start + rhythm.lengths[index]! * 60_000, now.getTime());

    // A daytime call hears about today's doses so far, and about last night's. Tonight's are still to come.
    const reports = medicines.flatMap((m) => m.slots.flatMap((slot): { m: SeedMedicine; slot: Slot; date: string; missed: boolean }[] => {
      if (slot === "night") return lastEvening ? [{ m, slot, date: lastEvening, missed: day.missedLastNight?.includes(m.id) ?? false }] : [];
      if (slot === "afternoon" && date === today && phase === "morning") return [];
      return [{ m, slot, date, missed: day.missed?.includes(m.id) ?? false }];
    }));
    const dinner = lastEvening && day.dinner ? [{ meal: "dinner" as const, eaten: true, detail: day.dinner }] : [];
    const meals: MealReport[] = [
      ...day.meals.map(([meal, detail]) => ({ meal, eaten: true, detail })),
      ...(day.skipped ?? []).map(([meal, detail]) => ({ meal, eaten: false, detail })),
    ];
    const extraction: CallExtraction = {
      medicines: reports.map(({ m, slot, missed }) => ({ name: m.name, slot, status: missed ? "missed" : "taken", note: slot === "night" ? "Last night's dose" : "" })),
      meals: [...meals, ...dinner],
      moodScore: day.mood, moodLabel: day.moodLabel,
      memoryScore: day.memory, memoryCues: day.cues ?? [],
      summary: [day.summary, parent.visits?.[date]].filter(Boolean).join(" "),
      highlights: day.highlight ? [day.highlight.original] : [],
      complaints: day.complaints ?? [], ...(day.sleep ? { sleep: day.sleep } : {}),
      story: memories.find((m) => m.dayIndex === index)?.story ?? null,
      talkingPoints: (day.talkingPoints ?? []).map((p) => ({ ...p, opener: p.opener?.original ?? "" })),
      asks: day.ask ? [{ what: day.ask.what, who: day.ask.who, quote: day.ask.quote.original }] : [],
      familyContact: day.familyContact ?? null,
      messageReply: parent.messages?.find((m) => m.dayIndex === index)?.reply.original ?? null,
    };
    const triage = day.triage ?? (reports.some((r) => r.missed && r.m.critical) ? missedImportant : calm);
    const endedAt = new Date(end).toISOString();
    addCall.run(callId, parent.id, date, parent.language, new Date(start).toISOString(), endedAt,
      JSON.stringify(extraction), JSON.stringify(day.highlight ? [day.highlight] : []), JSON.stringify(triage), JSON.stringify(day.talkingPoints ?? []));
    day.turns?.forEach((t, i, all) => {
      addTurn.run(callId, t.role, t.text, t.english, t.role === "parent" ? JSON.stringify(calm) : null, new Date(start + ((end - start) * i) / all.length).toISOString());
    });
    for (const r of reports) addDose.run(parent.id, r.m.id, r.date, r.slot, r.missed ? "missed" : "taken", callId);
    for (const m of meals) addMeal.run(parent.id, date, m.meal, m.eaten ? 1 : 0, m.detail, callId);
    for (const m of dinner) addMeal.run(parent.id, lastEvening!, m.meal, 1, m.detail, callId);

    // The app's own policy decides what these are, so a sample alert can never show something the app would not raise.
    for (const draft of alertsFor(triage, parent.calledAs)) {
      const { detail, resolution, nextDay } = day.alert ?? { detail: draft.detail, resolution: null, nextDay: undefined };
      const resolvedAt = (nextDay ? istInstant(addDays(date, 1), "12:30") : istInstant(date, "20:30")).toISOString();
      addAlert.run(`seed-alert-${callId}-${draft.kind}`, parent.id, callId, draft.kind, draft.severity, draft.title, detail, draft.probability,
        day.highlight?.original ?? day.summary, day.highlight?.english ?? null, endedAt, resolution, resolution ? resolvedAt : null);
      // As in the app: a call made because of an alert is a real call.
      if (resolution === "called") addFamilyCall.run(parent.id, istDate(new Date(resolvedAt)), parent.childName, "alert", resolvedAt);
    }
  });

  days.forEach((day, index) => {
    const date = dates[index]!, callId = `${parent.id}-${date}`, told = istInstant(date, parent.callTime).toISOString();
    if (day.ask) addAsk.run(`seed-ask-${callId}`, parent.id, callId, day.ask.what, day.ask.who, day.ask.quote.original, day.ask.quote.english, told, day.ask.done ? istInstant(date, "20:30").toISOString() : null);
    const contact = day.familyContact;
    if (contact) addFamilyCall.run(parent.id, contact.when === "today" ? date : addDays(date, -1), contact.who, "parent_said", told);
  });
  for (const { dayIndex, who } of parent.familyCalls ?? []) addFamilyCall.run(parent.id, dates[dayIndex]!, who, "self", istInstant(dates[dayIndex]!, "20:45").toISOString());
  parent.messages?.forEach((m, i) => {
    const date = dates[m.dayIndex]!;
    addMessage.run(`${parent.id}-message-${i + 1}`, parent.id, m.from, m.text, m.spoken, parent.language, istInstant(addDays(date, -1), "20:00").toISOString(),
      `${parent.id}-${date}`, istInstant(date, parent.callTime).toISOString(), m.reply.original, m.reply.english);
  });

  memories.forEach((m, i) => {
    const date = dates[m.dayIndex]!;
    addMemory.run(`${parent.id}-memory-${i + 1}`, parent.id, `${parent.id}-${date}`, m.story.title, m.story.theme, m.story.era,
      m.language, m.story.original, JSON.stringify({ "en-IN": m.english }), istInstant(date, parent.callTime).toISOString());
  });
}

/** Inserts the sample family. The caller owns the transaction. */
function seed(db: Db, now: Date): void {
  const addParent = db.prepare(`INSERT INTO parents (id,name,called_as,relation,age,city,child_name,child_city,child_timezone,language,voice,phone,call_time,conditions,about)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  // 2 pm in Pune is 8:30 am in London. 1:30 pm in Chennai is 8 am, and after his lunch.
  addParent.run("sunita", "Sunita Sharma", "Amma", "Mother", 74, "Pune", "Rohan", "London", "Europe/London", "hinglish",
    "shalini_enhi_companion", "+91 00000 00006", "14:00", "High blood pressure, type 2 diabetes",
    "Retired school teacher. Grew up in Pune and slips into Marathi for old stories. Knits, sings abhangs, and is close to her neighbour Kulkarni Kaku. Widowed; her husband was Prakash.");
  addParent.run("raghavan", "Raghavan Iyer", "Appa", "Father-in-law", 78, "Chennai", "Rohan", "London", "Europe/London", "tamil",
    "gokul_ta_narration", "+91 00000 00007", "13:30", "Irregular heartbeat (atrial fibrillation), early memory changes",
    "Retired railway engineer; his first posting was in Madurai. Widower since 2022. Lives alone; Lakshmi comes in to cook. His daughter Anu is married to Rohan, and their son Aarav is nine. Loves Carnatic music and filter coffee. Walks on the beach road with his friend Mani.");
  const addContact = db.prepare("INSERT INTO contacts (id,parent_id,name,relation,phone) VALUES (?,?,?,?,?)");
  addContact.run("sunita-c1", "sunita", "Kulkarni Kaku", "Neighbour, next door", "+91 00000 00001");
  addContact.run("sunita-c2", "sunita", "Dr. Meera Joshi", "Family doctor", "+91 00000 00002");
  addContact.run("raghavan-c1", "raghavan", "Mani", "Friend, same street", "+91 00000 00003");
  addContact.run("raghavan-c2", "raghavan", "Dr. S. Lakshmanan", "Cardiologist", "+91 00000 00004");
  addContact.run("raghavan-c3", "raghavan", "Lakshmi", "Cook, comes at 7 am", "+91 00000 00005");

  insertHistory(db, now, { id: "sunita", calledAs: "Amma", childName: "Rohan", language: "hinglish", callTime: "14:00", medicines: SUNITA_MEDICINES, days: SUNITA_DAYS, memories: SUNITA_MEMORIES, rhythm: SUNITA_RHYTHM, visits: SUNITA_VISITS, familyCalls: [{ dayIndex: 3, who: "Rohan" }, { dayIndex: 12, who: "Rohan" }] });
  insertHistory(db, now, { id: "raghavan", calledAs: "Appa", childName: "Rohan", language: "tamil", callTime: "13:30", medicines: RAGHAVAN_MEDICINES, days: RAGHAVAN_DAYS, memories: RAGHAVAN_MEMORIES, rhythm: RAGHAVAN_RHYTHM, messages: RAGHAVAN_MESSAGES });
}

/** Fills an empty database with two made-up parents and 14 days each. Returns false if it already has data. */
export function seedIfEmpty(db: Db, now: Date = new Date()): boolean {
  if (db.prepare("SELECT 1 FROM parents LIMIT 1").get()) return false;
  transaction(db, () => seed(db, now));
  return true;
}

/** Deletes everything and restores the sample family, or changes nothing if that fails. */
export function resetDatabase(db: Db, now: Date = new Date()): void {
  transaction(db, () => {
    db.exec("DELETE FROM parents"); // cascades to every other table
    seed(db, now);
  });
}
