// Mezcla completa en tres pasadas, una pista a la vez (así no se llena la memoria con canciones largas):
// 1) escuchar: analizar cada pista y decidir su rol   2) mezclar: procesar, nivelar y sumar   3) entregar: stems finales en WAV
import { lowEnvelope, alreadyDucked, INTENSITY, profile, applyCurve, planSections, tuneComp, allOn, KICK_SHARE, estimateBpm, FX, analyze, roleFromName, roleFromSound, planMix, processStem, checkStem, kickEnvelope, master, lufs, peak, encodeWav, GENRES, ROLES } from './engine.js';

const undb = (d) => Math.pow(10, d / 20), dbOf = (g) => 20 * Math.log10(Math.max(g, 1e-12));
const REF = -16;   // sonoridad de referencia de la pista ancla antes de dejar espacio libre

export async function detectRoles(stems, getAudio, onProgress = () => {}, onOne = () => {}) {
  const out = [];
  for (let i = 0; i < stems.length; i++) {
    onProgress({ stage: 'analisis', i, n: stems.length });
    const { ch, sr } = await getAudio(i); const a = analyze(ch, sr);
    // forma de onda para dibujar el carril: 1600 picos
    const N = 1600, n = ch[0].length, pk = new Float32Array(N);
    for (let k = 0; k < N; k++) { let m = 0; const s0 = Math.floor(k * n / N), s1 = Math.floor((k + 1) * n / N); for (let j = s0; j < s1; j += 2) for (const x of ch) { const v = Math.abs(x[j]); if (v > m) m = v; } pk[k] = m; }
    a.peaks = Array.from(pk); a.duration = n / sr;
    const byName = roleFromName(stems[i].name);
    out.push({ a, role: byName || roleFromSound(a), source: byName ? 'nombre' : 'sonido' });
    onOne(i, out[i]);
  }
  return out;
}

export async function runMix({ stems, getAudio, genre, intensity, analyses, fx = [], ref = null, opts = allOn(), onProgress = () => {}, onStem = async () => {} }) {
  const n = stems.length; let sr = 44100, len = 0;
  // 1) análisis (se reutiliza si ya se hizo al subir las pistas) y envolvente del kick
  const info = [];
  let kickEnv = null;
  for (let i = 0; i < n; i++) {
    onProgress({ stage: 'escuchando', i, n });
    const { ch, sr: s } = await getAudio(i); sr = s; len = Math.max(len, ch[0].length);
    const a = analyses?.[i] || analyze(ch, sr);
    info.push({ name: stems[i].name, role: stems[i].role, a, prof: profile(ch, sr), lowEnv: stems[i].role === 'bass' ? lowEnvelope(ch, sr) : null });
    if (stems[i].role === 'kick') { const e = kickEnvelope(ch, sr); if (!kickEnv) kickEnv = e; else for (let k = 0; k < Math.min(e.length, kickEnv.length); k++) kickEnv[k] = Math.max(kickEnv[k], e[k]); }
  }
  const plan = planMix(info, genre, intensity, opts);
  // efectos pedidos: cada uno va a las pistas que se nombraron; el delay se acomoda al tempo de la canción
  const bpm = estimateBpm(kickEnv);
  if (opts.comp) tuneComp(plan.plans, info, bpm, GENRES[genre] || GENRES.otro);
  const sec = opts.partes ? planSections(info, plan.plans, genre, INTENSITY[intensity] ?? 1) : null;   // el break queda abajo del drop
  // si el bajo ya trae sidechain del productor (baja solo cuando pega el kick), no se le pone otro encima
  plan.plans.forEach((p, i) => { if (p.role !== 'bass' || !p.duck) return; const d = alreadyDucked(info[i].lowEnv, kickEnv); if (d < -5) { p.duck = 0; p.notes.push(`ya venía con tu sidechain (${d.toFixed(0)} dB cuando pega el kick): no se le puso otro`); } });
  plan.plans.forEach((p, i) => { p.bpm = bpm; p.fx = fx.filter((f) => f.targets.includes(i)).map((f) => ({ type: f.type, amount: f.amount })); });
  // 2) procesar, revisar y nivelar
  const mix = [new Float32Array(len), new Float32Array(len)], raw = [new Float32Array(len), new Float32Array(len)];
  const report = []; let kickKeep = null;
  for (let i = 0; i < n; i++) {
    onProgress({ stage: 'mezclando', i, n });
    const p = plan.plans[i]; let soften = 1, res, after, problems = [], tries = 0;
    for (;;) {
      const { ch } = await getAudio(i);
      if (tries === 0) for (let c = 0; c < 2; c++) { const x = ch[Math.min(c, ch.length - 1)]; for (let k = 0; k < x.length; k++) raw[c][k] += x[k]; }
      res = processStem(ch, sr, p, kickEnv, soften); after = analyze(res.ch, sr);
      problems = checkStem(info[i].a, after, p.role, p.fx.length > 0);
      if (!problems.length || tries >= 2) break;
      soften *= .5; tries++;
    }
    const gainDb = info[i].a.silent ? 0 : Math.max(-30, Math.min(18, REF + p.level - after.lufs));
    if (sec) applyCurve(res.ch, sec.curve, sec.hop);
    const g = undb(gainDb);
    for (let c = 0; c < 2; c++) { const x = res.ch[c]; for (let k = 0; k < x.length; k++) mix[c][k] += x[k] * g; }
    if (p.role === 'kick' && !kickKeep && !info[i].a.silent) kickKeep = { i, ch: res.ch };
    report.push({ name: info[i].name, role: p.role, roleName: ROLES[p.role], soften, gainDb, comp: res.gr, plan: p, fixed: tries ? problems : [], before: info[i].a, after });
  }
  // el kick no puede quedar más débil de lo que lo tenía el productor ni de lo que pide el género: si quedó abajo, se sube
  if (kickKeep) {
    const r = report[kickKeep.i];
    const rawK = (await getAudio(kickKeep.i)).ch; const beforeShare = lufs(rawK.length > 1 ? rawK : [rawK[0], rawK[0]], sr) - lufs(raw, sr);
    const G = GENRES[genre] || GENRES.otro, want = G.hard ? Math.max(KICK_SHARE[genre] ?? -2, Math.min(beforeShare, -0.5)) : (KICK_SHARE[genre] ?? -8);
    for (let it = 0; it < 4; it++) {
      const g = undb(r.gainDb), k = kickKeep.ch.map((x) => { const y = new Float32Array(len); for (let q = 0; q < x.length; q++) y[q] = x[q] * g; return y; });
      const share = lufs(k, sr) - lufs(mix, sr); r.kickShare = share; r.kickWant = want;
      if (share >= want - 0.3) break;
      const add = Math.min(6, (want - share) * 1.3), dg = undb(r.gainDb + add) - g;
      for (let c = 0; c < 2; c++) { const x = kickKeep.ch[c]; for (let q = 0; q < x.length; q++) mix[c][q] += x[q] * dg; }
      r.gainDb += add; r.kickRaised = (r.kickRaised || 0) + add;
    }
  }
  // el bajo tampoco puede perder su peso: no queda más de 2.5 dB abajo de como lo tenías tú en la suma original
  for (let i = 0; i < n; i++) {
    const r = report[i]; if (r.role !== 'bass' || info[i].a.silent) continue;
    const rawB = (await getAudio(i)).ch, beforeShare = lufs(rawB.length > 1 ? rawB : [rawB[0], rawB[0]], sr) - lufs(raw, sr);
    const { ch: pb } = processStem(rawB, sr, r.plan, kickEnv, r.soften); if (sec) applyCurve(pb, sec.curve, sec.hop);
    for (let it = 0; it < 3; it++) {
      const g = undb(r.gainDb), b2 = pb.map((x) => { const y = new Float32Array(len); for (let q = 0; q < x.length; q++) y[q] = x[q] * g; return y; });
      const share = lufs(b2.length > 1 ? b2 : [b2[0], b2[0]], sr) - lufs(mix, sr); if (share >= beforeShare - 2.5) break;
      const add = Math.min(6, (beforeShare - 2.5 - share) * 1.2), dg = undb(r.gainDb + add) - g;
      for (let c = 0; c < 2; c++) { const x = pb[Math.min(c, pb.length - 1)]; for (let q = 0; q < x.length; q++) mix[c][q] += x[q] * dg; }
      r.gainDb += add; r.bassRaised = (r.bassRaised || 0) + add;
    }
    if (r.bassRaised) r.plan.notes.push(`se le regresó peso (+${r.bassRaised.toFixed(1)} dB) para que no quede más bajo que en tu mezcla`);
  }
  // espacio libre: la mezcla queda con picos en −6 dBFS (lista para masterizar). La misma ganancia va a cada stem,
  // así los stems sumados dan exactamente la mezcla.
  const head = -6 - dbOf(peak(mix)); const hg = undb(head);
  for (const x of mix) for (let k = 0; k < x.length; k++) x[k] *= hg;
  // 3) entregar cada stem ya procesado y nivelado
  for (let i = 0; i < n; i++) {
    onProgress({ stage: 'stems', i, n });
    const { ch } = await getAudio(i); const r = report[i];
    const { ch: out } = processStem(ch, sr, r.plan, kickEnv, r.soften); if (sec) applyCurve(out, sec.curve, sec.hop); const g = undb(r.gainDb + head);
    const full = [new Float32Array(len), new Float32Array(len)];
    for (let c = 0; c < 2; c++) for (let k = 0; k < out[c].length; k++) full[c][k] = out[c][k] * g;
    await onStem(i, encodeWav(full, sr, 24), r);
  }
  onProgress({ stage: 'master', i: 0, n: 1 });
  const m = master(mix, sr, genre, intensity, ref, opts);
  // "antes": la suma de las pistas tal como llegaron, al mismo volumen que el master (comparación justa)
  const rawL = lufs(raw, sr), bg = undb(m.lufs - rawL), before = raw.map((x) => { const y = new Float32Array(x.length); for (let k = 0; k < x.length; k++) y[k] = Math.tanh(x[k] * bg); return y; });
  return { sr, mix, master: m.ch, before, masterLufs: m.lufs, limiterDb: m.limiterDb, notes: m.notes, refEq: m.refEq || [], truePeakDb: m.truePeakDb, sectionCut: sec ? sec.maxCut : 0, report, anchorRole: plan.anchorRole, bpm, genreName: (GENRES[genre] || GENRES.otro).name };
}
