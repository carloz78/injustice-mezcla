// ZIP sin compresión (los WAV casi no se comprimen): se arma con Blobs para no llenar la memoria.
const TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(buf) {
  const b = new Uint8Array(buf); let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = TABLE[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
// entries: [{ name, blob, crc, size }]
export function makeZip(entries) {
  const enc = new TextEncoder(), parts = [], central = []; let offset = 0;
  const now = new Date(), dt = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)), dd = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate());
  for (const e of entries) {
    const name = enc.encode(e.name), h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, dt, true); h.setUint16(12, dd, true);
    h.setUint32(14, e.crc, true); h.setUint32(18, e.size, true); h.setUint32(22, e.size, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
    parts.push(h.buffer, name, e.blob);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true); c.setUint16(12, dt, true); c.setUint16(14, dd, true);
    c.setUint32(16, e.crc, true); c.setUint32(20, e.size, true); c.setUint32(24, e.size, true); c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
    central.push(c.buffer, name);
    offset += 30 + name.length + e.size;
  }
  const cdSize = central.reduce((s, p) => s + (p.byteLength ?? p.length), 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true); end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
}

// Leer un .zip que suelta la persona: saca los archivos de audio (sin la basura de Mac) como File.
// Soporta archivos guardados sin compresión y con "deflate" (lo normal), usando el descompresor del navegador.
export async function readZip(file, isAudio) {
  // no se lee el .zip completo a la memoria: solo el índice del final y, por cada archivo, un pedacito de su encabezado.
  // los audios guardados sin comprimir quedan como una "vista" del .zip (cero copias); los comprimidos se descomprimen en flujo.
  const bytes = async (a, b) => new Uint8Array(await file.slice(a, b).arrayBuffer());
  const tailStart = Math.max(0, file.size - 65557), tail = await bytes(tailStart, file.size), tv = new DataView(tail.buffer);
  let e = -1; for (let i = tail.length - 22; i >= 0; i--) if (tv.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('El .zip está dañado');
  const count = tv.getUint16(e + 10, true), cdSize = tv.getUint32(e + 12, true), cdOff = tv.getUint32(e + 16, true);
  const cd = await bytes(cdOff, cdOff + cdSize), v = new DataView(cd.buffer), out = [], dec = new TextDecoder();
  let p = 0;
  for (let k = 0; k < count; k++) {
    if (p + 46 > cd.length || v.getUint32(p, true) !== 0x02014b50) break;
    const method = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true), nlen = v.getUint16(p + 28, true), xlen = v.getUint16(p + 30, true), clen = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
    const name = dec.decode(cd.subarray(p + 46, p + 46 + nlen)); p += 46 + nlen + xlen + clen;
    const base = name.split('/').pop();
    if (!base || name.includes('__MACOSX') || base.startsWith('._') || !isAudio(base)) continue;
    const lh = await bytes(off, off + 30), lv = new DataView(lh.buffer), start = off + 30 + lv.getUint16(26, true) + lv.getUint16(28, true);
    const raw = file.slice(start, start + csize), type = 'audio/' + (base.split('.').pop() || 'wav').toLowerCase();
    let blob;
    if (method === 0) blob = raw;
    else if (method === 8) blob = await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
    else continue;
    out.push(new File([blob], base, { type }));
  }
  return out;
}
