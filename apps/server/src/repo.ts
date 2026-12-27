import { randomUUID } from "node:crypto";
import { type CallExtraction, openerLatin, type PrescriptionScan, type Slot, type Telemetry, type Triage } from "@haalchaal/sarvam";
import { type Db, transaction } from "./db.ts";
import { HttpError } from "./http-error.ts";
import { type AlertDraft, SEVERITY_ORDER } from "./policy.ts";
import type { FamilyCallRow } from "./family.ts";
import { dateRange, istDate } from "./time.ts";
import type { Ask, CallRecord, Contact, DoctorData, DoseItem, FamilyMessage, LiveCall, MealItem, Medicine, Memory, Parent, ReplyCheck, StoredAlert, TalkingPoint, TrendDay, Turn } from "./types.ts";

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
    childName: r.child_name, childCity: r.child_city, childTimezone: r.child_timezone, language: r.language, voice: r.voice, phone: r.phone,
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
      this.run(`UPDATE parents SET name=?,called_as=?,relation=?,age=?,city=?,child_name=?,child_city=?,child_timezone=?,language=?,voice=?,phone=?,call_time=?,conditions=?,about=? WHERE id=?`,
        p.name, p.calledAs, p.relation, p.age, p.city, p.childName, p.childCity, p.childTimezone, p.language, p.voice, p.phone, p.callTime, p.conditions, p.about, p.id);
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
  dosesBetween = (parentId: string, from: string, to: string): DoctorData["doses"] =>
    this.all("SELECT medicine_id,date,slot,status FROM doses WHERE parent_id=? AND date BETWEEN ? AND ? ORDER BY date,rowid", parentId, from, to)
      .map((r) => ({ medicineId: r.medicine_id, date: r.date, slot: r.slot, status: r.status }));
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
  completeCall(id: string, c: { endedAt: string; extraction: CallExtraction; highlights: CallRecord["highlights"]; triage: Triage | null; talkingPoints: TalkingPoint[] }) {
    this.run("UPDATE calls SET status='completed',ended_at=?,extraction=?,highlights=?,triage=?,talking_points=? WHERE id=?",
      c.endedAt, JSON.stringify(c.extraction), JSON.stringify(c.highlights), c.triage ? JSON.stringify(c.triage) : null, JSON.stringify(c.talkingPoints), id);
  }
  /** For a call where the parent never spoke. A message read out to nobody goes back to waiting. */
  setCallStart(id: string, at: string) { this.run("UPDATE calls SET started_at=? WHERE id=? AND status='active'", at, id); }
  deleteCall(id: string) {
    this.atomically(() => {
      this.run("UPDATE messages SET delivered_at=NULL, call_id=NULL WHERE call_id=?", id);
      this.run("DELETE FROM calls WHERE id=?", id);
    });
  }
  /** Up to three things to ask, newest call first, each topic once. */
  talkingPoints(parentId: string, fromCalls = 3): TalkingPoint[] {
    const points = this.all("SELECT talking_points FROM calls WHERE parent_id=? AND status='completed' ORDER BY date DESC, ended_at DESC, rowid DESC LIMIT ?", parentId, fromCalls)
      .flatMap((r) => JSON.parse(r.talking_points) as TalkingPoint[]);
    const topics = points.map((p) => p.topic.toLowerCase());
    // The sample family's openers are stored without English letters. Theirs are written by hand.
    return points.filter((_, i) => topics.indexOf(topics[i]!) === i).slice(0, 3)
      .map((p) => (p.opener ? { ...p, opener: { ...p.opener, latin: p.opener.latin ?? openerLatin(p.opener.original) } } : p));
  }
  /** The newest call in progress, unless nothing has been said since `since`. */
  liveCall(parentId: string, since: string): LiveCall {
    const r = this.one("SELECT id,started_at,language FROM calls WHERE parent_id=? AND status='active' ORDER BY started_at DESC, rowid DESC LIMIT 1", parentId);
    if (!r) return { call: null };
    const turns = this.turns(r.id);
    if ((turns.at(-1)?.createdAt ?? r.started_at) < since) return { call: null };
    return { call: { id: r.id, startedAt: r.started_at, language: r.language, turns, triage: turns.findLast((t) => t.triage)?.triage ?? null } };
  }
  /** Active calls with nothing said since `before`. */
  staleCalls = (before: string, parentId: string | null = null): string[] =>
    this.all(`SELECT c.id FROM calls c WHERE c.status='active' AND (?2 IS NULL OR c.parent_id=?2)
      AND coalesce((SELECT max(t.created_at) FROM turns t WHERE t.call_id=c.id), c.started_at) < ?1 ORDER BY c.rowid`, before, parentId).map((r) => r.id);
  addTurn(callId: string, t: Omit<Turn, "id">): Turn {
    const { lastInsertRowid } = this.run("INSERT INTO turns (call_id,role,text,english,triage,telemetry,reply_check,created_at) VALUES (?,?,?,?,?,?,?,?)",
      callId, t.role, t.text, t.english, t.triage ? JSON.stringify(t.triage) : null, JSON.stringify(t.telemetry), t.replyCheck ? JSON.stringify(t.replyCheck) : null, t.createdAt);
    return { ...t, id: Number(lastInsertRowid) };
  }
  setTurnEnglish = (id: number, english: string | null) => void this.run("UPDATE turns SET english=? WHERE id=?", english, id);
  turnEnglish = (id: number): string | null => this.one("SELECT english FROM turns WHERE id=?", id)?.english ?? null;
  shortenTurn = (id: number, text: string, english: string | null) => void this.run("UPDATE turns SET text=?, english=? WHERE id=?", text, english, id);
  removeTurn = (id: number) => void this.run("DELETE FROM turns WHERE id=?", id);
  turns = (callId: string): Turn[] =>
    this.all("SELECT * FROM turns WHERE call_id=? ORDER BY id", callId).map((r) => ({
      id: r.id, role: r.role, text: r.text, english: r.english, triage: parse<Triage>(r.triage), telemetry: parse<Telemetry[]>(r.telemetry) ?? [], createdAt: r.created_at,
      replyCheck: parse<ReplyCheck>(r.reply_check),
    }));

  // The parent's own voice

  saveRecording = (turnId: number, mime: string, audio: Uint8Array) => void this.db.prepare("INSERT INTO turn_audio (turn_id,mime,audio) VALUES (?,?,?)").run(turnId, mime, audio);
  recording(turnId: number): { mime: string; audio: Uint8Array<ArrayBuffer> } {
    const r = this.one("SELECT mime,audio FROM turn_audio WHERE turn_id=?", turnId);
    if (!r) throw new HttpError(404, "There is no recording of that.");
    return { mime: r.mime, audio: new Uint8Array(r.audio) };
  }
  recordedTurns = (callId: string): Set<number> => new Set(this.all("SELECT a.turn_id id FROM turn_audio a JOIN turns t ON t.id=a.turn_id WHERE t.call_id=?", callId).map((r) => r.id as number));
  deleteRecordings(parentId: string): number {
    return this.atomically(() => {
      this.run("UPDATE memories SET voice_turn_ids='[]' WHERE parent_id=?", parentId);
      return Number(this.run("DELETE FROM turn_audio WHERE turn_id IN (SELECT t.id FROM turns t JOIN calls c ON c.id=t.call_id WHERE c.parent_id=?)", parentId).changes);
    });
  }

  // What the parent asked for

  private toAsk = (r: Row): Ask => ({ id: r.id, what: r.what, who: r.who, quote: { original: r.quote, english: r.quote_english }, createdAt: r.created_at, doneAt: r.done_at });
  openAsks = (parentId: string): Ask[] => this.all("SELECT * FROM asks WHERE parent_id=? AND done_at IS NULL ORDER BY created_at DESC, rowid DESC", parentId).map(this.toAsk);
  /** The same wish, said again while it is still open, is one ask. */
  addAsk(parentId: string, callId: string, a: Pick<Ask, "what" | "who" | "quote">, at: string) {
    if (this.one("SELECT 1 FROM asks WHERE parent_id=? AND done_at IS NULL AND lower(what)=lower(?) AND lower(who)=lower(?)", parentId, a.what, a.who)) return;
    this.run("INSERT INTO asks (id,parent_id,call_id,what,who,quote,quote_english,created_at) VALUES (?,?,?,?,?,?,?,?)", randomUUID(), parentId, callId, a.what, a.who, a.quote.original, a.quote.english, at);
  }
  finishAsk(id: string, at: string): Ask {
    this.run("UPDATE asks SET done_at=? WHERE id=? AND done_at IS NULL", at, id);
    const r = this.one("SELECT * FROM asks WHERE id=?", id);
    if (!r) throw new HttpError(404, "That does not exist.");
    return this.toAsk(r);
  }

  // Real calls with the family

  /** One per person per day. The first record of it stays. */
  logFamilyCall = (parentId: string, date: string, who: string, source: "self" | "parent_said" | "alert", at: string) =>
    void this.run("INSERT OR IGNORE INTO family_calls (parent_id,date,who,source,created_at) VALUES (?,?,?,?,?)", parentId, date, who, source, at);
  /** Takes back the last call the family logged by hand that day. Calls known in another way stay. */
  undoFamilyCall = (parentId: string, date: string) =>
    void this.run("DELETE FROM family_calls WHERE rowid=(SELECT rowid FROM family_calls WHERE parent_id=? AND date=? AND source='self' ORDER BY created_at DESC, rowid DESC LIMIT 1)", parentId, date);
  /** Newest first. */
  familyCalls = (parentId: string): FamilyCallRow[] =>
    this.all("SELECT date,who FROM family_calls WHERE parent_id=? ORDER BY date DESC, created_at DESC, rowid DESC", parentId).map((r) => ({ date: r.date, who: r.who }));
  /** Each day's mood, from its last call that gave one. */
  moods = (parentId: string, from: string, to: string): Map<string, number> =>
    new Map(this.all("SELECT date, json_extract(extraction,'$.moodScore') mood FROM calls WHERE parent_id=? AND status='completed' AND date BETWEEN ? AND ? ORDER BY ended_at, rowid", parentId, from, to)
      .flatMap((r): [string, number][] => (r.mood === null ? [] : [[r.date, r.mood]])));

  // Messages from the family

  private toMessage = (r: Row): FamilyMessage => ({
    id: r.id, from: r.from_name, text: r.text, spoken: r.spoken, status: r.reply !== null ? "answered" : r.delivered_at ? "delivered" : "waiting",
    createdAt: r.created_at, deliveredAt: r.delivered_at, reply: r.reply === null ? null : { original: r.reply, english: r.reply_english },
  });
  messages = (parentId: string, limit = -1): FamilyMessage[] => this.all("SELECT * FROM messages WHERE parent_id=? ORDER BY created_at DESC, rowid DESC LIMIT ?", parentId, limit).map(this.toMessage);
  private message = (id: string): FamilyMessage => this.toMessage(this.one("SELECT * FROM messages WHERE id=?", id)!);
  addMessage(parentId: string, m: { from: string; text: string; spoken: string | null; language: Parent["language"] }, at: string): FamilyMessage {
    const id = randomUUID();
    this.run("INSERT INTO messages (id,parent_id,from_name,text,spoken,language,created_at) VALUES (?,?,?,?,?,?,?)", id, parentId, m.from, m.text, m.spoken, m.language, at);
    return this.message(id);
  }
  /** The oldest message still waiting, and the language its translation is in. */
  waitingMessage(parentId: string, from?: string): (FamilyMessage & { language: Parent["language"] }) | null {
    const r = this.one("SELECT * FROM messages WHERE parent_id=?1 AND delivered_at IS NULL AND (?2 IS NULL OR from_name=?2) ORDER BY created_at, rowid LIMIT 1", parentId, from ?? null);
    return r ? { ...this.toMessage(r), language: r.language } : null;
  }
  deliverMessage(id: string, callId: string, at: string): FamilyMessage {
    this.run("UPDATE messages SET delivered_at=?, call_id=? WHERE id=?", at, callId, id);
    return this.message(id);
  }
  setMessageSpoken = (id: string, language: Parent["language"], spoken: string | null) => void this.run("UPDATE messages SET spoken=?, language=? WHERE id=?", spoken, language, id);
  messageOfCall(callId: string): FamilyMessage | null {
    const r = this.one("SELECT * FROM messages WHERE call_id=?", callId);
    return r ? this.toMessage(r) : null;
  }
  answerMessage = (id: string, reply: { original: string; english: string | null }) => void this.run("UPDATE messages SET reply=?, reply_english=? WHERE id=?", reply.original, reply.english, id);
  deleteMessage(parentId: string, id: string) {
    if (!this.one("SELECT 1 FROM messages WHERE id=? AND parent_id=?", id, parentId)) throw new HttpError(404, "That message does not exist.");
    if (this.run("DELETE FROM messages WHERE id=? AND delivered_at IS NULL", id).changes === 0) throw new HttpError(409, "That message has already been read out.");
  }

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
    const spoke = new Set(this.familyCalls(parentId).map((c) => c.date));
    return range.map((date) => {
      const { taken = 0, missed = 0 } = doses.get(date) ?? {};
      return {
        date, taken, missed, adherence: taken + missed ? Math.round((100 * taken) / (taken + missed)) : null,
        // A medicine removed or moved since then still has its old doses, so never fewer than were reported.
        scheduled: Math.max(this.doses(parentId, date).length, taken + missed),
        meals: this.meals(parentId, date), familyCall: spoke.has(date),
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
  /**
   * Resolves this alert and every other open alert of its kind for the same parent, which the dashboard shows as one.
   * One real call answers everything those check-ins raised, so "called" also resolves their other alerts and is counted
   * as a family call. Never overwrites an earlier answer.
   */
  resolveAlert(id: string, resolution: "reviewed" | "called", at: string): StoredAlert {
    return this.atomically(() => {
      const clicked = this.one("SELECT a.parent_id,a.kind,a.call_id,p.child_name FROM alerts a JOIN parents p ON p.id=a.parent_id WHERE a.id=?", id);
      if (!clicked) throw new HttpError(404, "That alert does not exist.");
      const same = "parent_id=? AND kind=? AND resolution IS NULL";
      const scope = resolution === "called" ? `resolution IS NULL AND (call_id=? OR call_id IN (SELECT call_id FROM alerts WHERE ${same}))` : same;
      const { changes } = this.run(`UPDATE alerts SET resolution=?,resolved_at=? WHERE ${scope}`, resolution, at, ...(resolution === "called" ? [clicked.call_id] : []), clicked.parent_id, clicked.kind);
      if (resolution === "called" && changes) this.logFamilyCall(clicked.parent_id, istDate(new Date(at)), clicked.child_name, "alert", at);
      return this.alert(id);
    });
  }
  /** Undoes one resolution: every alert that click resolved is open again, and the family call it counted is taken back. */
  reopenAlert(id: string): StoredAlert {
    return this.atomically(() => {
      const r = this.one("SELECT parent_id,resolution,resolved_at FROM alerts WHERE id=?", id);
      if (!r) throw new HttpError(404, "That alert does not exist.");
      if (r.resolution) this.run("UPDATE alerts SET resolution=NULL,resolved_at=NULL WHERE parent_id=? AND resolution=? AND resolved_at=?", r.parent_id, r.resolution, r.resolved_at);
      if (r.resolution === "called") {
        const day = istDate(new Date(r.resolved_at));
        // Another alert answered by a call that same day still vouches for it.
        const still = this.all("SELECT resolved_at FROM alerts WHERE parent_id=? AND resolution='called'", r.parent_id).some((a) => istDate(new Date(a.resolved_at)) === day);
        if (!still) this.run("DELETE FROM family_calls WHERE parent_id=? AND date=? AND source='alert'", r.parent_id, day);
      }
      return this.alert(id);
    });
  }

  // Memories

  private toMemory = (r: Row): Memory => ({
    id: r.id, callId: r.call_id, title: r.title, theme: r.theme, era: r.era, language: r.language, original: r.original, translations: JSON.parse(r.translations), createdAt: r.created_at,
    voiceTurnIds: JSON.parse(r.voice_turn_ids),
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
    this.run("INSERT INTO memories (id,parent_id,call_id,title,theme,era,language,original,translations,voice_turn_ids,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
      id, parentId, m.callId, m.title, m.theme, m.era, m.language, m.original, JSON.stringify(m.translations), JSON.stringify(m.voiceTurnIds), m.createdAt);
    return { ...m, id };
  }
  setVoiceTurns = (id: string, turnIds: number[]) => void this.run("UPDATE memories SET voice_turn_ids=? WHERE id=?", JSON.stringify(turnIds), id);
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
