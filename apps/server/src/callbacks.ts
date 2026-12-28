import { randomUUID } from "node:crypto";
import type { Db } from "./db.ts";
import { HttpError } from "./http-error.ts";
import { indianNumber } from "./phone/words.ts";
import type { CallbackRequest } from "./types.ts";

/** Enough for a day, and too few to be worth flooding. */
const MOST_WAITING = 20;
const KEEP_DAYS = 7;

/**
 * People who asked to be rung. Asking never rings anybody: anyone can type anyone's number, so the family sees the request
 * and decides. The table is made here and not in db.ts, so adding it does not set an older database aside.
 */
export class Callbacks {
  constructor(private readonly db: Db, private readonly now: () => Date) {
    db.exec("CREATE TABLE IF NOT EXISTS callbacks (id TEXT PRIMARY KEY, parent_id TEXT NOT NULL REFERENCES parents(id) ON DELETE CASCADE, name TEXT NOT NULL, phone TEXT NOT NULL, asked_at TEXT NOT NULL)");
  }

  add(parentId: string, name: string, typed: string): void {
    const phone = indianNumber(typed);
    if (!phone) throw new HttpError(400, "Enter a 10-digit Indian mobile number.");
    const asked = this.now();
    this.expire();
    this.db.prepare("DELETE FROM callbacks WHERE phone = ?").run(phone);
    const { n } = this.db.prepare("SELECT count(*) AS n FROM callbacks").get() as { n: number };
    if (n >= MOST_WAITING) throw new HttpError(409, "Too many people are waiting for a call right now. Talk in the browser instead.");
    this.db.prepare("INSERT INTO callbacks (id, parent_id, name, phone, asked_at) VALUES (?, ?, ?, ?, ?)").run(randomUUID(), parentId, name, phone, asked.toISOString());
  }
  private expire(): void {
    this.db.prepare("DELETE FROM callbacks WHERE asked_at < ?").run(new Date(this.now().getTime() - KEEP_DAYS * 86_400_000).toISOString());
  }
  list(parentId: string): CallbackRequest[] {
    this.expire();
    return (this.db.prepare("SELECT id, name, phone, asked_at FROM callbacks WHERE parent_id = ? ORDER BY asked_at").all(parentId) as { id: string; name: string; phone: string; asked_at: string }[])
      .map((r) => ({ id: r.id, name: r.name, phone: `+91 ${r.phone.slice(2, 7)} ${r.phone.slice(7)}`, askedAt: r.asked_at }));
  }
  find(parentId: string, id: string): CallbackRequest {
    const found = this.list(parentId).find((r) => r.id === id);
    if (!found) throw new HttpError(404, "That request is no longer waiting.");
    return found;
  }
  /** The number is not kept once it has been used or turned down. */
  remove(parentId: string, id: string): void {
    this.db.prepare("DELETE FROM callbacks WHERE parent_id = ? AND id = ?").run(parentId, id);
  }
}
