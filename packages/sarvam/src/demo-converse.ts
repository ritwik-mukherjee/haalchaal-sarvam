// Chooses Demo Mode's next prepared line for unscripted talk: one question at a time, nothing asked twice.
import type { Intent } from "./replies.ts";
import type { ChatTurn } from "./types.ts";
import { chooseIntent, type DemoContext, type Topic, topicsOf } from "./demo-understanding.ts";

const AGENDA: [Intent, Topic][] = [["askFood", "food"], ["askMedicine", "medicine"], ["askSleep", "sleep"], ["askMemory", "memory"]];

export function nextIntent(turns: ChatTurn[], render: (intent: Intent) => string, ctx: DemoContext = {}): Intent {
  const last = turns.findLast((t) => t.role === "parent")?.text ?? "";
  const said = new Set(turns.filter((t) => t.role === "agent").map((t) => t.text));
  const fresh = (intent: Intent) => !said.has(render(intent));
  const heard = chooseIntent(last, ctx);
  // Never ask about something they have already spoken of on this call.
  const covered = new Set(turns.filter((t) => t.role === "parent").flatMap((t) => [...topicsOf(t.text, ctx)]));
  const onward = AGENDA.find(([intent, topic]) => fresh(intent) && !covered.has(topic))?.[0] ?? "more";
  // Safety and care lines may repeat; small talk may not.
  if (heard === "urgent" || heard === "missed" || heard === "check" || heard === "bye") return heard;
  if (heard === "low" || heard === "story") return fresh(heard) ? heard : "more";
  // "That's good to hear" once, then straight on to the next thing to ask.
  if (heard === "good") return fresh("good") ? "good" : onward;
  return onward;
}
