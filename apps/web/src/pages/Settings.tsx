import { type LanguageId, LANGUAGES } from "@haalchaal/sarvam/languages";
import { parentUi } from "@haalchaal/sarvam/parent-ui";
import type { Parent } from "@haalchaal/server/types";
import { useMutation } from "@tanstack/react-query";
import { Check, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { api, type ParentInput, refreshAll, useStatus } from "../api.ts";
import { ParentWindow } from "../components/HomeWindow.tsx";
import { useParent } from "../components/Shell.tsx";
import { chime, unlockAudio } from "../lib/audio.ts";
import { Button, buttonClass, Card, Label, Native, Notice, PageTitle } from "../components/ui.tsx";
import { pronouns } from "../lib/family.ts";
import { useFocusOnChange } from "../lib/useFocus.ts";

const ZONES = ["Europe/London", "America/New_York", "America/Chicago", "America/Los_Angeles", "America/Toronto", "Asia/Dubai", "Asia/Singapore", "Australia/Sydney", "Europe/Berlin", "Asia/Kolkata"];

export function Settings() {
  const { parent } = useParent();
  const status = useStatus();
  /** Raised by a reset, so the form starts again from what is now saved. */
  const [version, setVersion] = useState(0);
  const reset = useMutation({ mutationFn: api.reset, onSuccess: async () => { await refreshAll(); setVersion((v) => v + 1); } });
  const recordings = useMutation({ mutationFn: () => api.deleteRecordings(parent.id), onSuccess: refreshAll });
  return (
    <>
      <PageTitle title={`${parent.calledAs}'s profile`}>The companion uses this to speak the right language and ask about the right things.</PageTitle>
      <ProfileForm key={`${parent.id}:${version}`} parent={parent} />
      <AlertsCard />
      <Card className="mt-5">
        <h2 className="text-2xl">{parent.calledAs}'s recordings</h2>
        <p className="mt-1 text-soft">What {parent.calledAs} says into the microphone is kept on this computer, so a story can be heard in {pronouns(parent.relation).their} own voice. The words, stories and alerts stay when the recordings go.</p>
        <Confirm ask="Delete recordings" yes="Yes, delete the recordings" no="Keep them" run={recordings} />
        {recordings.data && <p role="status" className="mt-3">{recordings.data.deleted ? `${recordings.data.deleted} ${recordings.data.deleted === 1 ? "recording" : "recordings"} deleted.` : "There were no recordings to delete."}</p>}
      </Card>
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
        <Confirm ask="Reset to the sample family" yes="Yes, delete everything" no="Keep my data" run={reset} />
        {reset.isSuccess && <p role="status" className="mt-3">The sample family is back.</p>}
      </Card>
    </>
  );
}

/** How long the second button ignores clicks, so that a double-click on the first can never reach it. */
const SETTLE_MS = 700;
/** Asks before something that can't be undone. The safe answer stands first, where the pointer already is, and has the focus. */
function Confirm({ ask, yes, no, run }: { ask: string; yes: string; no: string; run: { mutate: () => void; isPending: boolean; error: Error | null } }) {
  const [asking, setAsking] = useState(false);
  const since = useRef(0);
  const first = useFocusOnChange<HTMLButtonElement>(asking);
  const go = () => { if (performance.now() - since.current > SETTLE_MS) { run.mutate(); setAsking(false); } };
  return (
    <>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button key={asking ? "no" : "ask"} ref={first} kind="secondary" busy={run.isPending} onClick={(e) => { if (e.detail > 1) return; since.current = performance.now(); setAsking(!asking); }}>{asking ? no : ask}</Button>
        {asking && <Button kind="danger" onClick={go}>{yes}</Button>}
      </div>
      {run.error && <p role="alert" className="mt-3 text-critical">{run.error.message}</p>}
    </>
  );
}

function AlertsCard() {
  const [permission, setPermission] = useState(() => ("Notification" in window ? Notification.permission : null));
  const turnOn = async () => {
    unlockAudio();
    const answer = await Notification.requestPermission();
    setPermission(answer);
    if (answer === "granted") chime();
  };
  return (
    <Card className="mt-5">
      <h2 className="text-2xl">Alerts on this computer</h2>
      <p className="mt-1 text-soft">A notification and a soft sound when something on a call needs you. Keep HaalChaal open in a tab.</p>
      <div role="status" className="mt-4">
        {permission === "granted" ? <p>Alerts are on.</p>
          : permission === "denied" ? <p>Your browser is blocking notifications from HaalChaal. Allow them in its site settings, then reload.</p>
          : permission === null && <p>This browser can't show notifications.</p>}
      </div>
      {permission === "default" && <Button kind="secondary" onClick={turnOn}>Turn on alerts on this computer</Button>}
    </Card>
  );
}

/** The same limits as the server (parentBody in apps/server/src/app.ts), so a long entry stops here and not after Save. */
const MAX = { name: 80, calledAs: 40, relation: 40, city: 60, childName: 60, childCity: 60, conditions: 400, phone: 30 } as const;
/** Refuses a field that holds only spaces. */
const NOT_BLANK = { required: true, pattern: ".*\\S.*", title: "This can't be left empty." };

const toForm = (parent: Parent): ParentInput => ({ ...parent, contacts: parent.contacts.map(({ name, relation, phone }) => ({ name, relation, phone })) });
/** How long "Changes saved" stays up. */
const SAVED_MS = 5000;

function ProfileForm({ parent }: { parent: Parent }) {
  const [saved, setSaved] = useState(() => toForm(parent));
  const [form, setForm] = useState(saved);
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  // What comes back is what was kept, with stray spaces gone.
  const save = useMutation({ mutationFn: () => api.saveParent(parent.id, form), onSuccess: async (kept) => { await refreshAll(); setSaved(toForm(kept)); setForm(toForm(kept)); } });
  const { isSuccess, reset } = save;
  useEffect(() => {
    if (!isSuccess) return;
    const timer = setTimeout(reset, SAVED_MS);
    return () => clearTimeout(timer);
  }, [isSuccess, reset]);
  const done = useFocusOnChange<HTMLParagraphElement>(isSuccess);
  const [removed, setRemoved] = useState(0);
  const contacts = useFocusOnChange<HTMLHeadingElement>(removed);
  const change = (patch: Partial<ParentInput>) => { save.reset(); setForm((f) => ({ ...f, ...patch })); };
  const set = <K extends keyof ParentInput>(key: K, value: ParentInput[K]) => change({ [key]: value });
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const text = (key: keyof typeof MAX, label: string, hint?: string) => (
    <Label label={label} {...(hint ? { hint } : {})}><input className="field" value={form[key]} maxLength={MAX[key]} {...(key === "conditions" ? {} : key === "phone" ? { type: "tel" } : NOT_BLANK)} onChange={(e) => set(key, e.target.value)} /></Label>
  );
  const setContact = (i: number, patch: Partial<ParentInput["contacts"][number]>) => set("contacts", form.contacts.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  const { voices } = LANGUAGES[form.language];

  return (
    <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <Greeting form={form} />
      <Card>
        <h2 className="text-2xl">Voice and language</h2>
        <LanguagePicker value={form.language} onChange={(language) => change({ language, voice: LANGUAGES[language].voices[0].id })} />
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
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
          {text("phone", "Phone", "So that Today can ring in one tap. Kept on this computer.")}
          {text("city", "City")}
          <div className="sm:col-span-2">{text("conditions", "Health conditions", "Helps Prism judge what is urgent.")}</div>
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
        <h2 ref={contacts} tabIndex={-1} className="text-2xl">Emergency contacts</h2>
        <ul className="mt-4 space-y-4">
          {form.contacts.map((c, i) => (
            <li key={i} aria-label={c.name || `Contact ${i + 1}`} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
              <Label label="Name"><input className="field" maxLength={80} {...NOT_BLANK} value={c.name} onChange={(e) => setContact(i, { name: e.target.value })} /></Label>
              <Label label="Relation"><input className="field" maxLength={80} value={c.relation} onChange={(e) => setContact(i, { relation: e.target.value })} /></Label>
              <Label label="Phone"><input className="field" type="tel" maxLength={30} {...NOT_BLANK} value={c.phone} onChange={(e) => setContact(i, { phone: e.target.value })} /></Label>
              <button type="button" className="flex min-h-11 items-center gap-2 rounded-lg px-2.5 text-soft hover:text-critical" aria-label={`Remove ${c.name || "contact"}`} onClick={() => { set("contacts", form.contacts.filter((_, j) => j !== i)); setRemoved(removed + 1); }}><Trash2 className="size-5" aria-hidden /><span className="sm:hidden">Remove</span></button>
            </li>
          ))}
        </ul>
        {form.contacts.length < 8 && <Button kind="quiet" className="mt-3" onClick={() => set("contacts", [...form.contacts, { name: "", relation: "", phone: "" }])}><Plus className="size-4" aria-hidden />Add a contact</Button>}
      </Card>
      <Card className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-2xl">Medicines</h2><p className="text-soft">Scan a prescription or edit the daily schedule.</p></div>
        <Link to="/medicines" className={buttonClass("secondary")}>Open medicines</Link>
      </Card>
      {(dirty || save.isPending || save.isSuccess) && (
        <div className="rise sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-10 mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-edge bg-paper p-3 shadow-lg lg:bottom-4">
          {save.isSuccess && !dirty
            ? <p ref={done} tabIndex={-1} role="status" className="flex min-h-11 items-center gap-2 px-2 font-semibold"><Check className="size-5 text-forest" aria-hidden />Changes saved</p>
            : (
              <>
                <Button type="submit" busy={save.isPending}>Save changes</Button>
                <Button kind="quiet" disabled={save.isPending} onClick={() => { save.reset(); setForm(saved); }}>Undo changes</Button>
                <p role="status" className="text-soft">Not saved yet</p>
              </>
            )}
          {save.error && <Notice>{save.error.message}</Notice>}
        </div>
      )}
    </form>
  );
}

/** What the parent's own screen says first, in the language chosen below. It changes as the form does. */
function Greeting({ form }: { form: ParentInput }) {
  const { code, label } = LANGUAGES[form.language];
  const says = parentUi(form.language, { address: form.calledAs || form.name, child: form.childName });
  return (
    <section aria-label={`The first thing on ${form.calledAs}'s screen`} className="on-dark dusk relative mb-5 overflow-hidden rounded-3xl px-6 py-8 text-white md:min-h-88 sm:px-10 sm:py-10">
      <ParentWindow parent={form} className="pointer-events-none absolute right-6 bottom-0 h-[94%] w-auto max-md:hidden" />
      <div className="relative md:max-w-[calc(100%-17rem)]">
        <p className="text-white/85">{form.calledAs}'s screen says this first, in {label}</p>
        <p className="mt-3"><Native lang={code} className="block font-display text-4xl !leading-snug text-saffron sm:text-6xl">{says.greet}</Native></p>
        <p className="mt-2"><Native lang={code} className="block text-xl sm:text-2xl">{says.from}</Native></p>
      </div>
    </section>
  );
}

/** Eleven languages, each written the way its speakers write it. */
function LanguagePicker({ value, onChange }: { value: LanguageId; onChange: (id: LanguageId) => void }) {
  return (
    <fieldset className="mt-4">
      <legend className="mb-2 font-semibold">Language</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
        {Object.values(LANGUAGES).map((l) => (
          <label key={l.id} className="chip min-h-18 flex-col !items-start justify-center rounded-xl px-4 py-2">
            <input type="radio" name="language" className="sr-only" value={l.id} checked={l.id === value} onChange={() => onChange(l.id)} />
            <Native lang={l.code} className="font-display text-xl !leading-snug">{l.native}</Native>
            <span className="text-sm">{l.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
