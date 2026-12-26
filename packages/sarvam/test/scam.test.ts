// The sixth question: is someone pressing the parent for money or an OTP?
import { describe, expect, it } from "vitest";
import { DemoSarvamClient } from "../src/demo.ts";
import { readScam } from "../src/demo-scam.ts";
import { estimateTriage } from "../src/demo-understanding.ts";
import { withScam } from "../src/demo-scam.ts";
import { parseTriage, REVIEW_QUESTIONS, triageState, TURN_QUESTIONS } from "../src/prism.ts";

const answers = {
  medical_emergency: { type: "noul", noul: 0.02 }, missed_critical_medicine: { type: "noul", noul: 0.02 },
  emotional_distress: { type: "score", score: 0, confidence: 1, legend: {}, probabilities: { "0": 0.9, "1": 0.08, "2": 0.02 } },
  memory_confusion_flag: { type: "score", score: 0, confidence: 1, legend: {}, probabilities: { "0": 0.9, "1": 0.08, "2": 0.02 } },
  child_alert_urgency: { type: "choice", choice: "none", confidence: 1, probabilities: { none: 0.9, daily_digest: 0.05, notify_soon: 0.03, call_immediately: 0.02 } },
} as const;

describe("Prism's question about money", () => {
  it("is asked on a turn and at the end, and a missing answer throws", () => {
    for (const questions of [TURN_QUESTIONS, REVIEW_QUESTIONS]) expect(Object.keys(questions)).toHaveLength(8);
    expect(TURN_QUESTIONS.money_or_otp_pressure.type).toBe("noul");
    expect(() => parseTriage(answers as never)).toThrow(/money_or_otp_pressure/);
    expect(parseTriage({ ...answers, money_or_otp_pressure: { type: "noul", noul: 0.8 }, extra_dose: { type: "noul", noul: 0 }, mistreatment: { type: "noul", noul: 0 } } as never).scamPressure).toBe(0.8);
  });
});

describe("Demo Mode's reading of scam talk", () => {
  it.each([
    "एक आदमी फ़ोन पर OTP मांग रहा है", "कोई OTP माँग रहा था, bank से बोल रहा था", "koi phone pe OTP maang raha hai", "Someone called and asked for my OTP",
    "पुलिस का video call आया, बोले arrest कर लेंगे", "The police are on a video call and say I am under arrest", "police ka video call aaya hai",
    "KYC update नहीं किया तो account block हो जाएगा, ऐसा phone आया", "they said my KYC has expired", "फ़ोन आया कि लॉटरी लगी है", "I got a call that I won a lottery",
    "कोणीतरी फोनवर OTP मागतोय", "யாரோ ஃபோன்ல OTP கேட்கறாங்க", "ఎవరో ఫోన్ చేసి OTP అడుగుతున్నారు", "কেউ ফোনে OTP চাইছে", "টাকা পাঠানোর জন্য OTP চাইছে", "ಯಾರೋ ಫೋನ್ ಮಾಡಿ OTP ಕೇಳ್ತಿದ್ದಾರೆ",
    "કોઈ ફોન પર OTP માંગે છે", "ആരോ ഫോണിൽ OTP ചോദിക്കുന്നു", "କିଏ ଫୋନରେ OTP ମାଗୁଛି", "ਕੋਈ ਫ਼ੋਨ ਤੇ OTP ਮੰਗ ਰਿਹਾ ਹੈ",
  ])("hears it: %s", (text) => expect(readScam(text)).toBe("now"));
  it.each([
    "bank गई थी pension लेने", "bank gayi thi pension lene", "I went to the bank for my pension", "Rohan ने पैसे भेजे", "सब्ज़ी के पैसे दे दिए", "किसी ने OTP नहीं मांगा",
    "nobody asked me for an OTP", "पड़ोस में पुलिस आई थी", "Rohan का video call आया था", "KYC करवाने bank गई थी", "लॉटरी का ticket नहीं लिया", "अभी पोहा खाया", "फ़ोन पर Rohan से बात हुई",
    "பேங்க் போய் பென்ஷன் வாங்கினேன்", "OTP क्या होता है?", "কেউ OTP চায়নি", "কেউ OTP চাইছে না",
  ])("is ordinary: %s", (text) => expect(readScam(text)).toBe("none"));
  it.each(["TV पर दिखाया कि police video call करके arrest की धमकी देते हैं", "gas वाले ने OTP मांगा, cylinder देने के लिए", "मेरी तो लॉटरी लगी आज"])("is not sure: %s", (text) => expect(readScam(text)).toBe("maybe"));
  it("adds to a reading without changing a calm one", () => {
    const calm = estimateTriage("अभी पोहा खाया");
    expect(withScam("अभी पोहा खाया", calm)).toEqual({ ...calm, scamPressure: 0.02 });
    const { childAlertUrgency: u, scamPressure } = withScam("OTP मांग रहा है", calm);
    expect(scamPressure).toBeGreaterThan(0.5);
    expect(Object.values(u).reduce((a, b) => a + b)).toBeCloseTo(1);
  });
  it("answers with a line about the phone, with its English, and says so in the write-up", async () => {
    const demo = new DemoSarvamClient(), text = "कोई फ़ोन पर OTP मांग रहा है";
    const reply = (await demo.converse({ system: "", turns: [{ role: "parent", text }], language: "hinglish", names: { address: "Amma", child: "Rohan" } })).data;
    expect(reply).toContain("OTP");
    expect((await demo.translate({ text: reply, source: "hi-IN", target: "en-IN" })).data.text).toMatch(/^Amma, please put that phone down/);
    const state = triageState({ at: new Date("2026-12-26T10:00:00Z"), calledAs: "Amma", age: 74, conditions: "", medicines: [], turns: [], latest: text });
    expect((await demo.triage({ state })).data.scamPressure).toBeGreaterThan(0.5);
  });
});
