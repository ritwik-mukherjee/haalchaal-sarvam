import { type Listener, MODELS, pcmOf, type SarvamClient, type Speech, wavOf } from "@haalchaal/sarvam";
import { type CallService, keyterms, type Log } from "../calls.ts";
import type { CallStart, Parent, StoredAlert, Turn } from "../types.ts";
import { isEcho, isGoOn, saysGoodbye } from "./words.ts";

/** The phone line, whoever carries it. */
export interface Line {
  sampleRate: 8000 | 16000;
  /** Queues sound. With a name, `played(name)` is called on the conversation once everything up to here has been heard. */
  play(pcm: Uint8Array, sampleRate: number, name: string | null): void;
  /** Drops whatever has not been heard yet. */
  clear(): void;
  hangUp(): void;
  /** True where sound is better than a phone's, and where the companion may hear itself from a loudspeaker. */
  wide?: boolean;
  /** For a line with a screen. */
  saying?(turn: Turn): void;
  thinking?(): void;
  alerts?(alerts: StoredAlert[]): void;
}

interface Saying { name: string; turn: Turn; from: number; ms: number; /** Plays to the end even if the parent talks. */ urgent: boolean; timer?: NodeJS.Timeout }

type Sound = NonNullable<ReturnType<typeof pcmOf>>;
const soundOf = (speech: Speech | null): Sound | null => (speech?.audioBase64 ? pcmOf(Buffer.from(speech.audioBase64, "base64")) : null);

/** A "yes" this close to the end of a question is the answer to it. Earlier, it only means "go on". */
const ANSWER_MS = 1500;
/** Sound kept from before Saaras noticed speech, so the first word is not clipped in the recording. */
const LEAD_MS = 600;
const MAX_UTTERANCE_MS = 60_000;
const QUIET_MS = 20_000;
/** After an emergency the line stays open longer: a silent parent may need it. */
const QUIET_URGENT_MS = 90_000;
const GOODBYE_MS = 2500;
/** If the phone service never confirms that a line was heard, it is taken as heard this long after its end. */
const GRACE_MS = 2000;

/** Splits a reply after its first sentence. A very short one ("अरे वाह!") takes the next along, so there is no gap after it. */
function opening(text: string): [string, string] {
  const sentences = text.match(/[^।॥.!?]+[।॥.!?]*\s*/g) ?? [text];
  let first = "";
  while (sentences.length && first.length < 25) first += sentences.shift()!;
  return [first.trim(), sentences.join("").trim()];
}

const MOST_MISSES = 3;
/** Enough for a sentence said while the connection was being made again. */
const EARLY_MS = 15_000;

/**
 * A call where both sides can talk at once. Saaras hears the parent the whole time, also while the companion speaks:
 * real words stop the companion mid-sentence, and a reply that was still being prepared is dropped and thought out again.
 * Safety lines are the exception. They are heard to the end, and what the parent says meanwhile is answered next.
 */
export class PhoneConversation {
  private ear: Listener | null = null;
  /** What the parent said before Saaras was ready to hear it. */
  private early: Uint8Array[] = [];
  private earlyBytes = 0;
  /** Failed connections to Saaras in a row. */
  private misses = 0;
  private callId: string | null = null;
  private saying: Saying | null = null;
  private thinking = false;
  private work: Promise<void> = Promise.resolve();
  /** True from the first real word until the sentence is finished. */
  private talking = false;
  private readonly waiting: { text: string; waitedMs: number; recording: Uint8Array | null }[] = [];
  private sound: Uint8Array[] = [];
  private soundBytes = 0;
  private hearing = false;
  private emergency = false;
  private leaving = false;
  private quiet: NodeJS.Timeout | undefined;
  private over = false;
  private lines = 0;
  private closing: Promise<string | null> | null = null;

  constructor(private readonly parent: Parent, private readonly line: Line, private readonly calls: CallService, private readonly sarvam: SarvamClient, private readonly log: Log) {}

  /** Call when the parent has picked up. `prepared` is the opening, voiced while the phone was ringing: it is spoken at once. */
  async begin(prepared: Promise<CallStart> = this.calls.start(this.parent.id, null, this.line.wide ? "wide" : true)): Promise<void> {
    if (!this.sarvam.listen) throw new Error("Phone calls need Live Mode.");
    const opened = prepared.then(async (start) => {
      this.callId = start.callId;
      if (this.over) return void this.close(); // hung up before the first word
      await this.say(start.opening, start.audio, false);
    });
    await Promise.all([
      this.listen(),
      opened,
    ]);
    if (this.waiting.length && !this.saying) this.answer();
  }

  /**
   * Opens the ear, and opens it again if the connection drops: one lost connection must not end a call.
   * What is said meanwhile waits in `early`.
   */
  private async listen(): Promise<void> {
    for (;;) {
      let gone = false;
      const lost = (reason: unknown) => {
        if (gone || this.over) return;
        gone = true;
        this.ear = null;
        this.log.error(`phone: Saaras stopped listening. ${reason instanceof Error ? reason.message : typeof reason === "string" ? reason : "The connection failed."}`);
      };
      try {
        const ear = await this.sarvam.listen!({ language: this.parent.language, keyterms: keyterms(this.parent), sampleRate: this.line.sampleRate }, {
          started: () => { if (gone) return; this.misses = 0; this.hearing = true; this.stillThere(); },
          hearing: (text) => { if (!gone) this.onHearing(text); },
          said: (text, waitedMs) => { if (!gone) this.onSaid(text, waitedMs); },
          lost: (reason) => {
            const wasOpen = this.ear !== null;
            lost(reason);
            if (wasOpen && !this.over) void this.again().then((more) => (more ? this.listen() : this.line.hangUp())).catch(() => this.line.hangUp());
          },
        });
        if (this.over) return ear.close();
        if (!gone) {
          this.ear = ear;
          for (const pcm of this.early.splice(0)) ear.hear(pcm);
          this.earlyBytes = 0;
          return;
        }
      } catch (error) { lost(error); }
      if (this.over) return;
      if (!await this.again()) throw new Error("Saaras could not be reached.");
    }
  }
  /** Whether to try once more, after a short wait. Hearing the parent speak starts the count again. */
  private async again(): Promise<boolean> {
    if (++this.misses > MOST_MISSES) return false;
    await new Promise((done) => { setTimeout(done, 250 * this.misses); });
    return !this.over;
  }

  /** Sound from the parent's phone, as it arrives. */
  hear(pcm: Uint8Array): void {
    if (this.over) return;
    if (this.ear) this.ear.hear(pcm);
    else {
      this.early.push(pcm);
      this.earlyBytes += pcm.length;
      while (this.earlyBytes > EARLY_MS * this.line.sampleRate * 2 / 1000 && this.early.length > 1) this.earlyBytes -= this.early.shift()!.length;
    }
    this.sound.push(pcm);
    this.soundBytes += pcm.length;
    const keep = (this.hearing ? MAX_UTTERANCE_MS : LEAD_MS) * this.line.sampleRate * 2 / 1000;
    while (this.soundBytes > keep && this.sound.length > 1) this.soundBytes -= this.sound.shift()!.length;
  }

  /** The phone service has finished playing this line. */
  played(name: string): void {
    if (this.saying?.name !== name) return;
    clearTimeout(this.saying.timer);
    this.saying = null;
    if (this.waiting.length) this.answer();
    else this.waitForThem();
  }

  /** Ends the call and has it written up. Returns the call to read, or null when the parent never spoke. */
  close(): Promise<string | null> {
    this.over = true;
    clearTimeout(this.quiet);
    this.ear?.close();
    if (!this.callId) return Promise.resolve(null);
    const id = this.callId;
    return this.closing ??= (async () => {
      if (this.saying) this.cut(this.saying);
      await this.work;
      // Hung up straight after saying something: it is still judged and passed on.
      if (this.waiting.length) await this.turn().catch(() => null);
      return (await this.calls.end(id)).call?.id ?? null;
    })();
  }

  private onHearing(text: string): void {
    this.stillThere();
    if (this.over || !text || isGoOn(text) || this.echo(text)) return;
    this.talking = true;
    this.interrupt();
  }

  private onSaid(text: string, waitedMs: number): void {
    const recording = this.soundBytes ? wavOf(Buffer.concat(this.sound), this.line.sampleRate) : null;
    this.sound = []; this.soundBytes = 0;
    this.hearing = this.talking = false;
    if (this.over) return;
    if (!text || this.echo(text)) return this.waitForThem();
    const left = this.saying ? this.saying.from + this.saying.ms - Date.now() : 0;
    // Before the opening has been heard, "hello?" is only picking up.
    // While a reply is being thought out, a "haan" adds nothing to what it answers.
    if (isGoOn(text) && (this.lines === 0 || this.thinking || left > ANSWER_MS)) return this.waitForThem();
    this.waiting.push({ text, waitedMs, recording });
    if (!isGoOn(text)) this.interrupt();
    if (!this.saying) this.answer();
  }

  /** A loudspeaker brings the companion's own words back a few at a time, so there even one of them does not count as talking over it. */
  private echo(text: string): boolean {
    return this.saying !== null && isEcho(text, this.saying.turn.text, this.line.wide ? 1 : undefined);
  }

  /** Stops the companion mid-sentence, unless it is saying something that has to be heard. */
  private interrupt(): void {
    if (!this.saying || this.saying.urgent) return;
    this.line.clear();
    this.cut(this.saying);
  }
  private cut(saying: Saying): void {
    clearTimeout(saying.timer);
    this.calls.cutShort(saying.turn, Math.min(1, Math.max(0, (Date.now() - saying.from) / saying.ms)));
    this.saying = null;
  }

  /** Everything said since the last answer goes to the companion as one turn. */
  private async turn(written?: (reply: string) => void) {
    const said = this.waiting.splice(0);
    const recordings = said.flatMap((s) => (s.recording ? [s.recording.subarray(44)] : []));
    return this.calls.takeTurn(this.callId!, {
      kind: "text", text: said.map((s) => s.text).join(" "), ...(written ? { written } : {}),
      heard: {
        telemetry: { model: MODELS.speechToText, product: "Saaras v4", endpoint: "/speech-to-text-realtime/ws", simulated: false, ok: true, latencyMs: said.at(-1)!.waitedMs },
        recording: recordings.length ? wavOf(Buffer.concat(recordings), this.line.sampleRate) : null,
      },
    });
  }

  private answer(): void {
    if (this.thinking || !this.callId || this.over) return;
    this.thinking = true;
    clearTimeout(this.quiet);
    this.line.thinking?.();
    this.work = this.think();
  }
  private async think(): Promise<void> {
    try {
      while (this.waiting.length && !this.saying && !this.over) {
        const leaving = this.waiting.some((s) => saysGoodbye(s.text));
        const urgentBefore = this.emergency;
        // The first sentence is voiced while Prism is still checking the reply. It is played only if that very reply passes.
        let early: { text: string; sound: Promise<Sound | null> } | null = null;
        const result = await this.turn((reply) => { const [first] = opening(reply); early = { text: reply, sound: this.voice(first) }; });
        const ahead = early as { text: string; sound: Promise<Sound | null> } | null;
        this.emergency = result.alerts.some((a) => a.severity === "critical");
        this.line.alerts?.(result.alerts);
        const urgent = result.triage !== null && this.emergency && (!urgentBefore || result.replyCheck?.verdict === "replaced");
        // They went on talking while this was being thought out, so it answers only half of what they said.
        if (!urgent && (this.talking || this.waiting.length || this.over)) { this.calls.cutShort(result.reply, 0); continue; }
        this.leaving = leaving && !this.emergency;
        await this.say(result.reply, result.audio, urgent, ahead?.text === result.reply.text ? ahead.sound : null);
      }
    } catch (error) {
      if (!this.over) this.log.error(`phone: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      this.thinking = false;
    }
    if (!this.saying) this.waitForThem();
  }

  private voice(text: string): Promise<Sound | null> {
    // On a phone there is no screen to read, so a voice that failed is asked once more.
    const ask = () => this.sarvam.speak({ text, language: this.parent.language, speaker: this.parent.voice, forPhone: this.line.wide ? "wide" : true }).then((s) => soundOf(s.data));
    return ask().catch(ask).catch(() => null);
  }

  /** The first sentence is spoken as soon as it is ready, while the rest is still being voiced. */
  private async say(turn: Turn, ready: Speech | null, urgent: boolean, firstSentence: Promise<Sound | null> | null = null): Promise<void> {
    const [first, rest] = ready ? [turn.text, ""] : opening(turn.text);
    const later = rest ? this.voice(rest) : null;
    const sound = soundOf(ready) ?? await (firstSentence ?? this.voice(first));
    if (this.over || (!urgent && (this.talking || this.waiting.length))) return this.calls.cutShort(turn, 0);
    if (!sound) { this.log.error("phone: a line could not be spoken."); return this.calls.cutShort(turn, 0); }
    const long = ({ pcm, sampleRate }: { pcm: Uint8Array; sampleRate: number }) => (pcm.length / 2 / sampleRate) * 1000;
    const saying: Saying = { name: `line-${++this.lines}`, turn, from: Date.now(), ms: long(sound) * turn.text.length / first.length, urgent };
    const lastly = () => { saying.timer = setTimeout(() => this.played(saying.name), saying.from + saying.ms - Date.now() + GRACE_MS); };
    this.saying = saying;
    this.line.saying?.(turn);
    if (!later) { this.line.play(sound.pcm, sound.sampleRate, saying.name); return lastly(); }
    this.line.play(sound.pcm, sound.sampleRate, null);
    void later.then((more) => {
      if (this.saying !== saying) return; // the parent has spoken over it
      saying.ms = long(sound) + (more ? long(more) : 0);
      this.line.play(more?.pcm ?? new Uint8Array(0), more?.sampleRate ?? sound.sampleRate, saying.name);
      lastly();
    });
  }

  /** Something was heard. If no words ever come of it, a noisy line must not stay open. */
  private stillThere(): void {
    clearTimeout(this.quiet);
    if (!this.over && !this.saying && !this.thinking) this.quiet = setTimeout(() => this.line.hangUp(), QUIET_URGENT_MS);
  }

  /** The companion has nothing to say and listens. A long silence ends the call. */
  private waitForThem(): void {
    clearTimeout(this.quiet);
    if (this.over || this.saying || this.thinking) return;
    this.quiet = setTimeout(() => this.line.hangUp(), this.emergency ? QUIET_URGENT_MS : this.leaving ? GOODBYE_MS : QUIET_MS);
  }
}
