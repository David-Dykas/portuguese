# Portuguese Trainer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A phone-first web app for learning Brazilian Portuguese from Dave's top-2,000 word list: daily 10 words typed 10 times, spoken checks, spaced reviews and sentence practice, hosted on GitHub Pages.

**Architecture:** Static site, no build step. Pure logic lives in small ES modules under `js/` (CSV parsing, answer checking, spacing, saved state, session building), each tested with Node's built-in test runner. Browser-only parts (voice, mic, screens) sit in `js/speech.js` and `js/ui.js` and are checked by hand in Chrome.

**Tech Stack:** HTML, CSS, vanilla JavaScript ES modules; Node 24 `node --test` for tests; Chrome `speechSynthesis` and `webkitSpeechRecognition`; GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-12-16-portuguese-trainer-design.md`

## Global Constraints

- Brazilian Portuguese: voice and recogniser language `pt-BR`.
- Review cap: at most **60** reviews a day.
- Spacing gaps in days: **1, 3, 7, 14, 30, 60, 120**; wrong sends a word back to box 1 (gap 1).
- 10 new words per Day, each typed **10** times; spoken check allows **3** misses, then moves on and marks the word for an early review (box 1, due tomorrow).
- The app only moves to the next Day after the current one is finished; skipping calendar days loses or doubles nothing.
- "Days done" = count of distinct local dates with a finished session; never resets.
- Dates are local calendar days as `YYYY-MM-DD` built from local date parts, never `toISOString`.
- Accents count when typing: a missing accent is wrong in the 10x drill, right (with a note) in reviews. Spoken matching ignores case, punctuation and accents.
- No speech feature is faked: if the voice or recogniser is missing, say so and skip that step.
- Progress lives in `localStorage` key `pt-trainer-v1`; never in the repo. No em dashes in any copy.
- `data/top2000.csv` stays exactly as Dave supplied it.

## Review Focus

1. CSV rows with quoted commas and doubled quotes (`"top; ""em cima"" = on top"`) and the BOM on the header: must parse to the right English text. Test in Task 1.
2. Coming back after several skipped days: still on the same Day, reviews capped at 60, days-done unchanged until the session is finished. Test in Task 4.
3. Finishing two sessions on one date (extra day button) counts as one day done. Test in Task 3.
4. A pasted progress code that is garbage or from a newer version: rejected with a message, current progress untouched. Test in Task 3.
5. Recogniser returns a sentence with different punctuation or capitals ("Bom dia!" vs "bom dia"): counts as right. Test in Task 2.

---

### Task 1: Word list loader

**Files:**
- Create: `js/words.js`, `test/words.test.js`, `package.json` (`{"type":"module","scripts":{"test":"node --test"}}`)

**Interfaces:**
- Produces: `parseWords(csvText: string) -> Array<{rank:number, pt:string, en:string, day:number}>` sorted by rank; `wordsForDay(words, day:number) -> Array` (the 10 for that Day).

- [ ] **Step 1: Write the failing tests** in `test/words.test.js`, reading the real `data/top2000.csv`:
  - length is 2000, `words[0]` deep-equals `{rank:1, pt:'de', en:'of, from', day:1}`.
  - rank 549 `en` equals `top; "em cima" = on top`.
  - rank 1997 `pt` equals `invés`, `en` equals `"ao invés de" = instead of`.
  - `wordsForDay(words, 200).length === 10` and every Day 1..200 has exactly 10.
- [ ] **Step 2: Run** `npm test` and expect failure (module not found).
- [ ] **Step 3: Implement** a small quote-aware CSV parser (handles `""` inside quotes, strips a leading BOM, ignores a trailing empty line).
- [ ] **Step 4: Run** `npm test`, expect pass.
- [ ] **Step 5: Commit** `git commit -m "Word list loader"`.

### Task 2: Answer checking

**Files:**
- Create: `js/check.js`, `test/check.test.js`

**Interfaces:**
- Produces: `checkTyped(input:string, target:string) -> 'right'|'accent'|'wrong'`; `checkSpoken(alternatives:string[], target:string) -> boolean`; `fold(s:string) -> string` (lower case, accents stripped, punctuation removed, spaces collapsed).

- [ ] **Step 1: Failing tests:**
  - `checkTyped(' Não ', 'não') === 'right'`; `checkTyped('nao', 'não') === 'accent'`; `checkTyped('e', 'é') === 'accent'`; `checkTyped('nos', 'não') === 'wrong'`; `checkTyped('', 'não') === 'wrong'`.
  - `checkSpoken(['Bom dia!'], 'bom dia') === true`; `checkSpoken(['bom tia', 'Bom dia.'], 'Bom dia') === true`; `checkSpoken(['boa noite'], 'bom dia') === false`; `checkSpoken([], 'é') === false`.
- [ ] **Step 2: Run** `npm test`, expect failure.
- [ ] **Step 3: Implement** with `normalize('NFD')` and removing combining marks for `fold`; typed check compares trimmed lower case first, then folded.
- [ ] **Step 4: Run** `npm test`, expect pass.
- [ ] **Step 5: Commit** `"Answer checking"`.

### Task 3: Spacing and saved progress

**Files:**
- Create: `js/srs.js`, `js/state.js`, `test/srs.test.js`, `test/state.test.js`

**Interfaces:**
- Produces (`srs.js`): `GAPS = [1,3,7,14,30,60,120]`; `addDays(date:string, n:number) -> string`; `today(d = new Date()) -> string` (local `YYYY-MM-DD`); `grade(card:{box:number,due:string}|undefined, correct:boolean, date:string) -> {box, due}` (new card = box 0; correct moves box up by one, capped at index 6, due = date + GAPS[newBox]; wrong = box 0, due = date + 1).
- Produces (`state.js`): `newState() -> {v:1, day:1, cards:{}, done:[]}` (`cards` keyed by rank); `finishSession(state, date) -> state` (adds date to `done` if absent); `daysDone(state) -> number`; `exportCode(state) -> string` (base64 of JSON, UTF-8 safe); `importCode(code) -> state` (throws `Error('bad code')` if not valid JSON, `v !== 1`, or missing `day`/`cards`/`done`); `load(storage) -> state` and `save(storage, state)` using key `pt-trainer-v1`, `load` returning `newState()` when storage is missing, empty or throws.

- [ ] **Step 1: Failing tests:**
  - `grade(undefined, true, '2026-12-16')` deep-equals `{box:1, due:'2026-12-19'}`; a box 6 card answered right stays box 6 with due +120; wrong from box 4 gives `{box:0, due:'2026-12-17'}`; `addDays('2026-12-31', 1) === '2027-01-01'`.
  - `finishSession` twice on `'2026-12-16'` gives `daysDone === 1`; after `'2026-12-20'` it is 2 (skipped days do not reset).
  - `importCode(exportCode(s))` deep-equals `s` for a state containing `não` in a field; `importCode('rubbish')` throws; `importCode(btoa(JSON.stringify({v:2})))` throws.
  - `load` with a fake storage whose `getItem` throws returns `newState()`.
- [ ] **Step 2: Run** `npm test`, expect failure.
- [ ] **Step 3: Implement** both modules (`addDays` with local `Date(y, m-1, d)` arithmetic).
- [ ] **Step 4: Run** `npm test`, expect pass.
- [ ] **Step 5: Commit** `"Spacing and saved progress"`.

### Task 4: Building the day's session

**Files:**
- Create: `js/session.js`, `test/session.test.js`

**Interfaces:**
- Consumes: `wordsForDay` (Task 1), `GAPS`/`grade` (Task 3), state shape (Task 3).
- Produces: `dueReviews(state, words, date, cap = 60) -> word[]` (cards with `due <= date`, oldest due first, then by rank, at most `cap`); `buildSession(state, words, sentences, date) -> {reviews: word[], newWords: word[], sentences: object[]}` where `newWords = wordsForDay(words, state.day)` (empty after Day 200) and `sentences = sentences[String(state.day)] ?? []`; `completeNewDay(state, date) -> state` (day + 1, then `finishSession`); `exerciseFor(word, i) -> 'type'|'listen'|'say'` (rotates by `(rank + i) % 3`).

- [ ] **Step 1: Failing tests:**
  - 80 cards all due `'2026-12-10'`: `dueReviews(..., '2026-12-16').length === 60`, first is lowest rank.
  - A state on day 5 with no session for 4 calendar days: `buildSession(...).newWords` are ranks 41 to 50 (Day 5 again, no doubling).
  - `completeNewDay` moves day 5 to 6 and records the date once.
  - Day 201: `newWords` is `[]`.
- [ ] **Step 2: Run** `npm test`, expect failure.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test`, expect pass.
- [ ] **Step 5: Commit** `"Daily session builder"`.

### Task 5: Sentences for Days 1 to 30 and their checker

**Files:**
- Create: `data/sentences.json`, `tools/check-sentences.mjs`, `test/sentences.test.js`

**Interfaces:**
- Produces: `data/sentences.json` shaped `{"1": [{"pt": "...", "en": "...", "kind": "repeat"|"say"|"gap"|"meaning", "gap": "word or null", "extra": {"word": "gloss"}}], ...}`; `checkSentences(sentences, words) -> string[]` (problems list, empty = all good) exported from `tools/check-sentences.mjs`, which also runs as a CLI and exits 1 on problems.

- [ ] **Step 1: Failing test:** `checkSentences(real sentences, real words)` returns `[]`; and a fake Day 1 sentence using `casa` (Day 40ish) without an `extra` gloss returns one problem naming `casa`.
- [ ] **Step 2: Run** `npm test`, expect failure.
- [ ] **Step 3: Implement the checker:** tokenise each `pt` with `fold` (Task 2), every token must be a word of Days 1..that Day, or a key of `extra`. A `gap` word must appear in the sentence.
- [ ] **Step 4: Write Days 1 to 30**, 3 to 5 natural Brazilian sentences each, mixing the four kinds, using `você`, `a gente`, `tá` style everyday Brazilian phrasing where the words allow; early Days lean on glossed extras.
- [ ] **Step 5: Run** `node tools/check-sentences.mjs` and `npm test`, expect no problems and pass.
- [ ] **Step 6: Commit** `"Sentences for Days 1 to 30"`.

### Task 6: Voice and mic

**Files:**
- Create: `js/speech.js`

**Interfaces:**
- Produces: `canSpeak() -> boolean`; `speak(text:string, rate = 0.9) -> Promise<void>` (picks a `pt-BR` voice, Google first; rejects `Error('no pt-BR voice')` if none after voices load); `canListen() -> boolean`; `listen() -> Promise<string[]>` (`webkitSpeechRecognition`, `lang='pt-BR'`, `maxAlternatives=5`, one result, rejects on error or no speech).

- [ ] **Step 1: Implement.** Browser-only, no Node test.
- [ ] **Step 2: Check by hand** in Chrome on `http://localhost` (served with `npx serve .` or `python -m http.server`): a test button speaks `não` in a Brazilian voice and a listen button returns what was said.
- [ ] **Step 3: Commit** `"Voice and mic"`.

### Task 7: Screens

**Files:**
- Create: `index.html`, `css/style.css`, `js/ui.js`, `manifest.json` (name "Português", standalone, green/yellow icon as inline SVG data)

**Interfaces:**
- Consumes: everything above.

Screens, one big card at a time, phone first:
1. **Home:** Day N of 200, days done, words learned (cards with box >= 1), due today, Start button; Progress button.
2. **Reviews:** per word, `exerciseFor` decides: type from English, hear and type, or say from English. Right/wrong via `checkTyped` (review rules: `'accent'` counts right with "watch the accent") or `checkSpoken`; `grade` and save after each answer.
3. **New words:** word, English, play button; input with ten dots filling as each exact (`'right'`) typing lands, wrong shows target vs typed; then mic check (3 misses then mark box 0 due tomorrow); then a quiz of the 10 (English to typed Portuguese) which seeds each card via `grade`.
4. **Sentences:** per `kind`; `repeat` plays then listens; `say` shows English then listens; `gap` shows the sentence with a blank and types; `meaning` plays with no text and reveals the English on tap, Dave marks himself right or wrong.
5. **Done:** `completeNewDay` (or `finishSession` if no new words were done), shows days done; "Extra day" button starts another Day's new words.
6. **Progress:** Copy progress code (clipboard from a click), paste box plus Load button (error text on `bad code`, state untouched), stats.

Missing voice or mic: a one-line notice on Home, play and mic buttons hidden, spoken steps skipped.

- [ ] **Step 1: Build the screens.**
- [ ] **Step 2: Check by hand** at phone width (Chrome device mode, 390px) and desktop: a full Day 1 session start to finish, a review, Progress copy and load, the reload keeps progress.
- [ ] **Step 3: Run** `npm test`, expect pass.
- [ ] **Step 4: Commit** `"Screens"`.

### Task 8: Publish on GitHub Pages

Dave approved creating the public repo and pushing (2026-12-16).

- [ ] **Step 1:** `gh repo create David-Dykas/portuguese --public --source . --push`
- [ ] **Step 2:** enable Pages from `main`, root: `gh api -X POST repos/David-Dykas/portuguese/pages -f "source[branch]=main" -f "source[path]=/"`
- [ ] **Step 3:** wait for the build (`gh api repos/David-Dykas/portuguese/pages/builds/latest` shows `built`), then fetch `https://david-dykas.github.io/portuguese/` and `.../data/top2000.csv` and expect 200 for both.
- [ ] **Step 4:** give Dave the link with the phone "Add to Home screen" step.

### Later (separate sessions)

- Sentences for Days 31 to 200 in batches of 30, each batch run through `tools/check-sentences.mjs` and committed and pushed.
