// Sounds made on the fly (no files), spoken results, and keeping the screen awake.
let ctx;
// type, start Hz, end Hz, start time, length, loudness
const SOUNDS = {
  drop: [['sine', 1100, 260, 0, .7, .12]],
  miss: [['sine', 300, 180, 0, .25, .2]],
  hit: [['square', 220, 90, 0, .18, .12], ['triangle', 660, 990, .12, .22, .22]],
  down: [['sawtooth', 180, 50, 0, .5, .14], ['triangle', 523, 523, .3, .14, .22], ['triangle', 659, 659, .44, .14, .22], ['triangle', 784, 784, .58, .35, .22]],
  win: [523, 659, 784, 1047, 784, 1047].map((f, i) => ['triangle', f, f, i * .16, .24, .24]),
  gift: [['triangle', 600, 900, 0, .18, .2], ['triangle', 900, 1300, .16, .3, .2]],
};
export function sound(S, name) {
  if (!S.settings.sound) return;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    ctx.resume();
    for (const [type, from, to, at, len, vol] of SOUNDS[name]) {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
      o.type = type;
      o.frequency.setValueAtTime(from, t);
      o.frequency.exponentialRampToValueAtTime(to, t + len);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(.001, t + len);
      o.connect(g).connect(ctx.destination);
      o.start(t); o.stop(t + len);
    }
  } catch { /* no sound available */ }
}

// Only voices stored on the phone, so it works in airplane mode and nothing is sent anywhere.
const voice = () => window.speechSynthesis?.getVoices().find((v) => v.lang.startsWith('en') && v.localService);
window.speechSynthesis?.getVoices(); // the first call only starts loading the list
export const canSpeak = () => !!voice();
export function speak(S, text) {
  if (!S.settings.speak || !canSpeak()) return;
  const u = new SpeechSynthesisUtterance(text);
  Object.assign(u, { voice: voice(), lang: voice().lang, rate: .8 });
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}

let lock;
export async function keepAwake(on) {
  try {
    if (!on) { await lock?.release(); lock = null; }
    else if (!lock || lock.released) lock = await navigator.wakeLock?.request('screen');
  } catch { /* not supported or refused */ }
}
