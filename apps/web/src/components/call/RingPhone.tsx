import type { Parent, PhoneState } from "@haalchaal/server/types";
import { useMutation } from "@tanstack/react-query";
import { PhoneCall, PhoneOff } from "lucide-react";
import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { api, queryClient, refreshAll, usePhone } from "../../api.ts";
import { Callbacks } from "../Callbacks.tsx";
import { LiveStrip } from "../LiveStrip.tsx";
import { Button, buttonClass } from "../ui.tsx";

const says = (parent: Parent, { stage, note, callId, to }: PhoneState): string => ({
  idle: `HaalChaal rings ${parent.phone || "the number in Settings"}. ${parent.calledAs} only has to pick up and talk, and can interrupt at any time.`,
  ringing: `Ringing ${to ?? parent.phone}…`,
  talking: `${parent.calledAs} has picked up.`,
  writing: "The call is over. Writing it up…",
  done: callId ? "The call is over and written up." : `The call ended before ${parent.calledAs} said anything, so nothing was kept.`,
  unanswered: `${parent.calledAs} didn't pick up. Try again later, or ring yourself.`,
  failed: note ?? "The call did not go through.",
})[stage];

/** A check-in as an ordinary phone call: no app, no screen, nothing for the parent to learn. */
export function RingPhone({ parent }: { parent: Parent }) {
  const state = usePhone(parent.id).data;
  const keep = (next: PhoneState) => queryClient.setQueryData(["parent", parent.id, "phone"], next);
  const ring = useMutation({ mutationFn: () => api.ringPhone(parent.id), onSuccess: keep });
  const stop = useMutation({ mutationFn: () => api.hangUpPhone(parent.id), onSuccess: keep });
  const stage = state?.stage, before = useRef(stage);
  useEffect(() => {
    if (before.current === "writing" && stage !== "writing") void refreshAll();
    before.current = stage;
  }, [stage]);
  if (!state) return null;
  const running = stage === "ringing" || stage === "talking" || stage === "writing";
  const error = ring.error ?? stop.error;
  return (
    <>
    <Callbacks parent={parent} />
    <section aria-labelledby="ring-phone">
      <div className="on-dark flex flex-wrap items-center gap-x-8 gap-y-5 rounded-3xl dusk p-6 text-white sm:p-10">
        <div className="min-w-0 flex-1 basis-80">
          <h2 id="ring-phone" className="text-4xl">Ring {parent.calledAs}'s phone</h2>
          <p role="status" className="mt-2 max-w-[52ch] text-lg">{state.ready || running ? says(parent, state) : `A check-in as an ordinary phone call. ${parent.calledAs} only has to pick up. ${state.why}`}</p>
          {error && <p role="alert" className="mt-2 font-semibold text-saffron">{error.message}</p>}
        </div>
        <div className="flex flex-wrap gap-3">
          {stage === "done" && state.callId && <Link to={`/calls/${state.callId}`} className={buttonClass("onDark", true)}>Read the call</Link>}
          {stage === "ringing" || stage === "talking"
            ? <Button kind="onDark" large busy={stop.isPending} onClick={() => stop.mutate()}><PhoneOff className="size-5" aria-hidden />Hang up</Button>
            : state.ready ? <Button kind="saffron" large busy={ring.isPending || stage === "writing"} onClick={() => ring.mutate()}><PhoneCall className="size-5" aria-hidden />{stage === "idle" ? `Ring ${parent.calledAs}` : "Ring again"}</Button>
              : /Settings/.test(state.why ?? "") && <Link to="/settings" className={buttonClass("onDark", true)}>Open Settings</Link>}
        </div>
      </div>
      {stage === "talking" && <div className="mt-4"><LiveStrip parent={parent} /></div>}
    </section>
    </>
  );
}
