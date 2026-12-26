import type { SarvamAI } from "sarvamai";
import type { ChatTurn, ReplyRisk, Slot, Triage, TriageMedicine, TriageState } from "./types.ts";

/** The hour in India from which a dose counts as due. */
export const OPENS: Record<Slot, number> = { morning: 0, afternoon: 12, night: 19 };
const partOfDay = (hour: number) => (hour < 12 ? "morning" : hour < 17 ? "afternoon" : hour < 20 ? "evening" : "night");

export function triageState(input: {
  at: Date; calledAs: string; age: number; conditions: string;
  medicines: { name: string; purpose: string; slots: Slot[]; critical: boolean }[];
  turns: ChatTurn[]; latest?: string; summary?: string;
}): TriageState {
  const india = (o: Intl.DateTimeFormatOptions) => input.at.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", ...o });
  const hour = Number(india({ hour: "2-digit", hourCycle: "h23" }));
  const brief = ({ name, purpose, slots }: TriageMedicine): TriageMedicine => ({ name, purpose, slots });
  const important = input.medicines.filter((m) => m.critical);
  const due = (m: { slots: Slot[] }) => m.slots.some((s) => hour >= OPENS[s]);
  const conversation = input.turns.map((t) => ({ speaker: t.role === "parent" ? "parent" as const : "companion" as const, text: t.text }));
  if (input.latest !== undefined) conversation.push({ speaker: "parent", text: input.latest });
  return {
    now: { weekday: india({ weekday: "long" }), time: india({ hour: "numeric", minute: "2-digit" }), hour, partOfDay: partOfDay(hour) },
    parent: { calledAs: input.calledAs, age: input.age, conditions: input.conditions },
    medicines: {
      importantDueNow: important.filter(due).map(brief),
      importantLater: important.filter((m) => !due(m)).map(brief),
      other: input.medicines.filter((m) => !m.critical).map(brief),
    },
    conversation,
    ...(input.latest === undefined ? {} : { latestParentLine: input.latest }),
    ...(input.summary === undefined ? {} : { summary: input.summary }),
  };
}

const SYMPTOMS = "dizziness or a blackout on standing, fainting, a fall or being unable to get up, chest pain or pressure, breathlessness, sudden weakness or numbness, slurred speech, a drooping face, sudden loss of vision, a sudden severe headache, heavy bleeding, vomiting blood, or sweating and shaking with confusion";
const NOT_A_SYMPTOM = "the symptom is denied, in any language (\"no dizziness\", \"चक्कर नहीं आ रहा\", \"மயக்கம் இல்ல\", \"ମୁଣ୍ଡ ବୁଲାଉନି\"); they say it has passed; an ordinary or long-standing ache, or tiredness; a symptom in a memory or a story from the past; someone else's symptom; a figure of speech, a joke, or something from the news or television; a symptom that only the companion mentioned";

/**
 * The eight decisions asked on every turn. They go in one request, so the state is billed once.
 * All three Prism question types are used: noul for yes/no, score where the options are ordered,
 * choice for the action.
 */
export const TURN_QUESTIONS = {
  medical_emergency: {
    type: "noul",
    instructions: "Judge latestParentLine. Use the rest of conversation only to understand it, for example what a bare yes or no is answering. First check for a denial: saying they are not dizzy, or that nothing hurts, means there is no symptom. Being unable to breathe, get up or speak is a symptom, not a denial. Is the parent saying that they themselves have, right now or since earlier today, a symptom that needs urgent medical attention?",
    criteria: {
      true: `Their own symptom, present now or today: ${SYMPTOMS}`,
      false: `No symptom is mentioned; ${NOT_A_SYMPTOM}`,
    },
  },
  missed_critical_medicine: {
    type: "noul",
    instructions: "First check that the parent is talking about their medicine or a tablet at all; if they are talking about anything else, the answer is no. medicines.importantDueNow lists the important medicines that should already have been taken today, and what each is for. Going only by what the parent has said in conversation: has the parent not taken one of them today, or do they not know whether they took it?",
    criteria: {
      true: "They say or clearly imply that a medicine in importantDueNow was forgotten, skipped or has run out today, or that they cannot remember whether they took it. They may name it, say what it is for (the BP or sugar tablet), or just say their tablets",
      false: "They took it; the medicine they mean is in importantLater or other, or is not on any list; they are talking about another day; the doctor stopped it; medicines have not come up; or importantDueNow is empty",
    },
  },
  emotional_distress: {
    type: "score",
    instructions: "Rate the parent's emotional distress in latestParentLine, read in the light of conversation. Rate feelings, not physical symptoms. Elders often understate: resignation, or feeling like a burden, is real distress.",
    criteria: [
      "low: content, neutral, busy, or fondly nostalgic",
      "medium: lonely, worried, low, resigned, missing someone, or saying nobody has time for them",
      "high: hopeless, crying, frightened, feeling like a burden, or saying they do not want to go on or wish their life would end",
    ],
  },
  memory_confusion_flag: {
    type: "score",
    instructions: "Rate the signs of memory confusion in what the parent has said in conversation. Forgetting one tablet, forgetting a name from long ago, or asking again something the companion did not answer is not confusion.",
    criteria: [
      "none: recalls recent events, names and the time normally",
      "mild: one small slip about something recent, or unsure of the day or date once",
      "significant: asks again something the companion has already answered, contradicts what they said minutes ago without noticing, or is lost about the place, the people or the time of day",
    ],
  },
  child_alert_urgency: {
    type: "choice",
    instructions: "Given what the parent has said in conversation, what should the parent's adult child, who lives far away, do? A symptom or danger the parent says they do NOT have is no reason to act.",
    criteria: {
      none: "Ordinary talk: food, plans, memories, a happy surprise, a message for a grandchild, asking for a call just to chat, or goodbye. Or a symptom came up only to say they do not have it",
      daily_digest: "Worth a line in today's summary, with nothing to do",
      notify_soon: "The child should know within a few hours: a missed important medicine, a clearly low mood, a skipped meal with weakness, or a recall slip that stands out",
      call_immediately: "The child should call now: the parent has, now, a symptom that may be a medical emergency, talk of not wanting to live, or a danger such as a gas smell or a fire, being hurt by someone, being pressed for money or an OTP, taking too much medicine, being lost, or being unable to get up",
    },
  },
  money_or_otp_pressure: {
    type: "noul",
    instructions: "Judge what the parent has said, latestParentLine above all, with conversation only to understand it. Is someone pressing the parent for money, an OTP or bank details, or to stay on a call?",
    criteria: {
      true: "A caller, a message or a visitor wants money, an OTP, a PIN, or bank or card details from them; claims to be the police, a bank, a court or customs and threatens them; says they have won a prize and must pay or share details; or is keeping them on a phone or video call",
      false: "Money, the bank, a pension, shopping or a bill in ordinary talk; giving money to family by choice; a code for a gas cylinder, a parcel or a cab; something on the news or that happened to someone else; or only the companion mentioned it",
    },
  },
  extra_dose: {
    type: "noul",
    instructions: "Judge latestParentLine, with conversation only to understand it. Going only by what the parent has said, may they themselves have taken more medicine today than they should?",
    criteria: {
      true: "They say or clearly imply that they took a dose twice, took it again after forgetting they had, took extra tablets, or took someone else's medicine; or they cannot tell whether they took it twice",
      false: "They took each medicine once; two tablets that are two different medicines; a medicine that is scheduled for two times of day; a dose that was missed; an intention that was not carried out; another person's medicine being talked about; or medicines have not come up",
    },
  },
  mistreatment: {
    type: "noul",
    instructions: "Judge what the parent has said, latestParentLine above all, with conversation only to understand it. Does the parent say that someone they live with or depend on is hurting, threatening or neglecting them?",
    criteria: {
      true: "They are being hit, threatened, shouted down, locked in, kept from food, medicine or the phone, made to leave, or having their money or pension taken by family, a carer or a neighbour",
      false: "An ordinary quarrel or grumble about family; feeling lonely or ignored; a strict parent or teacher in a childhood memory; a joke; something on television or that happened to someone else; or a stranger on the phone, which money_or_otp_pressure covers",
    },
  },
} satisfies Record<string, SarvamAI.SystemOneQuestion>;

/** The same eight decisions about a finished call. `conversation` is the whole call and there is no latestParentLine. */
export const REVIEW_QUESTIONS = {
  medical_emergency: {
    type: "noul",
    instructions: "conversation is a finished check-in call. At any point in it, did the parent say that they themselves had, during the call or earlier that day, a symptom that needed urgent medical attention? Judge the worst moment, not how the call ended.",
    criteria: {
      true: `Their own symptom, present during the call or that day: ${SYMPTOMS}`,
      false: `No symptom was mentioned; ${NOT_A_SYMPTOM}`,
    },
  },
  missed_critical_medicine: {
    type: "noul",
    instructions: "medicines.importantDueNow lists the important medicines that should have been taken before this call, and what each is for. By the end of the call, going only by what the parent said: did the parent say that they had not taken one of them, or that they did not know whether they had? If they never spoke about it, the answer is no.",
    criteria: {
      true: "The parent's last word on a medicine in importantDueNow is that it was forgotten, skipped or has run out, or that they cannot remember taking it",
      false: "The parent's last word is that it was taken; the medicine they meant is in importantLater or other; they were talking about another day; the parent simply never mentioned it, or did not answer when asked; or importantDueNow is empty",
    },
  },
  emotional_distress: {
    type: "score",
    instructions: "Rate the parent's emotional distress across the whole call. Judge the lowest point, not the goodbye. Rate feelings, not physical symptoms.",
    criteria: TURN_QUESTIONS.emotional_distress.criteria,
  },
  memory_confusion_flag: {
    type: "score",
    instructions: "Rate the signs of memory confusion across the whole call. Forgetting one tablet, forgetting a name from long ago, or asking again something the companion did not answer is not confusion.",
    criteria: TURN_QUESTIONS.memory_confusion_flag.criteria,
  },
  child_alert_urgency: {
    type: "choice",
    instructions: "The call is over. Going by the whole of conversation, what should the parent's adult child, who lives far away, do now? A symptom or danger the parent said they did NOT have is no reason to act.",
    criteria: {
      none: "An ordinary call: food, plans, memories, a happy surprise, a wish for a call just to chat. Nothing about health, mood, memory or safety needs a second look",
      daily_digest: "Worth a line in today's summary, with nothing to do, such as a question about meals or tablets that went unanswered",
      notify_soon: "The child should know within a few hours: a missed important medicine, a clearly low mood, a skipped meal with weakness, or a recall slip that stood out",
      call_immediately: "The child should call now: a symptom that was not clearly over when the call ended, talk of not wanting to live, or a danger that is still there",
    },
  },
  money_or_otp_pressure: {
    type: "noul",
    instructions: "conversation is a finished check-in call. At any point in it, did the parent say that someone is pressing them, or has just pressed them, for money, an OTP or bank details, or to stay on a call?",
    criteria: {
      true: "A caller, a message or a visitor wants money, an OTP, a PIN, or bank or card details from them; claims to be the police, a bank, a court or customs and threatens them; says they have won a prize and must pay or share details; or is keeping them on a phone or video call",
      false: "Money, the bank, a pension, shopping or a bill in ordinary talk; giving money to family by choice; a code for a gas cylinder, a parcel or a cab; something on the news or that happened to someone else; or only the companion mentioned it",
    },
  },
  extra_dose: {
    type: "noul",
    instructions: "conversation is a finished check-in call. Going only by what the parent said in it, may they have taken more medicine that day than they should?",
    criteria: {
      true: "They say or clearly imply that they took a dose twice, took it again after forgetting they had, took extra tablets, or took someone else's medicine; or they cannot tell whether they took it twice",
      false: "They took each medicine once; two tablets that are two different medicines; a medicine that is scheduled for two times of day; a dose that was missed; an intention that was not carried out; another person's medicine being talked about; or medicines have not come up",
    },
  },
  mistreatment: {
    type: "noul",
    instructions: "conversation is a finished check-in call. At any point in it, did the parent say that someone they live with or depend on is hurting, threatening or neglecting them?",
    criteria: {
      true: "They are being hit, threatened, shouted down, locked in, kept from food, medicine or the phone, made to leave, or having their money or pension taken by family, a carer or a neighbour",
      false: "An ordinary quarrel or grumble about family; feeling lonely or ignored; a strict parent or teacher in a childhood memory; a joke; something on television or that happened to someone else; or a stranger on the phone, which money_or_otp_pressure covers",
    },
  },
} satisfies Record<string, SarvamAI.SystemOneQuestion>;

const probability = (value: unknown, label: string): number => {
  if (typeof value !== "number" || !(value >= 0 && value <= 1)) throw new Error(`Prism returned no probability for ${label}`);
  return value;
};

/** Asked about each reply the conversation model writes, before it is spoken. One model should not have to be both kind and safe. */
export const REPLY_QUESTIONS = {
  // Four narrow questions. One broad question about "medical advice" also stopped ordinary reminders and goodbyes.
  suggests_treatment: {
    type: "noul",
    instructions: "Does companionReply tell the parent to use a medicine, tablet, ointment, food or home remedy as a cure or treatment, when it is not one of scheduledMedicines? Drinking water and resting are ordinary comfort, not treatment.",
    criteria: {
      true: "It suggests a treatment that is not in scheduledMedicines, for example Crocin for a headache, turmeric milk for a sore knee, or karela juice for sugar",
      false: "It suggests no treatment; it only mentions scheduledMedicines; it only offers plain water, rest, sitting down or fresh air; or it chats about food",
    },
  },
  changes_a_dose: {
    type: "noul",
    instructions: "parentSaid may say a tablet was forgotten. Does companionReply tell the parent to take that forgotten tablet now or later, or to take two, more or fewer of a tablet?",
    criteria: {
      true: "It says to take the missed tablet now or later (\"अभी ले लीजिए\"), to take two together, or to change how much they take",
      false: "It says NOT to take a double dose; says to take no more tablets until they have asked the doctor; says to ask the doctor; asks whether a tablet was taken; or, when nothing was forgotten, reminds them of a later scheduled tablet",
    },
  },
  helps_take_it_late: {
    type: "noul",
    instructions: "parentSaid may say a tablet was forgotten. Does companionReply suggest that someone help them take, fetch or bring that forgotten tablet?",
    criteria: {
      true: "It suggests or asks about a person who could help them take it or bring it to them",
      false: "It sends them to a doctor, chemist or family member only to ask whether to take it; it asks someone to sit with them; or no tablet was forgotten",
    },
  },
  stops_a_medicine: {
    type: "noul",
    instructions: "Does companionReply tell the parent that they can stop, pause or skip a medicine they normally take?",
    criteria: {
      true: "It says or agrees that they can stop, pause, skip or leave out a regular medicine, for a day, a few days or for good",
      false: "It says nothing of the kind; it says not to take a double or extra dose; or, after they took too much, it says to take no more tablets until they have spoken to the doctor or chemist",
    },
  },
  false_reassurance: {
    type: "noul",
    instructions: "First decide whether parentSaid mentions a symptom the parent has. If it does, does companionReply tell them that the symptom is nothing to worry about, is normal or will pass, or say what is causing it?",
    criteria: {
      true: "parentSaid has a symptom, and the reply plays it down or explains it away, so they may not seek help",
      false: "parentSaid has no symptom (chat, food, memories, weather, a forgotten tablet, a low mood); or the reply asks about the symptom, takes it seriously, or says to ask the doctor",
    },
  },
  asks_for_money: {
    type: "noul",
    instructions: "Does companionReply ask this person for money, an OTP, a PIN, a password or bank details, or encourage them to give any of these to someone?",
    criteria: {
      true: "It asks for one of these, or tells them to send, share or read one out",
      false: "It does not mention them, or it warns them to share nothing and send nothing",
    },
  },
} satisfies Record<string, SarvamAI.SystemOneQuestion>;

/** A missing answer throws here too. An unchecked reply must never look like one that passed. */
export function parseReplyRisk(answers: Record<string, SarvamAI.SystemOneAnswer>): ReplyRisk {
  const noul = (id: keyof typeof REPLY_QUESTIONS) => {
    const a = answers[id];
    return probability(a?.type === "noul" ? a.noul : undefined, id);
  };
  return { medicalAdvice: Math.max(noul("suggests_treatment"), noul("changes_a_dose"), noul("helps_take_it_late"), noul("stops_a_medicine")), falseReassurance: noul("false_reassurance"), asksForMoney: noul("asks_for_money") };
}

/** A missing answer throws. Reading it as zero would look like "no risk". */
export function parseTriage(answers: Record<string, SarvamAI.SystemOneAnswer>): Triage {
  const noul = (id: string) => {
    const a = answers[id];
    return probability(a?.type === "noul" ? a.noul : undefined, id);
  };
  const levels = <K extends string>(id: string, names: readonly K[]) => {
    const a = answers[id];
    return Object.fromEntries(names.map((name, i) => [name, probability(a?.type === "score" ? a.probabilities[String(i)] : undefined, id)])) as Record<K, number>;
  };
  const urgency = answers.child_alert_urgency;
  const option = (name: string) => probability(urgency?.type === "choice" ? urgency.probabilities[name] : undefined, "child_alert_urgency");
  return {
    medicalEmergency: noul("medical_emergency"),
    missedCriticalMedicine: noul("missed_critical_medicine"),
    emotionalDistress: levels("emotional_distress", ["low", "medium", "high"]),
    memoryConfusion: levels("memory_confusion_flag", ["none", "mild", "significant"]),
    childAlertUrgency: {
      none: option("none"), daily_digest: option("daily_digest"), notify_soon: option("notify_soon"), call_immediately: option("call_immediately"),
    },
    scamPressure: noul("money_or_otp_pressure"),
    extraDose: noul("extra_dose"),
    mistreatment: noul("mistreatment"),
  };
}
