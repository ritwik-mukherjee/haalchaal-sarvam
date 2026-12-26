// A story the write-up left out is found by sentence number, so its words are always the parent's own.
import { describe, expect, it } from "vitest";
import { parentSentences, parseExtraction, parseStory } from "../src/extraction.ts";

const turns = [
  { role: "agent" as const, text: "कैसी हैं? सब ठीक?" },
  { role: "parent" as const, text: "ठीक हूँ। 1972 में सूखा पड़ा था। फिर अचानक बारिश आई!" },
  { role: "parent" as const, text: "सब भीग गए। …" },
];
const pick = (over: object) => JSON.stringify({ kind: "memory_from_years_ago", sentences: [2, 3, 4], title: "The 1972 rain", theme: "youth", era: "1972", ...over });

describe("finding a story by sentence number", () => {
  const sentences = parentSentences(turns);
  it("numbers only what the parent said", () => expect(sentences).toEqual(["ठीक हूँ।", "1972 में सूखा पड़ा था।", "फिर अचानक बारिश आई!", "सब भीग गए।"]));
  it("copies the chosen sentences from the call, in the order they were said", () => {
    expect(parseStory(pick({ sentences: [4, 2, 3, 3, 99] }), sentences)).toEqual({ title: "The 1972 rain", theme: "youth", era: "1972", original: "1972 में सूखा पड़ा था। फिर अचानक बारिश आई! सब भीग गए।" });
  });
  it.each([["it is about today", { kind: "today_or_recent" }], ["one sentence is not a story", { sentences: [2] }], ["there is no title", { title: " " }]])("is null when %s", (_, over) =>
    expect(parseStory(pick(over), sentences)).toBeNull());
});

describe("a dose goes on record only with the parent's own words behind it", () => {
  const medicines = [{ name: "Telmisartan" }, { name: "Metformin" }, { name: "Shelcal" }] as Parameters<typeof parseExtraction>[1]["medicines"];
  const read = (rows: object[]) => parseExtraction(JSON.stringify({ summary: "x", medicines: rows }), {
    medicines, turns: [{ role: "parent", text: "अरे, BP की गोली तो भूल ही गई। Calcium बाद में ले लूँगी।" }],
  }).medicines.map((m) => `${m.name} ${m.status}`);
  const row = (name: string, status: string, quote: string) => ({ name, slot: "morning", status, quote, note: "" });
  it("keeps what was said, even if the quote is spelt a little differently", () => {
    expect(read([row("Telmisartan", "missed", "BP की गोली तो भूल ही गयी")])).toEqual(["Telmisartan missed"]);
  });
  it("drops what was never said, and never reads later as missed", () => {
    expect(read([row("Telmisartan", "missed", "BP की गोली तो भूल ही गई"), row("Metformin", "missed", ""), row("Metformin", "missed", "sugar वाली दवा छूट गई"), row("Metformin", "not_mentioned", "")])).toEqual(["Telmisartan missed"]);
    expect(read([row("Shelcal", "later", "Calcium बाद में ले लूँगी")])).toEqual(["Shelcal unclear"]);
  });
});

it("a meal needs their words too", () => {
  const meals = parseExtraction(JSON.stringify({ summary: "x", meals: [{ meal: "dinner", eaten: true, detail: "", quote: "" }, { meal: "breakfast", eaten: true, detail: "Poha", quote: "अभी पोहा खाया" }] }), {
    medicines: [], turns: [{ role: "parent", text: "अभी पोहा खाया।" }],
  }).meals;
  expect(meals).toEqual([{ meal: "breakfast", eaten: true, detail: "Poha" }]);
});
