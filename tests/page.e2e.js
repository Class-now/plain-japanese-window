// Run: node tests/page.e2e.js [screenshot-dir]
// Opens index.html in Chromium. 1) demo mode: the check panel says every number is kept.
// 2) Gemini mode with the API answer mocked: a reply that drops the rain date is flagged, and the
//    photo-only path checks against the model's own transcription (field `original`).
const { chromium } = require("playwright");
const path = require("node:path");
const assert = require("node:assert");

const page_url = "file://" + path.join(__dirname, "..", "index.html") + "?ui=en";
const shots = process.argv[2];

const reply = obj => ({
  status: 200, contentType: "application/json",
  body: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] })
});

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1000, height: 1400 } });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));

  // 1) demo mode
  await page.goto(page_url);
  await page.click("#sample");
  await page.waitForSelector("#checkcard", { state: "visible" });
  let sum = await page.textContent("#checksum");
  assert.match(sum, /^✓ Every number/);
  assert.strictEqual(await page.locator("#check li").count(), 2);
  assert.strictEqual(await page.locator("#check li.warn").count(), 0);
  if (shots) await page.screenshot({ path: path.join(shots, "check-demo.png"), fullPage: true });

  // 2a) Gemini mode, pasted text, the model drops the rain date
  let next = null;
  await page.route("https://generativelanguage.googleapis.com/**", route => route.fulfill(reply(next)));
  await page.fill("#key", "dummy-key-for-test");
  await page.fill("#text", "遠足のお知らせ\n11月20日に遠足に行きます。集合: 午前8時半\n費用: 500円\n雨天の場合は11月24日に延期します。");
  next = { easy: "11月20日に　えんそくに　行きます。ごぜん8時半に　来てください。500円を　もってきてください。",
    native: "Trip on November 20 at 8:30 a.m. Bring 500 yen.", todo: [], original: "(ignored: pasted text wins)" };
  await page.click("#go");
  await page.waitForFunction(() => document.getElementById("status").textContent.includes("Made with Gemini"));
  sum = await page.textContent("#checksum");
  assert.match(sum, /^⚠/);
  const warn = await page.locator("#check li.warn").allTextContents();
  assert.strictEqual(warn.length, 1);
  assert.match(warn[0], /11月24日/);
  assert.match(await page.textContent("#checknote"), /fixed rules/);
  if (shots) await page.screenshot({ path: path.join(shots, "check-flagged.png"), fullPage: true });

  // 2b) photo only: no pasted text, the check uses the model's transcription
  await page.fill("#text", "");
  await page.setInputFiles("#file", { name: "letter.png", mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64") });
  await page.waitForFunction(() => document.getElementById("prev").style.display === "block");
  next = { easy: "12月31日までに　しらせてください。", native: "Tell them by December 31.",
    todo: [{ what: "しらせる", when: "12月31日まで", note: "" }], original: "住所が変わった方は届け出てください。" };
  await page.click("#go");
  await page.waitForFunction(() => document.getElementById("easy").textContent.includes("しらせて"));
  const warn2 = await page.locator("#check li.warn").allTextContents();
  assert.strictEqual(warn2.length, 1);
  assert.match(warn2[0], /12月31日.*not in the letter/);
  assert.match(await page.textContent("#checknote"), /transcription/);

  // the Japanese screen
  await page.click("#ui");
  assert.match(await page.textContent("#t-check"), /原文との照合/);

  assert.deepStrictEqual(errors, []);
  await browser.close();
  console.log("page.e2e: all OK");
})().catch(e => { console.error(e); process.exit(1); });
