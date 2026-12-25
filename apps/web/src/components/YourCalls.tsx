import type { FamilyCalls, Parent } from "@haalchaal/server/types";
import { useMutation } from "@tanstack/react-query";
import { Phone } from "lucide-react";
import { useState } from "react";
import { api, refreshAll, useTrends } from "../api.ts";
import { lastSpokeText, weekText } from "../lib/family.ts";
import { cx, day } from "../lib/format.ts";
import { useFocusOnChange } from "../lib/useFocus.ts";
import { Button } from "./ui.tsx";

/** The number this app exists to raise. It states what happened and never scolds. */
export function YourCalls({ family, parent }: { family: FamilyCalls; parent: Parent }) {
  const { calledAs, childName } = parent;
  const [kept, setKept] = useState(false);
  const log = useMutation({ mutationFn: () => api.logFamilyCall(parent.id), onSuccess: refreshAll });
  const undo = useMutation({
    mutationFn: () => api.undoFamilyCall(parent.id),
    onSuccess: (after) => { setKept(after.lastSpoke?.daysAgo === 0 && after.lastSpoke.who === childName); return refreshAll(); },
  });
  const today = family.lastSpoke?.daysAgo === 0 && family.lastSpoke.who === childName;
  const last = useFocusOnChange<HTMLParagraphElement>(`${log.isSuccess && log.submittedAt}/${undo.isSuccess && undo.submittedAt}`);
  const error = log.error ?? undo.error;
  return (
    <section className="rounded-2xl border border-line bg-paper p-5">
      <h2 className="text-2xl">Your calls</h2>
      <p ref={last} tabIndex={-1} className="mt-2 text-lg">{lastSpokeText(family.lastSpoke, calledAs, childName)}</p>
      <p className="text-soft">{weekText(family)}</p>
      <TwoWeeks parentId={parent.id} calledAs={calledAs} />
      <div className="mt-4">
        {today
          ? <Button kind="quiet" busy={undo.isPending} onClick={() => undo.mutate()}>Undo today's call</Button>
          : <Button kind="secondary" busy={log.isPending} onClick={() => { setKept(false); log.mutate(); }}><Phone className="size-4" aria-hidden />I spoke to {calledAs} today</Button>}
      </div>
      {kept && today && <p role="status" className="mt-2 text-sm text-soft">Today's call stays: it was counted from an alert, or because {calledAs} spoke of it.</p>}
      {error && <p role="alert" className="mt-2 text-critical">{error.message}</p>}
    </section>
  );
}

/** Last week over this week, Monday to Sunday. A day on which someone rang is filled in. */
function TwoWeeks({ parentId, calledAs }: { parentId: string; calledAs: string }) {
  const days = useTrends(parentId).data?.days;
  if (!days?.length) return null;
  const today = days.at(-1)!.date;
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  const at = (offset: number) => new Date(Date.parse(`${today}T00:00:00Z`) + offset * 86_400_000).toISOString().slice(0, 10);
  const spoke = new Set(days.filter((d) => d.familyCall).map((d) => d.date));
  const weeks = [-7, 0].map((back) => Array.from({ length: 7 }, (_, i) => at(back - weekday + i)));
  const called = weeks.flat().filter((d) => spoke.has(d));
  return (
    <div className="mt-4 space-y-1.5" role="img" aria-label={called.length ? `Days when the family and ${calledAs} spoke: ${called.map((d) => day(d)).join(", ")}` : `No calls marked in these two weeks`}>
      {weeks.map((week) => (
        <div key={week[0]} className="grid grid-cols-7 gap-1.5">
          {week.map((d) => (
            <span key={d} title={day(d)} className={cx("grid h-8 place-items-center rounded-full text-sm tabular-nums", spoke.has(d) ? "bg-terracotta font-semibold text-white" : d > today ? "text-soft/70" : "bg-shell/70 text-soft", d === today && "ring-2 ring-ink ring-offset-2 ring-offset-paper")}>
              {Number(d.slice(8))}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
