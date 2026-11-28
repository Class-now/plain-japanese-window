# Plain Japanese Window (やさしい日本語の窓口)

Take a photo of a Japanese letter. Gemini turns it into three things on one screen:

1. **Plain Japanese** (やさしい日本語): short sentences, simple words, mostly hiragana.
2. **Your language**: a natural translation (English, 简体中文, Tiếng Việt, 한국어, Português, Español, Filipino, नेपाली).
3. **What to do**: at most three actions, each with "by when". If the letter gives no deadline, the app says so instead of guessing.
4. **Check against the original**: every amount, date, time and phone number in the letter is listed with ✓ (still there) or ⚠ (missing from the plain Japanese and the to-do list). A date or an amount that the output has but the letter does not is also flagged ⚠, because it may have been invented.

Plain Japanese and your language sit side by side, so a Japanese coworker, landlord or teacher can look at the same screen and say "is this the part?".

## Run it

It is a static page (`index.html` and `check.js`) with no build step and no dependencies.

```
open index.html          # or: python3 -m http.server 8000
```

- **Demo mode**: with no API key, the "Try a sample letter" button shows a prepared result for a municipal health-insurance notice. Everything works offline.
- **Gemini mode**: paste a Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey). The key is kept in `sessionStorage` of the current tab and is sent only to `generativelanguage.googleapis.com`. Nothing is stored on a server, and no key is in this repository.
- **Language of the screen**: the button in the top right switches Japanese / English. `?ui=en` opens the English screen directly.

## How it works

One call to Gemini Flash (`gemini-3.5-flash`, falling back to other current Flash models if one is busy) with the photo (inline image) and/or pasted text, a system prompt, and a JSON response schema (`easy`, `native`, `todo[{what, when, note}]`, `original`). The page renders the JSON in three panels. The code is in `index.html` (about 220 lines).

The fourth panel does not use AI. `check.js` (about 140 lines) pulls amounts (12,400円, 1万200円, 一万二千五百円), dates (令和8年12月15日, 2026/12/1, 十二月二十五日), times (午前8時半, 午後3時, 17:15) and phone numbers out of the original with fixed rules, after normalizing full-width digits and kanji numerals, and looks for each one in the plain Japanese and the to-do list (amounts and phone numbers also in the translation, by digits). It compares against the pasted text, or, for a photo, against `original`, Gemini's own word-for-word transcription.

## Tests

```
node --test tests/check.test.js      # 16 tests, no dependencies
node tests/page.e2e.js               # browser test, needs Playwright
```

`tests/letters.json` holds twelve letters of the kinds people bring to an international-exchange counter (health insurance, resident tax in four installments, a school trip, a pension notice, bulky-garbage pickup, a health check, a garbage-day change), each with a model output. Five outputs are wrong on purpose: three installments dropped, a rain date dropped, a deadline invented for a letter that has none, an amount copied as 1,240 instead of 12,400, a phone number left out. The unit tests require the checker to flag exactly those, and nothing in the seven correct outputs. The browser test runs the page with the Gemini reply mocked and checks the panel for pasted text, for a photo, and in demo mode.

## Limits

- Machine translation can be wrong. The check panel catches a dropped or changed number, not a wrong meaning: "pay" translated as "you will be paid" passes it. The original photo stays on screen for that reason.
- For a photo, the check compares the output with Gemini's own transcription, so a digit misread from the photo is not caught. Pasting the text avoids this.
- The rules know the common ways official letters write numbers; a date written only as a weekday ("next Monday") or a range written in words is not extracted.
- Blurry or handwritten letters may be misread.
- The letter is sent to the Gemini API. Do not use it for documents you are not allowed to share.

## License

MIT. See `LICENSE`.
