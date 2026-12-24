// Drives the built app in Chrome against a throwaway database, in Demo Mode.
// Usage: npm run e2e          (needs Google Chrome; set E2E_SHOTS=dir to keep screenshots)
import assert from "node:assert/strict";
import { type ChildProcess, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Browser, chromium, type Page } from "playwright-core";

const PORT = "8789"; // not 8788, so a running dev server is left alone
const URL = `http://localhost:${PORT}`;
const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const SHOTS = process.env.E2E_SHOTS;
const PAGES = ["/", "/call", "/medicines", "/memories", "/trends", "/settings", "/nowhere"];

const problems: string[] = [];
const expected: RegExp[] = [];
const temp = mkdtempSync(join(tmpdir(), "haalchaal-e2e-"));
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

async function serve(): Promise<ChildProcess> {
  const child = spawn(process.execPath, ["--import", "tsx", "apps/server/src/main.ts"], {
    env: { ...process.env, PORT, SARVAM_DEMO_MODE: "true", HAALCHAAL_DB: join(temp, "e2e.db") }, stdio: "inherit",
  });
  for (let i = 0; i < 50; i++) {
    if (await fetch(`${URL}/api/status`).then((r) => r.ok, () => false)) return child;
    await new Promise((r) => setTimeout(r, 100));
  }
  child.kill();
  throw new Error("The server did not start.");
}

async function open(browser: Browser, width: number, height: number): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
  page.on("console", (m) => { if (["error", "warning"].includes(m.type()) && !expected.some((e) => e.test(m.text()))) problems.push(`console: ${m.text()}`); });
  page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
  return page;
}

async function audit(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (overflow > 0) problems.push(`${name}: scrolls sideways by ${overflow}px`);
  await page.addScriptTag({ path: AXE });
  const violations = await page.evaluate(async () => {
    const { violations } = await (window as unknown as { axe: { run: (o: unknown) => Promise<{ violations: { id: string; nodes: { html: string; failureSummary: string }[] }[] }> } }).axe
      .run({ runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] });
    return violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.html.slice(0, 160)} (${n.failureSummary.split("\n")[1]?.trim()})`).join("; ")}`);
  });
  for (const v of violations) problems.push(`${name}: accessibility ${v}`);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
}

const steps: [string, (browser: Browser) => Promise<void>][] = [
  ["every page is accessible and fits, on desktop and phone", async (browser) => {
    for (const [size, w, h] of [["desktop", 1360, 900], ["phone", 360, 780]] as const) {
      const page = await open(browser, w, h);
      for (const path of PAGES) {
        await page.goto(URL + path, { waitUntil: "networkidle" });
        await audit(page, `${size}-${path.slice(1) || "today"}`);
      }
      await page.close();
    }
  }],
  ["the dizziness call raises an alert, updates the dashboard, and can be resolved", async (browser) => {
    const page = await open(browser, 1360, 900);
    await page.goto(`${URL}/call`);
    await page.getByRole("button", { name: /forgot her BP/ }).click();
    await page.getByRole("alert").getByText("Call Amma now").waitFor({ timeout: 90_000 });
    assert.match(await page.getByRole("region", { name: "Sarvam Prism triage" }).innerText(), /84%/);
    await audit(page, "desktop-call-live");
    await page.getByText("That's the whole call").waitFor({ timeout: 90_000 });
    await page.getByRole("button", { name: "End call" }).click();
    await page.getByRole("heading", { name: "Call summary" }).waitFor();
    await audit(page, "desktop-call-summary");
    await page.getByRole("link", { name: "See today's dashboard" }).click();
    await page.getByRole("heading", { name: "Call Amma now." }).waitFor();
    await audit(page, "desktop-today-alert");
    await page.getByRole("button", { name: "I called Amma" }).first().click();
    await page.getByRole("heading", { name: "Amma needs a little attention." }).waitFor();
    await page.close();
  }],
  ["the story call saves a translated memory", async (browser) => {
    const page = await open(browser, 390, 844);
    await page.goto(`${URL}/call`);
    await page.getByRole("button", { name: /monsoon/ }).click();
    await page.getByText("छत्री बंद केली, हे ऐकून").waitFor({ timeout: 90_000 });
    await audit(page, "phone-call-live");
    await page.getByRole("button", { name: "End call" }).click();
    await page.getByRole("link", { name: "Read it in Memories" }).click();
    await page.getByRole("heading", { name: "The evening it finally rained" }).waitFor();
    await page.getByText("today we get wet").waitFor();
    await page.close();
  }],
  ["a typed conversation works, and leaving mid-call still saves it", async (browser) => {
    const page = await open(browser, 1360, 900);
    await page.goto(`${URL}/call`);
    await page.getByRole("button", { name: "Start live call" }).click();
    await page.getByText("Your turn, Amma").waitFor({ timeout: 30_000 });
    await page.getByLabel("Type what you would say").fill("आज बहुत अकेली लग रही है");
    await page.getByRole("button", { name: "Send" }).click();
    await page.getByText("शाम को call करे").waitFor();
    await page.getByRole("link", { name: "Today" }).click();
    await page.getByText("There was some loneliness today").waitFor();
    await page.close();
  }],
  ["a scanned prescription joins the schedule only after it is confirmed", async (browser) => {
    const page = await open(browser, 1360, 900);
    await page.goto(`${URL}/medicines`);
    await page.getByRole("button", { name: /Blood pressure and diabetes/ }).click();
    await page.getByRole("heading", { name: "Check what was read" }).waitFor();
    assert.equal(await page.getByText("Amlodipine").count(), 1);
    await audit(page, "desktop-scan");
    await page.getByRole("button", { name: "Add 3 to the schedule" }).click();
    await page.getByRole("heading", { name: "Schedule updated" }).waitFor();
    await page.getByRole("link", { name: "Today" }).click();
    await page.getByRole("heading", { name: "Today's medicines" }).waitFor();
    await page.getByText("Amlodipine", { exact: true }).waitFor();
    await page.close();
  }],
  ["a language change is saved with a matching voice, and reset brings the family back", async (browser) => {
    const page = await open(browser, 1360, 900);
    await page.goto(`${URL}/settings`);
    await page.getByLabel("Language").selectOption("bengali");
    await page.getByRole("button", { name: "Save changes" }).click();
    await page.getByText("Changes saved").waitFor();
    await page.reload();
    assert.equal(await page.getByLabel("Companion's voice").inputValue(), "roopa_bn_conversational");
    await page.getByRole("button", { name: "Reset to the sample family" }).click();
    await page.getByRole("button", { name: "Yes, delete everything" }).click();
    await page.getByText("The sample family is back").waitFor();
    await page.close();
  }],
  ["the dev server passes writes through to the API", async (browser) => {
    const vite = spawn("npx", ["vite", "--port", "5179"], { cwd: "apps/web", env: { ...process.env, PORT }, stdio: "ignore", detached: true });
    try {
      const page = await open(browser, 1360, 900);
      const dev = "http://localhost:5179/settings";
      for (let i = 0; i < 50 && !(await fetch(dev).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 200));
      await page.goto(dev);
      await page.getByRole("button", { name: "Save changes" }).click();
      await page.getByText("Changes saved").waitFor({ timeout: 10_000 });
      await page.close();
    } finally {
      process.kill(-vite.pid!);
    }
  }],
  ["a lost server is explained, and the app recovers", async (browser) => {
    const page = await open(browser, 1360, 900);
    await page.goto(URL, { waitUntil: "networkidle" });
    expected.push(/ERR_FAILED|Failed to load resource/);
    await page.route("**/api/**", (route) => route.abort());
    await page.getByRole("link", { name: "Memories" }).click();
    await page.getByRole("alert").getByText("Can't reach the HaalChaal server").waitFor();
    await audit(page, "desktop-offline");
    await page.unroute("**/api/**");
    await page.getByRole("button", { name: "Try again" }).click();
    await page.getByRole("heading", { name: "The first puran poli" }).waitFor();
    await page.close();
  }],
];

const server = await serve();
const browser = await chromium.launch({ channel: "chrome" });
let failed = 0;
for (const [name, run] of steps) {
  const before = problems.length;
  const error = await run(browser).then(() => null, (e: Error) => e);
  const found = problems.slice(before);
  if (error || found.length) failed++;
  console.log(`${error || found.length ? "FAIL" : "ok  "} ${name}`);
  if (error) console.log(`     ${error.message}`);
  for (const p of found) console.log(`     ${p}`);
}
await browser.close();
server.kill();
rmSync(temp, { recursive: true, force: true });
console.log(failed ? `${failed} of ${steps.length} failed` : `All ${steps.length} passed`);
process.exit(failed ? 1 : 0);
