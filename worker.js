// Hilo aparte: aquí corre la mezcla para que la página no se congele. El audio lo decodifica la página y lo manda pista por pista.
import { detectRoles, runMix } from './pipeline.js';
import { encodeWav } from './engine.js';
import { crc32 } from './zip.js';   // la huella del .zip se calcula aquí, no en la página

let reqId = 0; const waiting = new Map();
// los WAV se leen aquí mismo (fuera de la página) para que las animaciones no se traben; MP3, FLAC o WAV raros los decodifica la página
async function readWav(file, want) {
  const buf = await file.arrayBuffer(), v = new DataView(buf);
  if (v.byteLength < 44 || v.getUint32(0) !== 0x52494646 || v.getUint32(8) !== 0x57415645) return null;
  let p = 12, fmt = null, data = null;
  while (p + 8 <= v.byteLength) { const id = v.getUint32(p), size = v.getUint32(p + 4, true);
    if (id === 0x666d7420) fmt = { tag: v.getUint16(p + 8, true), nch: v.getUint16(p + 10, true), sr: v.getUint32(p + 12, true), bits: v.getUint16(p + 22, true), sub: size >= 40 ? v.getUint16(p + 32, true) : 0 };
    else if (id === 0x64617461) { data = { at: p + 8, size: Math.min(size, v.byteLength - p - 8) }; break; }
    p += 8 + size + (size & 1); }
  if (!fmt || !data || fmt.sr !== want) return null;
  const tag = fmt.tag === 0xFFFE ? fmt.sub : fmt.tag, bps = fmt.bits / 8, n = Math.floor(data.size / (bps * fmt.nch)), use = Math.min(2, fmt.nch);
  if (!((tag === 1 && [16, 24, 32].includes(fmt.bits)) || (tag === 3 && fmt.bits === 32))) return null;
  const ch = Array.from({ length: use }, () => new Float32Array(n)), step = bps * fmt.nch;
  for (let c = 0; c < use; c++) { const x = ch[c]; let o = data.at + c * bps;
    if (tag === 3) for (let i = 0; i < n; i++, o += step) x[i] = v.getFloat32(o, true);
    else if (fmt.bits === 16) for (let i = 0; i < n; i++, o += step) x[i] = v.getInt16(o, true) / 32768;
    else if (fmt.bits === 24) for (let i = 0; i < n; i++, o += step) { const b0 = v.getUint8(o), b1 = v.getUint8(o + 1), b2 = v.getInt8(o + 2); x[i] = ((b2 << 16) | (b1 << 8) | b0) / 8388608; }
    else for (let i = 0; i < n; i++, o += step) x[i] = v.getInt32(o, true) / 2147483648; }
  return ch;
}
const getAudio = (i) => new Promise((resolve) => { const id = ++reqId; waiting.set(id, { resolve, i }); postMessage({ type: 'need', id, i }); });

onmessage = async (e) => {
  const m = e.data;
  if (m.type === 'audio') {
    const w = waiting.get(m.id); if (!w) return;
    if (m.file) {   // la página mandó el archivo tal cual: se lee aquí
      let ch = null; try { ch = await readWav(m.file, m.sr); } catch {}
      if (!ch) { postMessage({ type: 'need', id: m.id, i: w.i, decode: true }); return; }
      waiting.delete(m.id); w.resolve({ ch, sr: m.sr }); return;
    }
    waiting.delete(m.id); w.resolve({ ch: m.ch, sr: m.sr }); return;
  }
  try {
    if (m.type === 'detect') {
      const res = await detectRoles(m.stems, getAudio, (p) => postMessage({ type: 'progress', ...p }), (i, r) => postMessage({ type: 'roleOne', i, role: r.role, source: r.source, a: r.a }));
      postMessage({ type: 'roles', roles: res.map((r) => ({ role: r.role, source: r.source, a: r.a })) });
    }
    if (m.type === 'ref') {   // canción de referencia: solo su balance de frecuencias y su volumen
      const { analyze } = await import('./engine.js');
      const { profile } = await import('./engine.js');
      const a = analyze(m.ch, m.sr); postMessage({ type: 'refDone', bands: a.bands, lufs: a.lufs, spec: profile(m.ch, m.sr).spec }); return;
    }
    if (m.type === 'mix') {
      const res = await runMix({
        stems: m.stems, getAudio, genre: m.genre, intensity: m.intensity, analyses: m.analyses, fx: m.fx || [], ref: m.ref || null, opts: m.opts || undefined,
        onProgress: (p) => postMessage({ type: 'progress', ...p }),
        onStem: async (i, wav, r) => postMessage({ type: 'stem', i, blob: new Blob([wav], { type: 'audio/wav' }), size: wav.byteLength, crc: crc32(wav), name: r.name, role: r.role }),
      });
      const master = encodeWav(res.master, res.sr, 24), mix = encodeWav(res.mix, res.sr, 24);
      // para escuchar en la página: antes y después en 16 bits (más ligeros)
      const prevAfter = encodeWav(res.master, res.sr, 16), prevBefore = encodeWav(res.before, res.sr, 16);
      const report = res.report.map((r) => ({ level: r.before.silent ? -70 : r.after.lufs + r.gainDb, name: r.name, role: r.role, roleName: r.roleName, gainDb: r.gainDb, comp: r.comp, soften: r.soften, fixed: r.fixed,
        eq: r.plan.eq, hpf: r.plan.hpf, sat: r.plan.sat, pan: r.plan.pan, duck: r.plan.duck, notes: r.plan.notes, fx: r.plan.fx, kickRaised: r.kickRaised || 0 }));
      postMessage({ type: 'done', master: new Blob([master], { type: 'audio/wav' }), mix: new Blob([mix], { type: 'audio/wav' }), crcMaster: crc32(master), crcMix: crc32(mix), prevAfter, prevBefore, sr: res.sr, masterLufs: res.masterLufs, limiterDb: res.limiterDb, notes: res.notes, report, genreName: res.genreName, anchorRole: res.anchorRole, bpm: res.bpm, refEq: res.refEq, truePeakDb: res.truePeakDb, sectionCut: res.sectionCut, opts: m.opts || null },
        [prevAfter, prevBefore]);
    }
  } catch (err) { postMessage({ type: 'error', message: String(err && err.message || err) }); }
};
