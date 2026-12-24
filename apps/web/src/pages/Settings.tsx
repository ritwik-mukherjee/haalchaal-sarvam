import { type LanguageId, LANGUAGES } from "@haalchaal/sarvam/languages";
import type { Parent } from "@haalchaal/server/types";
import { useMutation } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { api, type ParentInput, refreshAll, useStatus } from "../api.ts";
import { useParent } from "../components/Shell.tsx";
import { Button, buttonClass, Card, Label, Notice, PageTitle } from "../components/ui.tsx";

const ZONES = ["Europe/London", "America/New_York", "America/Chicago", "America/Los_Angeles", "America/Toronto", "Asia/Dubai", "Asia/Singapore", "Australia/Sydney", "Europe/Berlin", "Asia/Kolkata"];

export function Settings() {
  const { parent } = useParent();
  const status = useStatus();
  const [confirming, setConfirming] = useState(false);
  const reset = useMutation({ mutationFn: api.reset, onSuccess: () => { setConfirming(false); return refreshAll(); } });
  return (
    <>
      <PageTitle title={`${parent.calledAs}'s profile`}>The companion uses this to speak the right language and ask about the right things.</PageTitle>
      <ProfileForm key={parent.id} parent={parent} />
      <Card className="mt-5">
        <h2 className="text-2xl">Sarvam models in use</h2>
        <ul className="mt-3 grid gap-x-8 sm:grid-cols-2">
          {status.data?.models.map((m) => (
            <li key={m.id} className="border-t border-line py-2.5"><strong className="font-semibold">{m.product}</strong> <code className="text-sm text-soft">{m.id}</code><br /><span className="text-soft">{m.role}</span></li>
          ))}
        </ul>
      </Card>
      <Card className="mt-5">
        <h2 className="text-2xl">Start over</h2>
        <p className="mt-1 text-soft">Deletes every call, alert, story and change, and brings back the sample family.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {confirming
            ? <><Button onClick={() => reset.mutate()} busy={reset.isPending}>Yes, delete everything</Button><Button kind="secondary" onClick={() => setConfirming(false)}>Keep my data</Button></>
            : <Button kind="secondary" onClick={() => setConfirming(true)}>Reset to the sample family</Button>}
        </div>
        {reset.isSuccess && <p role="status" className="mt-3">The sample family is back.</p>}
        {reset.error && <p role="alert" className="mt-3 text-critical">{reset.error.message}</p>}
      </Card>
    </>
  );
}

function ProfileForm({ parent }: { parent: Parent }) {
  const [form, setForm] = useState<ParentInput>(() => ({ ...parent, contacts: parent.contacts.map(({ name, relation, phone }) => ({ name, relation, phone })) }));
  const save = useMutation({ mutationFn: () => api.saveParent(parent.id, form), onSuccess: refreshAll });
  const set = <K extends keyof ParentInput>(key: K, value: ParentInput[K]) => { save.reset(); setForm((f) => ({ ...f, [key]: value })); };
  const text = (key: "name" | "calledAs" | "relation" | "city" | "childName" | "childCity" | "conditions", label: string, hint?: string) => (
    <Label label={label} {...(hint ? { hint } : {})}><input className="field" value={form[key]} required={key !== "conditions"} onChange={(e) => set(key, e.target.value)} /></Label>
  );
  const setContact = (i: number, patch: Partial<ParentInput["contacts"][number]>) => set("contacts", form.contacts.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  const { voices } = LANGUAGES[form.language];

  return (
    <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <Card>
        <h2 className="text-2xl">Voice and language</h2>
        <div className="mt-4 grid gap-5 sm:grid-cols-3">
          <Label label="Language">
            <select className="field" value={form.language} onChange={(e) => {
              const language = e.target.value as LanguageId;
              save.reset();
              setForm((f) => ({ ...f, language, voice: LANGUAGES[language].voices[0].id }));
            }}>
              {Object.values(LANGUAGES).map((l) => <option key={l.id} value={l.id}>{l.label} · {l.native}</option>)}
            </select>
          </Label>
          <Label label="Companion's voice" hint="Bulbul v4 Flash">
            <select className="field" value={form.voice} onChange={(e) => set("voice", e.target.value)}>
              {voices.map((v) => <option key={v.id} value={v.id}>{v.name}, {v.style.toLowerCase()}</option>)}
            </select>
          </Label>
          <Label label="Preferred call time" hint="In India. Calls are started by hand for now.">
            <input type="time" required className="field" value={form.callTime} onChange={(e) => set("callTime", e.target.value)} />
          </Label>
        </div>
      </Card>
      <Card className="mt-5">
        <h2 className="text-2xl">About {parent.calledAs}</h2>
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          {text("name", "Full name")}
          {text("calledAs", "What the family calls them")}
          {text("relation", "Relation to you")}
          <Label label="Age"><input type="number" min={40} max={120} required className="field" value={form.age || ""} onChange={(e) => set("age", e.target.valueAsNumber || 0)} /></Label>
          {text("city", "City")}
          {text("conditions", "Health conditions", "Helps Prism judge what is urgent.")}
          <Label label="Things to know" hint="Work, hobbies, friends and favourite stories." className="sm:col-span-2">
            <textarea className="field min-h-24" maxLength={1200} value={form.about} onChange={(e) => set("about", e.target.value)} />
          </Label>
        </div>
      </Card>
      <Card className="mt-5">
        <h2 className="text-2xl">You</h2>
        <div className="mt-4 grid gap-5 sm:grid-cols-3">
          {text("childName", "Your name")}
          {text("childCity", "Your city")}
          <Label label="Your time zone">
            <select className="field" value={form.childTimezone} onChange={(e) => set("childTimezone", e.target.value)}>
              {[...new Set([form.childTimezone, ...ZONES])].map((z) => <option key={z} value={z}>{z.replace("_", " ")}</option>)}
            </select>
          </Label>
        </div>
      </Card>
      <Card className="mt-5">
        <h2 className="text-2xl">Emergency contacts</h2>
        <ul className="mt-4 space-y-4">
          {form.contacts.map((c, i) => (
            <li key={i} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
              <Label label="Name"><input className="field" required value={c.name} onChange={(e) => setContact(i, { name: e.target.value })} /></Label>
              <Label label="Relation"><input className="field" value={c.relation} onChange={(e) => setContact(i, { relation: e.target.value })} /></Label>
              <Label label="Phone"><input className="field" type="tel" required value={c.phone} onChange={(e) => setContact(i, { phone: e.target.value })} /></Label>
              <button type="button" className="rounded-lg p-2.5 text-soft hover:text-critical" aria-label={`Remove ${c.name || "contact"}`} onClick={() => set("contacts", form.contacts.filter((_, j) => j !== i))}><Trash2 className="size-5" aria-hidden /></button>
            </li>
          ))}
        </ul>
        {form.contacts.length < 8 && <Button kind="quiet" className="mt-3" onClick={() => set("contacts", [...form.contacts, { name: "", relation: "", phone: "" }])}><Plus className="size-4" aria-hidden />Add a contact</Button>}
      </Card>
      <Card className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-2xl">Medicines</h2><p className="text-soft">Scan a prescription or edit the daily schedule.</p></div>
        <Link to="/medicines" className={buttonClass("secondary")}>Open medicines</Link>
      </Card>
      <div className="mt-5 flex flex-wrap items-center gap-4 lg:bottom-4">
        <Button type="submit" large busy={save.isPending}>Save changes</Button>
        {save.isSuccess && <p role="status" className="rounded-full bg-forest px-4 py-2 text-white">Changes saved</p>}
        {save.error && <Notice>{save.error.message}</Notice>}
      </div>
    </form>
  );
}
