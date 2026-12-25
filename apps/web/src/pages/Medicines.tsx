import type { FoodTiming, Slot, Telemetry } from "@haalchaal/sarvam/types";
import type { Medicine, Parent } from "@haalchaal/server/types";
import { useMutation } from "@tanstack/react-query";
import { FileUp, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { api, type MedicineInput, refreshAll, useMedicines, useStatus } from "../api.ts";
import { useParent } from "../components/Shell.tsx";
import { TelemetryBar } from "../components/TelemetryBar.tsx";
import { Button, Card, Label, Loaded, Notice, PageTitle } from "../components/ui.tsx";
import { cx, day, FOOD_LABEL, INDIA, percent, SLOT_LABEL } from "../lib/format.ts";
import { effect, frequencyNote, MAX_FILE, type Row, toConfirm, toRows } from "../lib/scan.ts";

const SAMPLES = [
  { id: "hypertension", title: "Blood pressure and diabetes" },
  { id: "eye-drops", title: "Eye drops after cataract surgery" },
  { id: "arthritis", title: "Arthritis care" },
];
const SLOTS: Slot[] = ["morning", "afternoon", "night"];

export function Medicines() {
  const { parent } = useParent();
  return (
    <>
      <PageTitle title={`${parent.calledAs}'s medicines`}>Scan a prescription and the companion will ask about these medicines on every call.</PageTitle>
      <Scanner parent={parent} />
      <Schedule parentId={parent.id} />
    </>
  );
}

function Scanner({ parent }: { parent: Parent }) {
  const parentId = parent.id;
  const { data: status } = useStatus();
  /** `plain` files, such as a PDF, are shown by name because the browser can't draw them. */
  const [image, setImage] = useState<{ url: string; name: string; plain: boolean } | null>(null);
  const [tooLarge, setTooLarge] = useState(false);
  const [rightPerson, setRightPerson] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [dragging, setDragging] = useState(false);
  const scan = useMutation({ mutationFn: (input: Parameters<typeof api.scan>[1]) => api.scan(parentId, input) });
  const confirm = useMutation({
    mutationFn: () => api.confirmScan(scan.data!.id, toConfirm(rows)),
    onSuccess: refreshAll,
  });
  useEffect(() => () => { if (image?.url.startsWith("blob:")) URL.revokeObjectURL(image.url); }, [image]);

  const begin = (input: Parameters<typeof api.scan>[1], preview: NonNullable<typeof image>) => {
    setImage(preview); setRows([]); setRightPerson(false); confirm.reset();
    // Passed here and not to useMutation: this callback is dropped when a newer scan replaces this one.
    scan.mutate(input, { onSuccess: (result) => setRows(toRows(result)) });
  };
  const upload = (file: File | undefined) => {
    if (!file) return;
    setTooLarge(file.size > MAX_FILE);
    if (file.size > MAX_FILE) return;
    const form = new FormData();
    form.set("file", file);
    begin(form, { url: URL.createObjectURL(file), name: file.name, plain: file.type === "application/pdf" });
  };
  const change = (key: number, patch: Partial<Row>) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const chosen = rows.filter((r) => r.include);
  const untimed = chosen.some((r) => !r.slots.length);
  const unnamed = chosen.some((r) => !r.name.trim());
  const wrongDays = chosen.some((r) => r.durationDays !== null && !(Number.isInteger(r.durationDays) && r.durationDays >= 1 && r.durationDays <= 3650));
  const wrongPerson = scan.data?.patientMismatch === true;

  if (!image) {
    return (
      <div className="grid gap-5 lg:grid-cols-[1fr_1.4fr]">
        <label onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(e) => { e.preventDefault(); setDragging(false); upload(e.dataTransfer.files[0]); }}
          className={cx("flex min-h-64 cursor-pointer flex-col items-center justify-center rounded-3xl border-2 border-dashed p-6 text-center transition-colors focus-within:border-terracotta", dragging ? "border-terracotta bg-saffron-wash" : "border-ink/25 bg-paper hover:border-terracotta")}>
          <FileUp className="size-9 text-terracotta" aria-hidden />
          <span className="mt-3 font-display text-2xl">Scan a prescription</span>
          <span className="mt-1 text-soft">Drop a photo or PDF here, or click to choose. A medicine strip works too.</span>
          {status?.mode === "demo" && <span className="mt-2 text-soft">Your own files need a SARVAM_API_KEY. Use a sample in Demo Mode.</span>}
          {tooLarge && <span role="alert" className="mt-2 font-semibold text-critical">That file is too large. The limit is 15 MB.</span>}
          <input type="file" className="sr-only" accept="application/pdf,image/png,image/jpeg,image/tiff" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        <section>
          <h2 className="text-2xl">Try a sample</h2>
          <ul className="mt-3 grid grid-cols-3 gap-3 sm:gap-4">
            {SAMPLES.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => begin({ sampleId: s.id }, { url: `/api/samples/prescriptions/${s.id}`, name: s.title, plain: false })} className="group block w-full text-left">
                  <img src={`/api/samples/prescriptions/${s.id}`} alt="" className="aspect-3/4 w-full rounded-xl border border-line object-cover object-top transition-transform group-hover:-translate-y-1" />
                  <span className="mt-2 block font-semibold group-hover:text-terracotta">{s.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    );
  }

  const result = scan.data?.scan;
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[18rem_1fr]">
      <div>
        {image.plain ? <p className="grid aspect-3/4 place-items-center rounded-xl border border-line bg-paper p-4 text-center break-all">{image.name}</p>
          : <img src={image.url} alt={`Prescription: ${image.name}`} onError={() => setImage({ ...image, plain: true })} className="w-full rounded-xl border border-line" />}
        <Button kind="quiet" className="mt-2" onClick={() => { setImage(null); scan.reset(); }}>Scan a different one</Button>
      </div>
      <Card>
        {scan.isPending && <p role="status" className="flex items-center gap-3 py-10 text-lg"><LoaderCircle className="size-6 animate-spin text-terracotta" aria-hidden />Sarvam Vision is reading the prescription. This can take up to a minute.</p>}
        {scan.error && <Notice>{scan.error.message}</Notice>}
        {result && confirm.isSuccess && (
          <div role="status">
            <h2 className="text-3xl">Schedule updated</h2>
            {confirm.data.added.length > 0 && <p className="mt-3"><strong className="font-semibold">Added:</strong> {confirm.data.added.map((m) => m.name).join(", ")}</p>}
            {confirm.data.updated.length > 0 && <p className="mt-1"><strong className="font-semibold">Already there, now updated:</strong> {confirm.data.updated.map((m) => m.name).join(", ")}</p>}
            <p className="mt-3 text-soft">The companion will ask about them from the next call.</p>
            <Button className="mt-5" onClick={() => { setImage(null); scan.reset(); }}>Scan another</Button>
          </div>
        )}
        {result && !confirm.isSuccess && (
          <>
            <h2 className="text-2xl">Check what was read</h2>
            <p className="text-soft">{[result.doctor, result.date && /^\d{4}-\d\d-\d\d$/.test(result.date) ? day(result.date, { day: "numeric", month: "long", year: "numeric" }) : result.date].filter(Boolean).join(", ")}</p>
            <p className="mt-2">Compare every line with the paper before adding it.</p>
            {wrongPerson && (
              <div className="mt-4 space-y-3 rounded-xl bg-critical-wash p-4">
                <p role="alert" className="font-semibold text-critical">This prescription is for {result.patient}, not {parent.name}.</p>
                <label className="flex items-center gap-2.5"><input type="checkbox" className="size-5 shrink-0 accent-terracotta" checked={rightPerson} onChange={(e) => setRightPerson(e.target.checked)} />These medicines are for {parent.calledAs}</label>
              </div>
            )}
            {!rows.length && <div className="mt-4"><Notice>No medicines could be read. Try a sharper, well-lit photo.</Notice></div>}
            <ul className="mt-4 space-y-4">
              {rows.map((r) => <ReviewRow key={r.key} r={r} onChange={(patch) => change(r.key, patch)} />)}
            </ul>
            {result.advice && <p className="mt-4"><strong className="font-semibold">Doctor's advice:</strong> {result.advice}</p>}
            {confirm.error && <div className="mt-4"><Notice>{confirm.error.message}</Notice></div>}
            {untimed && <p className="mt-4 text-critical">Choose a time of day for every medicine first.</p>}
            {unnamed && <p className="mt-4 text-critical">Give every medicine a name first.</p>}
            {wrongDays && <p className="mt-4 text-critical">Days must be a whole number from 1 to 3,650, or empty.</p>}
            {wrongPerson && !rightPerson && <p className="mt-4 text-critical">Confirm who these medicines are for first.</p>}
            {rows.length > 0 && <Button large className="mt-5" disabled={!chosen.length || untimed || unnamed || wrongDays || (wrongPerson && !rightPerson)} busy={confirm.isPending} onClick={() => confirm.mutate()}>Add {chosen.length} to the schedule</Button>}
          </>
        )}
      </Card>
      {scan.data && <div className="lg:col-span-2"><TelemetryBar telemetry={[scan.data.telemetry] satisfies Telemetry[]} label="Sarvam model used to read this prescription" /></div>}
    </div>
  );
}

const todayInIndia = () => new Date().toLocaleDateString("en-CA", { timeZone: INDIA });

function ReviewRow({ r, onChange }: { r: Row; onChange: (patch: Partial<Row>) => void }) {
  const frequency = frequencyNote(r);
  const unsure = r.confidence === null || r.confidence < 0.9;
  return (
    <li className={cx("rounded-xl border border-line p-4", r.include ? "bg-white" : "bg-paper")}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <label className="flex items-center gap-2.5 text-lg font-semibold"><input type="checkbox" className="size-5 accent-terracotta" checked={r.include} onChange={(e) => onChange({ include: e.target.checked })} />{r.name.trim() || r.readAs}</label>
        <span className={cx("rounded-full px-2.5 text-sm", unsure ? "bg-saffron text-ink" : "bg-forest-wash")}>{r.confidence === null ? "Check closely, not scored" : `${unsure ? "Check closely, " : ""}${percent(r.confidence)} sure`}</span>
        {r.purpose && <span className="ml-auto text-soft">{r.purpose}</span>}
      </div>
      {r.asWritten && <p className="mt-1 text-soft">On the paper: “{r.asWritten}”</p>}
      {frequency && <p className="mt-1 font-semibold">{frequency}</p>}
      {r.ended && <p className="mt-1 font-semibold">This course ended on {day(r.ended)}</p>}
      <p className="mt-1">{r.match && r.match.name !== r.readAs && r.name.trim() === r.readAs && `On the schedule as ${r.match.name}. `}{effect(r, todayInIndia())}</p>
      <fieldset disabled={!r.include} className="mt-3 flex flex-wrap items-end gap-3">
        <Label label="Name" className="min-w-48 flex-[2]"><input className="field" maxLength={80} value={r.name} onChange={(e) => onChange({ name: e.target.value })} /></Label>
        <Label label="Dose" className="min-w-36 flex-1"><input className="field" maxLength={80} value={r.dosage} onChange={(e) => onChange({ dosage: e.target.value })} /></Label>
        <Label label="Days" className="w-28"><input className="field" type="number" min={1} max={3650} step={1} placeholder="Ongoing" value={r.durationDays ?? ""} onChange={(e) => onChange({ durationDays: e.target.value === "" ? null : e.target.valueAsNumber })} /></Label>
        <SlotPicker value={r.slots} onChange={(slots) => onChange({ slots })} />
        <FoodPicker value={r.food} onChange={(food) => onChange({ food })} />
      </fieldset>
      <CriticalBox checked={r.critical} disabled={!r.include} onChange={(critical) => onChange({ critical })} />
    </li>
  );
}

function SlotPicker({ value, onChange }: { value: Slot[]; onChange: (slots: Slot[]) => void }) {
  return (
    <fieldset>
      <legend className="mb-1 font-semibold">When</legend>
      <div className="flex gap-1.5">
        {SLOTS.map((slot) => {
          const on = value.includes(slot);
          return (
            <label key={slot} className={cx("flex min-h-11 cursor-pointer items-center rounded-lg border px-3 focus-within:outline-3 focus-within:outline-saffron", on ? "border-forest bg-forest text-white" : "border-line bg-white")}>
              <input type="checkbox" className="sr-only" checked={on} onChange={() => onChange(SLOTS.filter((s) => (s === slot ? !on : value.includes(s))))} />{SLOT_LABEL[slot]}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
const FoodPicker = ({ value, onChange }: { value: FoodTiming; onChange: (food: FoodTiming) => void }) => (
  <Label label="With food" className="min-w-40">
    <select className="field" value={value} onChange={(e) => onChange(e.target.value as FoodTiming)}>
      <option value="after_food">After food</option><option value="before_food">Before food</option><option value="any">Any time</option>
    </select>
  </Label>
);
const CriticalBox = ({ checked, disabled = false, onChange }: { checked: boolean; disabled?: boolean; onChange: (on: boolean) => void }) => (
  <label className="mt-3 flex items-center gap-2.5"><input type="checkbox" className="size-5 accent-terracotta" disabled={disabled} checked={checked} onChange={(e) => onChange(e.target.checked)} />Important: alert me if this one is missed</label>
);

function Schedule({ parentId }: { parentId: string }) {
  const query = useMedicines(parentId);
  const [adding, setAdding] = useState(false);
  return (
    <section className="mt-10">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-3xl">Daily schedule</h2>
        {!adding && <Button kind="secondary" onClick={() => setAdding(true)}><Plus className="size-4" aria-hidden />Add by hand</Button>}
      </div>
      {adding && <AddForm parentId={parentId} onDone={() => setAdding(false)} />}
      <Loaded query={query}>
        {(list) => (list.length
          ? <Card className="!py-2"><ul className="divide-y divide-line">{list.map((m) => <ScheduleRow key={m.id} m={m} />)}</ul></Card>
          : <p className="text-soft">No medicines yet. Scan a prescription or add one by hand.</p>)}
      </Loaded>
    </section>
  );
}

function ScheduleRow({ m }: { m: Medicine }) {
  const [asking, setAsking] = useState(false);
  const remove = useMutation({ mutationFn: () => api.removeMedicine(m.id), onSuccess: refreshAll });
  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-1 py-3.5">
      <div className="min-w-0 flex-1 basis-56">
        <strong className="font-semibold">{m.name}</strong> <span className="text-soft">{m.dosage}</span>
        <p className="text-sm text-soft">{[m.purpose, m.critical && "important", m.source === "vision" && "from a scan", m.endDate && `until ${day(m.endDate)}`].filter(Boolean).join(", ")}</p>
      </div>
      <p className="max-sm:flex-1">{m.slots.map((s) => SLOT_LABEL[s]).join(", ")}{FOOD_LABEL[m.food] && <span className="text-soft">, {FOOD_LABEL[m.food]}</span>}</p>
      {asking
        ? <span className="flex gap-2"><Button busy={remove.isPending} onClick={() => remove.mutate()}>Remove</Button><Button kind="secondary" onClick={() => setAsking(false)}>Keep</Button></span>
        : <button type="button" aria-label={`Remove ${m.name}`} className="rounded-lg p-2 text-soft hover:text-critical" onClick={() => setAsking(true)}><Trash2 className="size-5" aria-hidden /></button>}
      {remove.error && <p role="alert" className="w-full text-critical">{remove.error.message}</p>}
    </li>
  );
}

function AddForm({ parentId, onDone }: { parentId: string; onDone: () => void }) {
  const [m, setM] = useState<MedicineInput>({ name: "", dosage: "", purpose: "", slots: ["morning"], food: "after_food", critical: false });
  const add = useMutation({ mutationFn: () => api.addMedicine(parentId, m), onSuccess: async () => { await refreshAll(); onDone(); } });
  const submit = (e: FormEvent) => { e.preventDefault(); add.mutate(); };
  return (
    <Card className="mb-4">
      <form onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-3">
          <Label label="Medicine"><input className="field" required maxLength={80} pattern=".*\S.*" title="This can't be left empty." autoFocus value={m.name} onChange={(e) => setM({ ...m, name: e.target.value })} /></Label>
          <Label label="Dose"><input className="field" placeholder="40 mg" maxLength={80} value={m.dosage} onChange={(e) => setM({ ...m, dosage: e.target.value })} /></Label>
          <Label label="What it is for"><input className="field" maxLength={120} value={m.purpose} onChange={(e) => setM({ ...m, purpose: e.target.value })} /></Label>
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-4"><SlotPicker value={m.slots} onChange={(slots) => setM({ ...m, slots })} /><FoodPicker value={m.food} onChange={(food) => setM({ ...m, food })} /></div>
        <CriticalBox checked={m.critical} onChange={(critical) => setM({ ...m, critical })} />
        {add.error && <div className="mt-4"><Notice>{add.error.message}</Notice></div>}
        <div className="mt-5 flex gap-2"><Button type="submit" busy={add.isPending} disabled={!m.slots.length}>Add medicine</Button><Button kind="secondary" onClick={onDone}>Cancel</Button></div>
      </form>
    </Card>
  );
}
