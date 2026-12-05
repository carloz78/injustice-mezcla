import fs from 'node:fs';
import { encodeWav } from '../engine.js';
const sr = 44100, secs = +(process.env.SECS || 30), N = sr * secs, bpm = 180, beat = 60 / bpm;
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
function kick() {
  const x = new Float32Array(N);
  for (let t0 = 0; t0 < secs; t0 += beat) { const s0 = Math.floor(t0 * sr); let ph = 0;
    for (let i = 0; i < sr * .3 && s0 + i < N; i++) { const t = i / sr, f = 55 + 250 * Math.exp(-t * 30); ph += 2 * Math.PI * f / sr;
      const env = Math.exp(-t * 7); x[s0 + i] = Math.tanh(Math.sin(ph) * env * 9) * .8 * (t < .26 ? 1 : (0.3 - t) / .04); } }
  return [x];
}
function bass() {   // rolling: tres notas entre kicks
  const x = new Float32Array(N);
  for (let t0 = 0; t0 < secs; t0 += beat) for (let k = 1; k < 4; k++) { const s0 = Math.floor((t0 + k * beat / 4) * sr);
    for (let i = 0; i < sr * beat / 4 * .9 && s0 + i < N; i++) { const t = i / sr; x[s0 + i] = (Math.sin(2 * Math.PI * 55 * t) + .3 * Math.sin(2 * Math.PI * 110 * t)) * .5 * Math.exp(-t * 6); } }
  return [x];
}
function lead() {
  const L = new Float32Array(N), R = new Float32Array(N), notes = [440, 523, 587, 659];
  for (let i = 0; i < N; i++) { const t = i / sr, bar = Math.floor(t / (beat * 4)), f = notes[bar % 4]; const on = (t % (beat * 8)) < beat * 6 ? 1 : 0;
    const saw = ((t * f) % 1) * 2 - 1, saw2 = ((t * f * 1.007) % 1) * 2 - 1; L[i] = saw * .22 * on; R[i] = saw2 * .22 * on; }
  return [L, R];
}
function hats() {
  const x = new Float32Array(N); let y1 = 0;
  for (let t0 = beat / 2; t0 < secs; t0 += beat) { const s0 = Math.floor(t0 * sr);
    for (let i = 0; i < sr * .06 && s0 + i < N; i++) { const w = rnd(); const hp = w - y1; y1 = w; x[s0 + i] = hp * .35 * Math.exp(-i / sr * 60); } }
  return [x];
}
function voice() {   // pulsos a 150 Hz por tres resonancias; frases de 2 s con silencios
  const x = new Float32Array(N); const fm = [700, 1200, 2600], st = fm.map(() => [0, 0]);
  for (let i = 0; i < N; i++) { const t = i / sr, on = (t % 3) < 2 ? 1 : 0; const src = (i % Math.round(sr / (150 + 20 * Math.sin(t)))) === 0 ? 1 : 0;
    let y = 0; fm.forEach((f, k) => { const r = .995, w = 2 * Math.PI * f / sr; const v = src + 2 * r * Math.cos(w) * st[k][0] - r * r * st[k][1]; st[k][1] = st[k][0]; st[k][0] = v; y += v * .02; });
    x[i] = y * on; }
  return [x];
}
const gens = { '01 Kick.wav': kick(), '02 Bajo.wav': bass(), '03 Lead.wav': lead(), '04 Hats.wav': hats(), '05 Voz.wav': voice() };
fs.mkdirSync('test/stems', { recursive: true });
for (const [n, ch] of Object.entries(gens)) fs.writeFileSync('test/stems/' + n, Buffer.from(encodeWav(ch.length === 1 ? ch : ch, sr, 24)));
console.log(fs.readdirSync('test/stems'));
