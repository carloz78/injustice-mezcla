// Prueba sin navegador: genera pistas sintéticas (kick de gabber distorsionado, bajo, lead, hats, voz),
// las mezcla y revisa que el kick no se pierda, que los stems sumen la mezcla y que el master quede en su volumen.
import { detectRoles, runMix } from '../pipeline.js';
import { lufs, peak, analyze } from '../engine.js';
import fs from 'node:fs';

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
if (process.env.BREAK) {   // un break sin kick ni bajo en el 40–60 % de la canción, y la voz más bajita en el primer tercio
  for (const k of ['01 Kick.wav', '02 Bajo.wav']) for (const x of gens[k]) x.fill(0, Math.floor(N * .4), Math.floor(N * .6));
  for (const x of gens['05 Voz.wav']) for (let i = 0; i < N / 3; i++) x[i] *= .45;
  if (process.env.BREAK === 'fuerte') for (const x of gens['03 Lead.wav']) for (let i = Math.floor(N * .4); i < N * .6; i++) x[i] *= 4;   // un break donde el lead se dispara
}
if (process.env.MAL) { gens['02 Low Synth.wav'] = gens['02 Bajo.wav']; delete gens['02 Bajo.wav']; }   // un bajo con nombre que parece synth
const OPTS = { choques: true, partes: true, eq: true, comp: true, voz: true, master: true, bateria: true, balance: true }; for (const k of (process.env.OFF || '').split(',')) { if (k === 'todo') for (const x in OPTS) OPTS[x] = false; else if (k in OPTS) OPTS[k] = false; }
const anon = process.env.ANON === '1';
const stems = Object.keys(gens).map((name, i) => ({ name: anon ? `Audio ${i + 1}.wav` : name }));
const data = Object.values(gens);
const getAudio = async (i) => ({ ch: data[i].map((x) => Float32Array.from(x)), sr });

const t0 = performance.now();
const roles = await detectRoles(stems, getAudio);
stems.forEach((s, i) => { s.role = roles[i].role; });
console.log('roles:', stems.map((s, i) => `${s.name}→${s.role} (${roles[i].source})`).join(', '));
const out = []; const genre = process.env.GENRE || 'gabber';
const fx = process.env.FX ? [{ type: 'reverb', amount: 1, targets: [4] }, { type: 'delay', amount: 1, targets: [2] }, { type: 'phaser', amount: 1, targets: [3] }, { type: 'chorus', amount: 1, targets: [2] }, { type: 'flanger', amount: 1, targets: [3] }, { type: 'dist', amount: 1, targets: [1] }] : [];
import { profile as prof_ } from '../engine.js';
let ref = null;
if (process.env.REF) {   // una "canción de referencia" con muchos graves (REF=graves) o pocos (REF=agudos)
  const w = process.env.REF === 'graves' ? 4 : .25, mixR = [new Float32Array(N), new Float32Array(N)];
  Object.entries(gens).forEach(([name, ch]) => { const g = /Bajo/.test(name) ? w : 1; for (let c = 0; c < 2; c++) { const x = ch[Math.min(c, ch.length - 1)]; for (let k = 0; k < N; k++) mixR[c][k] += x[k] * g; } });
  ref = { spec: prof_(mixR, sr).spec, lufs: -7, bands: analyze(mixR, sr).bands };
}
const res = await runMix({ stems, getAudio, genre, fx, ref, intensity: process.env.INT || 'normal', analyses: roles.map((r) => r.a), opts: OPTS, onStem: async (i, wav) => { out[i] = wav; } });
const ms = performance.now() - t0;
console.log(`tiempo: ${(ms / 1000).toFixed(1)} s para ${stems.length} pistas de ${secs} s  (${(ms / 1000 / (secs / 60) / stems.length).toFixed(2)} s por pista por minuto)`);

// leer WAV de 24 bits que salió
const readWav = (buf) => { const v = new DataView(buf), nc = v.getUint16(22, true), n = (buf.byteLength - 44) / 3 / nc, ch = Array.from({ length: nc }, () => new Float32Array(n));
  for (let i = 0, o = 44; i < n; i++) for (let c = 0; c < nc; c++, o += 3) { let q = v.getUint8(o) | (v.getUint8(o + 1) << 8) | (v.getUint8(o + 2) << 16); if (q & 0x800000) q -= 0x1000000; ch[c][i] = q / 8388607; } return ch; };
const st = out.map(readWav);
// 1) los stems suman la mezcla
let maxDiff = 0; for (let c = 0; c < 2; c++) for (let k = 0; k < N; k++) { let s = 0; for (const x of st) s += x[c][k]; maxDiff = Math.max(maxDiff, Math.abs(s - res.mix[c][k])); }
// 2) el kick: ¿cambió su forma? (en géneros duros debe quedar igual, solo con otro volumen)
const kIdx = stems.findIndex((s) => s.role === 'kick');
let corr = 0; if (kIdx >= 0) { const a = data[kIdx][0], b = st[kIdx][0]; let ab = 0, aa = 0, bb = 0; for (let k = 0; k < N; k++) { ab += a[k] * b[k]; aa += a[k] * a[k]; bb += b[k] * b[k]; } corr = ab / Math.sqrt(aa * bb); }
// 3) peso del kick en la mezcla: sonoridad del kick menos la de la mezcla, antes y después
const mixL = lufs(res.mix, sr), rawSum = [new Float32Array(N), new Float32Array(N)]; data.forEach((ch) => { for (let c = 0; c < 2; c++) { const x = ch[Math.min(c, ch.length - 1)]; for (let k = 0; k < N; k++) rawSum[c][k] += x[k]; } });
const kBefore = kIdx >= 0 ? lufs([data[kIdx][0], data[kIdx][0]], sr) - lufs(rawSum, sr) : NaN, kAfter = kIdx >= 0 ? lufs(st[kIdx], sr) - mixL : NaN;
console.log('bpm detectado', res.bpm, '| NaN en master:', res.master.some((x) => x.some((v) => !Number.isFinite(v))));
console.log(`stems sumados vs mezcla: diferencia máx ${(20 * Math.log10(maxDiff + 1e-12)).toFixed(1)} dBFS`);
console.log(`kick: forma igual a la original = ${corr.toFixed(4)} | peso en la mezcla: antes ${kBefore.toFixed(1)} dB, después ${kAfter.toFixed(1)} dB`);
console.log(`mezcla: ${mixL.toFixed(1)} LUFS, pico ${(20 * Math.log10(peak(res.mix))).toFixed(1)} dBFS | master: ${res.masterLufs.toFixed(1)} LUFS, pico ${(20 * Math.log10(peak(res.master))).toFixed(2)} dBFS, limitador ${res.limiterDb.toFixed(1)} dB`);
for (const r of res.report) console.log(`  ${r.name.padEnd(14)} ${r.role.padEnd(7)} nivel ${r.gainDb.toFixed(1).padStart(6)} dB  comp ${(-r.comp).toFixed(1)} dB  EQ ${r.plan.eq.map((e) => `${e.f}Hz ${e.gain > 0 ? '+' : ''}${e.gain}`).join(', ') || '-'}${r.plan.hpf ? `  HPF ${r.plan.hpf}` : ''}${r.plan.duck ? `  duck ${r.plan.duck}` : ''}${r.fixed.length ? '  CORREGIDO: ' + r.fixed.join(', ') : ''}`);
if (process.env.WRITE) { fs.mkdirSync('test/out', { recursive: true }); const { encodeWav } = await import('../engine.js'); fs.writeFileSync('test/out/master.wav', Buffer.from(encodeWav(res.master, sr))); fs.writeFileSync('test/out/antes.wav', Buffer.from(encodeWav(res.before, sr))); }
for (const r of res.report) if (r.plan.notes.length) console.log(`  · ${r.name}: ${r.plan.notes.join(' | ')}`);
for (const r of res.report) if (r.plan.role === 'bass' || /Low|Bajo/.test(r.name)) console.log(`  bajo «${r.name}» como ${r.role}: graves antes ${((r.before.bands[0] + r.before.bands[1]) * 100).toFixed(0)}% → después ${((r.after.bands[0] + r.after.bands[1]) * 100).toFixed(0)}%, filtro ${r.plan.hpf} Hz, ducking ${r.plan.duck}`);
console.log(`partes: corte en el break ${res.sectionCut?.toFixed?.(1) ?? 0} dB | pico real del master ${res.truePeakDb?.toFixed?.(2) ?? '-'} dBTP | notas master: ${res.notes.join(' | ') || '-'}`);
// peso de cada pista en la mezcla: antes (tus pistas sumadas) contra después
console.log('peso en la mezcla (dB respecto a la mezcla): ' + res.report.map((r, i) => `${r.role} ${(lufs(data[i].length > 1 ? data[i] : [data[i][0], data[i][0]], sr) - lufs(rawSum, sr)).toFixed(1)}→${(lufs(st[i], sr) - mixL).toFixed(1)}`).join(' | '));
