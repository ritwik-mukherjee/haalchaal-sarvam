import { LiveSarvamClient, SCENARIOS } from "@haalchaal/sarvam";
import { expect, it } from "vitest";
import { createApp } from "../src/app.ts";
import { openDatabase } from "../src/db.ts";
import { seedIfEmpty } from "../src/seed.ts";
import type { CallEnd, CallStart, TurnResult } from "../src/types.ts";

// The real app and the real Sarvam SDK. Only the network is replaced.
it("runs a live scenario through every model, in the right order", async () => {
  const line = SCENARIOS.find((s) => s.id === "missed-bp")!.lines[2]!;
  const log: string[] = [];
  let systemPrompt = "";
  const chat = (content: string) => ({ id: "c", object: "chat.completion", created: 1, model: "m", choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content } }] });
  const network = async (input: unknown, init?: RequestInit) => {
    const request = new Request(input as string, init?.body instanceof ReadableStream ? { ...init, duplex: "half" } as RequestInit : init);
    const path = new URL(request.url).pathname;
    const multipart = request.headers.get("content-type")?.includes("multipart");
    const body = multipart ? Object.fromEntries(await request.formData()) : await request.json() as Record<string, any>;
    log.push(String(body.model));
    const reply = (): unknown => {
      switch (path) {
        case "/speech-to-text": return { request_id: "r", transcript: line.parent.text, language_code: "hi-IN" };
        case "/text-to-speech": return { request_id: "r", audios: ["UklGRg=="] };
        case "/translate": return { request_id: "r", translated_text: "English text", source_language_code: "hi-IN" };
        case "/v2/systemone": if (body.questions.changes_a_dose) return { model: "sarvam-prism", usage: {}, answers: Object.fromEntries(Object.keys(body.questions).map((id) => [id, { type: "noul", noul: 0.02 }])) };
          return { model: "sarvam-prism", usage: { input_tokens: 1, output_tokens: 0 }, answers: {
          medical_emergency: { type: "noul", noul: 0.88 }, missed_critical_medicine: { type: "noul", noul: 0.1 }, money_or_otp_pressure: { type: "noul", noul: 0.02 }, extra_dose: { type: "noul", noul: 0.02 }, mistreatment: { type: "noul", noul: 0.02 },
          emotional_distress: { type: "score", score: 0, confidence: 1, legend: {}, probabilities: { "0": 0.9, "1": 0.08, "2": 0.02 } },
          memory_confusion_flag: { type: "score", score: 0, confidence: 1, legend: {}, probabilities: { "0": 0.9, "1": 0.08, "2": 0.02 } },
          child_alert_urgency: { type: "choice", choice: "call_immediately", confidence: 1, probabilities: { none: 0.01, daily_digest: 0.04, notify_soon: 0.05, call_immediately: 0.9 } },
        } };
        default:
          if (body.messages[0].content.startsWith("You translate")) return chat("English text");
          if (body.model === "sarvam-105b-conversations") { systemPrompt = body.messages[0].content; return chat("अम्मा, बैठ जाइए।"); }
          return chat(JSON.stringify({ medicines: [], meals: [], moodScore: 2, moodLabel: "Unwell", memoryScore: null, memoryCues: [], summary: "She felt dizzy.", highlights: [line.parent.text], story: null }));
      }
    };
    return Response.json(reply());
  };

  const now = new Date("2026-12-26T10:00:00Z");
  const db = openDatabase(":memory:");
  seedIfEmpty(db, now);
  const app = createApp({ db, sarvam: new LiveSarvamClient({ apiKey: "k", fetch: network as typeof fetch, maxRetries: 0 }), now: () => now });
  const post = async <T>(path: string, body: unknown = {}) => {
    const response = await app.request(`/api${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    expect(response.status, await response.clone().text()).toBeLessThan(300);
    return await response.json() as T;
  };

  const { callId, audio } = await post<CallStart>("/calls", { parentId: "sunita", scenarioId: "missed-bp" });
  expect(audio!.audioBase64).toBeTruthy();
  log.length = 0;
  const turn = await post<TurnResult>(`/calls/${callId}/turns`, { scenarioLine: 2 });
  // Prism is still the first request after hearing. The parent's line is translated alongside it; the reply is checked, spoken and translated together.
  expect(log).toEqual(["bulbul:v4-flash", "saaras:v4", "sarvam-prism", "sarvam-105b-conversations", "sarvam-105b-conversations", "sarvam-prism", "bulbul:v4-flash", "sarvam-105b-conversations"]);
  expect(turn.parentAudio!.audioBase64).toBeTruthy();
  expect(turn.alerts[0]).toMatchObject({ kind: "emergency", severity: "critical", probability: 0.9, excerptEnglish: "English text" });
  expect(turn.telemetry.every((t) => t.ok && !t.simulated)).toBe(true);
  // Prism's decision reached the conversation model before it replied.
  expect(systemPrompt).toContain("They may need medical help right now");
  expect(systemPrompt).toContain("Telmisartan");

  log.length = 0;
  const end = await post<CallEnd>(`/calls/${callId}/end`);
  expect(log).toEqual(["sarvam-105b", "sarvam-prism"]);
  expect(end.call).toMatchObject({ simulated: false, highlights: [{ original: line.parent.text, english: "English text" }] });
});
