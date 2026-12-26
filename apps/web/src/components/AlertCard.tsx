import type { Parent, StoredAlert } from "@haalchaal/server/types";
import { useMutation } from "@tanstack/react-query";
import { Check, HeartPulse, Info, Phone, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { api, refreshAll, useStatus } from "../api.ts";
import { cx, dayOf, percent, tel, whenFor } from "../lib/format.ts";
import { langOf } from "../lib/script.ts";
import { needsNumbers } from "../lib/today.ts";
import { useFocusOnChange } from "../lib/useFocus.ts";
import { useNow } from "../lib/useNow.ts";
import { Button, buttonClass, Native } from "./ui.tsx";

const LOOK = {
  critical: { label: "Urgent", icon: HeartPulse, box: "border-critical/30 bg-critical-wash", badge: "bg-critical text-white" },
  warning: { label: "Needs attention", icon: TriangleAlert, box: "border-saffron/50 bg-saffron-wash", badge: "bg-saffron text-ink" },
  info: { label: "Worth knowing", icon: Info, box: "border-line bg-paper", badge: "bg-shell text-ink" },
} as const;
/** How long an answer can be taken back from the card. */
const UNDO_MS = 60 * 60_000;

/** Answers an alert, and takes the answer back. `onChange` runs before the page refreshes, which may remove the card. */
export function useAnswer(onChange?: (alert: StoredAlert) => void) {
  const onSuccess = (alert: StoredAlert) => { onChange?.(alert); return refreshAll(); };
  const resolve = useMutation({ mutationFn: ({ id, resolution }: { id: string; resolution: "reviewed" | "called" }) => api.resolveAlert(id, resolution), onSuccess });
  const reopen = useMutation({ mutationFn: api.reopenAlert, onSuccess });
  return { resolve, reopen, busy: resolve.isPending || reopen.isPending, error: resolve.error ?? reopen.error };
}

/** Prism's number, never without saying when it is only a sample. */
export function usePrismSays() {
  const demo = useStatus().data?.mode === "demo";
  return (p: number) => `Prism: ${percent(p)} likely${demo ? ", simulated" : ""}`;
}

export const Excerpt = ({ alert, parent, className }: { alert: StoredAlert; parent: Parent; className?: string }) => (
  <blockquote className={cx("border-l-3 pl-3", className)}>
    <p><Native lang={langOf(alert.excerpt, parent.language)}>“{alert.excerpt}”</Native></p>
    {alert.excerptEnglish && <p className="opacity-85">{alert.excerptEnglish}</p>}
  </blockquote>
);

export function AlertCard({ alert: given, parent, compact = false, onAnswer }: { alert: StoredAlert; parent: Parent; compact?: boolean; onAnswer?: (alert: StoredAlert) => void }) {
  const { calledAs } = parent;
  const now = useNow();
  const prismSays = usePrismSays();
  // The server's answer shows at once, even over a saved call result, and only until a newer version of the alert arrives.
  const [answer, setAnswer] = useState<{ to: StoredAlert; is: StoredAlert } | null>(null);
  const { resolve, reopen, busy, error } = useAnswer((is) => { setAnswer({ to: given, is }); onAnswer?.(is); });
  const alert = answer?.to === given ? answer.is : given;
  const look = LOOK[alert.severity];
  const done = alert.resolution !== null;
  const card = useFocusOnChange<HTMLElement>(done);
  return (
    <article ref={card} tabIndex={-1} className={cx("rounded-2xl border p-5", done ? "border-line bg-paper" : look.box)}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-semibold", done ? "bg-shell text-ink" : look.badge)}>
          <look.icon className="size-4" aria-hidden />{look.label}
        </span>
        <span className="text-soft">{whenFor(alert.createdAt, now, parent.city, parent.childTimezone)}</span>
        {alert.probability !== null && <span className="text-soft">{prismSays(alert.probability)}</span>}
        {(given.count ?? 1) > 1 && <span className="font-semibold">{given.count} times</span>}
      </div>
      <h3 className="mt-3 text-xl">{alert.title}</h3>
      <p className="mt-1">{alert.detail}</p>
      <Excerpt alert={alert} parent={parent} className="mt-3 border-ink/25" />
      {!compact && <Link to={`/calls/${alert.callId}`} aria-label={`Read the whole call: ${alert.title}`} className={cx(buttonClass("quiet"), "mt-2")}>Read the whole call</Link>}
      {!done && alert.severity === "critical" && (
        <>
          {parent.contacts.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {parent.contacts.map((c) => <li key={c.id}><a href={tel(c.phone)} className={buttonClass("secondary")}><Phone className="size-4 text-critical" aria-hidden />Ring {c.name}</a></li>)}
            </ul>
          )}
          {needsNumbers(alert) && <p className="mt-3">From inside India, 108 is an ambulance and 112 is any emergency.</p>}
        </>
      )}
      {done ? (
        <p className="mt-4 flex flex-wrap items-center gap-x-2 text-soft">
          <Check className="size-4" aria-hidden />{alert.resolution === "called" ? `You called ${calledAs}` : "Reviewed"}{alert.resolvedAt && `, ${dayOf(alert.resolvedAt)}`}
          {alert.resolvedAt && now.getTime() - Date.parse(alert.resolvedAt) < UNDO_MS && <Button kind="quiet" className="ml-1" busy={busy} onClick={() => reopen.mutate(alert.id)}>Undo</Button>}
        </p>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => resolve.mutate({ id: alert.id, resolution: "called" })} busy={busy}><Phone className="size-4" aria-hidden />I called {calledAs}</Button>
          {!compact && <Button kind="secondary" onClick={() => resolve.mutate({ id: alert.id, resolution: "reviewed" })} disabled={busy}>Mark reviewed</Button>}
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-critical">{error.message}</p>}
    </article>
  );
}
