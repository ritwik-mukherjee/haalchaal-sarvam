// The schema version, old database files and an atomic reset.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { openDatabase, SCHEMA_VERSION } from "../src/db.ts";
import { Repo } from "../src/repo.ts";
import { resetDatabase, seedIfEmpty } from "../src/seed.ts";

const DIR = mkdtempSync(join(tmpdir(), "haalchaal-db-"));
const NOW = new Date("2026-12-26T10:00:00Z");
function clean(name: string) {
  mkdirSync(DIR, { recursive: true });
  for (const file of readdirSync(DIR)) if (file.startsWith(name)) rmSync(`${DIR}/${file}`);
  return `${DIR}/${name}.db`;
}

describe("schema version", () => {
  it("stamps a new file and reopens it without touching it", () => {
    const path = clean("stamp");
    const db = openDatabase(path);
    seedIfEmpty(db, NOW);
    expect((db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version).toBe(SCHEMA_VERSION);
    db.close();
    const warnings: string[] = [];
    const again = openDatabase(path, (m) => warnings.push(m));
    expect(warnings).toEqual([]);
    expect(new Repo(again).parents()).toHaveLength(2);
    again.close();
  });

  it("moves an older file aside and starts fresh, so every query works", () => {
    const path = clean("older");
    const made = openDatabase(path);
    seedIfEmpty(made, NOW);
    made.close();
    const old = new DatabaseSync(path);
    old.exec("ALTER TABLE medicines DROP COLUMN end_date");
    old.exec("PRAGMA user_version = 7");
    old.close();

    const warnings: string[] = [];
    const db = openDatabase(path, (m) => warnings.push(m));
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("older.db.old-7.bak");
    expect(existsSync(`${path}.old-7.bak`)).toBe(true);
    expect(seedIfEmpty(db, NOW)).toBe(true); // fresh and empty, so the sample family is restored
    expect(new Repo(db).medicines("sunita", "2026-12-26")).toHaveLength(4);
    db.close();
  });

  it("treats a file from before versioning (user_version 0) the same way", () => {
    const path = clean("unversioned");
    const old = new DatabaseSync(path);
    old.exec("CREATE TABLE parents (id TEXT PRIMARY KEY, name TEXT NOT NULL)");
    old.close();
    const warnings: string[] = [];
    const db = openDatabase(path, (m) => warnings.push(m));
    expect(warnings).toHaveLength(1);
    expect(seedIfEmpty(db, NOW)).toBe(true);
    db.close();
  });
});

describe("reset", () => {
  it("changes nothing when the reseed fails", () => {
    const db = openDatabase(":memory:");
    seedIfEmpty(db, NOW);
    db.exec("CREATE TRIGGER no_memories BEFORE INSERT ON memories BEGIN SELECT RAISE(ABORT, 'disk full'); END");
    expect(() => resetDatabase(db, NOW)).toThrow(/disk full/);
    expect(new Repo(db).parents().map((p) => p.id)).toEqual(["sunita", "raghavan"]); // still there
    db.exec("DROP TRIGGER no_memories");
    expect(() => resetDatabase(db, NOW)).not.toThrow();
  });
});
