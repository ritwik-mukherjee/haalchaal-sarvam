import type { FoodTiming, Slot, Telemetry } from "@haalchaal/sarvam/types";
import type { Medicine, Parent } from "@haalchaal/server/types";
import { useMutation } from "@tanstack/react-query";
import { Camera, FileUp, LoaderCircle, Pencil, Plus, Trash2, ZoomIn, ZoomOut } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { api, type MedicineInput, refreshAll, useMedicines, useStatus } from "../api.ts";
import { SKIES } from "../components/HomeWindow.tsx";
import { useParent } from "../components/Shell.tsx";
import { TelemetryBar } from "../components/TelemetryBar.tsx";
import { Button, buttonClass, Card, Label, Loaded, Native, Notice, PageTitle } from "../components/ui.tsx";
import { cx, day, FOOD_LABEL, INDIA, percent, SLOT_LABEL } from "../lib/format.ts";
import { aliasList, effect, frequencyNote, MAX_FILE, type Row, toConfirm, toRows } from "../lib/scan.ts";
import { langOf } from "../lib/script.ts";
import { useFocusOnChange, useFocusOnMount } from "../lib/useFocus.ts";

const SAMPLES = [
  { id: "hypertension", title: "Blood pressure and diabetes" },
  { id: "eye-drops", title: "Eye drops after cataract surgery" },
  { id: "arthritis", title: "Arthritis care" },
];
const SLOTS: Slot[] = ["morning", "afternoon", "night"];
const SLOT_SKY = { morning: { sky: SKIES.dawn, x: 70, y: 66 }, afternoon: { sky: SKIES.day, x: 150, y: 34 }, night: { sky: SKIES.night, x: 226, y: 38 } } as const;

export function Medicines() {
  const { parent } = useParent();
  return (
    <>
      <PageTitle title={`${parent.calledAs}'s medicines`}>The companion asks about these on every check-in.</PageTitle>
      <PillBox parentId={parent.id} />
      <Scanner parent={parent} />
      <Schedule parent={parent} />
      <section className="mt-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 rounded-3xl bg-saffron-wash p-6 sm:px-8">
        <div><h2 className="text-2xl">Seeing the doctor?</h2><p className="text-soft">Two weeks of doses and concerns on one printed page.</p></div>
        <Link to="/doctor" className={buttonClass()}>Take this to the doctor</Link>
      </section>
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
  const [zoomed, setZoomed] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const scan = useMutation({ mutationFn: (input: Parameters<typeof api.scan>[1]) => api.scan(parentId, input) });
  const confirm = useMutation({
    mutationFn: () => api.confirmScan(scan.data!.id, toConfirm(rows)),
    onSuccess: async () => { await refreshAll(); top.current?.scrollIntoView({ block: "start" }); },
  });
  useEffect(() => () => { if (image?.url.startsWith("blob:")) URL.revokeObjectURL(image.url); }, [image]);

  const begin = (input: Parameters<typeof api.scan>[1], preview: NonNullable<typeof image>) => {
    setImage(preview); setRows([]); setRightPerson(false); setZoomed(false); confirm.reset();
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
  const another = () => { setImage(null); scan.reset(); };
  useEffect(() => { if (image) top.current?.scrollIntoView({ block: "start" }); }, [image]);
  const start = useFocusOnChange<HTMLHeadingElement>(image === null);
  const change = (key: number, patch: Partial<Row>) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const chosen = rows.filter((r) => r.include);
  const untimed = chosen.some((r) => !r.slots.length);
  const unnamed = chosen.some((r) => !r.name.trim());
  const wrongDays = chosen.some((r) => r.durationDays !== null && !(Number.isInteger(r.durationDays) && r.durationDays >= 1 && r.durationDays <= 3650));
  const wrongPerson = scan.data?.patientMismatch === true;

  if (!image) {
    return (
      <section>
        <h2 ref={start} tabIndex={-1} className="text-3xl">Scan a prescription</h2>
        <p className="mt-1 text-soft">Sarvam Vision reads it, and nothing is added until you have checked it. A medicine strip works too.</p>
        <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_1.4fr]">
          <div onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(e) => { e.preventDefault(); setDragging(false); upload(e.dataTransfer.files[0]); }}
            className={cx("flex flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed p-6 text-center transition-colors sm:min-h-64", dragging ? "border-terracotta bg-saffron-wash" : "border-edge bg-paper")}>
            <FilePick className={cx(buttonClass("primary"), "w-full sm:hidden")} accept="image/*" camera onFile={upload}><Camera className="size-5" aria-hidden />Take a photo</FilePick>
            <FilePick className={cx(buttonClass("secondary"), "max-sm:w-full")} accept="application/pdf,image/png,image/jpeg,image/tiff" onFile={upload}><FileUp className="size-5 text-terracotta" aria-hidden />Choose a photo or PDF</FilePick>
            <p className="text-soft max-sm:hidden">or drop one here</p>
            {status?.mode === "demo" && <p className="text-sm text-soft">Demo Mode reads the samples only. Your own files need a SARVAM_API_KEY.</p>}
            {tooLarge && <p role="alert" className="font-semibold text-critical">That file is too large. The limit is 15 MB.</p>}
          </div>
          <div>
            <h3 className="text-xl">Try a sample</h3>
            <ul className="mt-2 grid gap-2 sm:grid-cols-3 sm:gap-4">
              {SAMPLES.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => begin({ sampleId: s.id }, { url: `/api/samples/prescriptions/${s.id}`, name: s.title, plain: false })} className="group flex w-full items-center gap-3 text-left sm:block">
                    <span className="block h-16 w-20 shrink-0 overflow-hidden rounded-xl border border-line bg-white sm:h-44 sm:w-full"><img src={`/api/samples/prescriptions/${s.id}`} alt="" className="w-full origin-top transition-transform group-hover:scale-105" /></span>
                    <span className="font-semibold group-hover:text-terracotta sm:mt-2 sm:block">{s.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    );
  }

  const result = scan.data?.scan;
  return (
    <div ref={top} className="grid scroll-mt-4 items-start gap-5 xl:grid-cols-[1fr_1.1fr]">
      <div className="xl:sticky xl:top-4">
        {image.plain ? <p className="grid aspect-3/4 place-items-center rounded-xl border border-line bg-paper p-4 text-center break-all">{image.name}</p>
          : (
            <div className="max-h-[70dvh] overflow-auto rounded-xl border border-line bg-white xl:max-h-[calc(100dvh-7rem)]" tabIndex={0} role="group" aria-label="The prescription. Scroll to see all of it.">
              <img src={image.url} alt={`Prescription: ${image.name}`} onError={() => setImage({ ...image, plain: true })} className={cx("max-w-none", zoomed ? "w-[190%]" : "w-full")} />
            </div>
          )}
        <div className="mt-1 flex flex-wrap gap-x-5">
          {!image.plain && <Button kind="quiet" onClick={() => setZoomed(!zoomed)}>{zoomed ? <><ZoomOut className="size-5" aria-hidden />Smaller</> : <><ZoomIn className="size-5" aria-hidden />Larger</>}</Button>}
          <Button kind="quiet" onClick={another}>Scan a different one</Button>
        </div>
      </div>
      <Card className="min-w-0">
        {scan.isPending && <p role="status" className="flex items-center gap-3 py-10 text-lg"><LoaderCircle className="size-6 animate-spin text-terracotta" aria-hidden />Sarvam Vision is reading the prescription. This can take up to a minute.</p>}
        {scan.error && <Notice>{scan.error.message}</Notice>}
        {result && confirm.isSuccess && (
          <div role="status">
            <Arrived className="text-3xl">Schedule updated</Arrived>
            {confirm.data.added.length > 0 && <p className="mt-3"><strong className="font-semibold">Added:</strong> {confirm.data.added.map((m) => m.name).join(", ")}</p>}
            {confirm.data.updated.length > 0 && <p className="mt-1"><strong className="font-semibold">Already there, now updated:</strong> {confirm.data.updated.map((m) => m.name).join(", ")}</p>}
            <p className="mt-3 text-soft">The companion will ask about them from the next call.</p>
            <Button className="mt-5" onClick={another}>Scan another</Button>
          </div>
        )}
        {result && !confirm.isSuccess && (
          <>
            <Arrived className="text-2xl">Check what was read</Arrived>
            <p className="text-soft">{[result.doctor, result.date && /^\d{4}-\d\d-\d\d$/.test(result.date) ? day(result.date, { day: "numeric", month: "long", year: "numeric" }) : result.date].filter(Boolean).join(", ")}</p>
            <p className="mt-2">Compare every line with the paper before adding it.</p>
            {wrongPerson && (
              <div className="mt-4 space-y-3 rounded-xl bg-critical-wash p-4">
                <p role="alert" className="font-semibold text-critical">This prescription is for {result.patient}, not {parent.name}.</p>
                <label className="flex min-h-11 items-center gap-2.5"><input type="checkbox" className="size-5 shrink-0 accent-terracotta" checked={rightPerson} onChange={(e) => setRightPerson(e.target.checked)} />These medicines are for {parent.calledAs}</label>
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
      {scan.data && <div className="min-w-0 xl:col-span-2"><TelemetryBar telemetry={[scan.data.telemetry] satisfies Telemetry[]} label="Sarvam model used to read this prescription" /></div>}
    </div>
  );
}

/** The heading of a view that has just replaced another. It takes the focus. */
function Arrived({ className, children }: { className: string; children: string }) {
  const ref = useFocusOnMount<HTMLHeadingElement>();
  return <h2 ref={ref} tabIndex={-1} className={className}>{children}</h2>;
}

function FilePick({ className, accept, camera = false, onFile, children }: { className: string; accept: string; camera?: boolean; onFile: (file: File | undefined) => void; children: React.ReactNode }) {
  return (
    <label className={cx(className, "drop cursor-pointer")}>
      {children}
      <input type="file" className="sr-only" accept={accept} {...(camera ? { capture: "environment" as const } : {})} onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
    </label>
  );
}

const todayInIndia = () => new Date().toLocaleDateString("en-CA", { timeZone: INDIA });

function ReviewRow({ r, onChange }: { r: Row; onChange: (patch: Partial<Row>) => void }) {
  const frequency = frequencyNote(r);
  const unsure = r.confidence === null || r.confidence < 0.9;
  return (
    <li aria-label={r.name.trim() || r.readAs} className={cx("rounded-xl border border-line p-4", r.include ? "bg-white" : "bg-paper")}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <label className="flex min-h-11 items-center gap-2.5 text-lg font-semibold"><input type="checkbox" className="size-5 accent-terracotta" checked={r.include} onChange={(e) => onChange({ include: e.target.checked })} />{r.name.trim() || r.readAs}</label>
        <span className={cx("rounded-full px-2.5 text-sm", unsure ? "bg-saffron text-ink" : "bg-forest-wash")}>{r.confidence === null ? "Check closely, not scored" : `${unsure ? "Check closely, " : ""}${percent(r.confidence)} sure`}</span>
        {r.purpose && <span className="ml-auto text-soft">{r.purpose}</span>}
      </div>
      {r.asWritten && <p className="mt-1 text-soft">On the paper: “{r.asWritten}”</p>}
      {frequency && <p className="mt-1 font-semibold">{frequency}</p>}
      {r.ended && <p className="mt-1 font-semibold">This course ended on {day(r.ended)}</p>}
      <p className="mt-1">{r.match && r.match.name !== r.readAs && r.name.trim() === r.readAs && `On the schedule as ${r.match.name}. `}{effect(r, todayInIndia())}</p>
      <fieldset disabled={!r.include} className="mt-3 flex flex-wrap items-end gap-3">
        <Label label="Name" className="min-w-36 flex-[2]"><input className="field" maxLength={80} value={r.name} onChange={(e) => onChange({ name: e.target.value })} /></Label>
        <Label label="Dose" className="min-w-24 flex-1"><input className="field" maxLength={80} value={r.dosage} onChange={(e) => onChange({ dosage: e.target.value })} /></Label>
        <Label label="Days" className="w-24"><input className="field" type="number" min={1} max={3650} step={1} placeholder="Ongoing" value={r.durationDays ?? ""} onChange={(e) => onChange({ durationDays: e.target.value === "" ? null : e.target.valueAsNumber })} /></Label>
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
        {SLOTS.map((slot) => (
          <label key={slot} className="chip">
            <input type="checkbox" className="sr-only" checked={value.includes(slot)} onChange={(e) => onChange(SLOTS.filter((s) => (s === slot ? e.target.checked : value.includes(s))))} />{SLOT_LABEL[slot]}
          </label>
        ))}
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
  <label className="mt-3 flex min-h-11 items-center gap-2.5"><input type="checkbox" className="size-5 accent-terracotta" disabled={disabled} checked={checked} onChange={(e) => onChange(e.target.checked)} />Important: alert me if this one is missed</label>
);

/** The day as a pill box: three compartments, and what goes in each. */
function PillBox({ parentId }: { parentId: string }) {
  const list = useMedicines(parentId).data;
  if (!list?.length) return null;
  return (
    <section aria-label="The day's doses" className="mb-12 grid gap-3 rounded-[2rem] bg-terracotta-dark p-3 shadow-[0_22px_40px_-28px_rgb(31_47_41/0.7)] sm:grid-cols-3">
      {SLOTS.map((slot) => {
        const doses = list.filter((m) => m.slots.includes(slot));
        return (
          <div key={slot} className="overflow-hidden rounded-[1.4rem] bg-paper">
            <SlotSky slot={slot} />
            <div className="px-5 pt-3 pb-5">
              <h2 className="text-3xl">{SLOT_LABEL[slot]}</h2>
              {doses.length ? (
                <ul className="mt-3 space-y-3">
                  {doses.map((m) => (
                    <li key={m.id} className="flex gap-3"><Pill /><span className="min-w-0"><strong className="font-semibold">{m.name}</strong> <span className="inline-block text-soft">{m.dosage}</span>{FOOD_LABEL[m.food] && <span className="block text-sm text-soft">{FOOD_LABEL[m.food]}</span>}{m.critical && <span className="block">{IMPORTANT}</span>}</span></li>
                  ))}
                </ul>
              ) : <p className="mt-2 text-soft">Nothing to take</p>}
            </div>
          </div>
        );
      })}
    </section>
  );
}
/** The lid of one compartment: the sky at that time of day. */
function SlotSky({ slot }: { slot: Slot }) {
  const { sky, x, y } = SLOT_SKY[slot];
  return (
    <svg viewBox="0 0 300 100" preserveAspectRatio="xMidYMax slice" className="block h-24 w-full" aria-hidden="true">
      <defs><linearGradient id={`sky-${slot}`} x1="0" x2="0" y1="0" y2="1"><stop stopColor={sky.top} /><stop offset="1" stopColor={sky.low} /></linearGradient></defs>
      <rect width={300} height={100} fill={`url(#sky-${slot})`} />
      {slot === "night" && [[40, 24], [84, 50], [122, 18], [168, 42], [270, 20], [192, 16]].map(([cx, cy]) => <circle key={cx} cx={cx} cy={cy} r={1.6} fill="#fffaf0" />)}
      <circle cx={x} cy={y} r={slot === "night" ? 14 : 19} fill={slot === "night" ? "#f5ecd6" : "#ffd98a"} />
      <path d="M0 78Q60 44 128 70T300 58V100H0Z" fill={sky.far} /><path d="M0 100V88H40V76H76V88H104Q118 66 132 88H176V80H220V90H300V100Z" fill={sky.land} />
    </svg>
  );
}
/** Every medicine gets the same mark, so nobody takes it for what the real tablet looks like. */
const Pill = () => <svg viewBox="0 0 34 18" className="mt-1 h-4.5 w-8.5 shrink-0" aria-hidden="true"><rect x={1} y={1} width={32} height={16} rx={8} fill="#fffaf0" stroke="#877657" strokeWidth={1.5} /><path d="M17 1H9A8 8 0 0 0 9 17H17Z" fill="#e3a13a" stroke="#877657" strokeWidth={1.5} /></svg>;
const IMPORTANT = <span className="inline-block rounded-full bg-critical-wash px-2 text-sm font-semibold text-critical">Important</span>;
const Important = () => <span className="ml-2">{IMPORTANT}</span>;

function Schedule({ parent }: { parent: Parent }) {
  const query = useMedicines(parent.id);
  const [open, setOpen] = useState<"add" | string | null>(null);
  const [said, setSaid] = useState("");
  const heading = useFocusOnChange<HTMLHeadingElement>(said);
  const finish = (what: string) => { setOpen(null); setSaid(what); };
  return (
    <section className="mt-12">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 ref={heading} tabIndex={-1} className="text-3xl">Every medicine</h2>
        {open !== "add" && <Button kind="secondary" onClick={() => setOpen("add")}><Plus className="size-4" aria-hidden />Add by hand</Button>}
      </div>
      <p role="status" className={said ? "mb-3 text-soft" : "sr-only"}>{said}</p>
      {open === "add" && (
        <Card className="mb-4">
          <MedicineForm parent={parent} start={NEW} action="Add medicine" save={(m) => api.addMedicine(parent.id, m)} onSaved={(m) => finish(`${m.name} is on the schedule.`)} onCancel={() => setOpen(null)} />
        </Card>
      )}
      <Loaded query={query}>
        {(list) => (list.length
          ? <ul className="divide-y divide-line rounded-3xl border border-line bg-paper px-5 sm:px-7">{list.map((m) => (
            <ScheduleRow key={m.id} m={m} parent={parent} editing={open === m.id} onEdit={(on) => setOpen(on ? m.id : null)} onDone={finish} />
          ))}</ul>
          : <p className="text-soft">No medicines yet. Scan a prescription or add one by hand.</p>)}
      </Loaded>
    </section>
  );
}

function ScheduleRow({ m, parent, editing, onEdit, onDone }: { m: Medicine; parent: Parent; editing: boolean; onEdit: (on: boolean) => void; onDone: (said: string) => void }) {
  const [asking, setAsking] = useState(false);
  const remove = useMutation({ mutationFn: () => api.removeMedicine(m.id), onSuccess: async () => { await refreshAll(); onDone(`${m.name} is off the schedule.`); } });
  const edit = useFocusOnChange<HTMLButtonElement>(editing || asking);
  if (editing) {
    return (
      <li className="py-4">
        <Card>
          <h3 className="mb-4 text-xl">Edit {m.name}</h3>
          <MedicineForm parent={parent} start={m} action="Save medicine" save={(next) => api.editMedicine(m.id, next)} onSaved={(next) => onDone(`${next.name} is saved.`)} onCancel={() => onEdit(false)} />
        </Card>
      </li>
    );
  }
  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-1 py-4">
      <div className="min-w-0 flex-1 basis-56 max-sm:basis-full">
        <strong className="font-display text-xl font-normal">{m.name}</strong> <span className="inline-block text-soft">{m.dosage}</span>{m.critical && <Important />}
        <p className="text-soft">{[m.purpose, m.source === "vision" && "from a scan", m.endDate && `until ${day(m.endDate)}`].filter(Boolean).join(", ")}</p>
        {m.aliases.length > 0 && <p className="text-sm text-soft">Also called {m.aliases.map((a, i) => <span key={a}>{i > 0 && ", "}<Native lang={langOf(a, parent.language)}>{a}</Native></span>)}</p>}
      </div>
      <p className="max-sm:flex-1">{m.slots.map((s) => SLOT_LABEL[s]).join(", ")}{FOOD_LABEL[m.food] && <span className="text-soft">, {FOOD_LABEL[m.food]}</span>}</p>
      {asking
        ? <span className="flex gap-2"><Button autoFocus kind="secondary" onClick={() => setAsking(false)}>Keep</Button><Button kind="danger" busy={remove.isPending} onClick={() => remove.mutate()}>Remove</Button></span>
        : (
          <span className="flex gap-1">
            <button ref={edit} type="button" aria-label={`Edit ${m.name}`} className="grid size-11 place-items-center rounded-lg text-soft hover:text-terracotta" onClick={() => onEdit(true)}><Pencil className="size-5" aria-hidden /></button>
            <button type="button" aria-label={`Remove ${m.name}`} className="grid size-11 place-items-center rounded-lg text-soft hover:text-critical" onClick={() => setAsking(true)}><Trash2 className="size-5" aria-hidden /></button>
          </span>
        )}
      {remove.error && <p role="alert" className="w-full text-critical">{remove.error.message}</p>}
    </li>
  );
}

const NEW: MedicineInput = { name: "", dosage: "", purpose: "", slots: ["morning"], food: "after_food", critical: false };

function MedicineForm({ parent, start, action, save, onSaved, onCancel }: { parent: Parent; start: MedicineInput; action: string; save: (m: MedicineInput) => Promise<Medicine>; onSaved: (m: Medicine) => void; onCancel: () => void }) {
  const [m, setM] = useState<MedicineInput>(() => ({ name: start.name, dosage: start.dosage, purpose: start.purpose, slots: start.slots, food: start.food, critical: start.critical }));
  const [names, setNames] = useState((start.aliases ?? []).join(", "));
  const saving = useMutation({ mutationFn: () => save({ ...m, aliases: aliasList(names) }), onSuccess: async (saved) => { await refreshAll(); onSaved(saved); } });
  const change = (patch: Partial<MedicineInput>) => { saving.reset(); setM((old) => ({ ...old, ...patch })); };
  return (
    <form onSubmit={(e: FormEvent) => { e.preventDefault(); if (m.slots.length) saving.mutate(); }}>
      <div className="grid gap-4 sm:grid-cols-3">
        <Label label="Medicine"><input className="field" required maxLength={80} pattern=".*\S.*" title="This can't be left empty." autoFocus value={m.name} onChange={(e) => change({ name: e.target.value })} /></Label>
        <Label label="Dose"><input className="field" placeholder="40 mg" maxLength={80} value={m.dosage} onChange={(e) => change({ dosage: e.target.value })} /></Label>
        <Label label="What it is for"><input className="field" maxLength={120} value={m.purpose} onChange={(e) => change({ purpose: e.target.value })} /></Label>
        <Label label="Also called" hint={`Brand names, and what ${parent.calledAs} calls it. Put a comma between names. The companion listens for all of them.`} className="sm:col-span-3"><input className="field" maxLength={400} value={names} onChange={(e) => { saving.reset(); setNames(e.target.value); }} /></Label>
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-4"><SlotPicker value={m.slots} onChange={(slots) => change({ slots })} /><FoodPicker value={m.food} onChange={(food) => change({ food })} /></div>
      {!m.slots.length && <p role="alert" className="mt-3 text-critical">Choose a time of day first.</p>}
      <CriticalBox checked={m.critical} onChange={(critical) => change({ critical })} />
      {saving.error && <div className="mt-4"><Notice>{saving.error.message}</Notice></div>}
      <div className="mt-4 flex flex-wrap gap-2"><Button type="submit" busy={saving.isPending} disabled={!m.slots.length}>{action}</Button><Button kind="secondary" onClick={onCancel}>Cancel</Button></div>
    </form>
  );
}
