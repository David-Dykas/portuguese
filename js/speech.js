// Brazilian Portuguese voice and mic, from Chrome. Never faked: callers check canSpeak/canListen.

const synth = globalThis.speechSynthesis;
const Recognition = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;

export function canSpeak() { return !!synth; }
export function canListen() { return !!Recognition; }

let voicePromise;
function ptVoice() {
  voicePromise ??= new Promise(resolve => {
    const pick = () => {
      const vs = synth.getVoices().filter(v => v.lang.replace('_', '-').toLowerCase() === 'pt-br');
      return vs.find(v => /google/i.test(v.name)) || vs[0] || null;
    };
    const now = pick();
    if (now || synth.getVoices().length) return resolve(now);
    synth.addEventListener('voiceschanged', () => resolve(pick()), { once: true });
    setTimeout(() => resolve(pick()), 2500);
  });
  return voicePromise;
}

export async function hasPtVoice() { return canSpeak() && !!(await ptVoice()); }

export async function speak(text, rate = 0.9) {
  if (!canSpeak()) throw new Error('no voice');
  const voice = await ptVoice();
  if (!voice) throw new Error('no pt-BR voice');
  synth.cancel();
  return new Promise((resolve, reject) => {
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice; u.lang = 'pt-BR'; u.rate = rate;
    u.onend = () => resolve();
    u.onerror = e => (e.error === 'interrupted' || e.error === 'canceled') ? resolve() : reject(new Error(e.error));
    synth.speak(u);
  });
}

export function listen() {
  if (!canListen()) return Promise.reject(new Error('no mic'));
  return new Promise((resolve, reject) => {
    const r = new Recognition();
    r.lang = 'pt-BR'; r.maxAlternatives = 5; r.interimResults = false; r.continuous = false;
    let done = false;
    r.onresult = e => { done = true; resolve(Array.from(e.results[0], a => a.transcript)); };
    r.onerror = e => { done = true; reject(new Error(e.error)); };
    r.onend = () => { if (!done) reject(new Error('no-speech')); };
    r.start();
  });
}
