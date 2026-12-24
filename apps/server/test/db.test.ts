import { describe, expect, it } from "vitest";
import { openDatabase } from "../src/db.ts";
import { seedIfEmpty } from "../src/seed.ts";
import { addDays, istDate } from "../src/time.ts";

const NOW = new Date("2026-12-26T10:00:00Z"); // 15:30 IST
const count = (db: ReturnType<typeof openDatabase>, sql: string, ...args: string[]) =>
  (db.prepare(sql).get(...args) as { n: number }).n;

describe("time", () => {
  it("uses the Indian calendar day, not UTC", () => {
    expect(istDate(new Date("2026-12-25T19:00:00Z"))).toBe("2026-12-26");
  });
  it("adds days across month ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("seed", () => {
  it("gives Sunita 14 days of completed check-ins ending today", () => {
    const db = openDatabase(":memory:");
    seedIfEmpty(db, NOW);
    const days = db.prepare("SELECT DISTINCT date FROM calls WHERE parent_id='sunita' ORDER BY date").all() as { date: string }[];
    expect(days).toHaveLength(14);
    expect(days.at(-1)!.date).toBe("2026-12-26");
    expect(days[0]!.date).toBe("2026-12-13");
  });

  it("leaves today at three of four medicines taken", () => {
    const db = openDatabase(":memory:");
    seedIfEmpty(db, NOW);
    const today = istDate(NOW);
    expect(count(db, "SELECT count(*) n FROM doses WHERE parent_id='sunita' AND date=?", today)).toBe(3);
    expect(count(db, "SELECT count(*) n FROM doses WHERE parent_id='sunita' AND date=? AND status='taken'", today)).toBe(3);
  });

  it("never dates a call in the future, even just after midnight", () => {
    const db = openDatabase(":memory:");
    const early = new Date("2026-12-25T18:40:00Z"); // 00:10 IST on the 26th
    seedIfEmpty(db, early);
    expect(count(db, "SELECT count(*) n FROM calls WHERE started_at > ?", early.toISOString())).toBe(0);
    expect(count(db, "SELECT count(*) n FROM calls WHERE ended_at > ?", early.toISOString())).toBe(0);
  });

  it("does not reseed a database that already has parents", () => {
    const db = openDatabase(":memory:");
    expect(seedIfEmpty(db, NOW)).toBe(true);
    db.exec("DELETE FROM memories");
    expect(seedIfEmpty(db, NOW)).toBe(false);
    expect(count(db, "SELECT count(*) n FROM memories")).toBe(0);
  });
});
