/** Common Indian brands, lower case, mapped to the generic. Extend freely. A combination brand (Telma H, Glycomet GP) must not be listed under one of its parts. */
export const GENERIC_OF: Record<string, string> = {
  telma: "telmisartan", telmikind: "telmisartan", tazloc: "telmisartan",
  glycomet: "metformin", glyciphage: "metformin",
  amlong: "amlodipine", amlokind: "amlodipine", stamlo: "amlodipine", amlip: "amlodipine",
  shelcal: "calcium vitamin d3", calcimax: "calcium vitamin d3", cipcal: "calcium vitamin d3",
  dolo: "paracetamol", calpol: "paracetamol", crocin: "paracetamol",
  pan: "pantoprazole", pantocid: "pantoprazole", pantop: "pantoprazole",
  atorva: "atorvastatin", storvas: "atorvastatin", lipicure: "atorvastatin", tonact: "atorvastatin",
  "met xl": "metoprolol xl", metolar: "metoprolol", betaloc: "metoprolol", "seloken xl": "metoprolol xl",
  donep: "donepezil", aricep: "donepezil", alzil: "donepezil",
  eliquis: "apixaban", apigat: "apixaban", ecosprin: "aspirin", thyronorm: "levothyroxine", eltroxin: "levothyroxine",
};

/**
 * Words that may follow a name without making it a different medicine: release forms and salts.
 * Anything else ("Telma H", "Pan D", "Insulin aspart") is another product, and must never overwrite the plain one.
 */
const SAME_MEDICINE = new Set([
  "xl", "sr", "er", "xr", "cr", "la", "od", "pr", "mr",
  "succinate", "tartrate", "hydrochloride", "hcl", "besylate", "sodium", "potassium", "calcium", "acetate", "maleate", "carbonate", "citrate",
]);
const onlyForm = (words: string[]) => words.every((w) => SAME_MEDICINE.has(w));

/** "Tab. TELMA 40" and "Telmisartan 40 mg" both read "telmisartan". A brand it does not know is returned as it is. */
export function canonical(name: string): string {
  const words = name.normalize("NFC").toLowerCase().replace(/[+&,()/-]/g, " ")
    .replace(/([a-z]{3,})(\d)/g, "$1 $2")
    .replace(/\b\d+(?:\.\d+)?\s*(?:(?:mg|mcg|g|iu|ml|k)\b|%)?/g, " ")
    .replace(/\b(tabs?|tablets?|caps?|capsules?|eye drops?|with|and|ip|usp)\b/g, " ")
    .replace(/\bvit\b/g, "vitamin").replace(/\./g, " ").split(/\s+/).filter(Boolean);
  // The longest known brand at the front, as long as only a release form or salt follows it ("Glycomet SR").
  for (let n = words.length; n > 0; n--) {
    const generic = GENERIC_OF[words.slice(0, n).join(" ")];
    if (generic && onlyForm(words.slice(n))) return [generic, ...words.slice(n)].join(" ");
  }
  return words.join(" ");
}

/** The same medicine under two names, allowing for brands, strengths, release forms and salts. */
export function sameMedicineName(a: string, b: string): boolean {
  const x = canonical(a), y = canonical(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const [short, long] = x.length < y.length ? [x, y] : [y, x];
  if (!long.startsWith(`${short} `)) return false;
  const extra = long.slice(short.length + 1);
  // Calcium tablets nearly always hold vitamin D3, and people leave it out.
  return onlyForm((short === "calcium" ? extra.replace("vitamin d3", "").trim() : extra).split(" ").filter(Boolean));
}
