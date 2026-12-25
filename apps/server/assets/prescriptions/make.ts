// Draws the eye-drops sample. Usage, from the repo root: npx tsx apps/server/assets/prescriptions/make.ts
// Needs Google Chrome, and the Georgia and Bradley Hand fonts that come with macOS.
// Keep packages/sarvam/src/samples.ts in step: Demo Mode must say exactly what the picture says.
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const line = (n: number, top: number, name: string, dose: string, pattern: string, days: string, use: string) => `
  <div class="ink" style="left:81px;top:${top}px">${n}. ${name}, ${dose}</div>
  <div class="ink" style="left:125px;top:${top + 41}px">${pattern}</div>
  <div class="ink" style="left:285px;top:${top + 41}px">${days} &nbsp;&nbsp; (${use})</div>`;

const page = `<!DOCTYPE html><meta charset="utf-8"><style>
  body { margin: 0; width: 900px; height: 1180px; background: #fefbf4; position: relative; font: 20px Georgia, serif; color: #222; }
  div, hr { position: absolute; white-space: nowrap; margin: 0; }
  .green { color: #22634a; } .ink { font: 25px "Bradley Hand"; color: #1c2f86; }
  span { font: 23px "Bradley Hand"; color: #1c2f86; }
  hr { border: 0; height: 1px; background: #bbb; }
</style>
<div class="green" style="left:56px;top:42px;font:bold 34px Georgia">Nethra Eye Hospital</div>
<div class="green" style="left:56px;top:88px;font-size:20px">நேத்ரா கண் மருத்துவமனை</div>
<div class="green" style="right:56px;top:44px;text-align:right;line-height:25px;font-size:18px"><b>Dr. S. Venkataraman</b><br>MBBS, MS (Ophthalmology)<br>Reg. No. TNMC-SAMPLE-0000<br>Mylapore, Chennai</div>
<hr style="left:0;right:0;top:155px;height:3px;background:#22634a">
<div style="left:56px;top:176px">Name: <span>Raghavan Iyer</span></div>
<div style="left:398px;top:176px">Age/Sex: <span>78 / M</span></div>
<div style="right:56px;top:176px">Date: <span>08/12/2026</span></div>
<hr style="left:0;right:0;top:221px">
<div class="ink" style="left:56px;top:244px">Post cataract surgery, right eye</div>
<div class="green" style="left:56px;top:284px;font:bold 60px Helvetica">℞</div>
${line(1, 362, "E/D Moxifloxacin 0.5%", "1 drop R/E", "1 - 1 - 1", "x 7 days", "infection")}
${line(2, 464, "E/D Prednisolone acetate 1%", "1 drop R/E", "1 - 1 - 1", "x 21 days", "swelling")}
${line(3, 570, "E/D Carboxymethylcellulose 0.5%", "1 drop B/E", "1 - 0 - 1", "x 30 days", "dryness")}
<div class="ink" style="left:56px;top:680px;line-height:31px;font-size:23px">Adv:<br>&nbsp; - Dark glasses outdoors<br>&nbsp; - Do not rub the eye<br>&nbsp; - No head bath for 10 days<br>&nbsp; - 5 minutes between two drops<br>&nbsp; - Review after 1 week</div>
<div class="ink" style="right:70px;top:1018px;font-size:32px;transform:rotate(-5deg)">S. Venkataraman</div>
<div style="right:120px;top:1060px;font-size:17px">Signature</div>
<hr style="left:56px;right:56px;top:1116px">
<div style="left:56px;top:1129px;font:15px Helvetica;color:#8a3b22">SAMPLE for the HaalChaal demo. The doctor, clinic and patient are made up. Not a valid prescription.</div>`;

const browser = await chromium.launch({ channel: "chrome" });
const tab = await browser.newPage({ viewport: { width: 900, height: 1180 } });
await tab.setContent(page);
await tab.screenshot({ path: fileURLToPath(new URL("eye-drops.png", import.meta.url)) });
await browser.close();
