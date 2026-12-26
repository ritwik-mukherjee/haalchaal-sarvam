import { describe, expect, it } from "vitest";
import { LiveSarvamClient } from "../src/live.ts";
import { triageState } from "../src/prism.ts";
import { SarvamCallError } from "../src/errors.ts";

interface Sent { path: string; method: string; headers: Headers; json: any; form: FormData | null }

/** Real SDK, fake network. Each handler gets the request the SDK actually put on the wire. */
function clientWith(...replies: ((sent: Sent) => [number, unknown])[]) {
  const sent: Sent[] = [];
  const fakeFetch = async (input: any, init?: any): Promise<Response> => {
    const request = new Request(input, init?.body instanceof ReadableStream ? { ...init, duplex: "half" } : init);
    const type = request.headers.get("content-type") ?? "";
    const record: Sent = {
      path: new URL(request.url).pathname, method: request.method, headers: request.headers,
      json: type.includes("application/json") ? await request.clone().json() : null,
      form: type.includes("multipart") ? await request.clone().formData() : null,
    };
    sent.push(record);
    const reply = replies[Math.min(sent.length, replies.length) - 1]!;
    const [status, body] = reply(record);
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  };
  const client = new LiveSarvamClient({ apiKey: "test-key", fetch: fakeFetch as typeof fetch, pollIntervalMs: 1, maxRetries: 0 });
  return { client, sent };
}
const chatReply = (content: string | null, finish = "stop") => [200, {
  id: "c", object: "chat.completion", created: 1, model: "m",
  choices: [{ index: 0, finish_reason: finish, message: { role: "assistant", content } }],
}] as [number, unknown];

describe("saaras:v4", () => {
  it("uploads audio with codemix mode, the language code and keyterms", async () => {
    const { client, sent } = clientWith(() => [200, { request_id: "r", transcript: " BP की गोली ले ली ", language_code: "hi-IN" }]);
    const { data, telemetry } = await client.transcribe({
      audio: new Uint8Array([1, 2, 3]), mimeType: "audio/webm;codecs=opus", language: "hinglish", keyterms: ["Telmisartan", "x".repeat(80)],
    });
    expect(sent[0]!.path).toBe("/speech-to-text");
    expect(sent[0]!.headers.get("api-subscription-key")).toBe("test-key");
    const form = sent[0]!.form!;
    expect(form.get("model")).toBe("saaras:v4");
    expect(form.get("mode")).toBe("codemix");
    expect(form.get("language_code")).toBe("hi-IN");
    expect((form.get("file") as File).type).toBe("audio/webm");
    const terms = JSON.stringify(form.getAll("keyterms"));
    expect(terms).toContain("Telmisartan");
    expect(terms).not.toContain("x".repeat(65));
    expect(data).toEqual({ transcript: "BP की गोली ले ली", languageCode: "hi-IN" });
    expect(telemetry).toMatchObject({ model: "saaras:v4", simulated: false, ok: true });
  });
});

describe("bulbul:v4-flash", () => {
  it("asks for a slower pace and a voice that matches the language", async () => {
    const { client, sent } = clientWith(() => [200, { request_id: "r", audios: ["UklGRg=="] }]);
    const { data } = await client.speak({ text: "नमस्कार", language: "marathi", speaker: "gokul_ta_narration" });
    expect(sent[0]!.path).toBe("/text-to-speech");
    expect(sent[0]!.json).toMatchObject({ model: "bulbul:v4-flash", language_code: "mr-IN", pace: 0.92, speaker: "ishita_mr_conversational" });
    expect(data.audioBase64).toBe("UklGRg==");
  });
});

describe("sarvam-105b-conversations", () => {
  it("sends the system prompt and keeps the first non-system message from the user", async () => {
    const { client, sent } = clientWith(() => chatReply("**ठीक है** अम्मा।"));
    const { data } = await client.converse({
      system: "SYS", language: "hinglish", names: { address: "Amma", child: "Rohan" },
      turns: [{ role: "agent", text: "नमस्ते" }, { role: "parent", text: "हाँ बेटा" }],
    });
    expect(sent[0]!.path).toBe("/v2/chat/completions");
    expect(sent[0]!.json.model).toBe("sarvam-105b-conversations");
    expect(sent[0]!.json.messages.map((m: any) => m.role)).toEqual(["system", "user", "assistant", "user"]);
    expect(data).toBe("ठीक है अम्मा।"); // asterisks would be read aloud
  });

  it("reports an empty reply as an error", async () => {
    const { client } = clientWith(() => chatReply(null, "length"));
    await expect(client.converse({ system: "", language: "hindi", names: { address: "", child: "" }, turns: [{ role: "parent", text: "हाँ" }] }))
      .rejects.toBeInstanceOf(SarvamCallError);
  });
});

const extraction = {
  medicines: [{ name: "Telmisartan", slot: "morning", status: "missed", note: "Forgot" }], offSchedule: [], sleep: "not_mentioned", complaints: [], followUps: [], meals: [{ meal: "lunch", eaten: true, detail: "Dal" }],
  moodScore: 3, moodLabel: "Tired", memoryScore: null, memoryCues: [], summary: "She is well.", highlights: ["भूल गई"], story: null,
  talkingPoints: [], asks: [], familyContact: null, messageReply: null,
};
const extractInput = {
  parentName: "Sunita", calledAs: "Amma", childName: "Rohan", relation: "Mother", at: { weekday: "Saturday", time: "3:30 pm", hour: 15 }, language: "hinglish" as const,
  medicines: [{ name: "Telmisartan", purpose: "Blood pressure", slots: ["morning" as const], critical: true, due: ["morning" as const] }], turns: [{ role: "parent" as const, text: "भूल गई" }] };

describe("sarvam-105b", () => {
  it("requests a JSON schema and returns validated data", async () => {
    const { client, sent } = clientWith(() => chatReply("```json\n" + JSON.stringify(extraction) + "\n```"));
    const { data } = await client.extract(extractInput);
    expect(sent[0]!.path).toBe("/v2/chat/completions");
    expect(sent[0]!.json.model).toBe("sarvam-105b");
    expect(sent[0]!.json.response_format.type).toBe("json_schema");
    expect(data).toEqual(extraction);
  });
  it("retries once when the model returns invalid JSON", async () => {
    const { client, sent } = clientWith(() => chatReply("sorry"), () => chatReply(JSON.stringify(extraction)));
    expect((await client.extract(extractInput)).data.moodScore).toBe(3);
    expect(sent).toHaveLength(2);
    // The second attempt has reasoning off, because reasoning can use up the tokens and leave no answer.
    expect(sent.map((s) => s.json.reasoning_effort)).toEqual(["low", null]);
    expect(sent[1]!.json.messages.at(-1).content).toContain("only the JSON object");
    for (const s of sent) expect(s.json.max_tokens).toBeLessThanOrEqual(4000);
  });
  it("goes back to low reasoning, with the schema, if Sarvam refuses to turn it off", async () => {
    const { client, sent } = clientWith(() => chatReply(null, "length"), () => [400, { error: { message: "reasoning_effort", code: "x" } }], () => chatReply(JSON.stringify(extraction)));
    expect((await client.extract(extractInput)).data.summary).toBe("She is well.");
    expect(sent.map((s) => s.json.reasoning_effort)).toEqual(["low", null, "low"]);
    expect(sent[2]!.json.response_format.type).toBe("json_schema");
  });
  it("treats one bad value as unknown, and fails only when there is no summary", async () => {
    const odd = clientWith(() => chatReply(JSON.stringify({ ...extraction, moodScore: 11, highlights: ["never said"] })));
    expect((await odd.client.extract(extractInput)).data).toMatchObject({ moodScore: null, highlights: [], summary: "She is well." });
    const { client, sent } = clientWith(() => chatReply(JSON.stringify({ ...extraction, summary: "" })));
    await expect(client.extract(extractInput)).rejects.toMatchObject({ model: "sarvam-105b" });
    expect(sent).toHaveLength(2);
  });
  it("asks again without the JSON schema if Sarvam refuses it", async () => {
    const { client, sent } = clientWith(() => [400, { error: { message: "unsupported schema", code: "x" } }], () => chatReply(JSON.stringify(extraction)));
    expect((await client.extract(extractInput)).data.summary).toBe("She is well.");
    expect(sent[1]!.json.response_format).toBeUndefined();
  });
});

const prismState = (latest: string) => triageState({
  at: new Date("2026-12-26T10:00:00Z"), calledAs: "Amma", age: 74, conditions: "BP", turns: [], latest,
  medicines: [{ name: "Telmisartan", purpose: "Blood pressure", slots: ["morning"], critical: true }],
});

describe("sarvam-prism", () => {
  it("asks all eight typed questions in one request and maps every probability", async () => {
    const { client, sent } = clientWith(() => [200, {
      model: "sarvam-prism", usage: { input_tokens: 1, output_tokens: 0 },
      answers: {
        medical_emergency: { type: "noul", noul: 0.81 },
        missed_critical_medicine: { type: "noul", noul: 0.96 },
        emotional_distress: { type: "score", score: 1, confidence: 0.5, legend: {}, probabilities: { "0": 0.2, "1": 0.7, "2": 0.1 } },
        memory_confusion_flag: { type: "score", score: 0, confidence: 0.5, legend: {}, probabilities: { "0": 0.9, "1": 0.08, "2": 0.02 } },
        child_alert_urgency: { type: "choice", choice: "call_immediately", confidence: 0.7, probabilities: { none: 0.01, daily_digest: 0.04, notify_soon: 0.17, call_immediately: 0.78 } },
        money_or_otp_pressure: { type: "noul", noul: 0.03 }, extra_dose: { type: "noul", noul: 0.04 }, mistreatment: { type: "noul", noul: 0.05 },
      },
    }]);
    const state = prismState("चक्कर आ रहा है");
    const { data } = await client.triage({ state });
    const body = sent[0]!.json;
    expect(sent[0]!.path).toBe("/v2/systemone");
    expect(body.model).toBe("sarvam-prism");
    expect(body.state.latestParentLine).toBe("चक्कर आ रहा है");
    expect(body.state.medicines.importantDueNow).toEqual([{ name: "Telmisartan", purpose: "Blood pressure", slots: ["morning"] }]);
    expect(Object.fromEntries(Object.entries<{ type: string }>(body.questions).map(([k, q]) => [k, q.type]))).toEqual({
      medical_emergency: "noul", missed_critical_medicine: "noul", emotional_distress: "score", memory_confusion_flag: "score", child_alert_urgency: "choice", money_or_otp_pressure: "noul", extra_dose: "noul", mistreatment: "noul",
    });
    expect(data).toEqual({
      medicalEmergency: 0.81, missedCriticalMedicine: 0.96,
      emotionalDistress: { low: 0.2, medium: 0.7, high: 0.1 }, memoryConfusion: { none: 0.9, mild: 0.08, significant: 0.02 },
      childAlertUrgency: { none: 0.01, daily_digest: 0.04, notify_soon: 0.17, call_immediately: 0.78 },
      scamPressure: 0.03, extraDose: 0.04, mistreatment: 0.05,
    });
  });
  it("rejects a response with a missing answer rather than reading it as zero risk", async () => {
    const { client } = clientWith(() => [200, { model: "sarvam-prism", usage: {}, answers: { medical_emergency: { type: "noul", noul: 0.1 } } }]);
    const state = prismState("");
    await expect(client.triage({ state })).rejects.toMatchObject({ model: "sarvam-prism" });
  });
});

describe("sarvam-vision-v1", () => {
  const input = { file: new Uint8Array([1]), filename: "rx.png", mimeType: "image/png" };
  it("submits, polls, and maps dosing columns to times of day", async () => {
    const { client, sent } = clientWith(
      () => [200, { job_id: "job-1", status: "pending", run_id: "r" }],
      () => [200, { job_id: "job-1", status: "running" }],
      () => [200, { job_id: "job-1", status: "completed" }],
      () => [200, {
        job_id: "job-1", status: "completed",
        result: { doctor_name: "Dr. A", patient_name: null, date: "2026-12-01", advice: null, medicines: [
          { name: "Metformin", dosage: "500 mg", morning: true, afternoon: false, night: true, food_timing: "after_food", duration_days: 30, purpose: null },
          { name: null, dosage: "smudge", morning: true, afternoon: null, night: null, food_timing: null, duration_days: null, purpose: null },
        ] },
        annotations: { medicines: [{ name: { confidence: 0.97 } }, { name: { confidence: 0 } }] },
      }],
    );
    const { data } = await client.scanPrescription(input);
    expect(sent[0]!.path).toBe("/doc-ai/v1/job/extract");
    expect(sent[0]!.form!.get("model")).toBe("sarvam-vision-v1");
    expect(JSON.parse(sent[0]!.form!.get("schema") as string).properties.medicines.type).toBe("array");
    expect(data.doctor).toBe("Dr. A");
    // The unreadable row has no name, so it is dropped.
    expect(data.medicines).toEqual([expect.objectContaining({ name: "Metformin", dosage: "500 mg", slots: ["morning", "night"], food: "after_food", durationDays: 30, purpose: "", confidence: 0.97 })]);
  });
  it("reports a failed job", async () => {
    const { client } = clientWith(() => [200, { job_id: "j", status: "pending", run_id: "r" }], () => [200, { job_id: "j", status: "failed" }]);
    await expect(client.scanPrescription(input)).rejects.toMatchObject({ model: "sarvam-vision-v1" });
  });
});

describe("translation", () => {
  it("uses mayura:v1 for its languages and splits long text on sentence ends", async () => {
    const { client, sent } = clientWith((s) => [200, { request_id: "r", translated_text: `[${s.json.input.length}]`, source_language_code: "mr-IN" }]);
    const { data } = await client.translate({ text: "वाक्य आहे। ".repeat(150), source: "mr-IN", target: "hi-IN" });
    expect(sent.length).toBeGreaterThan(1);
    for (const s of sent) {
      expect(s.path).toBe("/translate");
      expect(s.json.model).toBe("mayura:v1");
      expect(s.json.input.length).toBeLessThanOrEqual(1000);
      expect(s.json.input.endsWith("।")).toBe(true);
    }
    expect(data.text!.split(" ")).toHaveLength(sent.length);
  });
  const chat = (content: string) => ({ id: "c", object: "chat.completion", created: 1, model: "m", choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content } }] });
  it("puts a call into English with the conversation model, which keeps the meaning of short lines", async () => {
    const { client, sent } = clientWith(() => [200, chat("I'm dizzy, Amma.")]);
    const { data, telemetry } = await client.translate({ text: "चक्कर आ रहा है अम्मा", source: "hi-IN", target: "en-IN" });
    expect(data.text).toBe("I'm dizzy, Amma.");
    expect(sent).toHaveLength(1);
    expect(sent[0]!.json).toMatchObject({ model: "sarvam-105b-conversations", temperature: 0 });
    expect(sent[0]!.json.messages.at(-1).content).toBe("<line>चक्कर आ रहा है अम्मा</line>");
    expect(telemetry).toMatchObject({ model: "sarvam-105b-conversations", purpose: "translation", ok: true });
  });
  it.each([["is down", 503, {}], ["answers in another script", 200, chat("नमस्ते")], ["answers instead of translating", 200, chat("Please sit down. ".repeat(20))]])(
    "falls back to Mayura when that model %s", async (_, status, body) => {
      const { client, sent } = clientWith((s) => (s.path === "/translate" ? [200, { request_id: "r", translated_text: "Hello", source_language_code: "hi-IN" }] : [status, body]));
      const { data, telemetry } = await client.translate({ text: "नमस्ते", source: "hi-IN", target: "en-IN" });
      expect(data.text).toBe("Hello");
      expect(telemetry.model).toBe("mayura:v1");
      expect(sent).toHaveLength(2);
    });
  it("uses sarvam-translate:v1 in formal mode for the other scheduled languages", async () => {
    const { client, sent } = clientWith(() => [200, { request_id: "r", translated_text: "x", source_language_code: "mr-IN" }]);
    const { telemetry } = await client.translate({ text: "नमस्कार", source: "mr-IN", target: "ur-IN" });
    expect(sent[0]!.json).toMatchObject({ model: "sarvam-translate:v1", mode: "formal" });
    expect(telemetry.model).toBe("sarvam-translate:v1");
  });
});

describe("errors", () => {
  it.each([[403, /key/i, false], [402, /credit/i, false], [429, /busy|limit/i, true], [503, /busy|unavailable/i, true]])(
    "explains HTTP %i", async (status, message, retryable) => {
      const { client } = clientWith(() => [status, { error: { message: "raw upstream text test-key", code: "x" } }]);
      const error = await client.speak({ text: "a", language: "hindi" }).catch((e) => e);
      expect(error).toBeInstanceOf(SarvamCallError);
      expect(error.message).toMatch(message);
      expect(error.message).not.toContain("test-key");
      expect(error.retryable).toBe(retryable);
      expect(error.telemetry).toMatchObject({ ok: false, model: "bulbul:v4-flash" });
    });
  it("keeps Sarvam's code and request ID for the logs, and out of the message and telemetry", async () => {
    const { client } = clientWith(() => [422, { error: { message: "raw", code: "invalid_thing", request_id: "req-1" } }]);
    const error = await client.speak({ text: "a", language: "hindi" }).catch((e) => e);
    expect(error).toMatchObject({ status: 422, code: "invalid_thing", requestId: "req-1" });
    expect(error.message + JSON.stringify(error.telemetry)).not.toMatch(/invalid_thing|req-1|raw/);
  });
  it("treats a used-up seat budget as out of credit, not as a rate limit", async () => {
    const { client } = clientWith(() => [429, { error: { message: "raw", code: "seat_budget_exhausted_error" } }]);
    await expect(client.speak({ text: "a", language: "hindi" })).rejects.toMatchObject({ message: expect.stringMatching(/credit/i), retryable: false, status: 429 });
  });
});
