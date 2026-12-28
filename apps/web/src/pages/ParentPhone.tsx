import { PARENT_UI, parentUi } from "@haalchaal/sarvam/parent-ui";
import type { Parent } from "@haalchaal/server/types";
import { useEffect } from "react";
import { useParams, useSearchParams } from "react-router";
import { useParents, useScenarios, useStatus } from "../api.ts";
import { Kolam } from "../components/Kolam.tsx";
import { type PhoneMode, PhoneScreen } from "../components/PhoneScreen.tsx";
import type { CallState } from "../lib/call-state.ts";
import { useCall } from "../lib/useCall.ts";
import { canTalk, useTalk } from "../lib/useTalk.ts";

/** Keeps the phone awake through a call, and asks again after the screen has been left and come back to. */
function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null, over = false;
    const hold = async () => {
      if (document.visibilityState !== "visible") return;
      const held = await navigator.wakeLock.request("screen").catch(() => null); // refused on a low battery
      if (over) void held?.release();
      else lock = held;
    };
    void hold();
    document.addEventListener("visibilitychange", hold);
    return () => { over = true; document.removeEventListener("visibilitychange", hold); void lock?.release(); };
  }, [on]);
}

export function phoneMode({ phase, error, handsFree, misses, scenario }: Pick<CallState, "phase" | "error" | "handsFree" | "misses" | "scenario">): PhoneMode {
  switch (phase) {
    case "idle": return error ? "trouble" : "idle";
    case "ended": return "ended";
    case "agent": return "agent";
    case "recording": case "parent": return "listening";
    case "ready":
      if (scenario) return error ? "trouble" : "wait";
      if (error) return handsFree ? "again" : "deaf";
      return handsFree && misses < 2 ? "wait" : "ready";
    default: return "wait";
  }
}

export function ParentPhone() {
  const { parentId } = useParams();
  const parents = useParents(), status = useStatus();
  const parent = parents.data?.find((p) => p.id === parentId);
  if (parent && status.data) return <Phone key={parent.id} parent={parent} demo={status.data.mode === "demo"} talk={status.data.talk} />;
  const lost = parents.error ?? status.error ?? (parents.data && !parent);
  return (
    <main lang="hi-IN" className="on-dark native grid h-dvh place-content-center justify-items-center gap-6 bg-forest p-8 text-center text-white">
      <h1 className="sr-only">हालचाल</h1>
      <Kolam className="h-40 w-auto text-saffron" moving={!lost} />
      <p role="status" className="text-[26px]">{lost ? PARENT_UI.hindi.trouble : PARENT_UI.hindi.thinking}</p>
    </main>
  );
}

function Phone({ parent, demo, talk }: { parent: Parent; demo: boolean; talk: boolean }) {
  const [search] = useSearchParams();
  const wanted = search.get("scenario");
  const scenarios = useScenarios();
  const call = useCall(parent, demo);
  const { state } = call;
  // The open line answers faster and can be talked over. Ready-made calls, and browsers without it, take turns instead.
  const open = useTalk(parent.id);
  const live = talk && !wanted && canTalk() && !open.unusable;
  const scenario = wanted ? scenarios.data?.find((s) => s.id === wanted && s.parentId === parent.id) ?? null : null;
  const running = live ? !["idle", "ended", "trouble"].includes(open.mode) : state.phase !== "idle" && state.phase !== "ended";
  const language = !live && (running || state.phase === "ended") ? state.language : scenario?.language ?? parent.language;
  useWakeLock(running);
  useEffect(() => { document.title = parentUi(language, { address: parent.calledAs, child: parent.childName }).greet; }, [language, parent]);
  // A ready-made call ends itself: there is nobody here to press the button.
  const finished = state.scenario !== null && state.phase === "ready" && state.nextLine >= state.scenario.lines;
  useEffect(() => {
    if (!finished) return;
    const timer = setTimeout(() => void call.end(), 1500);
    return () => clearTimeout(timer);
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);
  return (
    <div className="h-dvh">
      <PhoneScreen parent={parent} language={language} mode={live ? open.mode : phoneMode(state)} line={live ? open.line : state.lines.findLast((l) => l.role === "agent")?.text ?? null} alerts={live ? open.alerts : state.alerts}
        on={live ? { start: () => void open.start(), speak: () => void open.start(), said: () => {}, end: open.end } : {
          start: () => { if (!wanted || scenarios.data) void call.start(scenario); },
          speak: () => { if (state.handsFree) void call.talk(); else call.resumeListening(); }, said: call.stopTalking, end: () => void call.end(),
        }} />
    </div>
  );
}
