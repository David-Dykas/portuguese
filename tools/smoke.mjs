// Headless smoke test: serves the app, drives a Day 1 session through Chrome DevTools Protocol.
// Run: node tools/smoke.mjs <app folder> [width] [final screenshot]. Needs Chrome; fakes the mic.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';

const root = process.argv[2];
const width = Number(process.argv[3] || 390);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.csv': 'text/csv', '.svg': 'image/svg+xml' };
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  try { const b = await readFile(path.join(root, p === '/' ? 'index.html' : p)); res.writeHead(200, { 'content-type': types[path.extname(p === '/' ? 'index.html' : p)] || 'text/plain' }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
}).listen(8765);

const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless=new', '--remote-debugging-port=9333', `--window-size=${width},900`, '--user-data-dir=' + process.env.TEMP + '/pt-smoke', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets;
for (let i = 0; i < 40; i++) { try { targets = await (await fetch('http://127.0.0.1:9333/json')).json(); break; } catch { await sleep(250); } }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let id = 0; const pending = new Map(); const errors = [];
ws.onmessage = e => { const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value ?? a.description).join(' '));
};
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const js = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result.result.value; };
await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width, height: 800, deviceScaleFactor: 1, mobile: width < 600 });
await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { setTimeout(() => { if (window.__err) { this.onerror?.({ error: window.__err }); this.onend?.(); return; } const said = window.__say ?? ''; if (!said) { this.onerror?.({ error: 'no-speech' }); this.onend?.(); return; } const alt = [{ transcript: said }]; this.onresult?.({ results: [alt] }); this.onend?.(); }, 20); } };` });
await send('Page.navigate', { url: 'http://localhost:8765/' });
await sleep(4000);
const text = () => js(`(document.getElementById("app")?.innerText) ?? ("NOAPP " + location.href + " " + document.body?.innerText?.slice(0,200))`);
const click = label => js(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>!b.hidden&&!b.disabled&&b.textContent.trim()===${JSON.stringify(label)});if(!b)throw new Error('no button '+${JSON.stringify(label)}+' IN: '+document.body.innerText.slice(0,400));b.click();return true})()`);
const typeEnter = v => js(`(()=>{const i=document.querySelector('input:not([disabled])');i.value=${JSON.stringify(v)};i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}));return true})()`);

const log = [];
log.push('HOME: ' + (await text()).replace(/\n+/g, ' | '));
await click('Start today'); await sleep(200);
const words = await js(`fetch('data/top2000.csv').then(r=>r.text()).then(t=>t.split('\\n').slice(1,11).map(l=>l.split(',')[1]))`);
// New words: one wrong attempt, then 10 right each. Mic is unavailable headless, so Next appears straight away.
for (let i = 0; i < 10; i++) {
  if (i === 0) { await typeEnter('xx'); log.push('WRONG: ' + (await js('document.querySelector("p.no")?.innerText'))); }
  for (let k = 0; k < 10; k++) await typeEnter(words[i]);
  const filled = await js('document.querySelectorAll(".dots i.f").length');
  if (filled !== 10) throw new Error(`word ${i} filled ${filled}`);
  if (i === 2) { await js(`window.__err='audio-capture'`); await click('Say'); await sleep(80); await js(`window.__err=null`); log.push('NO MIC: ' + (await js('document.body.innerText.match(/Moving on.*/)?.[0]'))); }
  else if (i === 1) { for (let t = 0; t < 3; t++) { await js(`window.__say='banana'`); await click('Say'); await sleep(80); } log.push('MIC MISS: ' + (await js('document.body.innerText.match(/Moving on.*/)?.[0]'))); }
  else { await js(`window.__say=${JSON.stringify(words[i].toUpperCase()+'!')}`); await click('Say'); await sleep(80); }
  if (i === 0) { const r = await send('Page.captureScreenshot'); (await import('node:fs')).writeFileSync('word' + width + '.png', Buffer.from(r.result.data, 'base64')); }
  await click(i < 9 ? 'Next word' : 'On to the quiz'); await sleep(50);
}
// Quiz: answer from the English shown, using the CSV.
const csvMap = await js(`fetch('data/top2000.csv').then(r=>r.text())`);
for (let i = 0; i < 10; i++) {
  const en = await js('document.querySelector(".card .mid").innerText');
  const line = csvMap.split('\n').slice(1, 11).find(l => l.includes(en.split(';')[0].split(',')[0]));
  const pt = line.split(',')[1];
  await typeEnter(i === 3 ? 'wrong' : pt); await sleep(30);
  await typeEnter('');
  await sleep(30);
}
// The missed one comes back at the end, labelled; answer it right.
const againQuiz = await text();
log.push('QUIZ REPEAT: ' + (againQuiz.match(/Again: quiz you missed/)?.[0] ?? 'MISSING'));
{ const en = await js('document.querySelector(".card .mid").innerText');
  const pt = csvMap.split('\n').slice(1, 11).find(l => l.includes(en.split(';')[0].split(',')[0])).split(',')[1];
  await typeEnter(pt); await sleep(30); await typeEnter(''); await sleep(30); }
log.push('AFTER QUIZ: ' + (await text()).slice(0, 120).replace(/\n+/g, ' | '));
// Sentences: 4 for Day 1, headless has no mic or voice so kinds fall back.
for (let i = 0; i < 4; i++) {
  const t = await text();
  if (t.includes('Fill the gap')) { await typeEnter('do'); await sleep(30); await typeEnter(''); }
  else { await js(`window.__say=''`); try { await click('Show meaning'); } catch {} await click('Next'); }
  await sleep(50);
}
log.push('DONE: ' + (await text()).replace(/\n+/g, ' | '));
const saved = await js('JSON.parse(localStorage.getItem("pt-trainer-v1"))');
log.push('SAVED day=' + saved.day + ' done=' + JSON.stringify(saved.done) + ' cards=' + Object.keys(saved.cards).length + ' box0=' + Object.values(saved.cards).filter(c => c.box === 0).length);
await click('Back home'); await sleep(100);
log.push('HOME2: ' + (await text()).replace(/\n+/g, ' | '));
await js(`(()=>{const s=JSON.parse(localStorage.getItem("pt-trainer-v1"));for(const r of Object.keys(s.cards))s.cards[r].due="2026-01-01";localStorage.setItem("pt-trainer-v1",JSON.stringify(s));return true})()`);
await send('Page.reload'); await sleep(3000);
await click('Do 10 more reviews'); await sleep(100);
const seen = [], missed = [];
for (let i = 0; i < 10; i++) {
  const t = await text(); seen.push(t.match(/Say it|Listen and type|Type it/)?.[0]);
  if (t.includes('Say it in Portuguese')) { await js(`window.__say='zzz'`); await js(`window.__say='zzz'`); await click('Say'); await sleep(80); const tid = Object.keys(await js('JSON.parse(localStorage.getItem("pt-trainer-v1")).cards')).length; await click("Can't speak now"); await sleep(30); seen.push('micDisabledAfter=' + (await js('[...document.querySelectorAll("button")].find(b=>b.textContent==="Say").disabled'))); await click('Next'); }
  else { await typeEnter('zzz'); await sleep(30); missed.push(await js('document.querySelector("p.no").innerText.match(/"(.+?)"/)[1]')); await typeEnter(''); }
  await sleep(60);
}
// Typed misses come back in order; answer them right this time. Skipped speaking does not come back.
let repeats = 0;
while ((await text()).includes('Again: review')) { await typeEnter(missed[repeats++]); await sleep(30); await typeEnter(''); await sleep(60); }
log.push('REVIEW REPEATS ' + repeats + ' of ' + missed.length + ' typed misses');
const after = await js('JSON.parse(localStorage.getItem("pt-trainer-v1")).cards');
log.push('REVIEWS kinds=' + JSON.stringify(seen) + ' all box0 due tomorrow: ' + Object.values(after).every(c => c.box === 0 && c.due > "2026-12-16"));
log.push('AFTER REVIEWS: ' + (await text()).slice(0, 80).replace(/\n+/g, ' | '));
await click('Back home'); await sleep(100);
log.push('RELOAD: ' + (await text()).slice(0, 90).replace(/\n+/g, ' | '));
await js('document.getElementById("nav-progress").click()'); await sleep(100);
await js(`(()=>{document.querySelector('textarea').value='rubbish';return true})()`); await click('Load this code'); await sleep(50);
log.push('BADCODE: ' + (await js('[...document.querySelectorAll("p.no")].map(p=>p.innerText).join()')));
const w = await js('document.documentElement.scrollWidth');
log.push('SCROLLWIDTH ' + w + ' at ' + width);
await send('Page.captureScreenshot').then(r => import('node:fs').then(fs => fs.writeFileSync(process.argv[4] || 'shot.png', Buffer.from(r.result.data, 'base64'))));
console.log(log.join('\n'));
console.log('ERRORS: ' + (errors.length ? errors.join('\n') : 'none'));
ws.close(); chrome.kill(); server.close();
