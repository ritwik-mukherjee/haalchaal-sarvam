import { SarvamAIClient, SarvamAIError } from "sarvamai";
import type { SarvamAI } from "sarvamai";
import { describeFailure, SarvamCallError } from "./errors.ts";
import { extractionJsonSchema, extractionMessages, parseExtraction } from "./extraction.ts";
import { LANGUAGES, MAYURA_CODES, resolveVoice } from "./languages.ts";
import { parseTriage, REVIEW_QUESTIONS, TURN_QUESTIONS } from "./prism.ts";
import { speakable } from "./speakable.ts";
import {
  type CallExtraction, type ConverseInput, type ExtractInput, type ModelId, MODELS, type PrescriptionScan,
  type SarvamClient, type ScanInput, type SpeakInput, type Speech, type Telemetry, type Timed, type TranscribeInput,
  type Transcription, type TranslateInput, type Translation, type Triage, type TriageInput,
} from "./types.ts";
import { parsePrescription, PRESCRIPTION_SCHEMA, VISION_INSTRUCTIONS } from "./vision.ts";

export interface LiveOptions {
  apiKey: string;
  /** Replaces the network in tests. */
  fetch?: typeof fetch;
  pollIntervalMs?: number;
  maxRetries?: number;
}

/** Thrown inside a call when Sarvam answered but the answer is unusable. */
class UnusableReply extends Error {}

const TTS_LIMIT = 2500;
const SCAN_TIMEOUT_MS = 120_000;
const FAILED_JOB = new Set(["failed", "rejected"]);
const DONE_JOB = new Set(["completed", "partially_completed"]);

/** Splits on sentence ends so each piece fits the model's limit. */
export function chunkText(text: string, limit: number): string[] {
  const sentences = text.trim().match(/[^।॥.!?\n]+[।॥.!?\n]*\s*/g) ?? [text.trim()];
  const chunks: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    if (current && (current + sentence).trimEnd().length > limit) {
      chunks.push(current.trim());
      current = "";
    }
    current += sentence;
    while (current.length > limit && current.trimEnd().length > limit) {
      const space = current.lastIndexOf(" ", limit);
      const cut = space > 0 ? space : limit;
      chunks.push(current.slice(0, cut).trim());
      current = current.slice(cut);
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

export class LiveSarvamClient implements SarvamClient {
  readonly mode = "live" as const;
  private readonly sdk: SarvamAIClient;
  private readonly pollIntervalMs: number;

  constructor(options: LiveOptions) {
    this.sdk = new SarvamAIClient({
      apiSubscriptionKey: options.apiKey,
      maxRetries: options.maxRetries ?? 1,
      timeoutInSeconds: 30,
      ...(options.fetch ? { fetch: options.fetch } : {}),
    });
    this.pollIntervalMs = options.pollIntervalMs ?? 1500;
  }

  private async timed<T>(model: ModelId, product: string, endpoint: string, call: () => Promise<T>): Promise<Timed<T>> {
    const started = performance.now();
    const telemetry = (ok: boolean, error?: string): Telemetry => ({
      model, product, endpoint, simulated: false, ok, latencyMs: Math.round(performance.now() - started), ...(error ? { error } : {}),
    });
    try {
      const data = await call();
      return { data, telemetry: telemetry(true) };
    } catch (cause) {
      if (cause instanceof UnusableReply) {
        throw new SarvamCallError(cause.message, telemetry(false, cause.message), { retryable: true, cause });
      }
      const status = cause instanceof SarvamAIError ? cause.statusCode : undefined;
      const { message, retryable } = describeFailure(status, product);
      throw new SarvamCallError(message, telemetry(false, message), { status: status ?? null, retryable, cause });
    }
  }

  transcribe(input: TranscribeInput): Promise<Timed<Transcription>> {
    return this.timed(MODELS.speechToText, "Saaras v4", "/speech-to-text", async () => {
      const contentType = input.mimeType.split(";")[0]!.trim() || "audio/webm";
      const keyterms = [...new Set((input.keyterms ?? []).map((t) => t.trim()).filter((t) => t && t.length <= 64))].slice(0, 50);
      const response = await this.sdk.speechToText.transcribe({
        file: { data: input.audio, filename: `turn.${contentType.split("/")[1]}`, contentType },
        model: MODELS.speechToText,
        // Codemix keeps "BP" and "tablet" in English and the rest in native script,
        // which is how these families speak and what Bulbul reads best.
        mode: "codemix",
        language_code: LANGUAGES[input.language].code,
        ...(keyterms.length ? { keyterms } : {}),
      });
      return { transcript: response.transcript.trim(), languageCode: response.language_code ?? null };
    });
  }

  speak(input: SpeakInput): Promise<Timed<Speech>> {
    return this.timed(MODELS.textToSpeech, "Bulbul v4 Flash", "/text-to-speech", async () => {
      const languageCode = LANGUAGES[input.language].code;
      const speaker = resolveVoice(input.language, input.speaker).id;
      const response = await this.sdk.textToSpeech.convert({
        text: chunkText(input.text, TTS_LIMIT)[0] ?? "",
        language_code: languageCode,
        model: MODELS.textToSpeech,
        speaker,
        pace: 0.92, // a little slower, for older ears
        enable_preprocessing: true,
        speech_sample_rate: 24000,
        output_audio_codec: "wav",
      });
      const audioBase64 = response.audios[0];
      if (!audioBase64) throw new UnusableReply("Bulbul v4 Flash returned no audio.");
      return { audioBase64, mimeType: "audio/wav", speaker, languageCode };
    });
  }

  converse(input: ConverseInput): Promise<Timed<string>> {
    return this.timed(MODELS.conversation, "Sarvam 105B Conversations", "/v2/chat/completions", async () => {
      const turns = input.turns.map((t) => ({ role: t.role === "parent" ? ("user" as const) : ("assistant" as const), content: t.text }));
      // The companion speaks first on a call, but chat templates expect a user message first.
      if (turns[0]?.role === "assistant") turns.unshift({ role: "user", content: "(The call has just connected.)" });
      const response = await this.sdk.chat.completionsV2({
        model: MODELS.conversation,
        messages: [{ role: "system", content: input.system }, ...turns],
        temperature: 0.6,
        max_tokens: 400,
      }, {
        // The parent is waiting. After this the server speaks a prepared line instead.
        timeoutInSeconds: 12, ...(input.sessionId ? { headers: { "x-session-affinity": input.sessionId } } : {}),
      });
      const reply = speakable(response.choices[0]?.message.content ?? "");
      if (!reply) throw new UnusableReply("Sarvam 105B Conversations returned an empty reply.");
      return reply;
    });
  }

  extract(input: ExtractInput): Promise<Timed<CallExtraction>> {
    return this.timed(MODELS.extraction, "Sarvam 105B", "/v2/chat/completions", async () => {
      const messages: { role: "system" | "user" | "assistant"; content: string }[] = extractionMessages(input);
      const schema = extractionJsonSchema(input.medicines.map((m) => m.name));
      const ask = (strict: boolean) => this.sdk.chat.completionsV2({
        model: MODELS.extraction,
        messages,
        ...(strict ? { response_format: { type: "json_schema" as const, json_schema: { name: "call_extraction", schema, strict: true } } } : {}),
        reasoning_effort: "low",
        temperature: 0.1,
        max_tokens: 6000, // reasoning tokens count towards this
      }, { timeoutInSeconds: 90 });
      let strict = true;
      for (let attempt = 1; ; attempt++) {
        const response = await ask(strict).catch((cause: unknown) => {
          // The prompt describes the JSON too, so a refused schema is not the end of the write-up.
          if (!strict || !(cause instanceof SarvamAIError) || (cause.statusCode !== 400 && cause.statusCode !== 422)) throw cause;
          strict = false;
          return ask(false);
        });
        const content = response.choices[0]?.message.content ?? "";
        try {
          return parseExtraction(content, input);
        } catch (cause) {
          if (attempt === 2) throw new UnusableReply("Sarvam 105B did not return a usable summary.", { cause });
          messages.push(
            { role: "assistant", content: content || "(empty)" },
            { role: "user", content: "That was not the JSON object asked for. Reply again with only the JSON object, with every key present and a summary." },
          );
        }
      }
    });
  }

  triage(input: TriageInput): Promise<Timed<Triage>> {
    return this.timed(MODELS.triage, "Sarvam Prism", "/v2/systemone", async () => {
      // On a turn the parent is waiting, so a stalled Prism gives way quickly. The server then says nothing was checked.
      const live = input.state.latestParentLine !== undefined;
      const response = await this.sdk.decisions.create({ model: MODELS.triage, state: { ...input.state }, questions: live ? TURN_QUESTIONS : REVIEW_QUESTIONS }, live ? { timeoutInSeconds: 6, maxRetries: 0 } : { timeoutInSeconds: 15 });
      try {
        return parseTriage(response.answers);
      } catch (cause) {
        throw new UnusableReply("Sarvam Prism returned an incomplete decision.", { cause });
      }
    });
  }

  scanPrescription(input: ScanInput): Promise<Timed<PrescriptionScan>> {
    return this.timed(MODELS.vision, "Sarvam Vision", "/doc-ai/v1/job/extract", async () => {
      const job = await this.sdk.docAi.extract({
        file: [{ data: input.file, filename: input.filename, contentType: input.mimeType }],
        model: MODELS.vision,
        schema: JSON.stringify(PRESCRIPTION_SCHEMA),
        instructions: VISION_INSTRUCTIONS,
        language: "en-IN",
        output_format: "json",
        mode: "advanced", // a second reading of the page, recommended for handwriting
        auto_orient: true, // phone photos arrive sideways
      }, { timeoutInSeconds: 60 });
      const deadline = Date.now() + SCAN_TIMEOUT_MS;
      let status = job.status.toLowerCase();
      while (!DONE_JOB.has(status)) {
        if (FAILED_JOB.has(status)) throw new UnusableReply("Sarvam Vision could not read this document. Try a sharper, well-lit photo.");
        if (Date.now() > deadline) throw new UnusableReply("Sarvam Vision is taking too long. Try again in a moment.");
        await new Promise((done) => setTimeout(done, this.pollIntervalMs));
        status = (await this.sdk.docAi.getStatus(job.job_id)).status.toLowerCase();
      }
      const results = (await this.sdk.docAi.getResults(job.job_id)) as SarvamAI.DocAiExtractResults;
      return parsePrescription(results.result, results.annotations);
    });
  }

  translate(input: TranslateInput): Promise<Timed<Translation>> {
    const wide = !MAYURA_CODES.has(input.target) || (input.source !== "auto" && !MAYURA_CODES.has(input.source));
    const model = wide ? MODELS.translateWide : MODELS.translate;
    return this.timed(model, wide ? "Sarvam Translate" : "Mayura", "/translate", async () => {
      const parts = await Promise.all(chunkText(input.text, wide ? 2000 : 1000).map((chunk) =>
        this.sdk.text.translate({
          input: chunk,
          source_language_code: input.source as SarvamAI.TranslateSourceLanguage,
          target_language_code: input.target as SarvamAI.TranslateTargetLanguage,
          model,
          mode: wide ? "formal" : "modern-colloquial",
        })));
      return { text: parts.map((p) => p.translated_text.trim()).join(" "), target: input.target };
    });
  }
}
