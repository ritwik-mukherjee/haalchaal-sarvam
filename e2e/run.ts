// Drives the built app in Chrome against a throwaway database, in Demo Mode.
// Usage: npm run e2e          (needs Google Chrome; set E2E_SHOTS=dir to keep screenshots)
import assert from "node:assert/strict";
import { type ChildProcess, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Browser, chromium, type Page } from "playwright-core";
import { familySteps } from "./flows-family.ts";

// E2E_PART=2/4 runs the second quarter of the flows, with its own port and database, so parts can run side by side.
const [PART, PARTS] = (process.env.E2E_PART ?? "1/1").split("/").map(Number) as [number, number];
const PORT = process.env.E2E_PORT ?? String(8788 + PART); // not 8788, so a running dev server is left alone
const URL = `http://localhost:${PORT}`;
const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const SHOTS = process.env.E2E_SHOTS;
const PAGES = ["/", "/call", "/medicines", "/memories", "/trends", "/doctor", "/settings", "/nowhere"];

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

/** A stand-in for the computer's one speech voice, so parts can run side by side and nobody has to listen to them. */
// Plain script text, because tsx adds helpers to functions that a page does not have.
const QUIET_VOICE = `
  const voices = ["hi-IN", "ta-IN"].map((lang) => ({ lang, name: lang, voiceURI: lang, localService: true, default: false }));
  window.SpeechSynthesisUtterance = class extends EventTarget {
    constructor(text = "") { super(); this.text = text; }
  };
  const fire = (u, type) => { u["on" + type]?.(new Event(type)); u.dispatchEvent(new Event(type)); };
  Object.defineProperty(window, "speechSynthesis", { value: Object.assign(new EventTarget(), {
    speaking: false, pending: false, paused: false, getVoices: () => voices, cancel() {}, pause() {}, resume() {},
    speak(u) { setTimeout(() => fire(u, "start"), 10); setTimeout(() => fire(u, "end"), 250); },
  }) });
`;

async function open(browser: Browser, width: number, height: number): Promise<Page> {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
  await page.addInitScript(QUIET_VOICE);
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

async function startTyping(page: Page) {
  if (!page.url().endsWith("/call")) await page.goto(`${URL}/call`);
  await page.getByRole("button", { name: "Start a call" }).click();
  await page.getByText("Your turn, Amma").waitFor({ timeout: 30_000 });
}
/** Types a line and, unless told not to, waits until the companion has answered. */
async function say(page: Page, text: string, wait = true) {
  await page.getByLabel("Type what you would say").fill(text);
  await page.getByRole("button", { name: "Send" }).click();
  if (!wait) return;
  await page.getByLabel("Conversation").getByText(text, { exact: true }).first().waitFor();
  await page.getByText("Your turn, Amma").waitFor({ timeout: 30_000 });
}

const steps: [string, (browser: Browser) => Promise<void>][] = [
  ...([["desktop", 1360, 900], ["phone", 360, 780]] as const).map(([size, w, h]): [string, (browser: Browser) => Promise<void>] =>
    [`every page is accessible and fits, on a ${size}`, async (browser) => {
      const page = await open(browser, w, h);
      for (const path of PAGES) {
        await page.goto(URL + path, { waitUntil: "networkidle" });
        await audit(page, `${size}-${path.slice(1) || "today"}`);
      }
      await page.close();
    }]),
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
    // One real call answers everything that check-in raised.
    await page.getByRole("heading", { name: "Amma is having a low day." }).waitFor();
    assert.equal(await page.getByRole("button", { name: "I called Amma" }).count(), 0);
    await page.close();
  }],
  ["the landing page is accessible on both sizes, and the tour starts and fits the window", async (browser) => {
    // With motion off nothing waits to be scrolled to, so the check sees the whole page.
    const phone = await open(browser, 360, 780);
    await phone.emulateMedia({ reducedMotion: "reduce" });
    await phone.goto(`${URL}/tour`, { waitUntil: "networkidle" });
    await audit(phone, "phone-landing");
    await phone.close();
    const page = await open(browser, 1360, 850);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`${URL}/tour`, { waitUntil: "networkidle" });
    await audit(page, "desktop-landing");
    await page.getByRole("button", { name: /When I stand up, I feel dizzy/ }).click();
    await page.getByText("Call Amma now").waitFor();
    await audit(page, "desktop-landing-urgent");
    await page.getByRole("button", { name: "Tamil" }).click();
    await page.getByText("பேசுங்க, கேட்டுட்டு இருக்கோம்").waitFor();
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.getByRole("button", { name: "Watch the tour" }).first().click();
    await page.getByTitle("Rohan's dashboard").waitFor();
    await page.getByText("Before anything answers her").waitFor({ timeout: 60_000 });
    assert.equal(await page.evaluate(() => Math.max(0, document.documentElement.scrollHeight - innerHeight)), 0, "the tour runs below the window");
    if (SHOTS) await page.screenshot({ path: join(SHOTS, "desktop-tour.png") });
    await page.close();
  }],
  ["a visitor asks for a call, and the family sees it and decides", async (browser) => {
    const phone = await open(browser, 360, 780);
    await phone.goto(`${URL}/try`, { waitUntil: "networkidle" });
    await audit(phone, "phone-try");
    await phone.getByLabel("Mobile number").fill("12345");
    await phone.getByRole("button", { name: "Ask for a call" }).click();
    await phone.getByText("Enter a 10-digit Indian mobile number.").waitFor();
    await audit(phone, "phone-try-wrong");
    await phone.getByLabel("Mobile number").fill("+91 98765 43210");
    await phone.getByLabel("Your name").fill("Neha");
    await phone.getByRole("button", { name: "Ask for a call" }).click();
    await phone.getByRole("heading", { name: "We have your number." }).waitFor();
    await phone.close();
    const page = await open(browser, 1360, 900);
    await page.goto(`${URL}/try`, { waitUntil: "networkidle" });
    await audit(page, "desktop-try");
    await page.goto(`${URL}/`);
    await page.getByRole("heading", { name: "Someone asked for a call" }).waitFor();
    await audit(page, "desktop-callback");
    expected.push(/409/);
    await page.getByRole("button", { name: "Ring Neha" }).click(); // Demo Mode has no phone line, and says so
    await page.getByText("Phone calls need Live Mode, with a Sarvam key.").waitFor();
    await page.getByRole("button", { name: "Remove Neha" }).click();
    await page.getByRole("heading", { name: "Someone asked for a call" }).waitFor({ state: "detached" });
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
    await page.getByRole("button", { name: "Start a call" }).click();
    await page.getByText("Your turn, Amma").waitFor({ timeout: 30_000 });
    await page.getByLabel("Type what you would say").fill("आज बहुत अकेली लग रही है");
    await page.getByRole("button", { name: "Send" }).click();
    await page.getByText("शाम को call करे").waitFor();
    await page.getByRole("link", { name: "Today" }).click();
    await page.getByText("There was some loneliness today").waitFor();
    await page.close();
  }],
  ["when Prism misses a turn, the panel says so and never passes old numbers off as current", async (browser) => {
    const page = await open(browser, 1360, 900);
    let turns = 0;
    await page.route("**/api/calls/*/turns", async (route) => {
      const response = await route.fetch();
      if (++turns !== 2) return route.fulfill({ response });
      return route.fulfill({ response, json: { ...await response.json(), triage: null } });
    });
    await startTyping(page);
    const panel = page.getByRole("region", { name: "Sarvam Prism triage" });
    await say(page, "आज मौसम अच्छा है");
    await panel.getByText("Nothing needs attention").waitFor();
    await say(page, "खाना खा लिया");
    await panel.getByRole("alert").getByText("nothing has been checked").waitFor();
    await panel.getByText("Earlier turn", { exact: true }).waitFor();
    assert.equal(await panel.getByText("Nothing needs attention").count(), 0);
    await audit(page, "desktop-call-unchecked");
    await say(page, "अब सो जाऊँगी");
    await panel.getByText("Nothing needs attention").waitFor();
    assert.equal(await panel.getByRole("alert").count(), 0);
    await page.close();
  }],
  ["leaving while connecting or while a turn is running still ends the call", async (browser) => {
    const page = await open(browser, 1360, 900);
    for (const held of ["**/api/calls", "**/api/calls/*/turns"]) {
      await page.goto(`${URL}/call`);
      let release = () => {};
      const left = new Promise<void>((done) => { release = done; });
      const connecting = held === "**/api/calls";
      if (!connecting) await startTyping(page);
      // The server has done the work, but the page has not heard back when the family walks away.
      let arrived = () => {};
      const working = new Promise<void>((done) => { arrived = done; });
      await page.route(held, async (route) => {
        const response = await route.fetch();
        arrived();
        await left;
        await route.fulfill({ response }).catch(() => {});
      });
      if (connecting) await page.getByRole("button", { name: "Start a call" }).click();
      else await say(page, "आज खिचड़ी बनाई", false);
      await working;
      const ending = page.waitForResponse((r) => r.url().endsWith("/end"), { timeout: 20_000 });
      await page.getByRole("link", { name: "Today" }).click();
      release();
      const { call } = await (await ending).json() as { call: { extraction: { summary: string } } | null };
      if (connecting) assert.equal(call, null); // nothing was said, so nothing is kept
      else assert.ok(call?.extraction.summary);
      await page.unroute(held);
    }
    await page.close();
  }],
  ["closing or reloading the page mid-call still ends the call", async (browser) => {
    const page = await open(browser, 1360, 900);
    const starting = page.waitForResponse((r) => r.url().endsWith("/api/calls"));
    await startTyping(page);
    const { callId } = await (await starting).json() as { callId: string };
    await say(page, "आज खिचड़ी बनाई");
    await page.reload();
    let call: unknown = null;
    for (let i = 0; i < 30 && !call; i++) {
      await new Promise((r) => setTimeout(r, 200));
      call = await fetch(`${URL}/api/calls/${callId}`).then(async (r) => (r.ok ? ((await r.json()) as { call: unknown }).call : null));
    }
    assert.ok(call, "the call was never written up");
    await page.close();
  }],
  ["\"I called Amma\" on the call summary shows that it worked", async (browser) => {
    const page = await open(browser, 1360, 900);
    await page.goto(`${URL}/call`);
    await startTyping(page);
    await say(page, "मुझे चक्कर आ रहा है");
    await page.getByRole("button", { name: "End call" }).click();
    await page.getByRole("heading", { name: "Call summary" }).waitFor();
    const card = page.getByRole("article").filter({ hasText: "Urgent" });
    await card.getByText("108 is an ambulance").waitFor();
    assert.match(await card.innerText(), /in Pune, .* for you/);
    await card.getByRole("button", { name: "I called Amma" }).click();
    await card.getByText("You called Amma").waitFor();
    assert.equal(await card.getByRole("button", { name: "I called Amma" }).count(), 0);
    await page.close();
  }],
  ["the parent can be switched on the call page, but not during a call", async (browser) => {
    const page = await open(browser, 1360, 900);
    await page.goto(`${URL}/call`);
    const menu = page.getByLabel("Checking in on");
    await menu.selectOption("raghavan");
    await page.getByRole("heading", { name: "Check in with Appa" }).waitFor();
    await page.getByRole("button", { name: /in Tamil|Tamil\./ }).first().click();
    await page.locator("header select:disabled").waitFor();
    await page.getByRole("button", { name: "End call" }).click();
    await page.getByRole("heading", { name: /Nothing was saved|Call summary/ }).waitFor();
    await page.locator("header select:enabled").waitFor();
    await page.close();
  }],
  ["trends list each day in words, newest first", async (browser) => {
    const page = await open(browser, 1360, 900);
    await page.goto(`${URL}/trends`);
    const list = page.locator("section").filter({ has: page.getByRole("heading", { name: "Day by day" }) }).last();
    const days = list.locator("ol > li");
    await days.first().waitFor();
    assert.equal(await days.count(), 14);
    const shown = await days.locator("h3").allInnerTexts();
    const label = (daysAgo: number) => new Date(Date.now() - daysAgo * 86_400_000).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short" });
    assert.deepEqual([shown[0], shown[13]], [label(0), label(13)]);
    assert.ok(await list.locator("blockquote [lang]").count() > 0);
    assert.match(await list.innerText(), /of \d+ doses taken/);
    assert.equal(await page.getByText(/over the two weeks\.|^Too few days/).count(), 2);
    await page.close();
  }],
  ["a prescription in another name is not added until the family confirms it", async (browser) => {
    const page = await open(browser, 1360, 900);
    await page.goto(`${URL}/medicines`);
    await page.getByLabel("Checking in on").selectOption("raghavan");
    await page.getByRole("button", { name: /Arthritis/ }).click();
    await page.getByRole("alert").getByText("This prescription is for Sunita Sharma").waitFor();
    const add = page.getByRole("button", { name: /to the schedule$/ });
    assert.ok(await add.isDisabled());
    await audit(page, "desktop-scan-mismatch");
    await page.getByLabel("These medicines are for Appa").check();
    await add.click();
    await page.getByRole("heading", { name: "Schedule updated" }).waitFor();
    await page.close();
  }],
  ["an alert reaches a dashboard that is already open", async (browser) => {
    const dashboard = await open(browser, 1360, 900), call = await open(browser, 1360, 900);
    await dashboard.goto(URL);
    await dashboard.getByRole("heading", { level: 1 }).waitFor();
    assert.equal(await dashboard.getByRole("heading", { name: "Call Amma now." }).count(), 0);
    await call.goto(`${URL}/call`);
    await startTyping(call);
    await say(call, "मुझे चक्कर आ रहा है");
    // Sooner than the 10 second refresh, so this is the event.
    await dashboard.getByRole("heading", { name: "Call Amma now." }).waitFor({ timeout: 4000 });
    await call.close();
    await dashboard.close();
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
    await page.getByRole("region", { name: "Amma's day" }).getByText("Amlodipine").waitFor();
    await page.close();
  }],
  ["a language change is saved with a matching voice, and reset brings the family back", async (browser) => {
    const page = await open(browser, 1360, 900);
    await page.goto(`${URL}/settings`);
    await page.getByRole("radio", { name: /Bengali/ }).check({ force: true });
    await page.getByRole("button", { name: "Save changes" }).click();
    await page.getByText("Changes saved").waitFor();
    await page.reload();
    assert.equal(await page.getByLabel("Companion's voice").inputValue(), "roopa_bn_conversational");
    await page.getByRole("button", { name: "Reset to the sample family" }).click();
    await page.waitForTimeout(800); // the second button ignores a double-click
    await page.getByRole("button", { name: "Yes, delete everything" }).click();
    await page.getByText("The sample family is back").waitFor();
    await page.close();
  }],
  ...familySteps({ url: URL, open, audit }),
  ["the dev server passes writes through to the API", async (browser) => {
    const vite = spawn("npx", ["vite", "--port", "5179"], { cwd: "apps/web", env: { ...process.env, PORT }, stdio: "ignore", detached: true });
    try {
      const page = await open(browser, 1360, 900);
      const dev = "http://localhost:5179/settings";
      for (let i = 0; i < 50 && !(await fetch(dev).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 200));
      await page.goto(dev);
      await page.getByLabel("City", { exact: true }).fill("Nashik");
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
  ["a page that fails to load leaves the rest of the app standing", async (browser) => {
    const page = await open(browser, 1360, 900);
    expected.push(/dynamically imported module|ERR_FAILED|Failed to load resource/);
    await page.route("**/assets/Trends-*.js", (route) => route.abort());
    await page.goto(URL);
    await page.getByRole("link", { name: "Trends" }).click();
    await page.getByRole("alert").getByText("This page hit a problem").waitFor();
    await page.getByRole("link", { name: "Settings" }).click();
    await page.getByRole("heading", { name: "Amma's profile" }).waitFor();
    await page.close();
  }],
];

const server = await serve();
const browser = await chromium.launch({ channel: "chrome" });
let failed = 0;
const mine = steps.filter((_, i) => i % PARTS === PART - 1);
for (const [name, run] of mine) {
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
console.log(failed ? `${failed} of ${mine.length} failed` : `All ${mine.length} passed`);
process.exit(failed ? 1 : 0);
