/* Plain Japanese Window — fact check against the original letter.
 *
 * A rewrite or a translation can silently drop or change the one thing that matters
 * in an official letter: the amount, the date, the time or the phone number.
 * This file pulls those facts out of the original text with plain rules (no AI),
 * and checks that each one is still in the plain-Japanese version and the to-do list,
 * and that the output has not added a date or an amount that is not in the letter.
 *
 * Works in the browser (window.PJWCheck) and in Node (module.exports) for the tests.
 */
(function (root) {
  "use strict";

  const KD = { "〇": 0, "零": 0, "一": 1, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9 };
  const KU = { "十": 10, "百": 100, "千": 1000 };

  // 一万二千四百 -> 12400, 二〇二六 -> 2026, 十五 -> 15
  function kanjiToNumber(s) {
    if (/^[〇零一二三四五六七八九]+$/.test(s) && s.length > 1) {
      return Number([...s].map(c => KD[c]).join(""));
    }
    let total = 0, section = 0, digit = 0;
    for (const c of s) {
      if (c in KD) digit = KD[c];
      else if (c in KU) { section += (digit || 1) * KU[c]; digit = 0; }
      else if (c === "万") { total += (section + digit || 1) * 10000; section = 0; digit = 0; }
    }
    return total + section + digit;
  }

  // NFKC (full-width digits, ：, －), kanji numerals before a unit, hiragana spellings used in plain Japanese.
  function normalize(text) {
    let t = String(text || "").normalize("NFKC");
    t = t.replace(/[‐‑‒–—―ー−](?=\d)/g, "-");
    t = t.replace(/[〇零一二三四五六七八九十百千万]+(?=[円年月日時分])/g, m => String(kanjiToNumber(m)));
    t = t.replace(/(\d+)万(\d*)円/g, (_, a, b) => String(Number(a) * 10000 + Number(b || 0)) + "円");
    t = t.replace(/えん/g, "円").replace(/ごご/g, "午後").replace(/ごぜん/g, "午前");
    t = t.replace(/[　]/g, " ");
    return t;
  }

  function extract(text) {
    const t = normalize(text);
    const facts = [];
    const seen = new Set();
    const add = (kind, key, label) => {
      const id = kind + ":" + key;
      if (seen.has(id)) return;
      seen.add(id);
      facts.push({ kind, key, label });
    };

    // dates: 令和8年12月15日 / 2026年12月15日 / 12月15日 / 2026/12/15 / 12/15
    const dateRe = /(?:(令和|平成|れいわ)?\s*(\d{1,4}|元)\s*年\s*)?(\d{1,2})\s*月\s*(\d{1,2})\s*日/g;
    let m;
    while ((m = dateRe.exec(t))) {
      const mo = Number(m[3]), d = Number(m[4]);
      if (mo < 1 || mo > 12 || d < 1 || d > 31) continue;
      add("date", mo + "/" + d, m[0].replace(/\s+/g, ""));
    }
    const slashRe = /(?<![\d/])(?:(\d{4})\/)?(\d{1,2})\/(\d{1,2})(?![\d/])/g;
    while ((m = slashRe.exec(t))) {
      const mo = Number(m[2]), d = Number(m[3]);
      if (mo < 1 || mo > 12 || d < 1 || d > 31) continue;
      add("date", mo + "/" + d, m[0]);
    }

    // amounts: 12,400円 / 12400 円 / 1万2400円 (after normalize)
    const yenRe = /(\d{1,3}(?:,\d{3})+|\d+)\s*円/g;
    while ((m = yenRe.exec(t))) {
      const v = Number(m[1].replace(/,/g, ""));
      add("amount", String(v), v.toLocaleString("en-US") + "円");
    }

    // times: 午後5時30分 / 17時 / 9:00 / 17:15
    const timeRe = /(午前|午後)?\s*(\d{1,2})\s*時\s*(?:(\d{1,2})\s*分|半)?/g;
    while ((m = timeRe.exec(t))) {
      let h = Number(m[2]);
      const min = m[0].includes("半") ? 30 : Number(m[3] || 0);
      if (m[1] === "午後" && h < 12) h += 12;
      if (h > 24 || min > 59) continue;
      add("time", h + ":" + String(min).padStart(2, "0"), m[0].replace(/\s+/g, ""));
    }
    const colonRe = /(?<![\d:])(\d{1,2}):(\d{2})(?![\d:])/g;
    while ((m = colonRe.exec(t))) {
      const h = Number(m[1]), min = Number(m[2]);
      if (h > 24 || min > 59) continue;
      add("time", h + ":" + m[2], m[0]);
    }

    // phone numbers: 03-1234-5678 / 0120-123-456 / (03)1234-5678
    const telRe = /(?<!\d)\(?0\d{1,4}\)?[-\s]?\d{1,4}-\d{3,4}(?!\d)/g;
    while ((m = telRe.exec(t))) {
      add("phone", m[0].replace(/\D/g, ""), m[0]);
    }
    return facts;
  }

  // Digits only, for checking a translation whose date words we cannot read (December 15, 15 tháng 12 ...).
  function digitsIn(text) {
    return String(text || "").normalize("NFKC").replace(/(\d)[.,\s](?=\d{3}(?!\d))/g, "$1");
  }

  function hasNumber(text, n) {
    return new RegExp("(?<!\\d)" + n + "(?!\\d)").test(digitsIn(text));
  }

  // Is a fact from the letter present in the output?
  function present(fact, outFacts, nativeText) {
    if (outFacts.some(f => f.kind === fact.kind && f.key === fact.key)) return true;
    // amounts and phone numbers can also be checked in the translation by digits
    if (!nativeText) return false;
    if (fact.kind === "amount") return hasNumber(nativeText, fact.key);
    if (fact.kind === "phone") return nativeText.replace(/\D/g, "").includes(fact.key);
    return false;
  }

  /**
   * @param {string} original  text of the letter (pasted, or the model's own transcription of the photo)
   * @param {{easy:string, native?:string, todo?:Array<{what:string, when:string, note?:string}>}} out
   * @returns {{facts:Array, kept:Array, missing:Array, added:Array, ok:boolean}}
   */
  function check(original, out) {
    const facts = extract(original);
    const jaOut = [out.easy || ""].concat((out.todo || []).map(x => (x.what || "") + " " + (x.when || ""))).join("\n");
    const outFacts = extract(jaOut);
    const kept = [], missing = [];
    for (const f of facts) (present(f, outFacts, out.native) ? kept : missing).push(f);
    const srcKeys = new Set(facts.map(f => f.kind + ":" + f.key));
    // a date or amount in the output that the letter does not have = invented
    const added = outFacts.filter(f => (f.kind === "date" || f.kind === "amount") && !srcKeys.has(f.kind + ":" + f.key));
    return { facts, kept, missing, added, ok: missing.length === 0 && added.length === 0 };
  }

  const api = { normalize, extract, check, kanjiToNumber };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PJWCheck = api;
})(typeof window !== "undefined" ? window : globalThis);
