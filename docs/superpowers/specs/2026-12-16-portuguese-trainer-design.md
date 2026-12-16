# Portuguese trainer: design

Date: 2026-12-16. Owner: Dave. Status: approved by Dave 2026-12-16, with his two changes (skipped days, days-done count).

## Intent

Dave wants to learn **Brazilian Portuguese**, leaning towards **speaking**. He has a list of the 2,000 most common Portuguese words (`data/top2000.csv`: Rank, Portuguese word, English, Day; 10 words per Day, Days 1 to 200). He wants something like Duolingo with his own twist: every day, write the day's 10 words 10 times each, then keep repeating earlier words at growing gaps so they stick, plus sentence questions so the words get used, not just recognised.

Success: he opens it every day on his phone or PC, gets through the day in roughly 15 to 25 minutes, and after 200 days can understand and say everyday sentences built from the top 2,000 words.

## Goals

- A daily session: reviews due first, then the day's 10 new words, then sentence practice.
- Every word and sentence spoken aloud in a Brazilian Portuguese voice.
- Speaking checked: Dave says it, the app listens and says whether it heard it right.
- Spaced repetition so learned words come back just before they would be forgotten.
- Works in Chrome on PC and phone, from one link, addable to the phone home screen.

## Non-goals

- European Portuguese, grammar lessons, accounts, leaderboards, a server, paid APIs.
- Live AI-generated content (sentences are written once, in advance).

## Anti-goals (failure even if it works)

- A review pile that grows until it feels pointless and he quits: reviews per day are capped and missed days do not stack up new words.
- Sentences that use words he has not learned yet, so they feel like guessing.
- Losing progress: it must be easy to back up and move between devices.

## Constraints

- Mic access needs a secure (https) page: hosted on **GitHub Pages**, from a new public repo under Dave's account (`David-Dykas`, already logged in). Dave said OK to create the repo and push (2026-12-16). Progress never goes in the repo.
- Chrome's built-in voice (`speechSynthesis`, pt-BR) and speech recognition (`webkitSpeechRecognition`, `lang = "pt-BR"`). Both need no key. If either is missing on a device, the app says so and skips that step, never fakes it.
- No build step: plain HTML, CSS and JavaScript files.

## Approaches

1. **Web page in Chrome on PC and phone, hosted on GitHub Pages (picked by Dave).** Free Brazilian voice and mic checking in Chrome, works away from the desk. Trade-off: progress lives per device, so a backup and transfer code is needed.
2. **An Orion dock app.** Fits his desktop, but Electron has no Chrome online voices or working speech recognition, and the PC has no pt-BR voice installed (checked: only en-GB and en-US). Dropped because it cuts the speaking side.
3. **A claude.ai artifact page.** Blocks the microphone. Dropped.

Sentences: written once by Claude for all 200 days (no API key, no running cost), rather than generated live.

## How it works

### The daily session

1. **Reviews**: words whose next-review date is today or earlier, oldest first, at most 60 a day (the rest wait for tomorrow, no penalty).
2. **New words** (the next unlearned Day from the CSV). The app only moves on to the next Day after he finishes the current one: skipping a calendar day just means the next session carries on where he left off, nothing is lost or doubled (Dave, 2026-12-16).

   - For each word: show the Portuguese and English, play it aloud (replay button), then **type it 10 times**. Each typing must match before the counter moves on; a wrong one shows the difference and does not count.
   - Then **say it** once: the app listens; heard right = done, after 3 misses it moves on and marks the word for an early review.
   - After all 10: a quick quiz of the 10 (English shown, type the Portuguese) to seed them into reviews.
3. **Sentences**: 3 to 5 for the day, each with English, using only words from Days up to and including today's (a few unavoidable extra words are shown with a gloss). Exercise types rotate:
   - **Listen and repeat** (shadowing): hear it, say it back, checked by the mic.
   - **Say it in Portuguese**: English shown, say the Portuguese.
   - **Fill the gap**: sentence with one of today's or a recent word missing, type it.
   - **What does it mean**: hear it with no text, pick or type the English.

One "extra day" button lets him do another Day's new words if he wants more; never automatic.

### Review exercises

Each due word gets one of: English to Portuguese typed; hear it and type it; English to Portuguese spoken. Right moves it up a box, wrong sends it back to box 1.

### Spacing

Boxes with gaps of 1, 3, 7, 14, 30, 60 then 120 days. A word answered right in the last box stays there. Dates are local calendar days.

### Answer checking

- Typed: case and surrounding spaces ignored. **Accents count** (they change meaning and pronunciation, e.g. "é" vs "e"); a missing accent is shown as "nearly: watch the accent" and counts as wrong in the 10x drill but right in reviews.
- CSV words with notes (e.g. `invés` with `"ao invés de" = instead of`): the word typed is the Portuguese column; the note shows as help.
- Spoken: the recogniser's alternatives are compared with the target ignoring case, punctuation and accents; any alternative matching = right.

### Progress and devices

- Saved in the browser (`localStorage`): per word its box and next date, the current Day, and the list of dates he practised.
- **Backup**: a "Copy progress code" button and a "Paste progress code" box, to move progress between phone and PC or keep a copy.
- **Days done** instead of a streak: a running count of the calendar days he has practised (finished a session). It never resets when he skips a day (Dave, 2026-12-16).
- Stats screen: days done, words learned out of 2,000, due today, Day N of 200.

### Data files

- `data/top2000.csv`: Dave's list, unchanged.
- `data/sentences.json`: per Day, the sentences (Portuguese, English, which listed words they use, any glossed extras). Written in batches by Claude; a script checks every sentence only uses words from Days up to its own (plus declared extras).

## Look

Phone first: one big card per step, large type for the Portuguese word, a big play button and a big mic button, the 10x counter as ten dots filling in. Calm, bright Brazilian colours (green and yellow accents on white, dark version at night).

## Left to the builder

File layout, exact screens and wording, test setup (Node tests for spacing, answer checking, the CSV loader and the sentence vocabulary check), and the order of sentence batches (Days 1 to 30 first so he can start, the rest added over the following sessions).
