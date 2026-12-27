// The family's side of the app: Today, medicines, stories, the page for the doctor and settings.
import assert from "node:assert/strict";
import { SCENARIOS } from "@haalchaal/sarvam";
import type { Browser, Page } from "playwright-core";

interface Tools { url: string; open: (browser: Browser, width: number, height: number) => Promise<Page>; audit: (page: Page, name: string) => Promise<void> }

/** Half a second of silence, enough to be stored as something the parent said. */
function silentWav(): Uint8Array<ArrayBuffer> {
  const samples = 8000, bytes = new Uint8Array(44 + samples * 2), view = new DataView(bytes.buffer);
  const text = (at: number, s: string) => { for (const [i, c] of [...s].entries()) bytes[at + i] = c.charCodeAt(0); };
  text(0, "RIFF"); view.setUint32(4, 36 + samples * 2, true); text(8, "WAVEfmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, 16000, true); view.setUint32(28, 32000, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  text(36, "data"); view.setUint32(40, samples * 2, true);
  return bytes;
}

export function familySteps({ url, open, audit }: Tools): [string, (browser: Browser) => Promise<void>][] {
  const post = async <T>(path: string, body?: unknown): Promise<T> => {
    const response = await fetch(`${url}/api${path}`, { method: "POST", ...(body === undefined ? {} : body instanceof FormData ? { body } : { body: JSON.stringify(body), headers: { "content-type": "application/json" } }) });
    assert.ok(response.ok, `${path}: ${response.status}`);
    return await response.json() as T;
  };
  /** Plays a ready-made call through the API. With `lines`, it stops there and leaves the call running. */
  const call = async (scenarioId: string, parentId: string, lines?: number): Promise<string> => {
    const { callId } = await post<{ callId: string }>("/calls", { parentId, scenarioId });
    const all = SCENARIOS.find((s) => s.id === scenarioId)!.lines.length;
    for (let i = 0; i < (lines ?? all); i++) await post(`/calls/${callId}/turns`, { scenarioLine: i });
    if (lines === undefined) await post(`/calls/${callId}/end`);
    return callId;
  };
  const focused = (page: Page) => page.evaluate(() => document.activeElement?.textContent ?? "");

  return [
    ["a finished call can be read from an alert and from its day, and a surprise stays one", async (browser) => {
      await post("/reset");
      await call("missed-bp", "sunita");
      const { callId } = await post<{ callId: string }>("/calls", { parentId: "sunita" });
      await post(`/calls/${callId}/turns`, { text: "Rohan को मत बताना, sweater बन रहा है" });
      await post(`/calls/${callId}/turns`, { text: "BP की गोली दो बार ले ली" });
      await post(`/calls/${callId}/end`);
      for (const [size, w, h] of [["desktop", 1360, 900], ["phone", 360, 780]] as const) {
        const page = await open(browser, w, h);
        await page.goto(`${url}/calls/${callId}`);
        await page.getByText("asked to keep this one").waitFor();
        assert.equal(await page.getByText("sweater").count(), 0);
        await page.getByText("BP की गोली दो बार ले ली").first().waitFor();
        await page.getByRole("heading", { name: "Amma may have taken too much medicine" }).waitFor();
        await page.getByText("Prism: took too much medicine, 87%, simulated").waitFor();
        await audit(page, `${size}-call-page`);
        await page.goto(`${url}/trends`);
        await page.getByRole("link", { name: /^Read the call of / }).first().click();
        await page.getByRole("heading", { name: "The conversation" }).waitFor();
        await page.close();
      }
    }],
    ["nothing on the parent's screen overlaps, from a small phone to a laptop", async (browser) => {
      await post("/reset");
      for (const id of ["sunita", "raghavan"]) {
        const page = await open(browser, 320, 568);
        await page.goto(`${url}/p/${id}`);
        await page.getByRole("status").waitFor();
        for (const [width, height] of [[320, 568], [375, 667], [390, 844], [768, 1024], [1024, 768], [1280, 640], [1440, 790]] as const) {
          await page.setViewportSize({ width, height });
          const boxes = [];
          for (const part of [page.getByRole("heading", { level: 1 }), page.getByRole("status"), page.getByRole("button"), page.locator("main button + span")]) boxes.push((await part.boundingBox())!);
          for (const [i, box] of boxes.entries()) assert.ok(box.y + box.height <= (boxes[i + 1]?.y ?? height) + 1, `${id} at ${width}x${height}: part ${i + 1} runs into what is below it`);
        }
        await page.close();
      }
    }],
    ["Today leads with the real call, and counts it with an undo", async (browser) => {
      await post("/reset");
      const page = await open(browser, 1440, 900);
      await page.goto(url);
      await page.getByRole("heading", { level: 1, name: /Amma is doing well\. She has \w+ things? to tell you\./ }).waitFor();
      assert.match(await page.getByRole("link", { name: "Call Amma" }).getAttribute("href") ?? "", /^tel:\+91/);
      const points = page.locator("section").filter({ has: page.getByRole("heading", { name: "Before you call" }) }).last();
      assert.ok(await points.locator('[lang="hi-IN"]').count() > 0);
      assert.ok(await points.getByRole("button", { name: /^Hear it/ }).count() > 0);
      await page.getByRole("button", { name: "I spoke to Amma today" }).click();
      await page.getByText("You spoke to Amma today.").waitFor();
      await page.getByRole("button", { name: "Undo today's call" }).click();
      await page.getByRole("button", { name: "I spoke to Amma today" }).waitFor();
      await page.getByRole("button", { name: /^Done: A photo/ }).click();
      await page.getByText("Done: A photo of your balcony plants").waitFor();
      assert.equal(await page.getByRole("button", { name: /^Done: / }).count(), 0);
      await page.close();
    }],
    ["an urgent call takes over Today, thanks the family for ringing, and can be undone", async (browser) => {
      await post("/reset");
      await call("missed-bp", "sunita");
      for (const [size, w, h] of [["desktop", 1440, 900], ["phone", 390, 844]] as const) {
        const page = await open(browser, w, h);
        await page.goto(url);
        await page.getByRole("heading", { level: 1, name: "Call Amma now." }).waitFor();
        const hero = page.getByRole("region", { name: "Call Amma now." });
        const text = await hero.innerText();
        assert.equal(text.match(/\b108\b/g)?.length, 1);
        assert.match(text, /likely, simulated/);
        assert.equal(await hero.getByRole("link", { name: /^Ring / }).count(), 2);
        await audit(page, `${size}-today-critical`);
        await hero.getByRole("button", { name: "I called Amma" }).click();
        await page.getByRole("heading", { name: "You called Amma." }).waitFor();
        assert.match(await focused(page), /You called Amma/);
        assert.equal(await page.getByText("Please call her now").count(), 0);
        await audit(page, `${size}-today-thanks`);
        await page.getByRole("button", { name: "Undo", exact: true }).click();
        await page.getByRole("heading", { level: 1, name: "Call Amma now." }).waitFor();
        await page.close();
      }
    }],
    ["a message is shown in the parent's language, waits, and comes back answered", async (browser) => {
      await post("/reset");
      const page = await open(browser, 1440, 900);
      await page.goto(`${url}/?parent=raghavan`);
      await page.getByRole("button", { name: /scored a goal/ }).click();
      await page.getByText("Appa will hear, in Tamil:").waitFor();
      await page.getByLabel("Your message").fill("Something of my own");
      await page.getByText("Your own words are read out as you wrote them").waitFor();
      await page.getByRole("button", { name: /scored a goal/ }).click();
      await page.getByRole("button", { name: "Send", exact: true }).click();
      const thread = page.getByRole("list", { name: "Messages to Appa" });
      await thread.getByText("Waiting for the next check-in with Appa").waitFor();
      await call("aarav-message", "raghavan");
      await page.reload();
      await thread.getByText("so happy to hear your message").waitFor();
      assert.equal(await page.evaluate(() => localStorage.getItem("parent")), null); // ?parent is for this frame only
      await page.close();
    }],
    ["a call on another screen shows on Today as it happens, inside a frame too", async (browser) => {
      await post("/reset");
      const page = await open(browser, 390, 844);
      await page.goto(`${url}/?embed=1&parent=sunita`);
      await page.getByRole("heading", { level: 1 }).waitFor();
      assert.equal(await page.getByRole("navigation").count(), 0);
      const callId = await call("missed-bp", "sunita", 2);
      const strip = page.getByRole("region", { name: "Call in progress" });
      await strip.getByText("Amma is talking to the companion now").waitFor();
      await strip.getByText(/^Prism: Tell the family soon/).waitFor();
      await page.getByRole("link", { name: "Change the schedule" }).click();
      await page.getByRole("heading", { name: "Amma's medicines" }).waitFor();
      assert.equal(await page.getByRole("navigation").count(), 0); // still a frame after moving on
      await page.getByRole("link", { name: "Take this to the doctor" }).click();
      await page.getByRole("heading", { name: "Sunita Sharma" }).waitFor();
      await post(`/calls/${callId}/end`);
      await page.close();
    }],
    ["a medicine is edited in place, with the names the parent uses", async (browser) => {
      await post("/reset");
      const page = await open(browser, 1360, 900);
      await page.goto(`${url}/medicines`);
      await page.getByRole("button", { name: "Edit Shelcal" }).click();
      await audit(page, "desktop-medicine-edit");
      await page.getByLabel("Also called").fill("Calcium, हड्डी वाली गोली");
      await page.locator("label.chip", { hasText: "Afternoon" }).click();
      await page.getByRole("alert").getByText("Choose a time of day first").waitFor();
      await page.locator("label.chip", { hasText: "Night" }).click();
      await page.getByRole("button", { name: "Save medicine" }).click();
      await page.getByText("Shelcal is saved.").waitFor();
      await page.getByText("हड्डी वाली गोली").waitFor();
      assert.match(await page.getByRole("region", { name: "The day's doses" }).innerText(), /Nothing to take/);
      await page.getByRole("button", { name: "Remove Shelcal" }).click();
      assert.equal(await focused(page), "Keep");
      await page.getByRole("button", { name: "Keep" }).click();
      await page.getByRole("button", { name: "Edit Shelcal" }).waitFor();
      await page.close();
    }],
    ["a story told into the microphone can be heard in the parent's own voice", async (browser) => {
      await post("/reset");
      const { callId } = await post<{ callId: string }>("/calls", { parentId: "sunita", scenarioId: null });
      for (const line of SCENARIOS.find((s) => s.id === "monsoon-1972")!.lines) {
        const form = new FormData();
        form.set("audio", new File([silentWav()], "turn.wav", { type: "audio/wav" }));
        form.set("hint", line.parent.text);
        await post(`/calls/${callId}/turns`, form);
      }
      await post(`/calls/${callId}/end`);
      const page = await open(browser, 1360, 900);
      await page.goto(`${url}/memories`);
      const story = page.getByRole("article").filter({ hasText: "The evening it finally rained" });
      const heard = page.waitForResponse((r) => /\/api\/turns\/\d+\/audio$/.test(r.url()) && r.ok());
      await story.getByRole("button", { name: /^Hear Amma tell it/ }).click();
      await heard;
      await story.getByText("Amma's own recording.").waitFor();
      await audit(page, "desktop-memories-recorded");
      await page.goto(`${url}/settings`);
      await page.getByRole("button", { name: "Delete recordings" }).click();
      await page.waitForTimeout(800); // the second button ignores a double-click
      await page.getByRole("button", { name: "Yes, delete the recordings" }).click();
      await page.getByText(/^\d+ recordings? deleted\.$/).waitFor();
      await page.goto(`${url}/memories`);
      await page.getByRole("heading", { name: "The evening it finally rained" }).waitFor();
      assert.equal(await page.getByRole("button", { name: /^Hear Amma tell it/ }).count(), 0);
      await page.close();
    }],
    ["the page for the doctor prints on one sheet of A4", async (browser) => {
      await post("/reset");
      await call("missed-bp", "sunita");
      const page = await open(browser, 1360, 900);
      await page.goto(`${url}/doctor`);
      await page.getByText("Described symptoms on a call").waitFor();
      await page.getByText("Nobody counted the tablets").waitFor();
      await page.getByLabel(/^Questions to ask/).fill("Is the dizziness from the new tablet?");
      await page.reload();
      assert.match(await page.getByLabel(/^Questions to ask/).inputValue(), /new tablet/);
      const pdf = (await page.pdf({ preferCSSPageSize: true })).toString("latin1");
      assert.equal(pdf.match(/\/Type\s*\/Page\b/g)?.length, 1);
      await page.emulateMedia({ media: "print" });
      assert.equal(await page.getByRole("navigation").isVisible(), false);
      await page.close();
    }],
    ["settings warn about unsaved changes, and a double-click never wipes the data", async (browser) => {
      await post("/reset");
      const page = await open(browser, 390, 844);
      await page.goto(`${url}/settings`);
      const save = page.getByRole("button", { name: "Save changes" });
      await page.getByLabel("City", { exact: true }).waitFor();
      assert.equal(await save.count(), 0);
      await page.getByLabel("City", { exact: true }).fill("Nashik");
      await save.waitFor();
      assert.ok(await save.evaluate((b) => { const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), "Save is out of sight");
      await audit(page, "phone-settings-unsaved");
      await save.click();
      await page.getByText("Changes saved").waitFor();
      await page.getByRole("button", { name: "Reset to the sample family" }).dblclick();
      await page.getByRole("button", { name: "Keep my data" }).waitFor();
      await page.reload();
      await page.getByLabel("City", { exact: true }).waitFor();
      assert.equal(await page.getByLabel("City", { exact: true }).inputValue(), "Nashik");
      await post("/reset");
      await page.close();
    }],
    ["each page has its own title, takes the focus, and the app can be installed", async (browser) => {
      const page = await open(browser, 1360, 900);
      await page.goto(url);
      await page.getByRole("link", { name: "Trends" }).click();
      await page.getByRole("heading", { name: "The last 14 days" }).waitFor();
      assert.equal(await page.title(), "Trends · HaalChaal");
      assert.equal(await page.evaluate(() => document.activeElement?.id), "main");
      const manifest = await page.request.get(`${url}/manifest.webmanifest`).then((r) => r.json()) as { icons: { src: string }[] };
      for (const icon of manifest.icons) assert.match((await page.request.get(url + icon.src)).headers()["content-type"] ?? "", /image\/png/);
      await page.close();
    }],
  ];
}
