import type { Parent } from "@haalchaal/server/types";
import { useMutation, useQuery } from "@tanstack/react-query";
import { PhoneCall, PhoneIncoming, X } from "lucide-react";
import { api, refreshAll, usePhone } from "../api.ts";
import { ago } from "../lib/format.ts";
import { useNow } from "../lib/useNow.ts";
import { Button } from "./ui.tsx";

/** People who asked to be rung. Nothing rings until somebody here presses the button. */
export function Callbacks({ parent }: { parent: Parent }) {
  const now = useNow();
  const waiting = useQuery({ queryKey: ["parent", parent.id, "callbacks"], queryFn: () => api.callbacks(parent.id), refetchInterval: 5_000 }).data ?? [];
  const phone = usePhone(parent.id).data;
  const ring = useMutation({ mutationFn: (id: string) => api.ringCallback(parent.id, id), onSettled: refreshAll });
  const remove = useMutation({ mutationFn: (id: string) => api.dropCallback(parent.id, id), onSettled: refreshAll });
  if (!waiting.length) return null;
  const busy = phone && ["ringing", "talking", "writing"].includes(phone.stage);
  const problem = ring.error?.message ?? remove.error?.message ?? (ring.data?.stage === "failed" ? ring.data.note : null);
  return (
    <section aria-labelledby="callbacks" className="mb-5 rounded-3xl border-2 border-saffron bg-saffron-wash p-5 sm:p-6">
      <h2 id="callbacks" className="flex items-center gap-3 text-2xl"><PhoneIncoming className="size-6 text-terracotta" aria-hidden />{waiting.length === 1 ? "Someone asked for a call" : `${waiting.length} people asked for a call`}</h2>
      <p className="mt-1 text-soft">Meena will talk to them as {parent.calledAs}, and the call is saved here. Ring only people you know.</p>
      <ul className="mt-3 divide-y divide-line">
        {waiting.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 py-3">
            <span className="min-w-0 flex-1 basis-56"><strong className="font-semibold">{r.name || "No name given"}</strong><br /><span className="tabular-nums">{r.phone}</span> <span className="text-soft">{ago(r.askedAt, now)}</span></span>
            <span className="flex gap-2">
              <Button busy={ring.isPending && ring.variables === r.id} disabled={busy || ring.isPending} onClick={() => ring.mutate(r.id)} aria-label={`Ring ${r.name || r.phone}`}><PhoneCall className="size-4" aria-hidden />Ring</Button>
              <Button kind="secondary" disabled={remove.isPending} onClick={() => remove.mutate(r.id)} aria-label={`Remove ${r.name || r.phone}`}><X className="size-4" aria-hidden />Remove</Button>
            </span>
          </li>
        ))}
      </ul>
      {problem && <p role="alert" className="mt-2 font-semibold text-critical">{problem}</p>}
    </section>
  );
}
