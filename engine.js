// INJUSTICE AUDIO — motor de mezcla automática.
// Todo corre en la computadora de quien lo usa (navegador o Node): los archivos nunca salen de ahí.
// Cada pista se analiza (volumen, espectro, golpes), se le asigna un rol (kick, bajo, voz…) y una receta según el género.
// Reglas de seguridad: en géneros duros el kick no se toca (ni filtro de graves, ni compresión, ni saturación),
// y si un proceso deja una pista peor que como llegó (aplastada o sin graves), se repite más suave.

// ───────────────────────── catálogo ─────────────────────────
export const ROLES = {
  kick:    'Kick / bombo',
  bass:    'Bajo / sub / 808',
  snare:   'Caja / clap',
  hats:    'Hats / platillos',
  perc:    'Percusión',
  drums:   'Batería completa',
  vocal:   'Voz principal',
  backvox: 'Coros / dobles',
  lead:    'Lead / synth',
  pad:     'Pad / acordes',
  keys:    'Piano / teclas',
  guitar:  'Guitarra',
  fx:      'FX / transiciones',
  other:   'Otro',
};

// niveles: dB de sonoridad respecto a la pista ancla (0). duck: cuánto baja cada rol cuando pega el kick (0–1).
const HARD_LEVELS = { kick: 0, bass: -8, snare: -7, hats: -14, perc: -12, drums: -2, vocal: -4.5, backvox: -10, lead: -5.5, pad: -11, keys: -9, guitar: -7, fx: -13, other: -9 };
export const GENRES = {
  gabber:   { name: 'Gabber / Hardcore',   hard: true,  anchor: ['kick', 'drums', 'vocal', 'lead'], lufs: -6,  levels: HARD_LEVELS, duck: { bass: .4, pad: .45, lead: .25, keys: .3, guitar: .25 } },
  hardstyle:{ name: 'Hardstyle / Rawstyle', hard: true, anchor: ['kick', 'drums', 'vocal', 'lead'], lufs: -6.5, levels: { ...HARD_LEVELS, lead: -4.5, vocal: -4 }, duck: { bass: .55, pad: .45, lead: .3, keys: .3, guitar: .25 } },
  techno:   { name: 'Techno / Hard techno', hard: true,  anchor: ['kick', 'drums', 'vocal', 'lead'], lufs: -7,  levels: { kick: 0, bass: -5, snare: -7, hats: -11, perc: -9, drums: -1, vocal: -4, backvox: -10, lead: -6, pad: -9, keys: -8, guitar: -8, fx: -11, other: -8 }, duck: { bass: .45, pad: .3, lead: .1, keys: .15 } },
  edm:      { name: 'House / EDM',          hard: false, anchor: ['kick', 'drums', 'vocal', 'lead'], lufs: -7,  levels: { kick: 0, bass: -3.5, snare: -4, hats: -10, perc: -9, drums: -1, vocal: -1, backvox: -7, lead: -4, pad: -8, keys: -6, guitar: -7, fx: -11, other: -7 }, duck: { bass: .5, pad: .35, lead: .2, keys: .2 } },
  trap:     { name: 'Hip-hop / Trap',       hard: false, anchor: ['vocal', 'lead', 'kick'], lufs: -8,  levels: { vocal: 0, backvox: -7, kick: -2, bass: -1, snare: -3, hats: -9, perc: -10, drums: -2, lead: -7, pad: -10, keys: -6, guitar: -7, fx: -12, other: -8 }, duck: { bass: .2 } },
  regueton: { name: 'Reguetón / Urbano',    hard: false, anchor: ['vocal', 'lead', 'kick'], lufs: -7,  levels: { vocal: 0, backvox: -6, kick: -2, bass: -3, snare: -3, hats: -9, perc: -6, drums: -2, lead: -7, pad: -10, keys: -7, guitar: -7, fx: -12, other: -8 }, duck: { bass: .25 } },
  pop:      { name: 'Pop',                  hard: false, anchor: ['vocal', 'lead', 'kick'], lufs: -9,  levels: { vocal: 0, backvox: -6, kick: -4, bass: -5, snare: -4, hats: -11, perc: -10, drums: -3, lead: -7, pad: -9, keys: -6, guitar: -6, fx: -12, other: -8 }, duck: { bass: .15 } },
  rock:     { name: 'Rock / Metal',         hard: false, anchor: ['vocal', 'guitar', 'drums', 'kick'], lufs: -8, levels: { vocal: 0, backvox: -6, kick: -3, bass: -5, snare: -2, hats: -10, perc: -10, drums: -1, lead: -6, pad: -10, keys: -8, guitar: -2, fx: -12, other: -7 }, duck: {} },
  uptempo:  { name: 'Uptempo / Terror',     hard: true,  anchor: ['kick', 'drums', 'vocal', 'lead'], lufs: -5.5, levels: { ...HARD_LEVELS, bass: -10, lead: -6, vocal: -5 }, duck: { bass: .65, pad: .5, lead: .3, keys: .3, guitar: .3 } },
  frenchcore:{ name: 'Frenchcore',          hard: true,  anchor: ['kick', 'drums', 'lead', 'vocal'], lufs: -6,  levels: { ...HARD_LEVELS, lead: -4.5, pad: -10 }, duck: { bass: .6, pad: .45, lead: .3, keys: .3, guitar: .25 } },
  dnb:      { name: 'Drum & Bass',          hard: false, anchor: ['drums', 'kick', 'snare', 'vocal'], lufs: -7, levels: { kick: 0, snare: 0, drums: 0, bass: -1.5, hats: -9, perc: -9, vocal: -2, backvox: -8, lead: -5, pad: -9, keys: -7, guitar: -7, fx: -11, other: -7 }, duck: { bass: .35, pad: .3, lead: .15 } },
  dubstep:  { name: 'Dubstep / Riddim',     hard: false, anchor: ['kick', 'snare', 'drums', 'bass'], lufs: -6.5, levels: { kick: 0, snare: 0, drums: 0, bass: -1, hats: -10, perc: -10, vocal: -3, backvox: -9, lead: -3, pad: -10, keys: -8, guitar: -7, fx: -11, other: -7 }, duck: { bass: .4, pad: .3, lead: .2 } },
  trance:   { name: 'Trance',               hard: false, anchor: ['kick', 'lead', 'drums', 'vocal'], lufs: -7.5, levels: { kick: 0, bass: -4, snare: -6, hats: -10, perc: -10, drums: -1, vocal: -2, backvox: -7, lead: -2.5, pad: -6, keys: -6, guitar: -8, fx: -10, other: -7 }, duck: { bass: .55, pad: .45, lead: .3, keys: .25 } },
  phonk:    { name: 'Phonk',                hard: false, anchor: ['bass', 'kick', 'drums', 'vocal'], lufs: -7, levels: { bass: 0, kick: -1, snare: -3, hats: -9, perc: -6, drums: -1, vocal: -2, backvox: -8, lead: -4, pad: -10, keys: -7, guitar: -8, fx: -11, other: -7 }, duck: { pad: .2, lead: .1 } },
  synthwave:{ name: 'Synthwave / Retro',    hard: false, anchor: ['vocal', 'lead', 'kick', 'drums'], lufs: -9, levels: { vocal: 0, backvox: -6, kick: -4, bass: -5, snare: -3, hats: -11, perc: -10, drums: -3, lead: -3, pad: -6, keys: -6, guitar: -6, fx: -11, other: -7 }, duck: { bass: .2, pad: .25 } },
  rnb:      { name: 'R&B / Soul',           hard: false, anchor: ['vocal', 'keys', 'kick'], lufs: -9, levels: { vocal: 0, backvox: -5, kick: -4, bass: -4, snare: -5, hats: -11, perc: -10, drums: -4, lead: -8, pad: -8, keys: -5, guitar: -6, fx: -12, other: -8 }, duck: { bass: .1 } },
  regional: { name: 'Regional mexicano / Cumbia', hard: false, anchor: ['vocal', 'guitar', 'lead', 'bass'], lufs: -9, levels: { vocal: 0, backvox: -5, kick: -6, bass: -4, snare: -6, hats: -12, perc: -6, drums: -4, lead: -4, pad: -9, keys: -6, guitar: -3, fx: -12, other: -6 }, duck: {} },
  lofi:     { name: 'Lo-fi / Chill',        hard: false, anchor: ['keys', 'vocal', 'lead', 'drums'], lufs: -12, levels: { keys: 0, vocal: 0, backvox: -6, kick: -4, bass: -4, snare: -5, hats: -10, perc: -10, drums: -3, lead: -3, pad: -4, guitar: -2, fx: -10, other: -5 }, duck: { bass: .1, pad: .15 } },
  otro:     { name: 'Otro / natural',       hard: false, anchor: ['vocal', 'lead', 'kick', 'drums'], lufs: -10, levels: { vocal: 0, backvox: -6, kick: -4, bass: -5, snare: -5, hats: -11, perc: -10, drums: -3, lead: -5, pad: -8, keys: -5, guitar: -5, fx: -12, other: -5 }, duck: {} },
};
// cuánto debe pesar el kick en la mezcla (su sonoridad menos la de la mezcla): en géneros duros manda el kick
export const KICK_SHARE = { gabber: -1.5, hardstyle: -2, techno: -2.5, uptempo: -1.2, frenchcore: -1.8, edm: -4, dnb: -4, dubstep: -4, trance: -3.5, phonk: -5, synthwave: -8, rnb: -9, regional: -10, lofi: -10, trap: -6, regueton: -6, pop: -8, rock: -8, otro: -8 };
export const INTENSITY = { suave: .5, normal: 1, fuerte: 1.5 };

// compresión por rol: relación, ataque (ms), relevo (ms), reducción buscada en las partes fuertes (dB)
const COMP = {
  kick: [3, 15, 80, 3], bass: [4, 10, 120, 4], snare: [4, 8, 100, 4], hats: [3, 3, 60, 2], perc: [3, 5, 80, 3], drums: [3, 15, 120, 3],
  vocal: [3.5, 5, 120, 6], backvox: [4, 5, 120, 6], lead: [2.5, 10, 150, 3], pad: [2, 30, 250, 2], keys: [2.5, 10, 150, 3], guitar: [3, 10, 150, 3], fx: null, other: [2, 15, 150, 2],
};
// filtro de graves por rol (Hz); null = sin filtro
const HPF = { kick: 28, bass: 30, snare: 90, hats: 350, perc: 200, drums: 25, vocal: 90, backvox: 150, lead: 120, pad: 180, keys: 80, guitar: 90, fx: 150, other: 40 };
// saturación por rol (cantidad 0–1)
const SAT = { bass: .25, vocal: .08, drums: .1, snare: .1 };

// ───────────────────────── nombre → rol ─────────────────────────
const NAME_RULES = [
  ['kick', /\b(kick|kik|bd|bombo|bass ?drum|gabber ?kick)\b|kick/i],
  ['snare', /snare|clap|caja|\bsd\b|rim/i],
  ['hats', /hat|\bhh\b|hihat|cymbal|platillo|ride|crash|shaker|oh\b|ch\b/i],
  ['perc', /perc|conga|bongo|tom|timbal|guiro|cowbell|tamb/i],
  ['drums', /drum|bateria|batería|loop|break|beat/i],
  ['backvox', /coro|back|doble|double|harm|adlib|ad-lib|chorus vox|bv/i],
  ['vocal', /vox|voz|vocal|voice|acapella|acap|lead vox|rap|verso/i],
  ['bass', /bass|bajo|\bsub\b|808|reese/i],
  ['pad', /pad|chord|acorde|string|cuerda|atmo|ambient/i],
  ['keys', /piano|keys|tecla|rhodes|organ|organo|órgano|epiano/i],
  ['guitar', /guit|gtr|guitarra/i],
  ['fx', /\bfx\b|sfx|riser|sweep|impact|uplift|downlift|noise|reverse|transici|whoosh|crash fx/i],
  ['lead', /lead|synth|pluck|arp|melod|hook|screech|hoover|stab/i],
];
export function roleFromName(name) {
  const n = name.replace(/\.[a-z0-9]+$/i, '').replace(/[_\-.]+/g, ' ');
  for (const [r, re] of NAME_RULES) if (re.test(n)) return r;
  return null;
}

// ───────────────────────── filtros (RBJ) ─────────────────────────
function biquad(type, f, sr, q = 0.7071, gainDb = 0) {
  const A = Math.pow(10, gainDb / 40), w = 2 * Math.PI * Math.min(f, sr * 0.49) / sr, cs = Math.cos(w), sn = Math.sin(w), al = sn / (2 * q);
  let b0, b1, b2, a0, a1, a2;
  switch (type) {
    case 'hp': b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = (1 + cs) / 2; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; break;
    case 'lp': b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = (1 - cs) / 2; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; break;
    case 'bp': b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * cs; a2 = 1 - al; break;
    case 'peak': b0 = 1 + al * A; b1 = -2 * cs; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * cs; a2 = 1 - al / A; break;
    case 'lowshelf': { const s = 2 * Math.sqrt(A) * al;
      b0 = A * ((A + 1) - (A - 1) * cs + s); b1 = 2 * A * ((A - 1) - (A + 1) * cs); b2 = A * ((A + 1) - (A - 1) * cs - s);
      a0 = (A + 1) + (A - 1) * cs + s; a1 = -2 * ((A - 1) + (A + 1) * cs); a2 = (A + 1) + (A - 1) * cs - s; break; }
    case 'highshelf': { const s = 2 * Math.sqrt(A) * al;
      b0 = A * ((A + 1) + (A - 1) * cs + s); b1 = -2 * A * ((A - 1) + (A + 1) * cs); b2 = A * ((A + 1) + (A - 1) * cs - s);
      a0 = (A + 1) - (A - 1) * cs + s; a1 = 2 * ((A - 1) - (A + 1) * cs); a2 = (A + 1) - (A - 1) * cs - s; break; }
  }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
function runBiquad(x, c, out = x) {
  const [b0, b1, b2, a1, a2] = c; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const xi = x[i], y = b0 * xi + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = xi; y2 = y1; y1 = y; out[i] = y;
  }
  return out;
}
const db = (g) => 20 * Math.log10(Math.max(g, 1e-12));
const undb = (d) => Math.pow(10, d / 20);

// ───────────────────────── medición ─────────────────────────
// Sonoridad integrada (ITU-R BS.1770: ponderación K, bloques de 400 ms, compuertas −70 LUFS y −10 relativa)
export function lufs(ch, sr) {
  const pre = biquadK(sr);
  const blk = Math.round(0.4 * sr), hop = Math.round(0.1 * sr), n = ch[0].length;
  if (n < blk) return -70;
  const sq = new Float64Array(Math.floor((n - blk) / hop) + 1);
  for (const x of ch) {
    const y = new Float32Array(x.length); runBiquad(x, pre[0], y); runBiquad(y, pre[1], y);
    // suma acumulada de cuadrados para sacar cada bloque rápido
    const cum = new Float64Array(n + 1); for (let i = 0; i < n; i++) cum[i + 1] = cum[i] + y[i] * y[i];
    for (let b = 0; b < sq.length; b++) sq[b] += (cum[b * hop + blk] - cum[b * hop]) / blk;
  }
  const L = (z) => -0.691 + 10 * Math.log10(Math.max(z, 1e-20));
  let s = 0, c = 0; for (const z of sq) if (L(z) > -70) { s += z; c++; }
  if (!c) return -70;
  const rel = L(s / c) - 10; s = 0; c = 0;
  for (const z of sq) if (L(z) > -70 && L(z) > rel) { s += z; c++; }
  return c ? L(s / c) : -70;
}
function biquadK(sr) {   // filtros de ponderación K calculados para cualquier frecuencia de muestreo
  const shelf = (() => { const f0 = 1681.974450955533, G = 3.999843853973347, Q = 0.7071752369554196;
    const K = Math.tan(Math.PI * f0 / sr), Vh = Math.pow(10, G / 20), Vb = Math.pow(Vh, 0.4996667741545416), a0 = 1 + K / Q + K * K;
    return [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]; })();
  const hp = (() => { const f0 = 38.13547087602444, Q = 0.5003270373238773, K = Math.tan(Math.PI * f0 / sr), a0 = 1 + K / Q + K * K;
    return [1, -2, 1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]; })();
  return [shelf, hp];
}
export function peak(ch) { let p = 0; for (const x of ch) for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > p) p = a; } return p; }

// energía por bandas (FFT de 4096 sobre trozos con sonido) y datos de dinámica
const BANDS = [[20, 60], [60, 150], [150, 500], [500, 2000], [2000, 6000], [6000, 20000]];
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) { const ur = re[i + k], ui = im[i + k], vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
  }
}
export function analyze(ch, sr) {
  const n = ch[0].length, mono = new Float32Array(n);
  for (const x of ch) for (let i = 0; i < n; i++) mono[i] += x[i] / ch.length;
  // envolvente cada 10 ms
  const hop = Math.round(sr * 0.01), frames = Math.floor(n / hop), env = new Float32Array(frames);
  for (let f = 0; f < frames; f++) { let s = 0; for (let i = f * hop; i < (f + 1) * hop; i++) s += mono[i] * mono[i]; env[f] = Math.sqrt(s / hop); }
  const envDb = Array.from(env, (e) => db(e)), loud = envDb.filter((d) => d > -60).sort((a, b) => a - b);
  const active = loud.length / Math.max(1, frames);                    // fracción del tiempo con sonido
  const p95 = loud.length ? loud[Math.floor(loud.length * .95)] : -90, p50 = loud.length ? loud[Math.floor(loud.length * .5)] : -90;
  // golpes: subidas bruscas de la envolvente
  let onsets = 0; for (let f = 2; f < frames; f++) if (envDb[f] - envDb[f - 2] > 9 && envDb[f] > p50) { onsets++; f += 5; }
  const secsActive = Math.max(.5, active * n / sr);
  // espectro promedio de los trozos con sonido
  const N = 4096, band = new Float64Array(BANDS.length); const re = new Float64Array(N), im = new Float64Array(N); let used = 0;
  const thr = undb(p50 - 6), step = Math.max(N, Math.floor(n / 160));
  for (let s = 0; s + N <= n && used < 160; s += step) {
    let e = 0; for (let i = 0; i < N; i++) e += mono[s + i] * mono[s + i]; if (Math.sqrt(e / N) < thr) continue;
    for (let i = 0; i < N; i++) { re[i] = mono[s + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1))); im[i] = 0; }
    fft(re, im); used++;
    for (let k = 1; k < N / 2; k++) { const f = k * sr / N, p = re[k] * re[k] + im[k] * im[k]; for (let b = 0; b < BANDS.length; b++) if (f >= BANDS[b][0] && f < BANDS[b][1]) { band[b] += p; break; } }
  }
  const tot = band.reduce((a, b) => a + b, 0) || 1;
  const bands = Array.from(band, (b) => b / tot);
  // ancho estéreo: correlación L/R
  let corr = 1; if (ch.length > 1) { let lr = 0, ll = 0, rr = 0; for (let i = 0; i < n; i += 4) { lr += ch[0][i] * ch[1][i]; ll += ch[0][i] ** 2; rr += ch[1][i] ** 2; } corr = ll && rr ? lr / Math.sqrt(ll * rr) : 1; }
  return { lufs: lufs(ch, sr), peakDb: db(peak(ch)), p95, p50, crest: p95 - p50, active, onsetRate: onsets / secsActive, bands, corr, silent: !loud.length };
}

// rol según el sonido, cuando el nombre del archivo no lo dice
export function roleFromSound(a) {
  if (a.silent) return 'other';
  const [sub, low, lowmid, mid, pres, air] = a.bands, lowAll = sub + low;
  if (air + pres > .55 && lowAll < .08) return a.onsetRate > 1.5 ? 'hats' : 'fx';
  if (lowAll > .45) {
    // kick: golpes graves a ritmo de pulso. Uno limpio tiene huecos entre golpes; uno distorsionado (gabber) casi no tiene huecos
    // pero trae armónicos de la distorsión en los medios-graves. Un bajo es casi todo sub y no pega a ritmo de pulso.
    if ((a.crest > 8 && a.onsetRate > .8) || (lowmid + mid > .12 && a.onsetRate > 1 && a.onsetRate < 5.5)) return 'kick';
    return 'bass';
  }
  if (a.onsetRate > 1.2 && a.crest > 10 && mid + pres > .4) return lowmid > .2 ? 'snare' : 'perc';
  if (mid + lowmid > .6 && a.crest > 6 && a.active < .85) return 'vocal';
  if (mid + lowmid > .8 && pres + air < .1 && a.active < .9) return 'vocal';   // casi todo en medios y poco brillo: voz más que synth
  if (a.crest < 6 && a.active > .6) return 'pad';
  return 'lead';
}

// ───────────────────────── procesos ─────────────────────────
function compress(ch, sr, ratio, atkMs, relMs, thrDb, knee = 6) {
  const n = ch[0].length, ca = Math.exp(-1 / (sr * atkMs / 1000)), cr = Math.exp(-1 / (sr * relMs / 1000)); let g = 0, minG = 0;
  for (let i = 0; i < n; i++) {
    let lvl = 0; for (const x of ch) { const a = Math.abs(x[i]); if (a > lvl) lvl = a; }
    const d = db(lvl), over = d - thrDb;
    let want = 0;
    if (over > knee / 2) want = -over * (1 - 1 / ratio);
    else if (over > -knee / 2) want = -(1 - 1 / ratio) * (over + knee / 2) ** 2 / (2 * knee);
    g = want < g ? ca * g + (1 - ca) * want : cr * g + (1 - cr) * want;
    if (g < minG) minG = g;
    const m = undb(g); for (const x of ch) x[i] *= m;
  }
  return minG;
}
function saturate(ch, amount) {   // armónicos suaves (tanh), con ganancia 1 en señales bajas y mezcla con lo original
  if (amount <= 0) return; const drive = 1 + amount * 5, mix = Math.min(1, amount * 1.5);
  for (const x of ch) for (let i = 0; i < x.length; i++) x[i] = x[i] * (1 - mix) + (Math.tanh(x[i] * drive) / drive) * mix;
}
function monoBelow(ch, sr, f) {   // lo grave en mono: se filtra la parte lateral (L−R) por debajo de f
  if (ch.length < 2) return; const [L, R] = ch, n = L.length, side = new Float32Array(n);
  for (let i = 0; i < n; i++) side[i] = (L[i] - R[i]) * .5;
  runBiquad(side, biquad('hp', f, sr)); runBiquad(side, biquad('hp', f, sr));
  for (let i = 0; i < n; i++) { const m = (L[i] + R[i]) * .5; L[i] = m + side[i]; R[i] = m - side[i]; }
}
function panStereo(ch, pan) {     // balance de potencia constante
  if (!pan) return; const a = (pan + 1) * Math.PI / 4, gl = Math.cos(a) * Math.SQRT2, gr = Math.sin(a) * Math.SQRT2;
  for (let i = 0; i < ch[0].length; i++) { ch[0][i] *= gl; ch[1][i] *= gr; }
}
export function kickEnvelope(ch, sr) {   // envolvente del kick (cada 1 ms) para que bajo y pads le dejen espacio
  const hop = Math.max(1, Math.round(sr / 1000)), n = Math.floor(ch[0].length / hop), env = new Float32Array(n); let mx = 0;
  const low = Float32Array.from(ch[0]); runBiquad(low, biquad('lp', 150, sr));
  let e = 0; const rel = Math.exp(-1 / 60);
  for (let f = 0; f < n; f++) { let p = 0; for (let i = f * hop; i < (f + 1) * hop; i++) p = Math.max(p, Math.abs(low[i])); e = p > e ? p : e * rel; env[f] = e; if (e > mx) mx = e; }
  if (mx > 0) for (let f = 0; f < n; f++) env[f] /= mx;
  return env;
}
export function lowEnvelope(ch, sr) {   // graves (< 150 Hz) cada 1 ms, para ver si el productor ya le puso sidechain al bajo
  const hop = Math.max(1, Math.round(sr / 1000)), n = Math.floor(ch[0].length / hop), env = new Float32Array(n);
  const low = Float32Array.from(ch[0]); if (ch[1]) for (let i = 0; i < low.length; i++) low[i] = (low[i] + ch[1][i]) * .5; runBiquad(low, biquad('lp', 150, sr));
  for (let f = 0; f < n; f++) { let e = 0; for (let i = f * hop; i < (f + 1) * hop; i++) e += low[i] * low[i]; env[f] = e / hop; }
  return env;
}
export function alreadyDucked(lowEnv, kickEnv) {   // dB de graves cuando pega el kick contra cuando no pega
  if (!lowEnv || !kickEnv) return 0; let on = 0, nOn = 0, off = 0, nOff = 0;
  for (let f = 0; f < Math.min(lowEnv.length, kickEnv.length); f++) { if (kickEnv[f] > .6) { on += lowEnv[f]; nOn++; } else if (kickEnv[f] < .2) { off += lowEnv[f]; nOff++; } }
  if (nOn < 200 || nOff < 200 || off <= 0) return 0;
  return 10 * Math.log10((on / nOn + 1e-12) / (off / nOff + 1e-12));
}
function duck(ch, sr, env, depth) {
  if (!env || depth <= 0) return; const hop = Math.max(1, Math.round(sr / 1000)); let g = 1; const atk = Math.exp(-1 / (sr * .002)), rel = Math.exp(-1 / (sr * .09));
  for (let i = 0; i < ch[0].length; i++) {
    const e = env[Math.min(env.length - 1, Math.floor(i / hop))] || 0, want = 1 - depth * Math.min(1, e * 1.4);
    g = want < g ? atk * g + (1 - atk) * want : rel * g + (1 - rel) * want;
    for (const x of ch) x[i] *= g;
  }
}


// ───────────────────────── efectos que pide la persona (reverb, delay, phaser, chorus, flanger, distorsión) ─────────────────────────
export const FX = { reverb: 'Reverb', delay: 'Delay', phaser: 'Phaser', chorus: 'Chorus', flanger: 'Flanger', dist: 'Distorsión' };
function readFrac(buf, mask, pos) { const i = Math.floor(pos), f = pos - i; return buf[i & mask] * (1 - f) + buf[(i + 1) & mask] * f; }
// el efecto se aparta cuando la pista suena fuerte y sale en los huecos (así no ensucia): envolvente de la señal seca
function dryEnv(ch, sr, relMs = 250) {
  const n = ch[0].length, env = new Float32Array(n), a = Math.exp(-1 / (sr * .005)), r = Math.exp(-1 / (sr * relMs / 1000)); let e = 0, mx = 1e-9;
  for (let i = 0; i < n; i++) { let m = 0; for (const x of ch) m = Math.max(m, Math.abs(x[i])); e = m > e ? a * e + (1 - a) * m : r * e + (1 - r) * m; env[i] = e; if (e > mx) mx = e; }
  for (let i = 0; i < n; i++) env[i] /= mx; return env;
}
function reverb(ch, sr, amount) {   // sala: reflexiones tempranas + cola (8 peines + 4 pasatodo por lado), predelay, sin graves ni agudos ásperos, y se aparta cuando la pista suena
  const k = sr / 44100, size = .78 + .14 * Math.min(1, amount * .6), damp = .38, wet = .26 * amount, pre = Math.round(.022 * sr), n = ch[0].length;
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617], aps = [556, 441, 341, 225], spread = 23;
  const inp = new Float32Array(n); for (let i = 0; i < n; i++) inp[i] = (ch[0][i] + (ch[1] || ch[0])[i]) * .5;
  runBiquad(inp, biquad('hp', 220, sr)); runBiquad(inp, biquad('lp', 8000, sr));
  const env = dryEnv(ch, sr, 300), outs = [];
  const ER = [[.007, .5], [.011, .4], [.017, .33], [.023, .27], [.031, .21], [.041, .16]];   // reflexiones tempranas: le dan cuerpo y lugar
  for (let side = 0; side < 2; side++) {
    const out = new Float32Array(n);
    for (const d0 of combs) { const d = Math.round((d0 + side * spread) * k), buf = new Float32Array(d); let idx = 0, store = 0;
      for (let i = 0; i < n; i++) { const x = i >= pre ? inp[i - pre] : 0, y = buf[idx]; store = y * (1 - damp) + store * damp; buf[idx] = x * .015 + store * size; out[i] += y; idx = idx + 1 === d ? 0 : idx + 1; } }
    for (const d0 of aps) { const d = Math.round((d0 + side * spread) * k), buf = new Float32Array(d); let idx = 0;
      for (let i = 0; i < n; i++) { const b = buf[idx], y = -out[i] + b; buf[idx] = out[i] + b * .5; out[i] = y; idx = idx + 1 === d ? 0 : idx + 1; } }
    for (const [t, g] of ER) { const d = Math.round((t + side * .0013) * sr); for (let i = n - 1; i >= d; i--) out[i] += inp[i - d] * g * .35; }
    outs.push(out);
  }
  const [L, R] = outs; runBiquad(L, biquad('lp', 7000, sr)); runBiquad(R, biquad('lp', 7000, sr));
  for (let i = 0; i < n; i++) {
    const m = (L[i] + R[i]) * .5, sd = (L[i] - R[i]) * .5 * 1.3, duckG = 1 - .5 * Math.min(1, env[i] * 1.2);   // cola más abierta y más baja mientras la pista suena
    ch[0][i] += (m + sd) * wet * 3 * duckG; if (ch[1]) ch[1][i] += (m - sd) * wet * 3 * duckG;
  }
}
function delayFx(ch, sr, amount, bpm) {   // eco de ida y vuelta en corchea con puntillo: cada repetición más oscura y sin graves, y sale en los huecos de la pista
  const n = ch[0].length, d = Math.max(1, Math.round(sr * 60 / bpm * .75)), fb = Math.min(.6, .38 * amount), wet = .3 * amount;
  const bl = new Float32Array(d), br = new Float32Array(d); let idx = 0, lpL = 0, lpR = 0, hpL = 0, hpR = 0; const a = Math.exp(-2 * Math.PI * 4200 / sr), h = Math.exp(-2 * Math.PI * 280 / sr);
  const env = dryEnv(ch, sr, 180), R = ch[1] || ch[0];
  for (let i = 0; i < n; i++) {
    const inL = ch[0][i], inR = R[i], oL = bl[idx], oR = br[idx];
    lpL = oL * (1 - a) + lpL * a; lpR = oR * (1 - a) + lpR * a; hpL = h * hpL + (1 - h) * lpL; hpR = h * hpR + (1 - h) * lpR;   // en el lazo: agudos y graves fuera
    const fl = lpL - hpL, fr = lpR - hpR;
    bl[idx] = (inL + inR) * .5 + fr * fb; br[idx] = fl * fb;       // entra por la izquierda y rebota a la derecha
    const g = wet * (1 - .6 * Math.min(1, env[i] * 1.3));
    ch[0][i] = inL + oL * g; if (ch[1]) ch[1][i] = inR + oR * g; idx = idx + 1 === d ? 0 : idx + 1;
  }
}
function phaser(ch, sr, amount) {   // 6 etapas pasatodo que barren de 250 Hz a 3 kHz, cada lado con la onda desfasada
  const n = ch[0].length, mix = Math.min(.8, .5 * amount), rate = .32;
  for (let c = 0; c < 2; c++) { const x = ch[c], st = new Float64Array(6); let fbk = 0;
    for (let i = 0; i < n; i++) {
      const lfo = .5 + .5 * Math.sin(2 * Math.PI * rate * i / sr + c * Math.PI / 2), f = 250 * Math.pow(12, lfo), t = Math.tan(Math.PI * f / sr), g = (t - 1) / (t + 1);
      let y = x[i] + fbk * .45; for (let s = 0; s < 6; s++) { const v = g * y + st[s]; st[s] = y - g * v; y = v; } fbk = y;
      x[i] = x[i] * (1 - mix * .5) + y * mix * .5;   // lo original más la parte desfasada: ahí salen los huecos que se mueven
    } }
}
function modDelay(ch, sr, base, depth, rate, fb, mix) {   // chorus y flanger: retardo que se mueve, un lado al revés del otro
  const n = ch[0].length, size = 1 << Math.ceil(Math.log2(Math.ceil((base + depth) * sr) + 4)), mask = size - 1;
  for (let c = 0; c < 2; c++) { const x = ch[c], buf = new Float32Array(size); let w = 0, last = 0;
    for (let i = 0; i < n; i++) {
      const dly = (base + depth * (.5 + .5 * Math.sin(2 * Math.PI * rate * i / sr + c * Math.PI))) * sr;
      buf[w & mask] = x[i] + last * fb; const y = readFrac(buf, mask, w - dly + size); last = y; x[i] = x[i] * (1 - mix * .5) + y * mix; w++;
    } }
}
function distort(ch, sr, amount) {   // distorsión con más medios antes de saturar, el doble de resolución (menos aspereza digital) y mismo volumen que entra
  const drive = 2 + 4 * amount, mix = Math.min(.85, .45 * amount + .15), pre = biquad('peak', 1200, sr, .8, 4), lp = biquad('lp', 7500, sr), hp = biquad('hp', 60, sr);
  for (const x of ch) {
    const w = Float32Array.from(x); runBiquad(w, pre); let prev = 0;
    for (let i = 0; i < w.length; i++) { const v = w[i], mid = (prev + v) * .5; w[i] = (Math.tanh(mid * drive) + Math.tanh(v * drive)) * .5 / Math.tanh(drive); prev = v; }   // dos puntos por muestra
    runBiquad(w, lp); runBiquad(w, hp);
    let ex = 0, ew = 0; for (let i = 0; i < x.length; i += 4) { ex += x[i] * x[i]; ew += w[i] * w[i]; } const g = ew > 0 ? Math.sqrt(ex / ew) : 1;
    for (let i = 0; i < x.length; i++) x[i] = x[i] * (1 - mix) + w[i] * g * mix;
  }
}
export function applyFx(ch, sr, list, bpm = 128) {
  for (const f of list || []) {
    const a = Math.max(.2, Math.min(2, f.amount || 1));
    if (f.type === 'reverb') reverb(ch, sr, a);
    else if (f.type === 'delay') delayFx(ch, sr, a, bpm);
    else if (f.type === 'phaser') phaser(ch, sr, a);
    else if (f.type === 'chorus') { modDelay(ch, sr, .014, .005 * a, .7, 0, Math.min(.5, .26 * a)); modDelay(ch, sr, .021, .004 * a, 1.13, 0, Math.min(.4, .2 * a)); }   // dos voces a distinta velocidad: más ancho y natural
    else if (f.type === 'flanger') modDelay(ch, sr, .0015, .0028, .22, .55, Math.min(.8, .5 * a));
    else if (f.type === 'dist') distort(ch, sr, a);
  }
}
// tempo aproximado a partir de una envolvente (1 valor por milisegundo): autocorrelación de los golpes entre 70 y 200 BPM
export function estimateBpm(env) {
  if (!env || env.length < 4000) return 128;
  const m = Math.floor(env.length / 10), o = new Float32Array(m);
  for (let i = 1; i < m; i++) { let a = 0, b = 0; for (let k = 0; k < 10; k++) { a += env[i * 10 + k]; b += env[(i - 1) * 10 + k]; } o[i] = Math.max(0, a - b); }
  const score = (bpm) => { const lag = 6000 / bpm; let v = 0; for (let i = Math.ceil(lag) + 1; i < m; i++) v += o[i] * readFrac(o, 0x7fffffff, i - lag); return v; };
  let best = 128, bestV = -1;
  for (let bpm = 70; bpm <= 200; bpm += .5) { const v = score(bpm); if (v > bestV) { bestV = v; best = bpm; } }
  // la autocorrelación también pega a la mitad del tempo: si el doble casi empata, se toma el doble (gabber, hardstyle, drum & bass)
  while (best * 2 <= 200 && score(best * 2) > bestV * .6) { best *= 2; bestV = score(best); }
  return best;
}
// ───────────────────────── plan de mezcla ─────────────────────────
// stems: [{ name, role, a (análisis) }] → por pista: { eq[], hpf, comp, sat, pan, duck, monoBelow, gainDb }
// ───────────────────────── mejoras: perfil en el tiempo, choques, partes de la canción, EQ según el sonido ─────────────────────────
// interruptores para pruebas (todo prendido por defecto). En la página: ?apagar=choques,partes,eq,comp,voz,master
export const MEJORAS = { choques: 'Choques entre pistas', partes: 'Volumen por partes', eq: 'Ecualización según el sonido', comp: 'Compresión según los golpes', voz: 'Voz y estéreo', master: 'Master mejorado', bateria: 'Batería al frente', balance: 'Respetar tu balance' };
export const allOn = () => Object.fromEntries(Object.keys(MEJORAS).map((k) => [k, true]));
export const PB = [60, 100, 160, 250, 400, 630, 1000, 1600, 2500, 4000, 6300, 10000];   // bandas del perfil (Hz)
const PEDGE = PB.map((f, i) => [i ? Math.sqrt(PB[i - 1] * f) : 20, i < PB.length - 1 ? Math.sqrt(f * PB[i + 1]) : 20000]);
// perfil: energía por banda cada 2048 muestras (~46 ms) + espectro promedio de lo que suena
export function profile(ch, sr) {
  const N = 2048, n = ch[0].length, T = Math.max(1, Math.floor(n / N)), NB = PB.length;
  const E = new Float32Array(T * NB), rms = new Float32Array(T), re = new Float64Array(N), im = new Float64Array(N), win = new Float64Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1));
  const bandOf = new Int8Array(N / 2).fill(-1);
  for (let k = 1; k < N / 2; k++) { const f = k * sr / N; for (let b = 0; b < NB; b++) if (f >= PEDGE[b][0] && f < PEDGE[b][1]) { bandOf[k] = b; break; } }
  const acc = new Float64Array(NB), pw = new Float64Array(NB); let used = 0; const nch = ch.length;
  for (let t = 0; t < T; t++) {
    let e = 0; const o = t * N;
    for (let i = 0; i < N && o + i < n; i++) { let m = 0; for (let c = 0; c < nch; c++) m += ch[c][o + i]; m /= nch; e += m * m; re[i] = m * win[i]; im[i] = 0; }
    rms[t] = 10 * Math.log10(e / N + 1e-12);
    if (rms[t] < -75) { for (let b = 0; b < NB; b++) E[t * NB + b] = -120; continue; }
    fft(re, im); pw.fill(0);
    for (let k = 1; k < N / 2; k++) { const b = bandOf[k]; if (b >= 0) pw[b] += re[k] * re[k] + im[k] * im[k]; }
    for (let b = 0; b < NB; b++) E[t * NB + b] = 10 * Math.log10(pw[b] / (N * N) + 1e-12);
  }
  let top = -200; for (let t = 0; t < T; t++) if (rms[t] > top) top = rms[t];
  for (let t = 0; t < T; t++) if (rms[t] > top - 30) { used++; for (let b = 0; b < NB; b++) acc[b] += Math.pow(10, E[t * NB + b] / 10); }
  const spec = Array.from(acc, (a) => 10 * Math.log10(a / Math.max(1, used) + 1e-12));
  return { T, hop: N, NB, E, rms, top, spec };
}
const pct = (arr, q) => { if (!arr.length) return -120; const a = Float32Array.from(arr).sort(); return a[Math.min(a.length - 1, Math.floor(a.length * q))]; };
// curva por cuadro (dB) → ganancia por muestra, con interpolación suave entre cuadros
function curveGain(curveDb, hop, n) {
  const g = new Float32Array(n), T = curveDb.length;
  for (let i = 0; i < n; i++) { const x = i / hop - .5, t = Math.max(0, Math.min(T - 1, Math.floor(x))), f = Math.max(0, Math.min(1, x - t)), a = curveDb[t], b = curveDb[Math.min(T - 1, t + 1)]; g[i] = undb(a + (b - a) * f); }
  return g;
}
export function applyCurve(ch, curveDb, hop) { if (!curveDb) return; const g = curveGain(curveDb, hop, ch[0].length); for (const x of ch) for (let i = 0; i < x.length; i++) x[i] *= g[i]; }
function smoothArr(a, w) { const n = a.length, out = new Float32Array(n); let s = 0; const h = Math.max(1, w | 0); const q = []; for (let i = 0; i < n + h; i++) { if (i < n) { s += a[i]; q.push(a[i]); } if (q.length > 2 * h + 1) s -= q.shift(); const j = i - h; if (j >= 0 && j < n) out[j] = s / q.length; } return out; }

// cuánto importa cada pista en este género (para decidir quién le abre espacio a quién)
function priority(G, role, anchorRole) { return (G.levels[role] ?? -8) + (role === anchorRole ? 3 : 0); }
// CHOQUES: si dos pistas suenan fuerte en la misma banda al mismo tiempo, la menos importante baja solo esa banda y solo en ese momento
function planClashes(info, plans, G, k, anchorRole) {
  const n = info.length, NB = PB.length;
  const est = info.map((s, i) => (s.a.silent ? -99 : -16 + plans[i].level - s.a.lufs));   // ganancia aproximada que va a recibir cada pista
  const lo = info.map((s) => { const pr = s.prof, v = []; for (let b = 0; b < NB; b++) { const col = []; for (let t = 0; t < pr.T; t++) if (pr.rms[t] > pr.top - 30) col.push(pr.E[t * NB + b]); v.push(pct(col, .5) - 3); } return v; });
  for (let j = 0; j < n; j++) {   // j: la que cede
    const B = info[j], pj = plans[j]; if (B.a.silent || B.role === 'fx') continue;
    if (G.hard && B.role === 'kick') continue;   // el kick de géneros duros nunca cede
    const cands = [];
    for (let i = 0; i < n; i++) {
      if (i === j || info[i].a.silent) continue; const A = info[i];
      if (priority(G, A.role, anchorRole) - priority(G, B.role, anchorRole) < 1) continue;
      const pa = A.prof, pb = B.prof, T = Math.min(pa.T, pb.T), maxA = Math.max(...pa.spec);
      for (let b = 0; b < NB; b++) {
        if (PB[b] < 150) continue;                                   // los graves se resuelven con el ducking y el mono
        if (A.role === 'kick' && (B.role === 'bass' || pj.lowLives) && PB[b] < 250) continue;   // el peso del bajo no se toca aquí
        const w = Math.max(0, Math.min(1, 1 + (pa.spec[b] - maxA) / 15)); if (w <= 0) continue;   // solo bandas donde A tiene cuerpo
        let act = 0, hit = 0; const key = new Float32Array(T);
        for (let t = 0; t < T; t++) {
          if (pa.rms[t] < pa.top - 30) continue; act++;
          const ea = pa.E[t * NB + b], eb = pb.E[t * NB + b];
          key[t] = Math.max(0, Math.min(1, (ea - lo[i][b]) / 10));
          if (ea > lo[i][b] && eb > lo[j][b] && eb + est[j] > ea + est[i] - 9) hit++;   // a menos de 9 dB ya le quita claridad
        }
        const score = act ? hit / act * w : 0;
        if (score > .2) cands.push({ b, score, key, from: i });
      }
    }
    cands.sort((x, y) => y.score - x.score);
    const used = new Set(); pj.dyn = [];
    for (const c of cands) {
      if (used.has(c.b) || used.has(c.b - 1) || used.has(c.b + 1) || pj.dyn.length >= 3) continue; used.add(c.b);
      const depth = +Math.min(6, (2 + 8 * c.score) * k).toFixed(1);
      pj.dyn.push({ f: PB[c.b], q: 1.4, depth, key: c.key, from: c.from });
      pj.notes.push(`le abre espacio a ${ROLES[info[c.from].role].toLowerCase()} en ${PB[c.b] >= 1000 ? PB[c.b] / 1000 + ' kHz' : PB[c.b] + ' Hz'} solo cuando suenan juntas (hasta −${depth} dB)`);
    }
  }
}
// EQ dinámica: x − a·banda(x), donde a sigue a la pista que manda (corte solo cuando hace falta)
function dynEq(ch, sr, dyn, hop) {
  for (const d of dyn) {
    const c = biquad('bp', d.f, sr, d.q), a = curveGain(Array.from(d.key, (v) => -d.depth * v), hop, ch[0].length);
    for (const x of ch) { const y = new Float32Array(x.length); runBiquad(x, c, y); for (let i = 0; i < x.length; i++) x[i] -= (1 - a[i]) * y[i]; }
  }
}
// PARTES (1): volumen parejo de voces e instrumentos entre partes de la canción (sin tocar fade-ins ni partes a propósito bajitas)
function planLeveler(pr, k) {
  const T = pr.T, act = new Uint8Array(T), lv = new Float32Array(T);
  for (let t = 0; t < T; t++) { act[t] = pr.rms[t] > pr.top - 35 ? 1 : 0; lv[t] = act[t] ? Math.pow(10, pr.rms[t] / 10) : 0; }
  const W = Math.round(3 / (pr.hop / 44100)), sm = smoothArr(lv, W), sa = smoothArr(Float32Array.from(act), W);
  const lev = new Float32Array(T), vals = [];
  for (let t = 0; t < T; t++) { lev[t] = sa[t] > .05 ? 10 * Math.log10(sm[t] / sa[t] + 1e-12) : -120; if (act[t]) vals.push(lev[t]); }
  const target = pct(vals, .6); let held = 0, maxAbs = 0; const g = new Float32Array(T);
  for (let t = 0; t < T; t++) {
    if (act[t] && lev[t] > -100) { const d = target - lev[t]; held = Math.abs(d) > 10 ? 0 : Math.max(-3, Math.min(2, d * .6 * k)); }
    g[t] = held;
  }
  const out = smoothArr(g, Math.round(1 / (pr.hop / 44100))); for (const v of out) maxAbs = Math.max(maxAbs, Math.abs(v));
  return maxAbs > .5 ? { curve: out, maxAbs } : null;
}
// PARTES (2): el break (sin kick) no puede sonar tan fuerte como el drop: así el drop pega más
export function planSections(info, plans, genreKey, k) {
  const G = GENRES[genreKey] || GENRES.otro, ki = info.findIndex((s) => s.role === 'kick' && !s.a.silent);
  if (ki < 0 || !(G.hard || ['edm', 'trance', 'dnb', 'dubstep', 'phonk'].includes(genreKey))) return null;
  const T = Math.min(...info.map((s) => s.prof.T)), mixL = new Float32Array(T), kick = info[ki].prof;
  for (let t = 0; t < T; t++) { let p = 0; info.forEach((s, i) => { if (s.a.silent) return; const gain = -16 + plans[i].level - s.a.lufs; p += Math.pow(10, (s.prof.rms[t] + gain) / 10); }); mixL[t] = p; }
  // el kick "está" si pegó en el último medio segundo (los huecos entre golpes no cuentan como break)
  const D6 = Math.round(.5 / (kick.hop / 44100)), on = Float32Array.from(kick.rms, (v) => (v > kick.top - 25 ? 1 : 0)), kp = new Float32Array(T);
  for (let t = 0; t < T; t++) { let m = 0; for (let u = Math.max(0, t - D6); u <= Math.min(T - 1, t + D6); u++) if (on[u]) { m = 1; break; } kp[t] = m; }
  const W = Math.round(2 / (kick.hop / 44100)), km = smoothArr(kp, W), ml = smoothArr(mixL, W);
  const drop = [], brk = new Uint8Array(T); for (let t = 0; t < T; t++) { if (km[t] > .6) drop.push(10 * Math.log10(ml[t] + 1e-12)); else if (km[t] < .15) brk[t] = 1; }
  if (drop.length < T * .2) return null;
  const D = pct(drop, .5); const cut = new Float32Array(T); let maxCut = 0;
  for (let t = 0; t < T; t++) if (brk[t]) { const L = 10 * Math.log10(ml[t] + 1e-12); cut[t] = -Math.min(3 * k, Math.max(0, L - (D - 2))); }
  const curve = smoothArr(cut, Math.round(1.2 / (kick.hop / 44100))); for (const v of curve) maxCut = Math.min(maxCut, v);
  return maxCut < -.5 ? { curve, hop: kick.hop, maxCut } : null;
}
// EQ SEGÚN EL SONIDO: se compara el espectro de la pista con una curva típica de su rol y se corrige solo lo que se aleja
const TARGET = {   // dB por banda (60 Hz … 10 kHz), relativo a ruido rosa
  vocal:   [-30, -18, -6, -1, 0, 0, 0, 0, 0, -1, -4, -8], backvox: [-30, -20, -8, -3, -1, 0, 0, 0, 0, -1, -4, -8],
  lead:    [-25, -15, -6, -2, 0, 0, 0, 0, -1, -3, -6, -10], pad: [-20, -10, -4, -2, -1, 0, 0, -1, -3, -6, -9, -12],
  keys:    [-12, -6, -2, 0, 0, 0, 0, -1, -3, -5, -8, -11], guitar: [-25, -10, -3, 0, 0, 0, 0, 0, -1, -3, -7, -12],
  snare:   [-25, -12, -3, 0, 0, -1, -2, -2, -2, -3, -5, -8], hats: [-40, -35, -30, -25, -20, -14, -9, -5, -2, 0, 0, -1],
  perc:    [-30, -18, -8, -3, -1, 0, 0, 0, -1, -2, -4, -7],
};
function adaptiveEq(spec, role, hpf, k) {
  const tg = TARGET[role]; if (!tg) return [];
  const top = Math.max(...spec), use = PB.map((f, b) => f >= (hpf || 20) * 1.6 && spec[b] > top - 40);
  const diffs = []; PB.forEach((f, b) => { if (use[b]) diffs.push(spec[b] - tg[b]); }); if (diffs.length < 4) return [];
  const off = pct(diffs, .5), out = [];
  PB.forEach((f, b) => { if (!use[b]) return; const dev = spec[b] - tg[b] - off; let g = -dev * .4 * k; g = Math.max(-3, Math.min(tg[b] >= -3 ? 1.5 : 0, g)); if (Math.abs(g) >= .75) out.push({ b, g }); });   // subir solo donde ese tipo de pista vive; bajar en cualquier lado
  out.sort((x, y) => Math.abs(y.g) - Math.abs(x.g));
  return out.slice(0, 5).map(({ b, g }) => ({ type: b === 0 ? 'lowshelf' : b === PB.length - 1 ? 'highshelf' : 'peak', f: PB[b], gain: +g.toFixed(2), q: b === 0 || b === PB.length - 1 ? .7 : 1.2 }));
}
// VOZ: quita lo que pica en las "s" (de-esser): baja 5–9 kHz solo cuando esa zona se dispara respecto al resto
function deEss(ch, sr, depth) {
  const n = ch[0].length, c = biquad('bp', 7000, sr, .9), s = ch.map((x) => { const y = new Float32Array(n); runBiquad(x, c, y); return y; });
  const blk = Math.round(sr / 1000), B = Math.floor(n / blk), r = new Float32Array(B), loud = new Float32Array(B);
  for (let b = 0; b < B; b++) { let es = 0, ex = 0; for (let i = b * blk; i < (b + 1) * blk; i++) for (let q = 0; q < ch.length; q++) { es += s[q][i] ** 2; ex += ch[q][i] ** 2; } r[b] = es / (ex + 1e-12); loud[b] = ex; }
  let lmax = 0; for (let b = 0; b < B; b++) if (loud[b] > lmax) lmax = loud[b]; const vals = []; for (let b = 0; b < B; b++) if (loud[b] > lmax * 1e-4) vals.push(r[b]);
  const thr = Math.max(.05, pct(vals, .5) * 2.2), maxA = 1 - undb(-depth); let a = 0, hits = 0;
  const atk = Math.exp(-1 / 1), rel = Math.exp(-1 / 50);
  for (let b = 0; b < B; b++) {
    const want = loud[b] > lmax * 1e-4 && r[b] > thr ? Math.min(1, (r[b] - thr) / thr) * maxA : 0; if (want > maxA * .5) hits++;
    a = want > a ? atk * a + (1 - atk) * want : rel * a + (1 - rel) * want;
    for (let i = b * blk; i < (b + 1) * blk; i++) for (let q = 0; q < ch.length; q++) ch[q][i] -= a * s[q][i];
  }
  return hits;
}
function transient(ch, sr, amt) {   // realza el ataque: envolvente rápida contra lenta; donde la rápida va adelante, sube (máx. amt dB)
  const n = ch[0].length, fa = Math.exp(-1 / (sr * .0005)), fr = Math.exp(-1 / (sr * .02)), sa = Math.exp(-1 / (sr * .015)), sr2 = Math.exp(-1 / (sr * .12)), gs = Math.exp(-1 / (sr * .003));
  let ef = 0, es = 0, g = 1;
  for (let i = 0; i < n; i++) {
    let m = 0; for (const x of ch) m = Math.max(m, Math.abs(x[i]));
    ef = m > ef ? fa * ef + (1 - fa) * m : fr * ef + (1 - fr) * m; es = m > es ? sa * es + (1 - sa) * m : sr2 * es + (1 - sr2) * m;
    const d = ef > 1e-5 && es > 1e-5 ? 20 * Math.log10(ef / es) : 0, want = undb(Math.max(0, Math.min(amt, d * .6)));
    g = gs * g + (1 - gs) * want; for (const x of ch) x[i] *= g;
  }
}
function widen(ch, w) { if (ch.length < 2 || w === 1) return; const [L, R] = ch; for (let i = 0; i < L.length; i++) { const m = (L[i] + R[i]) * .5, sd = (L[i] - R[i]) * .5 * w; L[i] = m + sd; R[i] = m - sd; } }
function parallel(ch, sr, amount) {   // compresión paralela: una copia muy aplastada debajo de la original
  const cp = ch.map((x) => Float32Array.from(x)); const a = analyze(cp, sr); compress(cp, sr, 8, 1, 60, a.p95 - 12, 4);
  const mk = undb(-3); for (let q = 0; q < ch.length; q++) { const x = ch[q], y = cp[q]; for (let i = 0; i < x.length; i++) x[i] = x[i] * (1 - amount * .3) + y[i] * amount * mk; }
}
// cuando ya se sabe el tempo: ataque y relevo de cada compresor según los golpes reales
export function tuneComp(plans, info, bpm, G) {
  const beat = 60000 / (bpm || 128), cl = (v, a, b) => Math.max(a, Math.min(b, v));
  plans.forEach((p, i) => {
    if (!p.comp) return; const a = info[i].a, r = p.role;
    if (['snare', 'perc', 'drums', 'hats', 'kick'].includes(r)) { p.comp.atk = a.crest > 12 ? 25 : 12; p.comp.rel = cl(beat * .6, 50, 250); }
    else if (r === 'bass') { p.comp.atk = 8; p.comp.rel = cl(beat * .5, 60, 200); }
    else if (r === 'vocal' || r === 'backvox') { p.comp.atk = a.onsetRate > 3 ? 3 : 6; p.comp.rel = cl(beat * .25, 60, 150); }
    else p.comp.rel = cl(beat * .5, 80, 300);
    p.notes.push(`compresión al ritmo de la canción (ataque ${p.comp.atk} ms, relevo ${Math.round(p.comp.rel)} ms)`);
  });
}

const ch2 = (a) => a.corr < .97;   // tiene información estéreo (no es mono disfrazado)
export function planMix(stems, genreKey, intensityKey, opts = allOn(), ref = null) {
  const G = GENRES[genreKey] || GENRES.otro, k = INTENSITY[intensityKey] ?? 1;
  const roles = stems.map((s) => s.role);
  const anchorRole = G.anchor.find((r) => roles.includes(r)) || roles.find((r) => r !== 'fx') || roles[0];
  const hasVocal = roles.includes('vocal'), hasKick = roles.includes('kick');
  const count = {}, seen = {};
  for (const r of roles) count[r] = (count[r] || 0) + 1;
  const plans = stems.map((s) => {
    const r = s.role, a = s.a, protect = G.hard && r === 'kick';
    const p = { role: r, eq: [], hpf: protect ? null : HPF[r], comp: null, sat: 0, pan: 0, duck: 0, monoBelow: 0, level: G.levels[r] ?? -8, notes: [] };
    if (G.hard && r === 'lead') p.hpf = 150;
    if (G.hard && r === 'hats') p.hpf = 400;
    if (protect) p.notes.push('kick protegido: sin filtros, sin compresión, sin saturación');
    // si la pista trae graves de verdad (aunque se haya detectado como otra cosa), el filtro de graves no se los quita
    if (p.hpf && !a.silent && r !== 'hats') {
      const lowAll = a.bands[0] + a.bands[1], sp = s.prof && s.prof.spec, top = sp ? Math.max(...sp) : 0;
      const lowLives = lowAll > .15 || (sp && Math.max(sp[0], sp[1]) > top - 10);
      p.lowLives = lowLives;
      if (lowLives && p.hpf > 30) { p.hpf = 30; p.notes.push('trae graves fuertes: no se le quitan (filtro solo abajo de 30 Hz)'); }
    }
    // ecualización fija por rol
    const E = (type, f, gain, q = 1) => { if (Math.abs(gain * k) >= .2) p.eq.push({ type, f, gain: +(gain * k).toFixed(2), q }); };
    const adapt = opts.eq && s.prof && TARGET[r] && !a.silent;
    if (adapt) {   // con graves de verdad, la EQ no se los baja
      p.eq = adaptiveEq(s.prof.spec, r, p.hpf, k).filter((e) => !(p.lowLives && e.f < 250 && e.gain < 0));
      if (p.eq.length) p.notes.push('ecualizada según cómo suena (comparada con una curva típica de su tipo)');
    }
    if (!adapt) {
      if (r === 'vocal') { E('peak', 3000, 2, .9); E('highshelf', 10000, 1.5, .7); }
      if (r === 'backvox') { E('peak', 250, -2, 1); E('highshelf', 10000, 1, .7); }
      if (r === 'hats') E('highshelf', 10000, 1, .7);
      if (r === 'pad') E('peak', 400, -2, 1);
    }
    if (r === 'kick' && !G.hard) E('peak', 4000, 1, 1.2);
    // ecualización según lo que suena: lodo (150–500 Hz) y aspereza (2–6 kHz)
    if (!protect && !a.silent && !adapt) {
      const [sub, low, lowmid, mid, pres] = a.bands;
      const mud = 10 * Math.log10((lowmid + 1e-9) / (mid + 1e-9));
      if (['vocal', 'backvox', 'guitar', 'keys', 'lead', 'snare', 'other', 'pad'].includes(r) && mud > 4) E('peak', 320, -Math.min(3, (mud - 4) * .6), 1);
      if (r === 'kick' && mud > 6) E('peak', 350, -Math.min(2, (mud - 6) * .5), 1.2);
      const harsh = 10 * Math.log10((pres + 1e-9) / (mid + 1e-9));
      if (['vocal', 'guitar', 'lead', 'keys', 'backvox'].includes(r) && harsh > 1) E('peak', 3500, -Math.min(2.5, (harsh - 1) * .8), 1.4);
    }
    // la voz se escucha: los instrumentos con medios le abren un hueco en 2.8 kHz
    if (hasVocal && !opts.choques && ['lead', 'pad', 'keys', 'guitar'].includes(r)) E('peak', 2800, -1.5, 1.2);
    // compresión (en géneros duros el kick ya viene aplastado: no se toca)
    const C = COMP[r];
    if (C && !protect && !a.silent) { const [ratio, atk, rel, gr] = C; const want = gr * k; p.comp = { ratio, atk, rel, thr: a.p95 - want * ratio / (ratio - 1) }; }
    p.sat = protect ? 0 : (SAT[r] || 0) * (G.hard && r === 'bass' ? .4 : 1) * k;
    // bajo, kick y sub en mono por debajo de 120 Hz
    if (['kick', 'bass'].includes(r)) p.monoBelow = 120;
    // paneo: lo central al centro; lo repetido se abre a los lados
    seen[r] = (seen[r] || 0) + 1;
    const spread = { guitar: .55, backvox: .45, perc: .3, keys: .3, hats: .15, fx: .25 }[r];
    if (spread && a.corr > .9) { if (count[r] > 1) p.pan = (seen[r] % 2 ? -1 : 1) * spread; else if (r === 'hats') p.pan = .12; else if (r === 'perc') p.pan = -.18; }
    // espacio para el kick
    if (hasKick && r !== 'kick') p.duck = Math.min(.8, (G.duck[r] || 0) * k);
    p.hop = s.prof ? s.prof.hop : 2048;
    if (opts.voz && (r === 'vocal' || r === 'backvox') && !a.silent) { p.deess = 5 * k; p.notes.push('se le quita lo que pica en las "s"'); }
    if (opts.voz && ch2(a) && { pad: 1.25, keys: 1.15, backvox: 1.3, fx: 1.2 }[r]) { p.width = { pad: 1.25, keys: 1.15, backvox: 1.3, fx: 1.2 }[r]; p.notes.push('un poco más abierta en estéreo'); }
    if (opts.comp && !G.hard && ['drums', 'snare', 'perc'].includes(r) && !a.silent) { p.par = .35 * k; p.notes.push('compresión paralela para más cuerpo'); }
    if (opts.partes && s.prof && ['vocal', 'backvox', 'lead', 'keys', 'guitar', 'pad'].includes(r) && !a.silent) { const L = planLeveler(s.prof, k); if (L) { p.lev = L.curve; p.notes.push(`volumen más parejo entre partes (hasta ±${L.maxAbs.toFixed(1)} dB)`); } }
    return p;
  });
  // BATERÍA AL FRENTE: los golpes un poco más arriba y con más ataque
  if (opts.bateria) plans.forEach((p, i) => {
    const r = p.role; if (stems[i].a.silent) return;
    const up = { snare: 1.5, drums: 1.5, perc: 1.5, hats: 1, kick: G.hard ? 0 : 1.5 }[r]; if (up) { p.level += up * Math.min(1.3, k); }
    if (['snare', 'perc', 'drums'].includes(r) || (r === 'kick' && !G.hard)) { p.trans = 3 * k; p.notes.push('más ataque en cada golpe (para que la batería se sienta al frente)'); }
  });
  // RESPETAR TU BALANCE: el volumen de cada pista no se aleja más de 4 dB de como lo tenías tú (respecto a la pista ancla)
  const ai = stems.findIndex((s, i) => plans[i].role === anchorRole && !s.a.silent);
  const live = stems.filter((s) => !s.a.silent), pks = live.map((s) => s.a.peakDb ?? 0);
  const normalized = live.length > 2 && Math.max(...pks) - Math.min(...pks) < .6 && Math.max(...pks) > -1.5;   // stems exportados todos al máximo: ahí no hay balance que respetar
  if (opts.balance && ai >= 0 && !normalized) {
    const aL = stems[ai].a.lufs, aLev = plans[ai].level;
    plans.forEach((p, i) => {
      if (i === ai || stems[i].a.silent) return;
      const prod = aLev + (stems[i].a.lufs - aL), nl = Math.max(prod - 4, Math.min(prod + 4, p.level));
      if (Math.abs(nl - p.level) > .5) p.notes.push(`volumen cerca de como lo tenías tú (${nl > p.level ? 'se dejó más arriba' : 'se dejó más abajo'} de lo típico del género)`);
      p.level = nl;
    });
  }
  // CANCIÓN DE REFERENCIA → balance: si la referencia tiene más graves que tu mezcla, el bajo sube (hasta 4 dB); si tiene menos, baja
  if (ref && ref.spec && stems.every((s) => s.prof)) {
    const mixSpec = PB.map((f, b) => { let pw = 0; stems.forEach((s, i) => { if (!s.a.silent) pw += Math.pow(10, (s.prof.spec[b] - 16 + plans[i].level - s.a.lufs) / 10); }); return 10 * Math.log10(pw + 1e-12); });
    const mid = (sp) => pct(sp.slice(3, 9), .5), low = (sp) => (sp[0] + sp[1]) / 2 - mid(sp);
    const d = low(ref.spec) - low(mixSpec);
    if (Math.abs(d) > 1.5) {
      const mv = d > 0 ? Math.min(4, (d - 1) * .8) : -Math.min(2, (-d - 1) * .5);
      plans.forEach((p, i) => { if (p.role === 'bass' || (p.lowLives && p.role !== 'kick')) { p.level += mv; p.notes.push(`${mv > 0 ? 'más' : 'menos'} graves como en tu canción de referencia (${mv > 0 ? '+' : ''}${mv.toFixed(1)} dB)`); } });
    }
  }
  if (opts.choques && stems.every((s) => s.prof)) planClashes(stems, plans, G, k, anchorRole);
  return { genre: genreKey, anchorRole, plans };
}

// procesa una pista según su plan (en el lugar). Devuelve datos para revisar que no quedó peor.
export function processStem(ch, sr, plan, kickEnv, soften = 1) {
  if (ch.length === 1) ch = [ch[0], Float32Array.from(ch[0])];
  const hpf = plan.hpf && soften < 1 ? (soften < .4 ? 0 : Math.max(20, plan.hpf * soften)) : plan.hpf;   // si se perdieron graves, al repetir el filtro baja
  if (hpf) { const c = biquad('hp', hpf, sr, .7071); for (const x of ch) { runBiquad(x, c); runBiquad(x, c); } }
  for (const e of plan.eq) { const c = biquad(e.type, e.f, sr, e.q, e.gain * soften); for (const x of ch) runBiquad(x, c); }
  if (plan.dyn && plan.dyn.length) dynEq(ch, sr, soften < 1 ? plan.dyn.map((d) => ({ ...d, depth: d.depth * soften })) : plan.dyn, plan.hop);
  if (plan.lev) applyCurve(ch, soften < 1 ? Array.from(plan.lev, (v) => v * soften) : plan.lev, plan.hop);
  let gr = 0;
  if (plan.comp) { const { ratio, atk, rel, thr } = plan.comp; gr = compress(ch, sr, 1 + (ratio - 1) * soften, atk, rel, thr + (1 - soften) * 6); }
  if (plan.par) parallel(ch, sr, plan.par * soften);
  if (plan.trans) transient(ch, sr, plan.trans * soften);
  if (plan.deess) deEss(ch, sr, plan.deess * soften);
  saturate(ch, plan.sat * soften);
  if (plan.fx && plan.fx.length) applyFx(ch, sr, plan.fx, plan.bpm || 128);
  if (plan.monoBelow) monoBelow(ch, sr, plan.monoBelow);
  if (plan.width) widen(ch, 1 + (plan.width - 1) * soften);
  panStereo(ch, plan.pan);
  duck(ch, sr, kickEnv, plan.duck * soften);
  return { ch, gr };
}

// revisión de seguridad: si la pista quedó aplastada (perdió mucha dinámica) o el kick perdió graves, se repite más suave
export function checkStem(before, after, role, hasFx = false) {
  const problems = [];
  if (!hasFx && before.crest - after.crest > 6 && before.crest > 4) problems.push('perdió dinámica');
  const lowB = before.bands[0] + before.bands[1], lowA = after.bands[0] + after.bands[1];
  if ((role === 'kick' || role === 'bass' || lowB > .15) && lowA < lowB * 0.7) problems.push('perdió graves');
  return problems;
}

// ───────────────────────── master ─────────────────────────
function limiter(ch, sr, ceilingDb = -1, relMs = 80, lookMs = 5) {
  // limitador con anticipación: la ganancia baja suave antes de cada pico (mínimo hacia adelante + promedio), y sube con el relevo
  const n = ch[0].length, L = Math.max(1, Math.round(sr * lookMs / 1000)), ceil = undb(ceilingDb), cr = Math.exp(-1 / (sr * relMs / 1000));
  const need = new Float32Array(n);
  for (let i = 0; i < n; i++) { let p = 0; for (const x of ch) { const a = Math.abs(x[i]); if (a > p) p = a; } need[i] = p > ceil ? ceil / p : 1; }
  const m = new Float32Array(n), q = new Int32Array(n + 1); let h = 0, t = 0;   // m[i] = mínimo de need[i .. i+L]
  for (let j = 0; j < n + L; j++) {
    if (j < n) { while (t > h && need[q[t - 1]] >= need[j]) t--; q[t++] = j; }
    const i = j - L; if (i >= 0) { while (q[h] < i) h++; m[i] = need[q[h]]; }
  }
  let g = 1, acc = 0, maxRed = 0; const buf = new Float32Array(L).fill(1); acc = L;   // promedio de los últimos L valores de m
  for (let i = 0; i < n; i++) {
    acc += m[i] - buf[i % L]; buf[i % L] = m[i]; const s = Math.min(1, acc / L);
    g = s < g ? s : cr * g + (1 - cr) * s;
    const red = -db(g); if (red > maxRed) maxRed = red;
    for (const x of ch) { let y = x[i] * g; if (y > ceil) y = ceil; else if (y < -ceil) y = -ceil; x[i] = y; }
  }
  return maxRed;
}
function truePeak(ch) {   // interpolación Catmull-Rom a 4 veces la frecuencia, solo cerca de los picos
  let tp = 0;
  for (const x of ch) for (let i = 1; i < x.length - 2; i++) {
    const p1 = x[i], p2 = x[i + 1]; const m = Math.max(Math.abs(p1), Math.abs(p2)); if (m > tp) tp = m; if (m < tp * .9 || m < .5) continue;
    const p0 = x[i - 1], p3 = x[i + 2];
    for (const t of [.25, .5, .75]) { const v = .5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t); const a = Math.abs(v); if (a > tp) tp = a; }
  }
  return tp;
}
export function master(mix, sr, genreKey, intensityKey, ref = null, opts = allOn()) {
  const G = GENRES[genreKey] || GENRES.otro, k = INTENSITY[intensityKey] ?? 1;
  const ch = mix.map((x) => Float32Array.from(x));
  const notes = []; let refEq = [];
  // pegamento: compresión suave del bus (ataque lento para no matar el golpe del kick)
  const a = analyze(ch, sr);
  const glueGr = 2 * k, ratio = 2;
  compress(ch, sr, ratio, G.hard ? 30 : 20, 200, a.p95 - glueGr * ratio / (ratio - 1), 8);
  if (G.hard || genreKey === 'edm' || genreKey === 'techno') monoBelow(ch, sr, 100);
  // canción de referencia: se acerca el balance de graves, medios y agudos al de esa canción (máximo ±3 dB por banda)
  if (ref && ref.spec && opts.master) {   // referencia con 12 bandas: más fina que la de 6
    const me = profile(ch, sr).spec, d = PB.map((f, b) => ref.spec[b] - me[b]), off = pct(d, .5);
    PB.forEach((f, b) => {
      let gain = Math.max(-3, Math.min(3, (d[b] - off) * .5 * k));
      if (G.hard && f <= 100 && gain < 0) return; if (Math.abs(gain) < .4) return;
      const c = biquad(b === 0 ? 'lowshelf' : b === PB.length - 1 ? 'highshelf' : 'peak', f, sr, b === 0 || b === PB.length - 1 ? .7 : 1.4, gain); for (const x of ch) runBiquad(x, c);
      refEq.push({ f, gain: +gain.toFixed(1) });
    });
  } else if (ref && ref.bands) {
    const me = analyze(ch, sr), FQ = [[ 'lowshelf', 60, .7 ], [ 'peak', 100, .9 ], [ 'peak', 300, .9 ], [ 'peak', 1000, .8 ], [ 'peak', 3500, .9 ], [ 'highshelf', 9000, .7 ]];
    for (let b = 0; b < FQ.length; b++) {
      const d = 10 * Math.log10((ref.bands[b] + 1e-6) / (me.bands[b] + 1e-6)), gain = Math.max(-3, Math.min(3, d * .6 * k));
      if (G.hard && b <= 1 && gain < 0) continue;   // en géneros duros la referencia no le quita graves al kick
      if (Math.abs(gain) < .3) continue;
      const c = biquad(FQ[b][0], FQ[b][1], sr, FQ[b][2], gain); for (const x of ch) runBiquad(x, c);
      refEq.push({ f: FQ[b][1], gain: +gain.toFixed(1) });
    }
  }
  // volumen final: el del género (o el de la canción de referencia), sin pasar de 8 dB de limitación
  const target = ref && Number.isFinite(ref.lufs) && ref.lufs > -40 ? Math.max(-14, Math.min(-5, ref.lufs)) : G.lufs + (k - 1) * 1.5;
  let lo = -12, hi = 30, best = null;
  for (let it = 0; it < 7; it++) {
    const gdb = (lo + hi) / 2, tmp = ch.map((x) => { const y = new Float32Array(x.length), m = undb(gdb); for (let i = 0; i < x.length; i++) y[i] = x[i] * m; return y; });
    if (G.hard) { const c = undb(-0.5); for (const x of tmp) for (let i = 0; i < x.length; i++) x[i] = c * Math.tanh(x[i] / c); }   // géneros duros: un clipper suave antes del limitador (como en los masters de gabber)
    const red = limiter(tmp, sr, opts.master ? -1.4 : -1); const L = lufs(tmp, sr);   // con margen para los picos reales
    if (red > 8.5) { hi = gdb; if (!best) best = { tmp, L, red, gdb }; continue; }
    best = { tmp, L, red, gdb };
    if (Math.abs(L - target) < .3) break;
    if (L < target) lo = gdb; else hi = gdb;
  }
  if (best.red > 8.5) notes.push('se limitó a 8 dB de compresión para no aplastar la mezcla');
  let tp = null;
  if (opts.master) {
    // compatibilidad en mono (celular, bocina, antro): si los lados se cancelan, se cierra un poco el estéreo
    const [L, R] = best.tmp; let lr = 0, ll = 0, rr = 0; for (let i = 0; i < L.length; i += 4) { lr += L[i] * R[i]; ll += L[i] * L[i]; rr += R[i] * R[i]; }
    const corr = ll && rr ? lr / Math.sqrt(ll * rr) : 1; if (corr < .2) { widen(best.tmp, .75); notes.push('se cerró un poco el estéreo para que suene bien en mono'); }
    // picos reales: entre muestra y muestra la onda puede pasar del techo; se mide con 4 puntos intermedios y se recorta lo que sobre
    tp = truePeak(best.tmp); const ceil = undb(-1);
    if (tp > ceil) { const g = ceil / tp; for (const x of best.tmp) for (let i = 0; i < x.length; i++) x[i] *= g; notes.push(`picos reales ajustados a −1 dB (se bajó ${(-db(g)).toFixed(1)} dB)`); best.L += db(g); tp = ceil; }
  }
  return { ch: best.tmp, lufs: best.L, limiterDb: best.red, notes, refEq, truePeakDb: tp ? db(tp) : null };
}

// ───────────────────────── archivos ─────────────────────────
export function encodeWav(ch, sr, bits = 24) {
  const n = ch[0].length, nc = ch.length, bps = bits / 8, data = n * nc * bps, buf = new ArrayBuffer(44 + data), v = new DataView(buf);
  const s = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  s(0, 'RIFF'); v.setUint32(4, 36 + data, true); s(8, 'WAVE'); s(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, nc, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * nc * bps, true); v.setUint16(32, nc * bps, true); v.setUint16(34, bits, true); s(36, 'data'); v.setUint32(40, data, true);
  let o = 44; const max = bits === 24 ? 8388607 : 32767;
  for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) {
    const q = Math.max(-max - 1, Math.min(max, Math.round(ch[c][i] * max)));
    if (bits === 24) { v.setUint8(o, q & 255); v.setUint8(o + 1, (q >> 8) & 255); v.setUint8(o + 2, (q >> 16) & 255); o += 3; } else { v.setInt16(o, q, true); o += 2; }
  }
  return buf;
}
