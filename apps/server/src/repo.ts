import { randomUUID } from "node:crypto";
import type { CallExtraction, PrescriptionScan, Slot, Telemetry, Triage } from "@haalchaal/sarvam";
import { type Db, transaction } from "./db.ts";
import { HttpError } from "./http-error.ts";
import { type AlertDraft, SEVERITY_ORDER } from "./policy.ts";
import { dateRange } from "./time.ts";
import type { CallRecord, Contact, DoseItem, MealItem, Medicine, Memory, Parent, StoredAlert, TrendDay, Turn } from "./types.ts";

type Row = Record<string, any>;
const parse = <T>(json: string | null): T | null => (json === null ? null : (JSON.parse(json) as T));

export interface CallRow { id: string; parentId: string; date: string; language: Parent["language"]; scenarioId: string | null; status: "active" | "completed"; startedAt: string }

/** Every SQL statement in the app lives here. */
export class Repo {
  constructor(readonly db: Db) {}

  private all = (sql: string, ...args: (string | number | null)[]) => this.db.prepare(sql).all(...args) as Row[];
  private one = (sql: string, ...args: (string | number | null)[]) => this.db.prepare(sql).get(...args) as Row | undefined;
  private run = (sql: string, ...args: (string | number | null)[]) => this.db.prepare(sql).run(...args);
  atomically = <T>(work: () => T): T => transaction(this.db, work);

  // Parents

  private toParent = (r: Row): Parent => ({
    id: r.id, name: r.name, calledAs: r.called_as, relation: r.relation, age: r.age, city: r.city,
    childName: r.child_name, childCity: r.child_city, childTimezone: r.child_timezone, language: r.language, voice: r.voice,
    callTime: r.call_time, conditions: r.conditions, about: r.about,
    contacts: this.all("SELECT id,name,relation,phone FROM contacts WHERE parent_id=? ORDER BY rowid", r.id) as Contact[],
  });
  parents = (): Parent[] => this.all("SELECT * FROM parents ORDER BY rowid").map(this.toParent);
  parent(id: string): Parent {
    const row = this.one("SELECT * FROM parents WHERE id=?", id);
    if (!row) throw new HttpError(404, "That parent does not exist.");
    return this.toParent(row);
  }
  saveParent(p: Omit<Parent, "contacts"> & { contacts: Omit<Contact, "id">[] }): Parent {
    this.atomically(() => {
      this.run(`UPDATE parents SET name=?,called_as=?,relation=?,age=?,city=?,child_name=?,child_city=?,child_timezone=?,language=?,voice=?,call_time=?,conditions=?,about=? WHERE id=?`,
        p.name, p.calledAs, p.relation, p.age, p.city, p.childName, p.childCity, p.childTimezone, p.language, p.voice, p.callTime, p.conditions, p.about, p.id);
      this.run("DELETE FROM contacts WHERE parent_id=?", p.id);
      for (const c of p.contacts) this.run("INSERT INTO contacts (id,parent_id,name,relation,phone) VALUES (?,?,?,?,?)", randomUUID(), p.id, c.name, c.relation, c.phone);
    });
    return this.parent(p.id);
  }

  // Medicines and doses

  private toMedicine = (r: Row): Medicine => ({
    id: r.id, parentId: r.parent_id, name: r.name, dosage: r.dosage, purpose: r.purpose, slots: JSON.parse(r.slots), food: r.food, aliases: JSON.parse(r.aliases),
    critical: r.critical === 1, source: r.source, startDate: r.start_date, endDate: r.end_date,
  });
  /** Medicines on the schedule for one day. */
  medicines = (parentId: string, date: string): Medicine[] =>
    this.all("SELECT * FROM medicines WHERE parent_id=? AND active=1 AND start_date<=? AND (end_date IS NULL OR end_date>=?) ORDER BY rowid", parentId, date, date).map(this.toMedicine);
  /** One medicine that is still on the schedule. */
  medicine(id: string): Medicine {
    const r = this.one("SELECT * FROM medicines WHERE id=? AND active=1", id);
    if (!r) throw new HttpError(404, "That medicine does not exist.");
    return this.toMedicine(r);
  }
  addMedicine(m: Omit<Medicine, "id">): Medicine {
    const id = randomUUID();
    this.run("INSERT INTO medicines (id,parent_id,name,dosage,purpose,aliases,slots,food,critical,source,start_date,end_date) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
      id, m.parentId, m.name, m.dosage, m.purpose, JSON.stringify(m.aliases), JSON.stringify(m.slots), m.food, m.critical ? 1 : 0, m.source, m.startDate, m.endDate);
    return { ...m, id };
  }
  updateMedicine(m: Medicine): Medicine {
    this.run("UPDATE medicines SET name=?,dosage=?,purpose=?,aliases=?,slots=?,food=?,critical=?,source=?,end_date=? WHERE id=?",
      m.name, m.dosage, m.purpose, JSON.stringify(m.aliases), JSON.stringify(m.slots), m.food, m.critical ? 1 : 0, m.source, m.endDate, m.id);
    return m;
  }
  /** Keeps the row, because past doses still refer to it. */
  removeMedicine(id: string) {
    if (this.run("UPDATE medicines SET active=0 WHERE id=? AND active=1", id).changes === 0) throw new HttpError(404, "That medicine does not exist.");
  }
  doses(parentId: string, date: string): DoseItem[] {
    const status = new Map(this.all("SELECT medicine_id,slot,status FROM doses WHERE parent_id=? AND date=?", parentId, date).map((r) => [`${r.medicine_id}/${r.slot}`, r.status]));
    const order = { morning: 0, afternoon: 1, night: 2 };
    return this.medicines(parentId, date)
      .flatMap((m) => m.slots.map((slot): DoseItem => ({
        medicineId: m.id, name: m.name, dosage: m.dosage, purpose: m.purpose, slot, food: m.food, critical: m.critical, status: status.get(`${m.id}/${slot}`) ?? "pending",
      })))
      .sort((a, b) => order[a.slot] - order[b.slot]);
  }
  /** Slots of one medicine that some other call has already recorded for that day. */
  reportedSlots = (medicineId: string, date: string, exceptCallId: string): Slot[] =>
    this.all("SELECT slot FROM doses WHERE medicine_id=? AND date=? AND (call_id IS NULL OR call_id<>?)", medicineId, date, exceptCallId).map((r) => r.slot as Slot);
  /** A miss reported on one call stays a miss: a later call saying "I took it" may mean a late dose, or another tablet. */
  recordDose(d: { parentId: string; medicineId: string; date: string; slot: string; status: "taken" | "missed"; callId: string }) {
    this.run(`INSERT INTO doses (parent_id,medicine_id,date,slot,status,call_id) VALUES (?,?,?,?,?,?)
      ON CONFLICT (medicine_id,date,slot) DO UPDATE SET status=excluded.status, call_id=excluded.call_id
      WHERE NOT (doses.status='missed' AND excluded.status='taken' AND doses.call_id IS NOT excluded.call_id)`, d.parentId, d.medicineId, d.date, d.slot, d.status, d.callId);
  }

  // Meals

  meals(parentId: string, date: string): MealItem[] {
    return this.all(`SELECT meal,eaten,detail FROM meals WHERE parent_id=? AND date=?
      ORDER BY CASE meal WHEN 'breakfast' THEN 0 WHEN 'lunch' THEN 1 WHEN 'snack' THEN 2 ELSE 3 END`, parentId, date)
      .map((r) => ({ meal: r.meal, eaten: r.eaten === 1, detail: r.detail }));
  }
  recordMeal(m: MealItem & { parentId: string; date: string; callId: string }) {
    this.run(`INSERT INTO meals (parent_id,date,meal,eaten,detail,call_id) VALUES (?,?,?,?,?,?)
      ON CONFLICT (parent_id,date,meal) DO UPDATE SET eaten=excluded.eaten, detail=excluded.detail, call_id=excluded.call_id`, m.parentId, m.date, m.meal, m.eaten ? 1 : 0, m.detail, m.callId);
  }

  // Calls and turns

  private toRecord = (r: Row): CallRecord => ({
    id: r.id, parentId: r.parent_id, date: r.date, language: r.language, scenarioId: r.scenario_id, simulated: r.simulated === 1,
    startedAt: r.started_at, endedAt: r.ended_at, extraction: JSON.parse(r.extraction), highlights: parse(r.highlights) ?? [], triage: parse<Triage>(r.triage),
  });
  createCall(c: Omit<CallRow, "id" | "status"> & { simulated: boolean }): string {
    const id = randomUUID();
    this.run("INSERT INTO calls (id,parent_id,date,language,scenario_id,status,simulated,started_at) VALUES (?,?,?,?,?,'active',?,?)", id, c.parentId, c.date, c.language, c.scenarioId, c.simulated ? 1 : 0, c.startedAt);
    return id;
  }
  call(id: string): CallRow {
    const r = this.one("SELECT * FROM calls WHERE id=?", id);
    if (!r) throw new HttpError(404, "That call does not exist.");
    return { id: r.id, parentId: r.parent_id, date: r.date, language: r.language, scenarioId: r.scenario_id, status: r.status, startedAt: r.started_at };
  }
  record(id: string): CallRecord {
    const r = this.one("SELECT * FROM calls WHERE id=? AND status='completed'", id);
    if (!r) throw new HttpError(404, "That call does not exist.");
    return this.toRecord(r);
  }
  /** The newest finished calls, newest first. */
  recentCalls = (parentId: string, count: number): CallRecord[] =>
    this.all("SELECT * FROM calls WHERE parent_id=? AND status='completed' ORDER BY date DESC, ended_at DESC, rowid DESC LIMIT ?", parentId, count).map(this.toRecord);
  latestCall(parentId: string): CallRecord | null {
    const r = this.one("SELECT * FROM calls WHERE parent_id=? AND status='completed' ORDER BY date DESC, ended_at DESC, rowid DESC LIMIT 1", parentId);
    return r ? this.toRecord(r) : null;
  }
  completeCall(id: string, c: { endedAt: string; extraction: CallExtraction; highlights: CallRecord["highlights"]; triage: Triage | null }) {
    this.run("UPDATE calls SET status='completed',ended_at=?,extraction=?,highlights=?,triage=? WHERE id=?",
      c.endedAt, JSON.stringify(c.extraction), JSON.stringify(c.highlights), c.triage ? JSON.stringify(c.triage) : null, id);
  }
  deleteCall = (id: string) => void this.run("DELETE FROM calls WHERE id=?", id);
  /** Active calls with nothing said since `before`. */
  staleCalls = (before: string, parentId: string | null = null): string[] =>
    this.all(`SELECT c.id FROM calls c WHERE c.status='active' AND (?2 IS NULL OR c.parent_id=?2)
      AND coalesce((SELECT max(t.created_at) FROM turns t WHERE t.call_id=c.id), c.started_at) < ?1 ORDER BY c.rowid`, before, parentId).map((r) => r.id);
  addTurn(callId: string, t: Omit<Turn, "id">): Turn {
    const { lastInsertRowid } = this.run("INSERT INTO turns (call_id,role,text,english,triage,telemetry,created_at) VALUES (?,?,?,?,?,?,?)",
      callId, t.role, t.text, t.english, t.triage ? JSON.stringify(t.triage) : null, JSON.stringify(t.telemetry), t.createdAt);
    return { ...t, id: Number(lastInsertRowid) };
  }
  setTurnEnglish = (id: number, english: string | null) => void this.run("UPDATE turns SET english=? WHERE id=?", english, id);
  turns = (callId: string): Turn[] =>
    this.all("SELECT * FROM turns WHERE call_id=? ORDER BY id", callId).map((r) => ({
      id: r.id, role: r.role, text: r.text, english: r.english, triage: parse<Triage>(r.triage), telemetry: parse<Telemetry[]>(r.telemetry) ?? [], createdAt: r.created_at,
    }));

  // Trends

  trends(parentId: string, end: string, days: number): TrendDay[] {
    const range = dateRange(end, days);
    const from = range[0]!;
    const doses = new Map(this.all("SELECT date, sum(status='taken') taken, sum(status='missed') missed FROM doses WHERE parent_id=? AND date BETWEEN ? AND ? GROUP BY date", parentId, from, end).map((r) => [r.date, r]));
    // Later calls overwrite earlier ones, so the last score of each day wins. The words come from the last call,
    // except the mood label, which stays with the call that gave the mood.
    const said = new Map<string, Pick<TrendDay, "mood" | "memory" | "label" | "callId" | "summary" | "quote">>();
    for (const r of this.all("SELECT id,date,extraction,highlights FROM calls WHERE parent_id=? AND status='completed' AND date BETWEEN ? AND ? ORDER BY ended_at, rowid", parentId, from, end)) {
      const e = JSON.parse(r.extraction) as CallExtraction;
      const earlier = said.get(r.date);
      said.set(r.date, {
        mood: e.moodScore ?? earlier?.mood ?? null, memory: e.memoryScore ?? earlier?.memory ?? null,
        label: (e.moodScore === null ? earlier?.label : e.moodLabel) || null,
        callId: r.id, summary: e.summary || null, quote: parse<CallRecord["highlights"]>(r.highlights)?.[0] ?? null,
      });
    }
    return range.map((date) => {
      const { taken = 0, missed = 0 } = doses.get(date) ?? {};
      return {
        date, taken, missed, adherence: taken + missed ? Math.round((100 * taken) / (taken + missed)) : null,
        // A medicine removed or moved since then still has its old doses, so never fewer than were reported.
        scheduled: Math.max(this.doses(parentId, date).length, taken + missed),
        meals: this.meals(parentId, date),
        ...(said.get(date) ?? { mood: null, memory: null, label: null, callId: null, summary: null, quote: null }),
      };
    });
  }

  /** One day's latest score of each kind, each with the words from the same call. */
  dayScores(parentId: string, date: string): { mood: { score: number; label: string } | null; memory: { score: number; cues: string[] } | null } {
    let mood: { score: number; label: string } | null = null;
    let memory: { score: number; cues: string[] } | null = null;
    for (const r of this.all("SELECT extraction FROM calls WHERE parent_id=? AND status='completed' AND date=? ORDER BY ended_at, rowid", parentId, date)) {
      const e = JSON.parse(r.extraction) as CallExtraction;
      if (e.moodScore !== null) mood = { score: e.moodScore, label: e.moodLabel };
      if (e.memoryScore !== null) memory = { score: e.memoryScore, cues: e.memoryCues };
    }
    return { mood, memory };
  }

  // Alerts

  private toAlert = (r: Row): StoredAlert => ({
    id: r.id, parentId: r.parent_id, callId: r.call_id, kind: r.kind, severity: r.severity, title: r.title, detail: r.detail, probability: r.probability,
    excerpt: r.excerpt, excerptEnglish: r.excerpt_english, createdAt: r.created_at, resolution: r.resolution, resolvedAt: r.resolved_at,
  });
  alerts = (parentId: string): StoredAlert[] => this.all("SELECT * FROM alerts WHERE parent_id=? ORDER BY created_at DESC, rowid DESC", parentId).map(this.toAlert);
  callAlerts = (callId: string): StoredAlert[] =>
    this.all("SELECT * FROM alerts WHERE call_id=?", callId).map(this.toAlert).sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
  /** Open alerts, one per kind: the strongest stands for the rest, so three rehearsals do not show three copies. */
  openAlerts(parentId: string): StoredAlert[] {
    const strongest = new Map<string, StoredAlert>();
    for (const alert of this.alerts(parentId).filter((a) => !a.resolution)) { // newest first
      const kept = strongest.get(alert.kind);
      const stronger = kept && (SEVERITY_ORDER[alert.severity] - SEVERITY_ORDER[kept.severity] || (kept.probability ?? 0) - (alert.probability ?? 0)) < 0;
      strongest.set(alert.kind, { ...(kept && !stronger ? kept : alert), count: (kept?.count ?? 0) + 1 });
    }
    return [...strongest.values()].sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
  }
  /**
   * One alert per kind per call. It is replaced only by a stronger signal, so the excerpt stays with the worst moment.
   * `reopen`: whether a stronger signal may reopen an alert the family already dealt with. True for something newly
   * said; at the end-of-call review, only when the severity rises, because no new words were spoken.
   * Returns the alert if it is new or stronger and still open, so an open dashboard can be told. Otherwise null.
   */
  raiseAlert(call: CallRow, draft: AlertDraft, excerpt: { text: string; english: string | null }, at: string, reopen: "always" | "if-more-severe" = "always"): StoredAlert | null {
    const existing = this.one("SELECT * FROM alerts WHERE call_id=? AND kind=?", call.id, draft.kind);
    const id: string = existing?.id ?? randomUUID();
    if (!existing) {
      this.run("INSERT INTO alerts (id,parent_id,call_id,kind,severity,title,detail,probability,excerpt,excerpt_english,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
        id, call.parentId, call.id, draft.kind, draft.severity, draft.title, draft.detail, draft.probability, excerpt.text, excerpt.english, at);
      return this.alert(id);
    }
    const rank = SEVERITY_ORDER[draft.severity] - SEVERITY_ORDER[existing.severity as StoredAlert["severity"]];
    if (rank > 0 || (rank === 0 && (draft.probability ?? 0) <= (existing.probability ?? 0))) return null;
    if (reopen === "always" || rank < 0) {
      // A stronger signal reopens an alert that was already dealt with.
      this.run("UPDATE alerts SET severity=?,title=?,detail=?,probability=?,excerpt=?,excerpt_english=?,created_at=?,resolution=NULL,resolved_at=NULL WHERE id=?",
        draft.severity, draft.title, draft.detail, draft.probability, excerpt.text, excerpt.english, at, existing.id);
    } else {
      this.run("UPDATE alerts SET probability=?,excerpt=?,excerpt_english=? WHERE id=?", draft.probability, excerpt.text, excerpt.english, existing.id);
    }
    const alert = this.alert(id);
    return alert.resolution ? null : alert;
  }
  private alert = (id: string): StoredAlert => this.toAlert(this.one("SELECT * FROM alerts WHERE id=?", id)!);
  setExcerptEnglish = (callId: string, excerpt: string, english: string) =>
    void this.run("UPDATE alerts SET excerpt_english=? WHERE call_id=? AND excerpt=?", english, callId, excerpt);
  /** Resolves this alert and every other open alert of its kind for the same parent. Never overwrites an earlier answer. */
  resolveAlert(id: string, resolution: "reviewed" | "called", at: string): StoredAlert {
    const clicked = this.one("SELECT parent_id,kind FROM alerts WHERE id=?", id);
    if (!clicked) throw new HttpError(404, "That alert does not exist.");
    this.run("UPDATE alerts SET resolution=?,resolved_at=? WHERE parent_id=? AND kind=? AND resolution IS NULL", resolution, at, clicked.parent_id, clicked.kind);
    return this.alert(id);
  }

  // Memories

  private toMemory = (r: Row): Memory => ({
    id: r.id, callId: r.call_id, title: r.title, theme: r.theme, era: r.era, language: r.language, original: r.original, translations: JSON.parse(r.translations), createdAt: r.created_at,
  });
  memories = (parentId: string): Memory[] => this.all("SELECT * FROM memories WHERE parent_id=? ORDER BY created_at DESC, rowid DESC", parentId).map(this.toMemory);
  memory(id: string): Memory & { parentId: string } {
    const r = this.one("SELECT * FROM memories WHERE id=?", id);
    if (!r) throw new HttpError(404, "That memory does not exist.");
    return { ...this.toMemory(r), parentId: r.parent_id };
  }
  memoryOfCall(callId: string): Memory | null {
    const r = this.one("SELECT * FROM memories WHERE call_id=? ORDER BY rowid LIMIT 1", callId);
    return r ? this.toMemory(r) : null;
  }
  addMemory(parentId: string, m: Omit<Memory, "id">): Memory {
    const id = randomUUID();
    this.run("INSERT INTO memories (id,parent_id,call_id,title,theme,era,language,original,translations,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
      id, parentId, m.callId, m.title, m.theme, m.era, m.language, m.original, JSON.stringify(m.translations), m.createdAt);
    return { ...m, id };
  }
  saveTranslation(id: string, target: string, text: string) {
    const { translations } = this.memory(id);
    this.run("UPDATE memories SET translations=? WHERE id=?", JSON.stringify({ ...translations, [target]: text }), id);
  }

  // Prescriptions

  addPrescription(parentId: string, filename: string, scan: PrescriptionScan, telemetry: Telemetry, at: string): string {
    const id = randomUUID();
    this.run("INSERT INTO prescriptions (id,parent_id,filename,scan,telemetry,status,created_at) VALUES (?,?,?,?,?,'scanned',?)", id, parentId, filename, JSON.stringify(scan), JSON.stringify(telemetry), at);
    return id;
  }
  prescription(id: string): { parentId: string; status: string; scan: PrescriptionScan } {
    const r = this.one("SELECT parent_id,status,scan FROM prescriptions WHERE id=?", id);
    if (!r) throw new HttpError(404, "That scan does not exist.");
    return { parentId: r.parent_id, status: r.status, scan: JSON.parse(r.scan) };
  }
  confirmPrescription = (id: string) => void this.run("UPDATE prescriptions SET status='confirmed' WHERE id=?", id);
}
