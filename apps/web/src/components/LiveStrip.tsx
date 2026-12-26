import type { Parent } from "@haalchaal/server/types";
import { useEffect, useRef } from "react";
import { refreshAll, useLive, useStatus } from "../api.ts";
import { cx, percent, time } from "../lib/format.ts";
import { langOf } from "../lib/script.ts";
import { verdict, VERDICT_LOOK } from "../lib/today.ts";
import { Native } from "./ui.tsx";

/** What the family sees while the parent is talking to the companion on another screen. */
export function LiveStrip({ parent }: { parent: Parent }) {
  const call = useLive(parent.id).data?.call ?? null;
  const demo = useStatus().data?.mode === "demo";
  const before = useRef<string | null>(null);
  useEffect(() => {
    // The call has ended, so its summary is on the way.
    if (before.current && !call) void refreshAll();
    before.current = call?.id ?? null;
  }, [call]);
  if (!call) return null;
  const line = call.turns.at(-1);
  const prism = call.triage && verdict(call.triage);
  return (
    <section aria-label="Call in progress" className="rise mb-5 rounded-3xl border-2 border-forest bg-paper px-6 py-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="relative flex size-3" aria-hidden><span className="absolute inset-0 animate-ping rounded-full bg-medicine opacity-60 motion-reduce:hidden" /><span className="size-3 rounded-full bg-medicine" /></span>
        <p role="status" className="font-semibold">{parent.calledAs} is talking to the companion now</p>
        <span className="text-soft">since {time(call.startedAt)}</span>
        {prism && <span className={cx("ml-auto rounded-full px-3 py-1 text-sm font-semibold max-sm:ml-0", VERDICT_LOOK[prism.urgency])}>Prism: {prism.text}, {percent(prism.p)}{demo && ", simulated"}</span>}
      </div>
      {line && (
        <div key={line.id} className="rise mt-3">
          <p className="text-sm text-soft">{line.role === "parent" ? parent.calledAs : "The companion"}</p>
          {line.kept ? <p className="font-display text-2xl">A surprise, so it is left out here.</p>
            : <p><Native lang={langOf(line.text, call.language)} className="font-display text-2xl">{line.text}</Native></p>}
          {line.english && <p className="text-soft">{line.english}</p>}
        </div>
      )}
    </section>
  );
}
