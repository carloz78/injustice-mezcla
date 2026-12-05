import { ROLES, GENRES, FX } from './engine.js';
import { crc32, makeZip, readZip } from './zip.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let current = null;   // pantalla visible
const SCREENS = ['inicio', 'genero', 'pistas', 'referencia', 'efectos', 'mezclar'];
// interruptores para pruebas: ?apagar=choques,partes,eq,comp,voz,master,bateria,balance (o ?apagar=todo para oír el motor de antes)
const OPTS = (() => { const o = { choques: true, partes: true, eq: true, comp: true, voz: true, master: true, bateria: true, balance: true }; const q = new URLSearchParams(location.search).get('apagar'); if (q) for (const k of q.split(',')) { if (k.trim() === 'todo') for (const x in o) o[x] = false; else if (k.trim() in o) o[k.trim()] = false; } return o; })();
const state = { stems: [], genre: null, intensity: 'normal', sr: 44100, busy: false, fx: [], ref: null };
const worker = new Worker('./worker.js', { type: 'module' });
let audioFor = (i) => i;   // índice que pide el trabajo actual → índice real de la pista
const SHORT = { kick: 'Kick', bass: 'Bajo', snare: 'Caja', hats: 'Hats', perc: 'Perc', drums: 'Batería', vocal: 'Voz', backvox: 'Coros', lead: 'Lead', pad: 'Pad', keys: 'Teclas', guitar: 'Guitarra', fx: 'FX', other: 'Otro' };
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clean = (n) => n.replace(/\.[a-z0-9]+$/i, '').replace(/^\d+[\s_\-.]+/, '').replace(/[^\p{L}\p{N} _\-()]/gu, '').trim() || 'Pista';
const isAudio = (n) => /\.(wav|aif|aiff|flac|mp3|ogg|m4a)$/i.test(n);
const SCALE = '<div class="scale" aria-hidden="true"><i style="bottom:90%">+6</i><i style="bottom:76%">0</i><i style="bottom:57%">10</i><i style="bottom:38%">20</i><i style="bottom:20%">40</i><i style="bottom:4%">∞</i></div>';
const tilt = (i) => ((i * 37) % 5 - 2) * .35;
// fader y medidor se mueven solo con transform (la tarjeta de video lo hace sola, sin recalcular la página): no se traban
const FADER = (p) => `<div class="groove"><div class="rail" style="transform:translateY(${(100 - p).toFixed(1)}%)"><span class="cap"></span></div></div>`;
const METER = (v) => `<div class="meter"><i></i><b style="transform:translateY(${(-v * 100).toFixed(1)}%)"></b></div>`;
const setFader = (rail, p) => { rail.style.transform = `translateY(${(100 - p).toFixed(1)}%)`; };

// ═════════ 1. consola de la portada: entran los faders uno por uno y los medidores suenan a 180 BPM ═════════
const demo = [
  { n: 'Kick', fader: 78, kind: 'kick' }, { n: 'Bajo', fader: 58, kind: 'bass' }, { n: 'Lead', fader: 64, kind: 'lead' },
  { n: 'Hats', fader: 44, kind: 'hats' }, { n: 'Voz', fader: 70, kind: 'vox' }, { n: 'Pad', fader: 50, kind: 'pad' },
];
$('demoStrips').innerHTML = demo.map((s, i) => `<div class="strip${s.kind === 'kick' ? ' kick' : ''}" style="--i:${i}">
  <span class="tape write" style="transform:rotate(${tilt(i)}deg)">${s.n}</span><span class="knob" style="transform:rotate(${(i * 53) % 90 - 45}deg)"></span>
  <div class="track">${SCALE}${FADER(6)}<div class="meter m-${s.kind}"><i></i><b style="transform:translateY(-4%)"></b></div></div>
  <span class="role static">${s.n}</span></div>`).join('');
const dCaps = [...$('demoStrips').querySelectorAll('.rail')];
// todo es transform con transiciones y animaciones de CSS: lo mueve la tarjeta de video, así no se traba mientras carga la página
setTimeout(() => requestAnimationFrame(() => dCaps.forEach((c, i) => setFader(c, demo[i].fader))), calm ? 0 : 600);
if (!calm) setTimeout(() => document.querySelector('.desk.live').classList.add('playing'), 1700);
else $('demoStrips').querySelectorAll('.meter b').forEach((b, i) => { b.style.transform = `translateY(${-demo[i].fader}%)`; });
function setBar(el, v) { el.style.transform = `translateY(${(-v * 100).toFixed(1)}%)`; }

// aparecen al bajar
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .15 });
const watch = (el) => (calm ? el.classList.add('in') : io.observe(el));

// ═════════ 2. géneros: tarjetas que se eligen, con la receta en barras ═════════
const SHOW = [['kick', 'Kick'], ['bass', 'Bajo'], ['vocal', 'Voz'], ['lead', 'Lead']];
const ORDER = ['gabber', 'uptempo', 'frenchcore', 'hardstyle', 'techno', 'edm', 'trance', 'dnb', 'dubstep', 'phonk', 'trap', 'regueton', 'regional', 'pop', 'rnb', 'synthwave', 'rock', 'lofi', 'otro'];
let genresBuilt = false;
function buildGenres() {   // se arma cuando la página ya está quieta, para no trabar la entrada de la portada
  if (genresBuilt) return; genresBuilt = true;
$('genres').innerHTML = ORDER.filter((k) => GENRES[k]).map((k) => [k, GENRES[k]]).map(([k, g], i) => {
  const lead = g.anchor[0], top = Math.max(...SHOW.map(([r]) => g.levels[r] ?? -10));
  return `<button type="button" role="radio" aria-checked="false" class="genre reveal" data-v="${k}" style="--d:${i % 3}">
    <span class="g-head"><span class="led"></span><b>${g.name}</b></span>
    <span class="g-meta"><span>Manda: <b>${{ kick: 'el kick', vocal: 'la voz', drums: 'la batería', bass: 'el bajo', keys: 'las teclas' }[lead] || ROLES[lead]}</b></span><span>Volumen: <b>${g.lufs} LUFS</b></span>${g.hard ? '<em class="g-note">Kick protegido</em>' : ''}</span>
    <span class="g-bars">${SHOW.map(([r, n]) => { const v = g.levels[r] ?? -10, h = Math.max(12, 100 + (v - top) * 7); return `<span class="g-bar"><span style="--h:${h}%"></span><em>${n}</em></span>`; }).join('')}</span>
  </button>`;
}).join('');
$('genres').querySelectorAll('.genre').forEach((b) => b.onclick = () => { state.genre = b.dataset.v; paintGenres(); updateSummary();
  setTimeout(() => go('pistas'), calm ? 0 : 420); });
  $('genres').querySelectorAll('.genre').forEach(watch); paintGenres();
}
setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(buildGenres, { timeout: 2000 }) : buildGenres()), 2600);
function paintGenres() { $('genres').querySelectorAll('.genre').forEach((b) => b.setAttribute('aria-checked', b.dataset.v === state.genre ? 'true' : 'false')); }
function chips(box, value, onPick) { box.querySelectorAll('button').forEach((b) => { b.setAttribute('aria-checked', b.dataset.v === value ? 'true' : 'false'); b.onclick = () => { onPick(b.dataset.v); chips(box, b.dataset.v, onPick); }; }); }
chips($('intensity'), state.intensity, (v) => { state.intensity = v; updateSummary(); });

// ═════════ 3. pistas: se decodifica cada vez que el motor lo pide (así no se llena la memoria) ═════════
async function decode(i) {
  const buf = await state.stems[i].file.arrayBuffer();
  const ctx = new OfflineAudioContext(2, 1, state.sr), ab = await ctx.decodeAudioData(buf);
  const ch = []; for (let c = 0; c < Math.min(2, ab.numberOfChannels); c++) ch.push(ab.getChannelData(c).slice());
  return ch;
}
async function sampleRateOf(file) {
  try { const h = new DataView(await file.slice(0, 64).arrayBuffer()); if (h.getUint32(0) === 0x52494646 && h.getUint32(8) === 0x57415645) { const sr = h.getUint32(24, true); if (sr >= 22050 && sr <= 192000) return sr; } } catch {}
  return 44100;
}
let onRoles = null, onDone = null, onRef = null, onRoleOne = null; const stemFiles = [];
worker.onmessage = async (e) => {
  const m = e.data;
  if (m.type === 'need') {
    const f = state.stems[audioFor(m.i)].file;
    if (!m.decode && /\.wav$/i.test(f.name)) { worker.postMessage({ type: 'audio', id: m.id, file: f, sr: state.sr }); return; }   // el WAV lo lee el hilo de atrás
    const ch = await decode(audioFor(m.i)); worker.postMessage({ type: 'audio', id: m.id, ch, sr: state.sr }, ch.map((x) => x.buffer));
  }
  else if (m.type === 'progress') progress(m);
  else if (m.type === 'roles') onRoles && onRoles(m.roles);
  else if (m.type === 'roleOne') onRoleOne && onRoleOne(m);
  else if (m.type === 'stem') { const nm = String(m.i + 1).padStart(2, '0') + ' ' + clean(m.name) + '.wav'; stemFiles[m.i] = { name: 'Stems/' + nm, label: nm, blob: m.blob, crc: m.crc, size: m.size }; }
  else if (m.type === 'done') onDone && onDone(m);
  else if (m.type === 'refDone') onRef && onRef(m);
  else if (m.type === 'error') { state.busy = false; $('arrange').classList.remove('mixing'); $('work').hidden = true; $('mixBtn').disabled = false; $('msg').textContent = 'Algo falló al procesar: ' + m.message; }
};

// ═════════ 3. pistas en carriles horizontales, como en el DAW ═════════
const COLOR = { kick: '#f2a53c', bass: '#e8743b', snare: '#ece2c6', hats: '#9ed0c4', perc: '#c9d98a', drums: '#f0c36b', vocal: '#f291b3', backvox: '#d6a3cf', lead: '#8fb4ff', pad: '#ab9ff2', keys: '#7fd0e8', guitar: '#d9a66c', fx: '#b8c0cc', other: '#9aa3ae' };
let freshFrom = Infinity, detectStart = null;   // los carriles nuevos entran con animación; los que ya estaban no
const songLen = () => Math.max(0, ...state.stems.map((s) => (s.a && s.a.duration) || 0));
const fmtT = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function drawLane(cv, s) {   // la onda dentro del clip (el clip mismo es HTML: caja, color y nombre)
  const clip = cv.closest('.clip'); if (clip && s.a) clip.style.width = `${(s.a.duration / (songLen() || s.a.duration) * 100).toFixed(3)}%`;
  const dpr = devicePixelRatio || 1, w = Math.max(10, cv.clientWidth), h = Math.max(20, cv.clientHeight);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  if (!s.a || !s.a.peaks) return;
  const pk = s.a.peaks, mid = h / 2, c = COLOR[s.role] || COLOR.other;
  let top = 0; for (const v of pk) if (v > top) top = v; const norm = top > 0 ? Math.min(1 / top, 4) : 1;   // las pistas bajitas también se ven
  g.fillStyle = c; g.globalAlpha = .95;
  for (let x = 0; x < w; x++) {
    const a = pk[Math.min(pk.length - 1, Math.floor(x / w * pk.length))] * norm, y = Math.max(.5, a * (mid - 2));
    g.fillRect(x, mid - y, 1, y * 2);
  }
  g.globalAlpha = 1;
}
function laneEl(s, i, fresh) {
  const el = document.createElement('div');
  el.className = 'lane' + (s.a ? '' : ' listening') + (fresh ? ' fresh' : '') + (s.mute ? ' muted' : '') + (anySolo() && !s.solo ? ' dimmed' : '');
  el.style.setProperty('--c', COLOR[s.role] || COLOR.other); el.style.setProperty('--i', fresh ? i - freshFrom : 0);
  const gt = s.mixGain != null ? `<span class="gain-tag">${s.mixGain > 0 ? '+' : ''}${s.mixGain.toFixed(1)} dB</span>` : '';
  el.innerHTML = `<div class="lane-head">
      <span class="tape${fresh ? ' write' : ''}" title="${esc(s.name)}">${esc(clean(s.name))}</span>
      <div class="lane-ctl">
        <select class="role" aria-label="Rol de ${esc(s.name)}">${s.role ? '' : '<option>…</option>'}${Object.entries(ROLES).map(([k, v]) => `<option value="${k}" title="${v}"${k === s.role ? ' selected' : ''}>${SHORT[k]}</option>`).join('')}</select>
        <button type="button" class="ms m" aria-pressed="${!!s.mute}" title="Silenciar">M</button><button type="button" class="ms s" aria-pressed="${!!s.solo}" title="Escuchar solo esta">S</button>
        <button type="button" class="x" aria-label="Quitar ${esc(s.name)}" title="Quitar">✕</button>
      </div>
      <span class="why">${s.role ? (s.source === 'nombre' ? 'por el nombre' : s.source === 'tú' ? 'elegido por ti' : 'por cómo suena') : 'en fila…'}</span>
    </div>
    <div class="lane-wave">${s.a ? `<div class="clip"><div class="clip-in"><span class="clip-name">${esc(clean(s.name))}</span><div class="wv" style="transform:scaleY(${s.mixScale ?? 1})"><canvas></canvas></div></div></div>` : '<div class="clip ghost-clip"><div class="wv"><canvas></canvas></div></div>'}${gt}</div>`;
  const idx = () => state.stems.indexOf(s);
  el.querySelector('select').onchange = (ev) => { s.role = ev.target.value; s.source = 'tú'; freshFrom = Infinity; renderLanes(); renderFx(); };
  el.querySelector('.m').onclick = () => { s.mute = !s.mute; paintMS(); };
  el.querySelector('.s').onclick = () => { s.solo = !s.solo; paintMS(); };
  el.querySelector('.x').onclick = () => { if (state.busy) return; const k = idx(); stopLanes(); state.stems.splice(k, 1); state.fx.forEach((f) => { f.targets = f.targets.filter((t) => t !== k).map((t) => (t > k ? t - 1 : t)); }); afterChange(); };
  el.querySelector('.lane-wave').onclick = (ev) => seekLanes(ev);
  return el;
}
function renderLanes() {
  const box = $('lanes'); box.innerHTML = '';
  state.stems.forEach((s, i) => box.appendChild(laneEl(s, i, i >= freshFrom)));
  $('console').classList.toggle('loaded', state.stems.length > 0);
  requestAnimationFrame(() => { box.querySelectorAll('.lane').forEach((el, i) => drawLane(el.querySelector('canvas'), state.stems[i])); });
  renderRuler(); $('tpPlay').disabled = !state.stems.length || !state.stems.every((s) => s.a); paintTime();
}
function updateLane(i) {   // una pista ya escuchada: aparece su onda (sin volver a pintar las demás)
  const box = $('lanes'), old = box.children[i], s = state.stems[i]; if (!old || !s) return;
  const el = laneEl(s, i, false); el.classList.add('heard'); box.replaceChild(el, old);
  const lenBefore = box.dataset.len, len = String(songLen());
  if (lenBefore !== len) { box.dataset.len = len; renderRuler(); box.querySelectorAll('.lane').forEach((e, k) => { if (k !== i && state.stems[k]?.a) drawLane(e.querySelector('canvas'), state.stems[k]); }); }
  drawLane(el.querySelector('canvas'), s);
}
function markListening(i) { $('lanes').querySelectorAll('.lane').forEach((el, k) => el.classList.toggle('now', k === i)); const w = $('lanes').children[i]?.querySelector('.why'); if (w && !state.stems[i]?.a) w.textContent = 'escuchando…'; }
function renderRuler() {
  const len = songLen(), r = $('ruler'); if (!len) { r.innerHTML = ''; return; }
  const step = [5, 10, 15, 30, 60].find((v) => len / v <= 12) || 120; let h = '';
  for (let t = 0; t < len; t += step) h += `<i style="left:${(t / len * 100).toFixed(3)}%">${fmtT(t)}</i>`;
  r.innerHTML = h;
}
const anySolo = () => state.stems.some((s) => s.solo);
function paintMS() {   // M y S cambian lo que se oye al momento, sin cortar la reproducción
  const solo = anySolo();
  $('lanes').querySelectorAll('.lane').forEach((el, i) => { const s = state.stems[i]; el.classList.toggle('muted', !!s.mute); el.classList.toggle('dimmed', solo && !s.solo); el.querySelector('.m').setAttribute('aria-pressed', !!s.mute); el.querySelector('.s').setAttribute('aria-pressed', !!s.solo); });
  if (lp.gains.length) { const t = ac.currentTime; lp.gains.forEach((g, i) => g.gain.setTargetAtTime(audible(i) ? 1 : 0, t, .012)); }
}
const audible = (i) => { const s = state.stems[i]; return s && !s.mute && (!anySolo() || s.solo); };
function afterChange() { freshFrom = Infinity; state.mixed = false; stopLanes(); lp.offset = 0; for (const st of state.stems) { st.mixScale = null; st.mixGain = null; st.mixBuf = null; } renderLanes(); renderFx(); $('result').hidden = true; updateQuota(); updateSummary(); }

// reproductor de las pistas: todas juntas, con M y S por pista
const lp = { srcs: [], gains: [], out: null, playing: false, startAt: 0, offset: 0, raf: 0, loading: false };
async function playLanes() {
  if (lp.loading || !state.stems.length) return;
  ac = ac || new AudioContext(); await ac.resume(); if (playing) stopPlay();
  // se decodifica solo lo que se va a oír (originales o ya mezcladas) y se suelta el otro juego: así no se llena la memoria con canciones largas
  const mixed = state.mixed && state.stems.every((s, k) => stemFiles[k]);
  const key = mixed ? 'mixBuf' : 'buf', other = mixed ? 'buf' : 'mixBuf';
  if (state.stems.some((s) => !s[key])) {
    lp.loading = true; $('tpPlay').classList.add('wait'); $('tpHint').textContent = mixed ? 'Cargando las pistas mezcladas…' : 'Cargando las pistas para escucharlas…';
    try { for (let k = 0; k < state.stems.length; k++) { const s = state.stems[k]; s[other] = null; if (!s[key]) s[key] = await ac.decodeAudioData(await (mixed ? stemFiles[k].blob : s.file).arrayBuffer()); } }
    catch { $('tpHint').textContent = 'Una de las pistas no se pudo abrir para escucharla.'; lp.loading = false; $('tpPlay').classList.remove('wait'); return; }
    lp.loading = false; $('tpPlay').classList.remove('wait'); tpHint();
  }
  stopLaneSources();
  if (!lp.out) { lp.out = ac.createDynamicsCompressor(); lp.out.threshold.value = -2; lp.out.ratio.value = 20; lp.out.attack.value = .002; lp.out.release.value = .12; lp.out.connect(ac.destination); }
  const len = songLen(); if (lp.offset >= len - .05) lp.offset = 0;
  lp.gains = state.stems.map((s, i) => { const g = ac.createGain(); g.gain.value = audible(i) ? 1 : 0; g.connect(lp.out); return g; });
  lp.srcs = state.stems.map((s, i) => { const b = s[key], src = ac.createBufferSource(); src.buffer = b; src.connect(lp.gains[i]); if (lp.offset < b.duration) src.start(0, lp.offset); return src; });
  lp.startAt = ac.currentTime; lp.playing = true; $('tpPlay').classList.add('on'); $('tpPlay').setAttribute('aria-label', 'Pausa'); $('arrange').classList.add('rolling');
  laneTick();
}
function stopLaneSources() { for (const s of lp.srcs) { try { s.stop(); } catch {} } lp.srcs = []; lp.gains.forEach((g) => g.disconnect()); lp.gains = []; }
function stopLanes() { if (lp.playing && ac) lp.offset += ac.currentTime - lp.startAt; stopLaneSources(); lp.playing = false; cancelAnimationFrame(lp.raf); $('tpPlay').classList.remove('on'); $('tpPlay').setAttribute('aria-label', 'Escuchar todas las pistas'); $('arrange').classList.remove('rolling'); }
const lanePos = () => (lp.playing ? lp.offset + ac.currentTime - lp.startAt : lp.offset);
function paintTime() {
  const len = songLen(), p = Math.min(len, lanePos()), ph = $('playhead');
  $('tpTime').innerHTML = `${fmtT(p)} <em>/ ${fmtT(len)}</em>`;
  ph.firstElementChild.style.transform = `translateX(${(len ? p / len : 0) * ph.clientWidth}px)`;
  ph.classList.toggle('show', !!len && (lp.playing || p > 0));
}
function laneTick() { paintTime(); if (lanePos() >= songLen()) { stopLanes(); lp.offset = 0; paintTime(); return; } if (lp.playing) lp.raf = requestAnimationFrame(laneTick); }
function seekLanes(ev) {
  const len = songLen(); if (!len) return; const r = ev.currentTarget.getBoundingClientRect();
  lp.offset = Math.max(0, Math.min(len, (ev.clientX - r.left) / r.width * len)); if (lp.playing) playLanes(); else paintTime();
}
function tpHint() { $('tpHint').textContent = state.mixed ? 'Ya escuchas las pistas mezcladas. Usa S para oír qué se le hizo a cada una.' : 'S para escuchar una sola pista, M para silenciarla. Clic en la onda para ir a ese punto.'; }
$('tpPlay').onclick = () => (lp.playing ? stopLanes() : playLanes());
addEventListener('resize', () => { $('lanes').querySelectorAll('.lane').forEach((el, i) => state.stems[i] && drawLane(el.querySelector('canvas'), state.stems[i])); paintTime(); });

async function addFiles(list) {
  if (state.busy) return;
  let files = [];
  for (const f of list) {
    if (/\.zip$/i.test(f.name) || f.type === 'application/zip' || f.type === 'application/x-zip-compressed') {
      try { const got = await readZip(f, isAudio); files.push(...got); if (!got.length) $('msg').textContent = 'El .zip no trae archivos de audio.'; }
      catch (err) { $('msg').textContent = 'No se pudo abrir el .zip: ' + err.message; }
    } else if (/^audio\//.test(f.type) || isAudio(f.name)) files.push(f);
  }
  if (!files.length) return;
  if (!state.stems.length) state.sr = await sampleRateOf(files[0]);
  const start = state.stems.length;
  files.sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }));
  for (const f of files) state.stems.push({ file: f, name: f.name, role: null, a: null });
  stopLanes(); lp.offset = 0; state.mixed = false; for (const st of state.stems) { st.mixBuf = null; st.mixScale = null; st.mixGain = null; }
  freshFrom = start; renderLanes(); renderFx(); $('result').hidden = true; updateSummary();
  state.busy = true; $('mixBtn').disabled = true; $('msg').textContent = '';
  audioFor = (i) => start + i; detectStart = start;
  // cada pista aparece en cuanto se termina de escuchar, no todas de golpe al final
  onRoleOne = (m) => { const s = state.stems[start + m.i]; if (!s) return; s.a = m.a; if (!s.role) { s.role = m.role; s.source = m.source; } updateLane(start + m.i); };
  await new Promise((resolve) => { onRoles = resolve; worker.postMessage({ type: 'detect', stems: files.map((f) => ({ name: f.name })) }); });
  onRoleOne = null; detectStart = null; tpHint();
  state.busy = false; $('msg').textContent = ''; freshFrom = Infinity;
  // ya escuchadas: aparece la forma de onda de cada una
  $('tpPlay').disabled = false; renderFx(); updateQuota(); updateSummary();
}

// ═════════ 4. efectos escritos: "reverb en la voz, delay en el lead y phaser en los hats" ═════════
const FX_WORDS = [['reverb', /reverb|reverberaci|reverbe|\brev\b|ambiente|sala|hall/i], ['delay', /delay|\beco\b|echo|repetici/i], ['phaser', /phaser|faser|fase\b/i],
  ['chorus', /chorus|\bcorus\b/i], ['flanger', /flanger|flanjer|flang/i], ['dist', /distorsi|distorci|\bdrive\b|saturaci[oó]n fuerte|overdrive/i]];
const TARGET_WORDS = [['vocal', /\bvoz\b|voces|vocal|\bvox\b|cantante|rap/i], ['backvox', /coros?\b|doble|adlib/i], ['lead', /\blead|synth|sinte|melod/i], ['hats', /hats?\b|hi-?hat|platillo/i],
  ['pad', /\bpads?\b|acorde/i], ['bass', /\bbajo|\bbass|\bsub\b|808/i], ['kick', /\bkick|bombo/i], ['snare', /caja|snare|clap/i], ['keys', /piano|tecla|keys/i],
  ['guitar', /guitarra|guitar/i], ['perc', /percus|\bperc/i], ['fx', /\bfx\b|efectos de transici/i], ['all', /\btodo\b|toda la canci|todas las pistas|\bmaster\b|en general/i]];
function parseFx(text) {
  const out = [], pending = [];
  const parts = text.toLowerCase().split(/[,;.\n]+|\s+y\s+(?=(?:un|una|el|la|los|las|algo|poco|mucho|bastante|reverb|delay|eco|phaser|chorus|flanger|distorsi)\b)/);
  for (const part of parts) {
    const kinds = FX_WORDS.filter(([, re]) => re.test(part)).map(([k]) => k);
    let amount = /poquito|\bpoco\b|suave|ligero|tantito/.test(part) ? .5 : /much[oa]|bastante|fuerte|grande|exagerad/.test(part) ? 1.6 : 1;
    // destino: por rol o por el nombre de una pista
    let targets = [];
    for (const [r, re] of TARGET_WORDS) if (re.test(part)) {
      if (r === 'all') targets.push(...state.stems.map((s, i) => i).filter((i) => !['kick', 'bass'].includes(state.stems[i].role)));
      else targets.push(...state.stems.map((s, i) => (s.role === r ? i : -1)).filter((i) => i >= 0));
    }
    state.stems.forEach((s, i) => { const nm = clean(s.name).toLowerCase(); if (nm.length > 2 && part.includes(nm)) targets.push(i); });
    targets = [...new Set(targets)];
    if (kinds.length && !targets.length) { pending.push(...kinds.map((k) => ({ type: k, amount }))); continue; }
    for (const k of [...pending.splice(0), ...kinds.map((k) => ({ type: k, amount }))]) out.push({ type: k.type, amount: k.amount, targets });
  }
  if (pending.length) {   // efectos sin a quién: a la voz, y si no hay voz al lead
    const def = state.stems.map((s, i) => (s.role === 'vocal' ? i : -1)).filter((i) => i >= 0);
    const t = def.length ? def : state.stems.map((s, i) => (s.role === 'lead' ? i : -1)).filter((i) => i >= 0);
    for (const k of pending) out.push({ type: k.type, amount: k.amount, targets: t, guessed: true });
  }
  return out;
}
const AMT = (a) => (a < .8 ? 'poco' : a > 1.2 ? 'mucho' : '');
function renderFx() {
  const list = $('fxList');
  list.innerHTML = state.fx.map((f, k) => `<li class="fx-chip" style="--d:${k}"><span class="fx-ico fx-${f.type}" aria-hidden="true"></span><b>${FX[f.type]}</b>${AMT(f.amount) ? ` <i>${AMT(f.amount)}</i>` : ''} en
    ${f.targets.length ? f.targets.map((t) => esc(clean(state.stems[t]?.name || '?'))).join(', ') : '<em>ninguna pista</em>'}<button type="button" aria-label="Quitar ${FX[f.type]}" data-k="${k}">×</button></li>`).join('');
  list.querySelectorAll('button').forEach((b) => b.onclick = () => { state.fx.splice(+b.dataset.k, 1); renderFx(); updateSummary(); });
  const sugg = [];
  const has = (r) => state.stems.some((s) => s.role === r);
  if (has('vocal')) sugg.push('reverb en la voz', 'delay en la voz');
  if (has('lead')) sugg.push('delay en el lead', 'chorus en el lead');
  if (has('hats')) sugg.push('phaser en los hats');
  if (has('pad')) sugg.push('reverb en el pad');
  if (!sugg.length) sugg.push('reverb en la voz', 'delay en el lead', 'phaser en los hats', 'flanger en el pad');
  $('fxSuggest').innerHTML = sugg.slice(0, 5).map((t) => `<button type="button" class="sugg">+ ${t}</button>`).join('');
  $('fxSuggest').querySelectorAll('.sugg').forEach((b) => b.onclick = () => addFx(b.textContent.replace(/^\+\s*/, '')));
}
function addFx(text) {
  if (!text.trim()) return;
  const got = parseFx(text);
  if (!got.length) { $('fxNote').textContent = 'No encontré el efecto. Prueba con reverb, delay, phaser, chorus, flanger o distorsión.'; return; }
  const none = got.filter((f) => !f.targets.length);
  $('fxNote').textContent = !state.stems.length ? 'Sube tus pistas primero para saber a cuál va cada efecto.' : none.length ? 'Algún efecto no tiene a qué pista ir: revisa que exista esa pista o escribe su nombre.' : got.some((f) => f.guessed) ? 'Puse los efectos sin pista en la voz (o en el lead si no hay voz).' : '';
  state.fx.push(...got.filter((f) => f.targets.length || !state.stems.length)); $('fxText').value = ''; renderFx(); updateSummary();
}
$('fxAdd').onclick = () => addFx($('fxText').value);
$('fxText').addEventListener('keydown', (e) => { if (e.key === 'Enter') addFx($('fxText').value); });

// ═════════ 5. mezclar ═════════
const today = () => new Date().toISOString().slice(0, 10);
const songKey = () => state.stems.map((s) => s.name + ':' + s.file.size).join('|');
function quota() { try { return JSON.parse(localStorage.getItem('injmix') || 'null'); } catch { return null; } }
function canMix() { const q = quota(); return !q || q.day !== today() || q.key === songKey(); }
function updateQuota() {
  const q = quota(), used = q && q.day === today();
  $('quotaText').textContent = used ? 'Mezcla de hoy usada' : '1 mezcla gratis hoy'; $('quota').classList.toggle('used', !!used);
}
function updateSummary() {
  const g = state.genre ? GENRES[state.genre].name : null, n = state.stems.length;
  let t;
  if (!g && !n) t = 'Elige el género y suelta tus pistas para empezar.';
  else if (!g) t = `Tienes ${n} pista${n > 1 ? 's' : ''}. Falta elegir el género.`;
  else if (!n) t = `${g}. Falta soltar tus pistas.`;
  else t = `${g}, ${n} pista${n > 1 ? 's' : ''}, intensidad ${state.intensity}${state.ref ? `, sonando como «${state.ref.title}»` : ''}${state.fx.length ? `, ${state.fx.length} efecto${state.fx.length > 1 ? 's' : ''}` : ''}.`;
  $('summary').textContent = t;
  const ready = g && n && !state.busy && state.stems.every((s) => s.role);
  $('mixBtn').disabled = !ready;
  $('next1').classList.toggle('off', !g); $('next3r').textContent = state.ref ? 'Siguiente' : 'Saltar'; $('next2').classList.toggle('off', !(n && state.stems.every((s) => s.role)) || state.busy); paintSteps();
  $('msg').textContent = ready && !canMix() ? 'Hoy ya mezclaste una canción. Vuelve mañana para la siguiente (puedes volver a mezclar la de hoy con otros ajustes).' : (state.busy ? $('msg').textContent : '');
}
const STAGES = { escuchando: 'Escuchando las pistas', analisis: 'Escuchando las pistas', mezclando: 'Mezclando', stems: 'Preparando los stems', master: 'Masterizando' };
const WEIGHT = { analisis: [0, 10], escuchando: [0, 10], mezclando: [10, 55], stems: [55, 85], master: [85, 100] };
function progress(m) {
  if (m.stage === 'analisis' && detectStart != null) { markListening(detectStart + m.i); $('tpHint').textContent = `Escuchando tus pistas (${m.i + 1} de ${m.n})…`; return; }
  const [a, b] = WEIGHT[m.stage] || [0, 100], pct = a + (b - a) * (m.i / Math.max(1, m.n));
  const leds = $('ladder').children, on = Math.round(pct / 100 * leds.length);
  for (let k = 0; k < leds.length; k++) { leds[k].classList.toggle('on', k < on); leds[k].classList.toggle('hot', k === on - 1); }
  $('stage').textContent = `${STAGES[m.stage] || 'Trabajando'}${m.n > 1 ? ` (${Math.min(m.i + 1, m.n)} de ${m.n})` : ''}…`;
}
$('mixBtn').onclick = async () => {
  if (state.busy || !state.stems.length || !state.genre) return;
  if (!canMix()) { updateSummary(); return; }
  state.busy = true; $('msg').textContent = ''; $('result').hidden = true; $('work').hidden = false; $('mixBtn').disabled = true;
  stemFiles.length = 0; audioFor = (i) => i; stopPlay(); stopLanes(); lp.offset = 0;
  state.mixed = false; for (const st of state.stems) { st.mixBuf = null; st.mixScale = null; st.mixGain = null; }
  renderLanes(); $('arrange').classList.add('mixing');   // una luz recorre los carriles mientras se mezcla
  const t0m = performance.now();
  const res = await new Promise((resolve) => { onDone = resolve; worker.postMessage({ type: 'mix', stems: state.stems.map((s) => ({ name: s.name, role: s.role })), analyses: state.stems.map((s) => s.a), genre: state.genre, intensity: state.intensity, fx: state.fx.map((f) => ({ type: f.type, amount: f.amount, targets: f.targets })), ref: state.ref ? { bands: state.ref.bands, lufs: state.ref.lufs, spec: state.ref.spec } : null, opts: OPTS }); });
  state.busy = false; $('arrange').classList.remove('mixing'); $('work').hidden = true;
  try { localStorage.setItem('injmix', JSON.stringify({ day: today(), key: songKey() })); } catch {}
  // cada carril crece o se encoge según cuánto se le subió o bajó, y ya se puede escuchar mezclado
  res.report.forEach((r, k) => { const st = state.stems[k]; if (!st) return; st.mixGain = r.gainDb; st.mixScale = Math.max(.35, Math.min(1.6, Math.pow(10, r.gainDb / 20))); });
  { const els = $('lanes').querySelectorAll('.lane'); els.forEach((el, k) => { const st = state.stems[k]; if (!st) return; el.querySelector('.wv').style.transform = `scaleY(${st.mixScale})`;
      const tag = document.createElement('span'); tag.className = 'gain-tag'; tag.style.setProperty('--d', k); tag.textContent = `${st.mixGain > 0 ? '+' : ''}${st.mixGain.toFixed(1)} dB`; el.querySelector('.lane-wave').appendChild(tag); }); }
  state.mixed = true;
  tpHint(); updateQuota(); updateSummary();
  await showResult(res, (performance.now() - t0m) / 1000);
};
$('ladder').innerHTML = '<i></i>'.repeat(32);

// ═════════ resultado: escuchar antes/después y descargar ═════════
let ac = null, bufAfter = null, bufBefore = null, srcs = [], gains = null, startAt = 0, offset = 0, playing = false, useAfter = true, raf = 0, peaks = null;
async function showResult(m, secs) {
  const song = songName(), entries = [];
  const add = (name, blob, crc) => { const e = { name, label: name, blob, crc, size: blob.size }; entries.push(e); return e; };
  const ma = add(`Master - ${song}.wav`, m.master, m.crcMaster), mi = add(`Mezcla sin master - ${song}.wav`, m.mix, m.crcMix);
  const all = [ma, mi, ...stemFiles.filter(Boolean)];
  $('dlFiles').innerHTML = '';
  all.forEach((e, k) => { const a = document.createElement('a'); a.href = URL.createObjectURL(e.blob); a.download = e.label; a.textContent = e.label; a.style.setProperty('--d', k); $('dlFiles').appendChild(a); });
  const save = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
  const stemsOnly = stemFiles.filter(Boolean);
  $('dlAll').onclick = () => save(makeZip(all), `${song} - mezcla y stems.zip`);
  $('dlStems').onclick = () => save(makeZip(stemsOnly.map((e) => ({ ...e, name: `${song} - stems/${e.label}` }))), `${song} - stems.zip`);
  $('dlMaster').onclick = () => save(ma.blob, ma.label);
  const fmtEq = (r) => [r.hpf ? `filtro de graves ${r.hpf} Hz` : '', ...r.eq.map((e) => `${e.gain > 0 ? '+' : ''}${e.gain} dB en ${e.f >= 1000 ? (e.f / 1000) + ' kHz' : e.f + ' Hz'}`)].filter(Boolean).join(', ') || 'sin cambios';
  $('report').querySelector('tbody').innerHTML = m.report.map((r) => `<tr><td>${esc(clean(r.name))}</td><td>${esc(r.roleName)}</td><td class="n">${r.gainDb > 0 ? '+' : ''}${r.gainDb.toFixed(1)} dB</td><td>${fmtEq(r)}</td><td class="n">${r.comp < -0.2 ? `${(-r.comp).toFixed(1)} dB` : 'no'}</td><td>${[
      ...(r.fx || []).map((f) => `${FX[f.type]}${AMT(f.amount) ? ' (' + AMT(f.amount) + ')' : ''}`), ...r.notes, r.duck ? 'baja un poco cuando pega el kick' : '', r.sat ? 'saturación suave' : '',
      r.kickRaised ? `subido ${r.kickRaised.toFixed(1)} dB para que el kick mande` : '', r.fixed.length ? `se hizo más suave porque ${r.fixed.join(' y ')}` : ''].filter(Boolean).map((t) => esc(t.charAt(0).toUpperCase() + t.slice(1))).join('. ')}</td></tr>`).join('');
  $('facts').textContent = `${m.genreName}, unos ${Math.round(m.bpm)} BPM. Master a ${m.masterLufs.toFixed(1)} LUFS con picos en −1 dB. ${state.ref ? `Se acercó al sonido de «${state.ref.title}»${m.refEq && m.refEq.length ? ': ' + m.refEq.map((e) => `${e.gain > 0 ? '+' : ''}${e.gain} dB en ${e.f >= 1000 ? e.f / 1000 + ' kHz' : e.f + ' Hz'}`).join(', ') : ' (ya sonaba parecido, casi no se movió)'}. ` : ''}${m.sectionCut < -0.4 ? `En las partes sin kick se bajó hasta ${(-m.sectionCut).toFixed(1)} dB para que el drop pegue más. ` : ''}Los stems sumados dan exactamente la mezcla sin master. Listo en ${secs.toFixed(0)} s.${Object.values(OPTS).includes(false) ? ` Modo prueba: apagado ${Object.entries(OPTS).filter(([, v]) => !v).map(([k]) => k).join(', ')}.` : ''}`;
  ac = ac || new AudioContext();
  bufAfter = await ac.decodeAudioData(m.prevAfter); bufBefore = await ac.decodeAudioData(m.prevBefore);
  peaks = null; offset = 0; useAfter = true;
  $('result').hidden = false; setAB(true);
  if (!calm) { waveIn = performance.now(); requestAnimationFrame(introWave); }
  setTimeout(() => $('result').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }), 900);
}
let waveIn = 0;   // la onda se "dibuja" de izquierda a derecha al aparecer
function introWave(now) { drawWave(); if (now - waveIn < 1300) requestAnimationFrame(introWave); }
function songName() {
  const names = state.stems.map((s) => clean(s.name)); if (names.length < 2) return 'Mi cancion';
  let p = names[0]; for (const n of names) while (!n.startsWith(p)) p = p.slice(0, -1);
  p = p.replace(/[\s_\-]+$/, '').trim(); return p.length >= 3 ? p : 'Mi cancion';
}
function play() {
  if (!bufAfter) return; ac.resume(); stopSources(); stopLanes();
  gains = [ac.createGain(), ac.createGain()]; gains[0].gain.value = useAfter ? 0 : 1; gains[1].gain.value = useAfter ? 1 : 0;
  srcs = [bufBefore, bufAfter].map((b, k) => { const s = ac.createBufferSource(); s.buffer = b; s.connect(gains[k]).connect(ac.destination); s.start(0, offset); return s; });
  srcs[1].onended = () => { if (playing && ac.currentTime - startAt + offset >= bufAfter.duration - .05) { playing = false; offset = 0; $('play').classList.remove('on'); } };
  startAt = ac.currentTime; playing = true; $('play').classList.add('on'); $('play').setAttribute('aria-label', 'Pausa'); tick();
}
function stopSources() { for (const s of srcs) { try { s.onended = null; s.stop(); } catch {} } srcs = []; }
function stopPlay() { if (playing && ac) offset += ac.currentTime - startAt; stopSources(); playing = false; $('play').classList.remove('on'); $('play').setAttribute('aria-label', 'Reproducir'); cancelAnimationFrame(raf); }
function pos() { return playing ? Math.min(bufAfter.duration, offset + ac.currentTime - startAt) : offset; }
function setAB(after) {
  useAfter = after; $('abAfter').setAttribute('aria-checked', after); $('abBefore').setAttribute('aria-checked', !after);
  if (gains) { const t = ac.currentTime; gains[0].gain.setTargetAtTime(after ? 0 : 1, t, .015); gains[1].gain.setTargetAtTime(after ? 1 : 0, t, .015); }
  drawWave();
}
$('play').onclick = () => (playing ? stopPlay() : play());
$('abAfter').onclick = () => setAB(true); $('abBefore').onclick = () => setAB(false);
document.addEventListener('keydown', (e) => { if (e.target.closest('select, input, textarea')) return; if (e.code === 'Space' && current === 'pistas' && state.stems.length) { e.preventDefault(); lp.playing ? stopLanes() : playLanes(); return; } if (e.code === 'Space' && !$('result').hidden) { e.preventDefault(); playing ? stopPlay() : play(); } if ((e.key === 'a' || e.key === 'A') && bufAfter) setAB(!useAfter); });
$('wave').onclick = (e) => { if (!bufAfter) return; const r = e.currentTarget.getBoundingClientRect(); offset = (e.clientX - r.left) / r.width * bufAfter.duration; if (playing) play(); else drawWave(); };
function tick() { drawWave(); const p = pos(); $('time').textContent = `${Math.floor(p / 60)}:${String(Math.floor(p % 60)).padStart(2, '0')}`; if (playing) raf = requestAnimationFrame(tick); }
function drawWave() {
  const cv = $('wave'), dpr = devicePixelRatio || 1, w = Math.max(10, cv.clientWidth), h = Math.max(40, cv.clientHeight); if (!bufAfter) return;
  if (cv.width !== w * dpr) { cv.width = w * dpr; cv.height = h * dpr; peaks = null; }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  const b = useAfter ? bufAfter : bufBefore;
  if (!peaks || peaks.b !== b || peaks.w !== w) {
    const d = b.getChannelData(0), step = Math.max(1, Math.floor(d.length / w)), v = new Float32Array(w);
    for (let x = 0; x < w; x++) { let m = 0; for (let i = x * step; i < (x + 1) * step && i < d.length; i += 8) { const a = Math.abs(d[i]); if (a > m) m = a; } v[x] = m; }
    peaks = { b, w, v };
  }
  const grow = calm ? 1 : Math.min(1, (performance.now() - waveIn) / 1300), lim = w * (1 - Math.pow(1 - grow, 3));
  const px = bufAfter.duration ? pos() / bufAfter.duration * w : 0, mid = h * .58;
  const hot = g.createLinearGradient(0, 0, 0, h); if (useAfter) { hot.addColorStop(0, '#ffd28a'); hot.addColorStop(.58, '#f2a53c'); hot.addColorStop(1, '#7a4a12'); } else { hot.addColorStop(0, '#c4d3e2'); hot.addColorStop(.58, '#7d96b0'); hot.addColorStop(1, '#33404d'); }
  const cold = g.createLinearGradient(0, 0, 0, h); cold.addColorStop(0, 'rgba(239,233,223,.28)'); cold.addColorStop(.58, 'rgba(239,233,223,.16)'); cold.addColorStop(1, 'rgba(239,233,223,.05)');
  for (let x = 0; x < lim; x += 3) {
    let a = 0; for (let k = x; k < x + 3 && k < w; k++) a = Math.max(a, peaks.v[k]);
    const up = Math.max(1, a * (mid - 8)), dn = Math.max(1, a * (h - mid - 6) * .55);
    g.fillStyle = x < px ? hot : cold; g.fillRect(x, mid - up, 2, up); g.globalAlpha = .55; g.fillRect(x, mid + 2, 2, dn); g.globalAlpha = 1;
  }
  g.fillStyle = '#fff8ec'; g.fillRect(Math.round(px), 6, 2, h - 12);
}
addEventListener('resize', () => { peaks = null; drawWave(); });

// ═════════ soltar o elegir archivos ═════════
const cons = $('console');
cons.addEventListener('click', (e) => { if (!state.stems.length && !e.target.closest('select, button, .lane')) $('files').click(); });
cons.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === cons) { e.preventDefault(); $('files').click(); } });
$('files').onchange = (e) => { addFiles([...e.target.files]); e.target.value = ''; };
$('addMore').onclick = () => $('files').click();
$('clearAll').onclick = () => { if (state.busy) return; stopLanes(); state.stems = []; state.fx = []; stopPlay(); afterChange(); };
for (const ev of ['dragenter', 'dragover']) document.addEventListener(ev, (e) => { e.preventDefault(); cons.classList.add('over'); });
for (const ev of ['dragleave', 'drop']) document.addEventListener(ev, (e) => { e.preventDefault(); if (ev === 'drop' || e.target === document.documentElement) cons.classList.remove('over'); });
document.addEventListener('drop', (e) => { cons.classList.remove('over'); if (e.dataTransfer?.files?.length) { if (current !== 'pistas') go('pistas'); addFiles([...e.dataTransfer.files]); } });

renderLanes(); renderFx(); updateQuota(); updateSummary();
document.querySelectorAll('.reveal').forEach(watch);

// ═════════ canción de referencia: buscarla, escuchar el adelanto y medir cómo suena ═════════
const BANDS = ['Sub', 'Graves', 'Cuerpo', 'Medios', 'Brillo', 'Aire'];
function jsonp(url) {
  return new Promise((res, rej) => {
    const cb = 'it' + Date.now().toString(36) + Math.floor(Math.random() * 1e6), sc = document.createElement('script');
    const end = () => { clearTimeout(tm); delete window[cb]; sc.remove(); };
    const tm = setTimeout(() => { end(); rej(new Error('tiempo')); }, 9000);
    window[cb] = (d) => { end(); res(d); }; sc.onerror = () => { end(); rej(new Error('red')); };
    sc.src = url + '&callback=' + cb; document.head.appendChild(sc);
  });
}
// escribes "canción de artista" y el sitio elige la que más se parece; no hay lista de canciones de muestra
const norm = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
let refCands = [], refAt = 0, refBusy = false;
async function findSong(q) {
  // "canción de artista" (o "canción - artista", "canción by artista"): se separa para buscar la canción por su nombre exacto
  const qn = norm(q.replace(/\s[-–—]\s/g, ' de ')), m = qn.match(/^(.*)\s(?:de|by|por)\s(?!.*\s(?:de|by|por)\s)(.*)$/), song = m ? m[1].trim() : qn, artist = m ? m[2].trim() : '';
  const url = (t, extra = '', cc = 'mx') => `https://itunes.apple.com/search?term=${encodeURIComponent(t)}&media=music&entity=song&country=${cc}${extra}`;
  const run = async (cc) => {
    const qs = [url(`${song} ${artist}`.trim(), '&limit=50', cc)];
    if (artist) qs.push(url(song, '&attribute=songTerm&limit=100', cc), url(artist, '&attribute=artistTerm&limit=200', cc));
    const lists = await Promise.all(qs.map((u) => jsonp(u).then((d) => d.results || []).catch(() => [])));
    const seen = new Map(); for (const l of lists) for (const r of l) if (r.trackId && !seen.has(r.trackId)) seen.set(r.trackId, r);
    return [...seen.values()];
  };
  const sw = song.split(' ').filter((w) => w.length > 1), aw = artist.split(' ').filter((w) => w.length > 1);
  const score = (r) => {
    const t = norm(r.trackName || ''), a = norm(r.artistName || ''), tw = t.split(' ');
    let sc = 0; for (const w of sw) if (tw.includes(w)) sc += 3; else if (!artist && a.includes(w)) sc += 1.5;
    for (const w of aw) if (a.includes(w)) sc += 2;
    if (t.replace(/\s*\(.*$/, '') === song) sc += 6;   // el nombre exacto de la canción
    if (/remix|live|en vivo|karaoke|instrumental|cover|tribute|sped up|slowed/.test(t) && !/remix|live|vivo|instrumental|sped|slowed/.test(qn)) sc -= 4;
    if (!r.previewUrl) sc -= 2;
    return sc;
  };
  const best = (list) => list.map((r) => ({ r, sc: score(r) })).sort((x, y) => y.sc - x.sc);
  let ranked = best(await run('mx'));
  const full = (x) => x && sw.every((w) => norm(x.r.trackName || '').split(' ').includes(w));
  if (!full(ranked[0])) { const us = best(await run('us')); if (full(us[0]) || !ranked.length) ranked = us; }   // si en México no aparece, se busca en el catálogo de EE. UU.
  return ranked.map((x) => x.r);
}
$('refForm').onsubmit = async (e) => {
  e.preventDefault(); const q = $('refQ').value.trim(); if (!q) { $('refQ').focus(); return; } if (refBusy) return;
  refBusy = true; $('refGo').disabled = true; $('refNote').textContent = 'Buscando la canción…';
  try {
    refCands = await findSong(q); refAt = 0;
    if (!refCands.length) $('refNote').textContent = 'No encontré esa canción. Revisa cómo se escribe o súbela desde tu computadora.';
    else await useRef(refCands[0]);
  } catch { $('refNote').textContent = 'No se pudo buscar ahorita (revisa tu internet). También puedes subir la canción desde tu computadora.'; }
  refBusy = false; $('refGo').disabled = false;
};
async function measureRef(arrayBuf) {
  const ctx = new OfflineAudioContext(2, 1, 44100), ab = await ctx.decodeAudioData(arrayBuf);
  const ch = []; for (let c = 0; c < Math.min(2, ab.numberOfChannels); c++) ch.push(ab.getChannelData(c).slice());
  return new Promise((resolve) => { onRef = resolve; worker.postMessage({ type: 'ref', ch, sr: 44100 }, ch.map((x) => x.buffer)); });
}
async function useRef(r) {
  if (!r.previewUrl) { $('refNote').textContent = `Encontré «${r.trackName}» de ${r.artistName}, pero Apple no da un pedazo para escucharla. Súbela desde tu computadora y la mido completa.`; return; }
  $('refNote').textContent = `Escuchando «${r.trackName}» de ${r.artistName}…`;
  try {
    const res = await fetch(r.previewUrl); if (!res.ok) throw new Error();
    const m = await measureRef(await res.arrayBuffer());
    setRef({ title: r.trackName, artist: r.artistName, art: (r.artworkUrl100 || '').replace('100x100', '200x200'), bands: m.bands, lufs: m.lufs, spec: m.spec, from: 'medido de un pedazo de 30 s' });
    $('refNote').textContent = '';
  } catch { $('refNote').textContent = `Encontré «${r.trackName}» de ${r.artistName}, pero no me deja escucharla desde aquí. Súbela desde tu computadora y la mido completa.`; }
}
async function nextRef() {
  if (refBusy) return; refAt++;
  if (refAt >= refCands.length) { $('refNote').textContent = 'Ya no hay más con ese nombre. Prueba escribiéndolo distinto (canción y artista) o súbela desde tu computadora.'; setRef(null); return; }
  refBusy = true; await useRef(refCands[refAt]); refBusy = false;
}
$('refFile').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  $('refNote').textContent = 'Midiendo la canción…';
  try { const m = await measureRef(await f.arrayBuffer()); refCands = []; setRef({ title: clean(f.name), artist: 'Tu archivo', art: '', bands: m.bands, lufs: m.lufs, spec: m.spec, from: 'medido de la canción completa' }); $('refNote').textContent = ''; }
  catch { $('refNote').textContent = 'No se pudo abrir ese archivo. Prueba con WAV o MP3.'; }
};
function setRef(ref) {
  state.ref = ref;
  const box = $('refPicked');
  if (!ref) { box.hidden = true; box.innerHTML = ''; updateSummary(); return; }
  const dbs = ref.bands.map((b) => 10 * Math.log10(b + 1e-9)), top = Math.max(...dbs);
  box.innerHTML = `<div class="ref-card">${ref.art ? `<img src="${esc(ref.art)}" alt="" width="96" height="96">` : '<span class="ref-disc" aria-hidden="true"></span>'}
    <div class="ref-info"><p class="ref-tag">Tu mezcla va a sonar parecida a</p><h3>${esc(ref.title)}</h3><p>${esc(ref.artist)}. Volumen: ${ref.lufs.toFixed(1)} LUFS, ${esc(ref.from)}.</p>
      <p class="ref-acts">${refCands.length > 1 ? '<button type="button" class="x ref-next">¿No es esa?</button>' : ''}<button type="button" class="x ref-x">Quitar</button></p></div>
    <div class="ref-bands" aria-label="Balance de frecuencias de la referencia">${dbs.map((d, k) => `<span class="rb"><span style="--h:${Math.max(6, 100 + (d - top) * 3.2).toFixed(0)}%;--d:${k}"></span><em>${BANDS[k]}</em></span>`).join('')}</div></div>`;
  box.hidden = false; box.querySelector('.ref-x').onclick = () => { refCands = []; setRef(null); }; const nx = box.querySelector('.ref-next'); if (nx) nx.onclick = nextRef;
  updateSummary();
}

// ═════════ pantallas: un paso a la vez (inicio → género → pistas → efectos → mezclar) ═════════
function reachable(id) {
  const k = SCREENS.indexOf(id); if (k <= 1) return true;
  if (!state.genre) return false; if (k === 2) return true;
  return state.stems.length > 0 && state.stems.every((s) => s.role);
}
function paintSteps() {
  const k = SCREENS.indexOf(current);
  $('stepsNav').querySelectorAll('a').forEach((a) => { const s = +a.dataset.s; a.classList.toggle('now', s === k); a.classList.toggle('done', s < k || (s === 1 && !!state.genre) || (s === 2 && state.stems.length > 0 && k > 2) || (s === 3 && !!state.ref)); a.classList.toggle('locked', !reachable(SCREENS[s])); });
}
function placeDesk(id) {   // la consola de tus pistas te acompaña a la pantalla de mezclar (ahí se ve cómo se acomodan los faders)
  const slot = id === 'mezclar' ? $('slotMezclar') : $('slotPistas'); if ($('desk').parentElement !== slot) slot.appendChild($('desk'));
}
function go(id, push = true) {
  if (!SCREENS.includes(id)) id = 'inicio';
  if (!reachable(id)) { id = !state.genre ? 'genero' : 'pistas'; if (id === current) { flash(id); return; } }
  if (push && location.hash !== '#' + id) history.pushState(null, '', '#' + id);
  if (id === current) return;
  const from = current ? document.getElementById(current) : null, to = document.getElementById(id), back = current && SCREENS.indexOf(id) < SCREENS.indexOf(current);
  if (id === 'genero') buildGenres();
  current = id; document.body.dataset.screen = id;
  const enter = () => {
    for (const sc of document.querySelectorAll('.screen')) sc.classList.toggle('active', sc === to);
    if (id === 'pistas' || id === 'mezclar') { placeDesk(id); requestAnimationFrame(() => { $('lanes').querySelectorAll('.lane').forEach((el, i) => state.stems[i] && drawLane(el.querySelector('canvas'), state.stems[i])); paintTime(); }); }
    to.classList.remove('from-left', 'from-right'); void to.offsetWidth; to.classList.add(back ? 'from-left' : 'from-right');
    scrollTo({ top: 0, behavior: 'instant' }); paintSteps(); updateSummary();
    if (id === 'efectos') setTimeout(() => $('fxText').focus({ preventScroll: true }), 450);
  };
  if (from && !calm) { from.classList.add(back ? 'leave-right' : 'leave-left'); setTimeout(() => { from.classList.remove('leave-left', 'leave-right'); enter(); }, 230); } else enter();
}
function flash(id) { const el = document.getElementById(id).querySelector('.part-head'); if (!el) return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]'); if (!a) return;
  e.preventDefault(); if (a.classList.contains('off')) { flash(current); $('msg').textContent = ''; return; }
  go(a.getAttribute('href').slice(1));
});
addEventListener('popstate', () => go(location.hash.slice(1) || 'inicio', false));
go(location.hash.slice(1) || 'inicio', false);
