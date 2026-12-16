// Screens: home, reviews, new words, quiz, sentences, done, progress.
import { parseWords } from './words.js';
import { checkTyped, checkSpoken } from './check.js';
import { grade, today } from './srs.js';
import { load, save, finishSession, daysDone, exportCode, importCode } from './state.js';
import { buildSession, completeNewDay, exerciseFor, answersFor, seedNewCard, gapText, runQueue } from './session.js';
import { canListen, hasPtVoice, speak, listen } from './speech.js';

const app = document.getElementById('app');
let words = [], sentences = {}, state, voiceOk = false;
const store = (() => { try { return localStorage; } catch { return undefined; } })();

// Small DOM helper: text only, never HTML strings.
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else el.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c instanceof Node ? c : String(c));
  return el;
}
const show = (...kids) => { app.replaceChildren(...kids.flat(Infinity).filter(k => k != null && k !== false)); window.scrollTo(0, 0); };
const persist = () => save(store, state);
const learned = () => Object.keys(state.cards).length;
const doneToday = () => state.done.includes(today());

function playBtn(text) {
  if (!voiceOk) return null;
  return h('button', { class: 'round', 'aria-label': 'Play', onclick: () => speak(text).catch(() => {}) }, '▶');
}

// Listens and checks; calls back with true/false. Shows what was heard.
function micBtn(target, out, onResult) {
  const b = h('button', { class: 'round mic', 'aria-label': 'Speak', style: 'font-size:16px' }, 'Say');
  b.onclick = async () => {
    b.classList.add('on'); out.textContent = 'Listening...'; out.className = 'muted';
    try {
      const alts = await listen();
      const ok = checkSpoken(alts, target);
      out.textContent = ok ? `Heard "${alts[0]}". Spot on.` : `Heard "${alts[0]}".`;
      out.className = ok ? 'ok' : 'no';
      onResult(ok);
    } catch (e) {
      out.className = 'no';
      if (e.message === 'no-speech') { out.textContent = 'Did not catch that.'; onResult(false); }
      else {
        out.textContent = e.message === 'not-allowed' ? 'Mic blocked: allow the microphone for this site.' : `The mic is not working here (${e.message}).`;
        onResult(null);
      }
    } finally { b.classList.remove('on'); }
  };
  return b;
}

const skipBtn = onclick => h('button', { class: 'link', onclick }, "Can't speak now");
const targets = w => [...new Set([w.pt, ...answersFor(w, words)])];

function notices() {
  const n = [];
  if (!voiceOk) n.push(h('div', { class: 'note' }, 'No Brazilian voice on this device, so play buttons are hidden. Open this in Chrome to hear the words.'));
  if (!canListen()) n.push(h('div', { class: 'note' }, 'Speech checking needs Chrome, so speaking steps are skipped here.'));
  return n;
}

function stat(n, label) { return h('div', { class: 'stat' }, h('b', {}, n), h('span', {}, label)); }

// ---------- Home ----------
function home() {
  const s = buildSession(state, words, sentences, today());
  const day = Math.min(state.day, 200);
  const finished = state.day > 200;
  const start = doneToday()
    ? [h('p', { class: 'ok' }, 'Today is done. Nice work.'),
       s.reviews.length ? h('button', { class: 'go', onclick: () => run({ reviews: s.reviews, newWords: [], sentences: [] }) }, `Do ${s.reviews.length} more reviews`) : null,
       !finished ? h('button', { class: 'alt', style: 'width:100%;margin-top:10px', onclick: () => run({ reviews: [], newWords: s.newWords, sentences: s.sentences }) }, `Extra day: Day ${state.day} words`) : null]
    : [h('button', { class: 'go', onclick: () => run(s) }, 'Start today')];
  show(
    h('h1', {}, finished ? 'All 2,000 words done' : `Day ${day} of 200`),
    h('div', { class: 'bar' }, h('b', { style: `width:${(Math.min(state.day - 1, 200) / 2).toFixed(1)}%` })),
    h('p', { class: 'muted' }, doneToday() ? `${s.reviews.length} reviews still due.` : `${s.reviews.length} reviews due, then ${s.newWords.length} new words and ${s.sentences.length} sentences.`),
    notices(),
    h('div', { class: 'stats' }, stat(daysDone(state), 'days done'), stat(learned(), 'words learned'),
      stat(s.reviews.length, 'due today'), stat(Math.max(0, 2000 - (state.day - 1) * 10), 'words to go')),
    start,
  );
}

// ---------- Session runner ----------
async function run(s) {
  if (s.reviews.length) await reviews(s.reviews);
  if (s.newWords.length) {
    await newWords(s.newWords);
    await quiz(s.newWords);
    state = completeNewDay(state, today());
  } else state = finishSession(state, today());
  persist();
  if (s.newWords.length && s.sentences.length) await sentencePractice(s.sentences);
  done();
}

// A step resolves with the answer (true right, false wrong, null neither) when the user presses Next.
const step = build => new Promise(resolve => build(resolve));

function typedCard(prompt, target, onAnswer, { reviewRules = true } = {}) {
  const input = h('input', { autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', lang: 'pt-BR', 'aria-label': 'Your answer' });
  const out = h('p', { 'aria-live': 'polite' });
  const btn = h('button', { class: 'go' }, 'Check');
  let answered = false, right = null;
  const submit = () => {
    if (answered) return onAnswer.next(right);
    const r = checkTyped(input.value, target);
    right = r === 'right' || (reviewRules && r === 'accent');
    const main = [].concat(target)[0];
    out.textContent = r === 'right' ? 'Correct.' : r === 'accent' ? `Nearly: watch the accent, it is "${main}".` : `It is "${main}".`;
    out.className = right ? 'ok' : 'no';
    answered = true; btn.textContent = 'Next';
    onAnswer.result(right);
  };
  btn.onclick = submit;
  input.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
  return { el: [prompt, input, out, btn], focus: () => input.focus() };
}

const label = (what, repeat, i, n) => h('p', { class: 'muted' }, repeat ? `Again: ${what.toLowerCase()} you missed` : `${what} ${i} of ${n}`);

// Only the first answer counts for the spacing; a miss comes back at the end of the round.
async function reviews(list) {
  await runQueue(list, (w, repeat, i, n) => {
    let kind = exerciseFor(w, i - 1);
    if (kind === 'say' && !canListen()) kind = 'type';
    if (kind === 'listen' && !voiceOk) kind = 'type';
    return step(next => {
      const head = label('Review', repeat, i, n);
      const record = right => { if (!repeat) { state.cards[w.rank] = grade(state.cards[w.rank], right, today()); persist(); } };
      if (kind === 'say') {
        const out = h('p', { 'aria-live': 'polite' });
        let tries = 0;
        let finished = false, answer = null;
        const nextBtn = h('button', { class: 'go', onclick: () => next(answer) }, 'Next');
        nextBtn.hidden = true;
        const finish = (right, skipped = false) => {
          if (finished) return;
          finished = true; record(right); answer = skipped ? null : right; mic.disabled = true; skip.hidden = true; nextBtn.hidden = false; nextBtn.focus();
          if (!right) out.textContent += ` It is "${w.pt}".`;
        };
        const mic = micBtn(w.pt, out, ok => {
          if (ok === null) return finish(false, true);
          if (ok) return finish(true);
          if (++tries >= 3) finish(false);
        });
        const skip = skipBtn(() => finish(false, true));
        show(head, h('div', { class: 'card' }, h('p', { class: 'muted' }, 'Say it in Portuguese'), h('div', { class: 'mid' }, w.en), h('div', { class: 'row' }, mic, skip), out), nextBtn);
        return;
      }
      const prompt = kind === 'listen'
        ? h('div', {}, h('p', { class: 'muted' }, 'Listen and type what you hear'), h('div', { class: 'row' }, playBtn(w.pt)))
        : h('div', {}, h('p', { class: 'muted' }, 'Type it in Portuguese'), h('div', { class: 'mid' }, w.en));
      const c = typedCard(prompt, kind === 'listen' ? w.pt : targets(w), { result: right => { record(right); if (kind === 'listen') speak(w.pt).catch(() => {}); }, next });
      show(head, h('div', { class: 'card' }, c.el));
      if (kind === 'listen') speak(w.pt).catch(() => {});
      c.focus();
    });
  });
}

// Type each word 10 times, then say it.
async function newWords(list) {
  for (let i = 0; i < list.length; i++) {
    const w = list[i];
    await step(next => {
      let count = 0;
      const dots = h('div', { class: 'dots', 'aria-label': 'Typed correctly' }, Array.from({ length: 10 }, () => h('i')));
      const input = h('input', { autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', lang: 'pt-BR', 'aria-label': 'Type the word' });
      const out = h('p', { 'aria-live': 'polite' });
      const say = h('div');
      const check = () => {
        if (count >= 10) return;
        const r = checkTyped(input.value, w.pt);
        if (r === 'right') {
          dots.children[count++].className = 'f';
          out.textContent = count < 10 ? `${count} of 10` : 'All 10. Now say it.';
          out.className = 'ok'; input.value = '';
          if (count === 10) { input.disabled = true; sayStep(); }
        } else {
          out.textContent = r === 'accent' ? `Watch the accent: "${w.pt}" (you typed "${input.value}").` : `It is "${w.pt}" (you typed "${input.value}").`;
          out.className = 'no'; input.select();
        }
      };
      const sayStep = () => {
        const nextBtn = h('button', { class: 'go', onclick: next }, i + 1 < list.length ? 'Next word' : 'On to the quiz');
        if (!canListen()) { say.replaceChildren(nextBtn); nextBtn.focus(); return; }
        const heard = h('p', { 'aria-live': 'polite' });
        let tries = 0;
        nextBtn.hidden = true;
        const end = () => { mic.disabled = true; skip.hidden = true; nextBtn.hidden = false; nextBtn.focus(); };
        const giveUp = () => { end(); heard.textContent += ' Moving on, this one comes back tomorrow.'; };
        const mic = micBtn(w.pt, heard, ok => {
          if (ok) return end();
          if (ok === null || ++tries >= 3) giveUp();
        });
        const skip = skipBtn(giveUp);
        say.replaceChildren(h('div', { class: 'row' }, playBtn(w.pt), mic, skip), heard, nextBtn);
      };
      input.addEventListener('keydown', e => { if (e.key === 'Enter') check(); });
      show(
        h('p', { class: 'muted' }, `New word ${i + 1} of ${list.length}`),
        h('div', { class: 'card' },
          h('div', { class: 'big', lang: 'pt-BR' }, w.pt), h('div', { class: 'en' }, w.en),
          h('div', { class: 'row' }, playBtn(w.pt)),
          input, h('button', { class: 'alt', style: 'margin-top:10px', onclick: check }, 'Enter'), dots, out),
        say,
      );
      speak(w.pt).catch(() => {});
      input.focus();
    });
  }
}

// Every new word comes back tomorrow; the quiz is practice and feedback.
async function quiz(list) {
  const order = [...list].sort(() => Math.random() - 0.5);
  await runQueue(order, (w, repeat, i, n) =>
    step(next => {
      const c = typedCard(h('div', {}, h('p', { class: 'muted' }, 'Type it in Portuguese'), h('div', { class: 'mid' }, w.en)), targets(w), {
        result: () => { if (!repeat) { state.cards[w.rank] = seedNewCard(today()); persist(); } }, next,
      });
      show(label('Quiz', repeat, i, n), h('div', { class: 'card' }, c.el));
      c.focus();
    }));
}

async function sentencePractice(list) {
  await runQueue(list, (s, repeat, i, n) => {
    let kind = s.kind;
    if ((kind === 'repeat' || kind === 'say') && !canListen()) kind = 'self';
    if (kind === 'meaning' && !voiceOk) kind = 'self';
    return step(next => {
      const head = label('Sentence', repeat, i, n);
      const gloss = Object.keys(s.extra ?? {}).length
        ? h('p', { class: 'gloss' }, 'New here: ' + Object.entries(s.extra).map(([k, v]) => `${k} = ${v}`).join(', ')) : null;
      const nextBtn = h('button', { class: 'go', onclick: () => next(null) }, 'Next');
      const out = h('p', { 'aria-live': 'polite' });
      if (kind === 'gap') {
        const shown = gapText(s.pt, s.gap);
        const c = typedCard(h('div', {}, h('p', { class: 'muted' }, 'Fill the gap'), h('div', { class: 'mid', lang: 'pt-BR' }, shown), h('div', { class: 'en' }, s.en)),
          s.gap, { result: () => speak(s.pt).catch(() => {}), next });
        show(head, h('div', { class: 'card' }, c.el, gloss));
        return c.focus();
      }
      if (kind === 'meaning') {
        const reveal = h('button', { class: 'alt' }, 'Show meaning');
        reveal.onclick = () => { reveal.replaceWith(h('div', {}, h('div', { class: 'mid', lang: 'pt-BR' }, s.pt), h('div', { class: 'en' }, s.en), gloss)); app.append(nextBtn); };
        show(head, h('div', { class: 'card' }, h('p', { class: 'muted' }, 'What does it mean? Listen, think, then check.'), h('div', { class: 'row' }, playBtn(s.pt), reveal)));
        return speak(s.pt).catch(() => {});
      }
      if (kind === 'self') {
        show(head, h('div', { class: 'card' }, h('p', { class: 'muted' }, 'Read it out loud'), h('div', { class: 'mid', lang: 'pt-BR' }, s.pt), h('div', { class: 'en' }, s.en), h('div', { class: 'row' }, playBtn(s.pt)), gloss), nextBtn);
        return;
      }
      // repeat: hear and say it back; say: English shown, say it in Portuguese.
      const mic = micBtn(s.pt, out, ok => {
        if (ok === false && kind === 'say') out.textContent += ` It is "${s.pt}".`;
      });
      const body = kind === 'repeat'
        ? [h('p', { class: 'muted' }, 'Listen, then say it back'), h('div', { class: 'mid', lang: 'pt-BR' }, s.pt), h('div', { class: 'en' }, s.en)]
        : [h('p', { class: 'muted' }, 'Say it in Portuguese'), h('div', { class: 'mid' }, s.en)];
      show(head, h('div', { class: 'card' }, body, h('div', { class: 'row' }, kind === 'repeat' ? playBtn(s.pt) : null, mic), out, gloss), nextBtn);
      if (kind === 'repeat') speak(s.pt).catch(() => {});
    });
  });
}

function done() {
  show(
    h('h1', {}, 'Feito! Done for today.'),
    h('div', { class: 'stats' }, stat(daysDone(state), 'days done'), stat(learned(), 'words learned')),
    h('button', { class: 'go', onclick: home }, 'Back home'),
  );
}

// ---------- Progress ----------
function progress() {
  const code = exportCode(state);
  const copyOut = h('p', { 'aria-live': 'polite' });
  const box = h('textarea', { 'aria-label': 'Paste a progress code', placeholder: 'Paste a progress code here' });
  const loadOut = h('p', { 'aria-live': 'polite' });
  show(
    h('h1', {}, 'Progress'),
    h('div', { class: 'stats' }, stat(daysDone(state), 'days done'), stat(learned(), 'words learned'),
      stat(Math.min(state.day, 200), 'current Day'), stat(Object.keys(state.cards).length, 'words seen')),
    h('h2', {}, 'Back up or move to another device'),
    h('p', { class: 'muted' }, 'Progress is saved in this browser only. Copy the code and paste it on the other device to carry on there.'),
    h('button', { class: 'alt', onclick: async () => {
      try { await navigator.clipboard.writeText(code); copyOut.textContent = 'Copied.'; copyOut.className = 'ok'; }
      catch { box.value = code; copyOut.textContent = 'Could not copy, the code is in the box below: select it and copy.'; copyOut.className = 'no'; }
    } }, 'Copy progress code'), copyOut,
    box,
    h('button', { class: 'alt', style: 'margin-top:10px', onclick: () => {
      try { state = importCode(box.value); persist(); loadOut.textContent = `Loaded: Day ${state.day}, ${daysDone(state)} days done.`; loadOut.className = 'ok'; }
      catch { loadOut.textContent = 'That code did not work. Nothing was changed.'; loadOut.className = 'no'; }
    } }, 'Load this code'), loadOut,
    h('button', { class: 'go', onclick: home }, 'Back home'),
  );
}

document.getElementById('nav-progress').onclick = () => progress();
document.querySelector('.logo').onclick = () => home();

(async () => {
  state = load(store);
  try {
    const [csv, sj] = await Promise.all([
      fetch('data/top2000.csv').then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }),
      fetch('data/sentences.json').then(r => r.ok ? r.json() : {}).catch(() => ({})),
    ]);
    words = parseWords(csv); sentences = sj;
  } catch {
    return show(h('p', { class: 'no' }, 'Could not load the word list. Check the connection and reload.'));
  }
  voiceOk = await hasPtVoice().catch(() => false);
  home();
})();
