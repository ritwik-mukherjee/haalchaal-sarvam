import type { CallExtraction, MealReport, Slot, StorySnippet, Triage } from "@haalchaal/sarvam";
import { type Db, transaction } from "./db.ts";
import { dateRange, istDate, istInstant } from "./time.ts";

// Everyone and everything here is made up. Phone numbers are deliberately unusable.

interface SeedMedicine {
  id: string; name: string; dosage: string; purpose: string; slot: Slot; food: string; critical: boolean;
}

interface SeedDay {
  mood: number;
  moodLabel: string;
  /** null when the day's call did not touch on anything that tests recall. */
  memory: number | null;
  cues?: string[];
  /** IDs of medicines missed that day. */
  missed?: string[];
  meals: [MealReport["meal"], string][];
  skipped?: MealReport["meal"][];
  summary: string;
  highlight?: { original: string; english: string };
  /** What Prism made of the day, where it was not calm. The sample alerts must follow from this by policy.ts. */
  triage?: Partial<Triage>;
}

const calm: Triage = {
  medicalEmergency: 0.02,
  missedCriticalMedicine: 0.04,
  emotionalDistress: { low: 0.93, medium: 0.06, high: 0.01 },
  memoryConfusion: { none: 0.94, mild: 0.05, significant: 0.01 },
  childAlertUrgency: { none: 0.86, daily_digest: 0.12, notify_soon: 0.015, call_immediately: 0.005 },
};

const SUNITA_MEDICINES: SeedMedicine[] = [
  { id: "sunita-telmisartan", name: "Telmisartan", dosage: "40 mg", purpose: "Blood pressure", slot: "morning", food: "after_food", critical: true },
  { id: "sunita-metformin", name: "Metformin", dosage: "500 mg", purpose: "Diabetes", slot: "morning", food: "after_food", critical: true },
  { id: "sunita-shelcal", name: "Shelcal", dosage: "500 mg", purpose: "Calcium", slot: "afternoon", food: "after_food", critical: false },
  { id: "sunita-atorvastatin", name: "Atorvastatin", dosage: "10 mg", purpose: "Cholesterol", slot: "night", food: "after_food", critical: false },
];
const RAGHAVAN_MEDICINES: SeedMedicine[] = [
  { id: "raghavan-metoprolol", name: "Metoprolol", dosage: "25 mg", purpose: "Heart rate", slot: "morning", food: "after_food", critical: true },
  { id: "raghavan-pantoprazole", name: "Pantoprazole", dosage: "40 mg", purpose: "Acidity", slot: "morning", food: "before_food", critical: false },
  { id: "raghavan-donepezil", name: "Donepezil", dosage: "5 mg", purpose: "Memory", slot: "night", food: "any", critical: true },
];

// Oldest first. The last entry is today.
const SUNITA_DAYS: SeedDay[] = [
  { mood: 3.8, moodLabel: "Settled", memory: 4.5, meals: [["breakfast", "Poha"], ["lunch", "Dal, rice and bhindi"]], summary: "An easy, ordinary day. She walked to the garden with Kulkarni Kaku and grumbled fondly about the new watchman." },
  { mood: 4.0, moodLabel: "Cheerful", memory: 4.6, meals: [["breakfast", "Upma"], ["lunch", "Jowar bhakri and pithla"]], summary: "In good spirits. She has started knitting a blue sweater and will not say who it is for." },
  { mood: 3.6, moodLabel: "A little tired", memory: 4.4, missed: ["sunita-shelcal"], meals: [["breakfast", "Toast and tea"], ["lunch", "Curd rice"]], summary: "She slept badly because of a wedding band next door, and forgot her calcium tablet after lunch." },
  { mood: 4.1, moodLabel: "Cheerful", memory: 4.5, meals: [["breakfast", "Idli"], ["lunch", "Varan bhaat"]], summary: "Laughed a lot about the neighbour's parrot, which has learnt to copy the pressure cooker." },
  { mood: 4.3, moodLabel: "Nostalgic", memory: 4.8, meals: [["breakfast", "Poha"], ["lunch", "Puran poli"]], summary: "She made puran poli and told the whole story of how her mother taught her, step by step." },
  { mood: 3.2, moodLabel: "Missing family", memory: 4.3, meals: [["breakfast", "Tea and biscuits"]], skipped: ["lunch"], summary: "A quieter day. She said the house feels big, and skipped lunch because cooking for one felt pointless.", triage: { emotionalDistress: { low: 0.29, medium: 0.63, high: 0.08 }, childAlertUrgency: { none: 0.14, daily_digest: 0.5, notify_soon: 0.33, call_immediately: 0.03 } }, highlight: { original: "एक आदमी के लिए क्या खाना बनाना, बेटा।", english: "What is the point of cooking for one person, dear." } },
  { mood: 3.5, moodLabel: "Steadier", memory: 4.2, meals: [["breakfast", "Poha"], ["lunch", "Khichdi"]], summary: "Better than yesterday. Kulkarni Kaku came over and they had lunch together." },
  { mood: 3.9, moodLabel: "Settled", memory: 4.4, meals: [["breakfast", "Dosa"], ["lunch", "Dal and roti"]], summary: "Her knee hurt on the stairs but eased with a warm compress. She is looking forward to Sunday's bhajan group." },
  { mood: 2.9, moodLabel: "Worried", memory: 3.6, cues: ["Unsure whether she had taken the morning tablets"], missed: ["sunita-telmisartan"], meals: [["breakfast", "Tea"], ["lunch", "Dal and rice"]], summary: "She missed her blood pressure tablet and was not sure whether she had taken it. She felt fine otherwise.", highlight: { original: "BP की गोली ली थी कि नहीं, अब याद नहीं आ रहा।", english: "I can't remember now whether I took the BP tablet or not." } },
  { mood: 3.7, moodLabel: "Settled", memory: 4.1, meals: [["breakfast", "Upma"], ["lunch", "Bhakri and thecha"]], summary: "All medicines taken. The new pill box from the chemist is on the kitchen counter and she likes it." },
  { mood: 4.0, moodLabel: "Cheerful", memory: 4.4, meals: [["breakfast", "Poha"], ["lunch", "Masala bhaat"]], summary: "Bhajan group went well. She sang the opening abhang and was proud of it." },
  { mood: 4.2, moodLabel: "Cheerful", memory: 4.5, meals: [["breakfast", "Idli"], ["lunch", "Sol kadhi and rice"]], summary: "She video-called her sister in Nashik and planned a Sankranti visit." },
  { mood: 3.9, moodLabel: "Settled", memory: 4.5, missed: ["sunita-atorvastatin"], meals: [["breakfast", "Toast and tea"], ["lunch", "Palak dal"]], summary: "A calm day. She fell asleep watching television and missed the night tablet." },
  { mood: 4.2, moodLabel: "Warm and cheerful", memory: 4.5, meals: [["breakfast", "Poha with peanuts"], ["lunch", "Dal, rice and methi sabzi"]], summary: "Amma sounded bright today. She had poha for breakfast and a full lunch, and took her blood pressure, diabetes and calcium tablets. The blue sweater is nearly done, and she let slip that it is for you.", highlight: { original: "Sweater almost हो गया है, बस एक बाजू बाकी है। Rohan को मत बताना!", english: "The sweater is almost done, just one sleeve left. Don't tell Rohan!" } },
];

const RAGHAVAN_DAYS: SeedDay[] = [
  { mood: 3.6, moodLabel: "Settled", memory: 3.9, meals: [["breakfast", "Idli"], ["lunch", "Sambar rice"]], summary: "He read the paper cover to cover and had opinions about the cricket." },
  { mood: 3.7, moodLabel: "Settled", memory: 3.8, meals: [["breakfast", "Dosa"], ["lunch", "Rasam rice"]], summary: "A good morning walk on the beach road with his friend Mani." },
  { mood: 3.5, moodLabel: "Quiet", memory: 3.6, meals: [["breakfast", "Pongal"], ["lunch", "Curd rice"]], summary: "A quiet day at home. He listened to old Carnatic recordings." },
  { mood: 3.8, moodLabel: "Cheerful", memory: 3.8, meals: [["breakfast", "Idli"], ["lunch", "Vatha kuzhambu"]], summary: "The Margazhi concerts have started and he has marked six in his diary." },
  { mood: 3.4, moodLabel: "Quiet", memory: 3.4, cues: ["Asked twice what day it was"], triage: { memoryConfusion: { none: 0.32, mild: 0.61, significant: 0.07 }, childAlertUrgency: { none: 0.4, daily_digest: 0.47, notify_soon: 0.12, call_immediately: 0.01 } }, meals: [["breakfast", "Upma"], ["lunch", "Sambar rice"]], summary: "He asked what day it was twice, then laughed it off." },
  { mood: 3.6, moodLabel: "Settled", memory: 3.6, meals: [["breakfast", "Dosa"], ["lunch", "Lemon rice"]], summary: "Went to a morning concert and hummed the raga for most of the call." },
  { mood: 3.3, moodLabel: "Low", memory: 3.4, meals: [["breakfast", "Coffee only"], ["lunch", "Curd rice"]], summary: "He misses his grandson and did not feel like breakfast." },
  { mood: 3.5, moodLabel: "Settled", memory: 3.5, missed: ["raghavan-donepezil"], meals: [["breakfast", "Idli"], ["lunch", "Rasam rice"]], summary: "A steady day, though the night tablet was forgotten." },
  { mood: 3.7, moodLabel: "Settled", memory: 3.6, meals: [["breakfast", "Pongal"], ["lunch", "Avial and rice"]], summary: "He repaired the old radio himself and it works." },
  { mood: 3.6, moodLabel: "Settled", memory: 3.4, meals: [["breakfast", "Dosa"], ["lunch", "Sambar rice"]], summary: "Mani visited. They argued about filter coffee ratios." },
  { mood: 3.5, moodLabel: "Quiet", memory: 3.3, cues: ["Could not recall what he ate the evening before"], meals: [["breakfast", "Idli"], ["lunch", "Curd rice"]], summary: "He could not recall last night's dinner but remembered a 1965 train journey in detail." },
  { mood: 3.8, moodLabel: "Cheerful", memory: 3.5, meals: [["breakfast", "Pongal"], ["lunch", "Puliyodarai"]], summary: "Temple in the morning and tamarind rice after. A happy day." },
  { mood: 3.6, moodLabel: "Settled", memory: 3.4, meals: [["breakfast", "Idli"], ["lunch", "Rasam rice"]], summary: "All medicines taken. He watered the terrace plants." },
  { mood: 3.7, moodLabel: "Settled", memory: 3.5, meals: [["breakfast", "Dosa and filter coffee"], ["lunch", "Sambar rice"]], summary: "Appa was in good form after his walk. Both morning medicines were taken, and he is planning to hear a Margazhi concert this evening.", highlight: { original: "காலையில் நடந்துவிட்டு வந்தேன். காபி நன்றாக இருந்தது.", english: "I went for my walk this morning. The coffee was good." } },
];

interface SeedMemory { dayIndex: number; language: string; english: string; story: StorySnippet }
const SUNITA_MEMORIES: SeedMemory[] = [
  {
    dayIndex: 4, language: "marathi",
    english: "My mother would say, a puran poli tears when you are in a hurry. Cook the chana dal soft, add the jaggery, and stir until the spoon stands up straight in it. Then a pinch of nutmeg. When I was ten years old my first poli tore, and Baba ate that very one and said it was the best of all.",
    story: { title: "The first puran poli", theme: "recipe", era: "1962", original: "आई म्हणायची, घाई केली की पुरणपोळी फाटते. चणाडाळ मऊ शिजवायची, गूळ घालायचा, आणि चमचा उभा राहीपर्यंत ढवळायचं. मग चिमूटभर जायफळ. मी दहा वर्षांची असताना माझी पहिली पोळी फाटली, आणि बाबांनी तीच खाल्ली आणि म्हणाले, हीच सगळ्यात छान आहे." },
  },
  {
    dayIndex: 10, language: "hinglish",
    english: "Your father had borrowed a scooter to meet me the first time. On the way back the petrol ran out, and the two of us pushed it all the way to Deccan. That day I understood that this man does not get flustered.",
    story: { title: "The borrowed scooter", theme: "family", era: "1974", original: "तुम्हारे पापा पहली बार मिलने आए थे तो scooter उधार का था। वापसी में petrol खत्म हो गया, और हम दोनों ने Deccan तक धक्का लगाया। उसी दिन समझ गई थी कि ये आदमी घबराता नहीं है।" },
  },
];
const RAGHAVAN_MEMORIES: SeedMemory[] = [
  {
    dayIndex: 10, language: "tamil",
    english: "In 1965 I went by train from Chennai to Madurai for my first job. My mother had packed tamarind rice in a banana leaf. When I opened it, the whole compartment smelled of it. I shared it with everyone. By the time we reached Madurai I had five friends.",
    story: { title: "Tamarind rice on the Madurai train", theme: "childhood", era: "1965", original: "1965-ல் முதல் வேலைக்காக சென்னையிலிருந்து மதுரைக்கு ரயிலில் போனேன். அம்மா வாழை இலையில் புளியோதரை கட்டிக் கொடுத்தார். அதைத் திறந்ததும் பெட்டி முழுவதும் வாசனை. எல்லோருக்கும் பகிர்ந்து கொடுத்தேன். மதுரை வருவதற்குள் ஐந்து நண்பர்கள் கிடைத்துவிட்டார்கள்." },
  },
];

const SUNITA_TODAY: { role: "agent" | "parent"; text: string; english: string }[] = [
  { role: "agent", text: "नमस्ते अम्मा! कैसी हैं आप? खाना खा लिया?", english: "Namaste Amma! How are you? Have you eaten?" },
  { role: "parent", text: "हाँ बेटा, सुबह पोहा खाया था, और अभी दाल चावल और मेथी की सब्ज़ी।", english: "Yes dear, I had poha in the morning, and just now dal, rice and methi sabzi." },
  { role: "agent", text: "वाह, मेथी तो सर्दियों में ही अच्छी मिलती है। और BP और sugar की गोली हो गई?", english: "Lovely, methi is only good in winter. And are the BP and sugar tablets done?" },
  { role: "parent", text: "सब ले ली, calcium वाली भी। Sweater almost हो गया है, बस एक बाजू बाकी है। Rohan को मत बताना!", english: "I took them all, the calcium one too. The sweater is almost done, just one sleeve left. Don't tell Rohan!" },
  { role: "agent", text: "मेरे मुँह पर ताला, अम्मा। रात की गोली याद रखिएगा। कल फिर बात करेंगे।", english: "My lips are sealed, Amma. Remember tonight's tablet. We'll talk again tomorrow." },
];

function insertHistory(
  db: Db, now: Date,
  parent: { id: string; language: string; callTime: string },
  medicines: SeedMedicine[], days: SeedDay[], memories: SeedMemory[],
): string[] {
  const today = istDate(now);
  const dates = dateRange(today, days.length);
  const addMedicine = db.prepare("INSERT INTO medicines (id,parent_id,name,dosage,purpose,slots,food,critical,start_date) VALUES (?,?,?,?,?,?,?,?,?)");
  for (const m of medicines) {
    addMedicine.run(m.id, parent.id, m.name, m.dosage, m.purpose, JSON.stringify([m.slot]), m.food, m.critical ? 1 : 0, dates[0]!);
  }
  const addCall = db.prepare("INSERT INTO calls (id,parent_id,date,language,status,simulated,started_at,ended_at,extraction,highlights,triage) VALUES (?,?,?,?,'completed',1,?,?,?,?,?)");
  const addDose = db.prepare("INSERT INTO doses (parent_id,medicine_id,date,slot,status,call_id) VALUES (?,?,?,?,?,?)");
  const addMeal = db.prepare("INSERT INTO meals (parent_id,date,meal,eaten,detail,call_id) VALUES (?,?,?,?,?,?)");
  const addMemory = db.prepare("INSERT INTO memories (id,parent_id,call_id,title,theme,era,language,original,translations,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)");

  const callIds = days.map((day, index) => {
    const date = dates[index]!;
    const isToday = date === today;
    const callId = `${parent.id}-${date}`;
    let start = istInstant(date, parent.callTime).getTime();
    if (isToday) {
      // Seeding before today's call time must not produce a call in the future.
      start = Math.min(start, now.getTime() - 12 * 60_000);
      start = Math.max(start, istInstant(date, "00:00").getTime());
    }
    const end = Math.min(start + 6 * 60_000, now.getTime());

    // The night dose is still to come when today's afternoon call ends.
    const due = medicines.filter((m) => !(isToday && m.slot === "night"));
    const story = memories.find((m) => m.dayIndex === index)?.story ?? null;
    const missedCritical = medicines.some((m) => m.critical && m.slot !== "night" && day.missed?.includes(m.id));
    const extraction: CallExtraction = {
      medicines: due.map((m) => ({ name: m.name, status: day.missed?.includes(m.id) ? "missed" : "taken", note: "" })),
      meals: [
        ...day.meals.map(([meal, detail]) => ({ meal, eaten: true, detail })),
        ...(day.skipped ?? []).map((meal) => ({ meal, eaten: false, detail: "Skipped" })),
      ],
      moodScore: day.mood, moodLabel: day.moodLabel,
      memoryScore: day.memory, memoryCues: day.cues ?? [],
      summary: day.summary,
      highlights: day.highlight ? [day.highlight.original] : [],
      story,
    };
    const triage: Triage = missedCritical
      ? { ...calm, medicalEmergency: 0.07, missedCriticalMedicine: 0.94, memoryConfusion: { none: 0.41, mild: 0.52, significant: 0.07 }, childAlertUrgency: { none: 0.03, daily_digest: 0.2, notify_soon: 0.72, call_immediately: 0.05 } }
      : day.triage ? { ...calm, ...day.triage } : calm;
    addCall.run(callId, parent.id, date, parent.language, new Date(start).toISOString(), new Date(end).toISOString(),
      JSON.stringify(extraction), JSON.stringify(day.highlight ? [day.highlight] : []), JSON.stringify(triage));
    for (const m of due) addDose.run(parent.id, m.id, date, m.slot, day.missed?.includes(m.id) ? "missed" : "taken", callId);
    for (const m of extraction.meals) addMeal.run(parent.id, date, m.meal, m.eaten ? 1 : 0, m.detail, callId);
    return callId;
  });

  memories.forEach((m, i) => {
    addMemory.run(`${parent.id}-memory-${i + 1}`, parent.id, callIds[m.dayIndex]!, m.story.title, m.story.theme, m.story.era,
      m.language, m.story.original, JSON.stringify({ "en-IN": m.english }), istInstant(dates[m.dayIndex]!, parent.callTime).toISOString());
  });
  return callIds;
}

/** Inserts the sample family. The caller owns the transaction. */
function seed(db: Db, now: Date): void {
  {
    const addParent = db.prepare(`INSERT INTO parents (id,name,called_as,relation,age,city,child_name,child_city,child_timezone,language,voice,call_time,conditions,about)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
    addParent.run("sunita", "Sunita Sharma", "Amma", "Mother", 74, "Pune", "Rohan", "London", "Europe/London", "hinglish",
      "shalini_enhi_companion", "14:00", "High blood pressure, type 2 diabetes",
      "Retired school teacher. Grew up in Pune and slips into Marathi for old stories. Knits, sings abhangs, and is close to her neighbour Kulkarni Kaku. Widowed; her husband was Prakash.");
    addParent.run("raghavan", "Raghavan Iyer", "Appa", "Father-in-law", 78, "Chennai", "Rohan", "London", "Europe/London", "tamil",
      "gokul_ta_narration", "11:30", "Irregular heartbeat, early memory changes",
      "Retired railway engineer. Loves Carnatic music and filter coffee. Walks on the beach road with his friend Mani. His grandson is Aarav.");
    const addContact = db.prepare("INSERT INTO contacts (id,parent_id,name,relation,phone) VALUES (?,?,?,?,?)");
    addContact.run("sunita-c1", "sunita", "Kulkarni Kaku", "Neighbour, next door", "+91 00000 00001");
    addContact.run("sunita-c2", "sunita", "Dr. Meera Joshi", "Family doctor", "+91 00000 00002");
    addContact.run("raghavan-c1", "raghavan", "Mani", "Friend, same street", "+91 00000 00003");

    const sunitaCalls = insertHistory(db, now, { id: "sunita", language: "hinglish", callTime: "14:00" }, SUNITA_MEDICINES, SUNITA_DAYS, SUNITA_MEMORIES);
    const raghavanCalls = insertHistory(db, now, { id: "raghavan", language: "tamil", callTime: "11:30" }, RAGHAVAN_MEDICINES, RAGHAVAN_DAYS, RAGHAVAN_MEMORIES);

    const todayCall = sunitaCalls.at(-1)!;
    const startedAt = (db.prepare("SELECT started_at AS s FROM calls WHERE id=?").get(todayCall) as { s: string }).s;
    const addTurn = db.prepare("INSERT INTO turns (call_id,role,text,english,triage,created_at) VALUES (?,?,?,?,?,?)");
    for (const t of SUNITA_TODAY) addTurn.run(todayCall, t.role, t.text, t.english, t.role === "parent" ? JSON.stringify(calm) : null, startedAt);

    const addAlert = db.prepare(`INSERT INTO alerts (id,parent_id,call_id,kind,severity,title,detail,probability,excerpt,excerpt_english,created_at,resolution,resolved_at)
      SELECT ?,?,id,?,?,?,?,?,?,?,ended_at,?,CASE WHEN ? IS NULL THEN NULL ELSE ended_at END FROM calls WHERE id=?`);
    addAlert.run("seed-alert-1", "sunita", "missed_medicine", "warning", "Blood pressure tablet missed",
      "Amma was unsure whether she had taken Telmisartan.", 0.94,
      "BP की गोली ली थी कि नहीं, अब याद नहीं आ रहा।", "I can't remember now whether I took the BP tablet or not.", "called", "called", sunitaCalls[8]!);
    addAlert.run("seed-alert-2", "sunita", "low_mood", "info", "Amma sounded lonely",
      "She skipped lunch and said the house feels big.", 0.71,
      "एक आदमी के लिए क्या खाना बनाना, बेटा।", "What is the point of cooking for one person, dear.", "reviewed", "reviewed", sunitaCalls[5]!);
    addAlert.run("seed-alert-3", "raghavan", "memory", "info", "Small recall slip",
      "Appa asked twice what day it was.", 0.68,
      "இன்னைக்கு என்ன கிழமை?", "What day is it today?", null, null, raghavanCalls[4]!);
  }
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
