import type { Parent, StoredAlert } from "@haalchaal/server/types";
import { Check, HeartPulse, Info, Phone, TriangleAlert } from "lucide-react";
import { useResolveAlert } from "../api.ts";
import { cx, dayOf, percent, tel, whenFor } from "../lib/format.ts";
import { langOf } from "../lib/script.ts";
import { useNow } from "../lib/useNow.ts";
import { Button, Native } from "./ui.tsx";

const LOOK = {
  critical: { label: "Urgent", icon: HeartPulse, box: "border-critical/30 bg-critical-wash", badge: "bg-critical text-white" },
  warning: { label: "Needs attention", icon: TriangleAlert, box: "border-saffron/50 bg-saffron-wash", badge: "bg-saffron text-ink" },
  info: { label: "Worth knowing", icon: Info, box: "border-line bg-paper", badge: "bg-shell text-ink" },
} as const;

export function AlertCard({ alert: given, parent, compact = false }: { alert: StoredAlert; parent: Parent; compact?: boolean }) {
  const { calledAs } = parent;
  const now = useNow();
  const resolve = useResolveAlert();
  // The server's answer shows at once, wherever the alert came from (a query, or a saved call result).
  // An alert the server has reopened since has a new createdAt, so it is not shown as dealt with.
  const alert = resolve.data && resolve.data.createdAt === given.createdAt && !given.resolution ? resolve.data : given;
  const look = LOOK[alert.severity];
  const done = alert.resolution !== null;
  return (
    <article className={cx("rounded-2xl border p-5", done ? "border-line bg-paper" : look.box)}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-semibold", done ? "bg-shell text-ink" : look.badge)}>
          <look.icon className="size-4" aria-hidden />{look.label}
        </span>
        <span className="text-soft">{whenFor(alert.createdAt, now, parent.city, parent.childTimezone)}</span>
        {alert.probability !== null && <span className="text-soft">Prism: {percent(alert.probability)} likely</span>}
        {(given.count ?? 1) > 1 && <span className="font-semibold">{given.count} times</span>}
      </div>
      <h3 className="mt-3 text-xl">{alert.title}</h3>
      <p className="mt-1">{alert.detail}</p>
      <blockquote className="mt-3 border-l-3 border-ink/25 pl-3">
        <p><Native lang={langOf(alert.excerpt, parent.language)}>“{alert.excerpt}”</Native></p>
        {alert.excerptEnglish && <p className="text-soft">{alert.excerptEnglish}</p>}
      </blockquote>
      {!done && alert.severity === "critical" && (
        <div className="mt-4">
          {parent.contacts.length > 0 && (
            <ul className="space-y-1">
              {parent.contacts.map((c) => <li key={c.id}><a href={tel(c.phone)} className="font-semibold text-critical underline underline-offset-4">Ring {c.name}</a>{c.relation && `, ${c.relation.toLowerCase()}`}</li>)}
            </ul>
          )}
          <p className="mt-2">Ask whoever is with {calledAs} to call 108 for an ambulance, or 112. These numbers work only from inside India.</p>
        </div>
      )}
      {done ? (
        <p className="mt-4 flex items-center gap-2 text-soft"><Check className="size-4" aria-hidden />{alert.resolution === "called" ? `You called ${calledAs}` : "Reviewed"}{alert.resolvedAt && `, ${dayOf(alert.resolvedAt)}`}</p>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => resolve.mutate({ id: alert.id, resolution: "called" })} busy={resolve.isPending}><Phone className="size-4" aria-hidden />I called {calledAs}</Button>
          {!compact && <Button kind="secondary" onClick={() => resolve.mutate({ id: alert.id, resolution: "reviewed" })} disabled={resolve.isPending}>Mark reviewed</Button>}
        </div>
      )}
      {resolve.error && <p role="alert" className="mt-2 text-critical">{resolve.error.message}</p>}
    </article>
  );
}
