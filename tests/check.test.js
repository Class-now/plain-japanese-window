// Run: node --test tests/
// Twelve letters of the kinds people bring to an international-exchange counter, each with a model output.
// Some outputs are good, some drop or invent a date or an amount. The checker must tell which.
const test = require("node:test");
const assert = require("node:assert");
const path = require("node:path");
const { check, extract, kanjiToNumber, normalize } = require(path.join(__dirname, "..", "check.js"));
const letters = require(path.join(__dirname, "letters.json"));

const ids = list => list.map(f => f.kind + ":" + f.key).sort();

for (const L of letters) {
  test(L.id + " — " + L.about, () => {
    const r = check(L.original, L.out);
    assert.strictEqual(r.facts.length, L.expect.facts, "facts found: " + JSON.stringify(ids(r.facts)));
    assert.deepStrictEqual(ids(r.missing), [...L.expect.missing].sort(), "missing");
    assert.deepStrictEqual(ids(r.added), [...L.expect.added].sort(), "added");
    assert.strictEqual(r.ok, L.expect.missing.length === 0 && L.expect.added.length === 0);
  });
}

test("kanji numerals", () => {
  assert.strictEqual(kanjiToNumber("一万二千四百"), 12400);
  assert.strictEqual(kanjiToNumber("十五"), 15);
  assert.strictEqual(kanjiToNumber("二十"), 20);
  assert.strictEqual(kanjiToNumber("二〇二六"), 2026);
  assert.strictEqual(kanjiToNumber("三千"), 3000);
});

test("words that look like numerals are left alone", () => {
  // 一番 (most), 十分 (enough) without 時 before it, 一緒 (together)
  const f = extract("一番大切なのは、十分に休むことです。一緒に来てください。");
  assert.deepStrictEqual(f, []);
  assert.ok(normalize("一番").includes("一番"));
});

test("a fiscal year (令和8年度) is not a date", () => {
  assert.deepStrictEqual(extract("令和8年度の保険料"), []);
});

test("impossible dates and times are ignored", () => {
  assert.deepStrictEqual(extract("13月40日 25:70"), []);
});
