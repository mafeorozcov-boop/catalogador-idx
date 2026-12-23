{
const L = window.Lector, $ = id => document.getElementById(id), KEY = 'catalogador-idx-v1';
let S = { blocks: [], hist: [], pay: 82, bet: 1, names: ['Patrón F con pausa', 'Patrón F sin pausa', 'Patrón B'], ops: [] };
try { const j = JSON.parse(localStorage.getItem(KEY)); if (j) Object.assign(S, j); else S.blocks = window.INICIO || []; } catch (e) { S.blocks = window.INICIO || []; }
{ // Completa la cuadrícula de la primera captura si se guardó con una versión anterior
  const M = new Map((window.INICIO || []).flat().map(c => [c.k + c.h + c.l + c.c, c.g]));
  for (const c of S.blocks.flat()) if (c.g === undefined) c.g = M.get(c.k + c.h + c.l + c.c);
}
// Capturas que Claude dejó en inicio.js: se suman una sola vez y sin repetir velas
// Cada vela lleva t: el minuto que marca la gráfica. Dentro de un bloque las velas van seguidas.
const horas = B => { for (const b of B) { const j = b.findIndex(c => c.t); if (j >= 0) b.forEach((c, i) => { c.t = b[j].t - j + i; }); } return B; };
if (window.INICIO_ID && S.ini !== window.INICIO_ID) {
  // Los datos corregidos mandan; de lo guardado solo se suma lo que no esté repetido
  const old = S.blocks, col = B => B.map(c => c.k).join(''), base = window.INICIO.map(B => B.map(c => ({ ...c })));
  for (const B of S.own || S.hist.length ? old : []) {
    const t = base.map(col).join('|'), k = col(B); let rep = false;
    for (let i = 0; i + 20 <= k.length && !rep; i++) rep = t.includes(k.slice(i, i + 20));
    if (rep) { const last = col(base[0]).slice(-20), p = k.lastIndexOf(last); if (p >= 0) L.merge(base, B.slice(Math.max(0, p))); } else L.merge(base, B);
  }
  S.blocks = horas(base); S.hist = []; S.ini = window.INICIO_ID;
}
// La pausa de 1 o 2 segundos no se ve en una captura: se anota aparte
if (S.names[0] === 'Patrón F' && !S.ops.length) S.names.shift();
for (const n of ['Patrón F con pausa', 'Patrón F sin pausa', 'Patrón B']) if (!S.names.includes(n)) S.names.push(n);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { say('No pude guardar en este navegador.'); } };
const say = t => { $('msg').textContent = t; };
const money = x => (x < 0 ? '−' : '+') + '$' + Math.abs(x).toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pc = x => Math.round(x * 100) + '%', X = v => Math.max(2.5, Math.min(97.5, (v - .25) / .6 * 100));
const EST = { si: 'Ahora funciona', no: 'Ahora no funciona', pocos: 'Faltan entradas' };
$('pay').value = S.pay; $('bet').value = S.bet;

const WAYS = [
  ['Patrón F', 'Todos los fractales: deja pasar la vela 2 y entra en la 3.', () => true],
  ['Patrón B', 'Vela verde con fractal arriba: entra a la baja en la vela 3.', e => e.d === 'R' && e.k === 'V'],
  ['Roja con fractal arriba', 'Entra a la baja en la vela 3.', e => e.d === 'R' && e.k === 'R'],
  ['Roja con fractal abajo', 'Entra a la subida en la vela 3.', e => e.d === 'V' && e.k === 'R'],
  ['Verde con fractal abajo', 'Entra a la subida en la vela 3.', e => e.d === 'V' && e.k === 'V'],
];
const open = new Set();
const bar = (n, w, be) => `<span class="tr"><u style="width:${X(be)}%"></u>${n ? `<i style="left:${X(w / n)}%"></i>` : ''}</span>`;

// Acierto de 0 a 100: cuántas ganó de cada 100
const ac = (w, n) => Math.round(w / n * 100) + '%';
// Cómo cambió el acierto de "las últimas 10" con cada entrada nueva
function curva(e) {
  const v = []; for (let i = Math.max(10, e.length - 40); i <= e.length; i++) v.push(e.slice(i - 10, i).filter(x => x.win).length * 10);
  if (v.length < 3) return '';
  const be = 100 / (1 + S.pay / 100), y = r => 8 + (100 - r) / 100 * 84, x = i => i / (v.length - 1) * 300, a = Math.min(...v), b = Math.max(...v);
  return `<div class="cu"><p class="mute">Acierto de las últimas 10, entrada por entrada</p><svg viewBox="0 0 300 100" preserveAspectRatio="none" role="img" aria-label="Va en ${v[v.length - 1]}%; en este tramo estuvo entre ${a}% y ${b}%"><path d="M0 ${y(be)}H300" stroke="var(--mute)" stroke-dasharray="4 4"/><path d="M${v.map((r, i) => `${x(i).toFixed(1)} ${y(r).toFixed(1)}`).join('L')}" fill="none" stroke="var(--ink)" stroke-width="2.5"/></svg><p class="mute">La línea punteada es el ${Math.round(be)}%: arriba gana plata, abajo pierde. Estuvo entre ${a}% y ${b}%.</p></div>`;
}
// Probabilidad estimada: usa TODAS las entradas y da un rango (Wilson, 95%), no un número exacto
function futuro(R) {
  const be = 1 / (1 + S.pay / 100), z = 1.96;
  $('prob').innerHTML = R.map(r => {
    const n = r.e.length, w = r.e.filter(x => x.win).length; if (n < 20) return `<div class="pr"><b>${r.name}</b><span class="mute">Faltan entradas: lleva ${n} de 20.</span></div>`;
    const p = w / n, d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, s = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d, a = c - s, b = c + s;
    const v = b < be ? 'no' : a > be && n >= 100 ? 'si' : 'nose', t = { no: 'Parece que no alcanza', si: 'Por ahora sí alcanza', nose: 'Todavía no se sabe' }[v];
    return `<div class="pr" data-v="${v}"><div class="pt"><b>${r.name}</b><span class="num">${pc(a)} a ${pc(b)}</span></div>
    <div class="pb" role="img" aria-label="Entre ${pc(a)} y ${pc(b)}; necesita más de ${pc(be)}"><i style="left:${a * 100}%;width:${(b - a) * 100}%"></i><em style="left:${p * 100}%"></em><u style="left:${be * 100}%"></u></div>
    <p class="mute"><strong>${t}.</strong> Ganó ${w} de ${n} (${pc(p)}).</p></div>`;
  }).join('');
  $('raya').textContent = pc(be);
}
// Regla: cada patrón se mide solo con sus últimas 10 entradas
function paint() {
  const all = S.blocks.flatMap(B => L.entries(B)), pay = S.pay / 100, velas = S.blocks.reduce((a, b) => a + b.length, 0), need = Math.floor(10 / (1 + pay)) + 1;
  const cash = (w, n) => (w * pay - (n - w)) * S.bet;
  const R = WAYS.map(([name, what, f]) => { const e = all.filter(f), z = e.slice(-10), w = z.filter(x => x.win).length; return { name, what, e, z, w, v: z.length < 10 ? 'pocos' : w >= need ? 'si' : 'no' }; });
  const top = R.filter(r => r.v !== 'pocos').sort((a, b) => b.w - a.w)[0], up = R.filter(r => r.v === 'si');
  $('ans').dataset.s = !top ? 'off' : up.length ? 'go' : 'off';
  $('ttl').textContent = !top ? 'Faltan velas' : up.length ? `${top.name}: ${ac(top.w, 10)}` : 'Ninguno funciona ahora';
  $('why').textContent = !top ? 'Cada patrón necesita 10 entradas para dar una respuesta.' : up.length ? `Acertó ${top.w} de sus últimas 10 entradas. Es el que mejor viene, pero eso no asegura la siguiente.` : `El mejor va en ${ac(top.w, 10)} y hace falta ${need * 10}% o más. Mejor esperar.`;
  const ult = S.blocks.flat().reduce((a, c) => Math.max(a, c.t || 0), 0), viejo = ult && Date.now() / 6e4 - ult >= 3;
  if (viejo && top) { $('ans').dataset.s = 'off'; $('why').textContent = `Son datos viejos, de las ${corta(ult)} ${window.CLAVE ? 'Enciende el visor' : 'Espera a que enciendan el visor'} para saber cómo viene ahora.`; }
  $('sub').textContent = `${velas.toLocaleString('es-CO')} velas leídas. Con pago de ${S.pay}%, un patrón gana plata desde ${need * 10}% de acierto.`;
  $('rows').innerHTML = R.map((r, i) => {
const m = cash(r.w, r.z.length), W = r.e.filter(x => x.win).length, n = r.z.length;
    return `<details class="r" data-i="${i}" data-v="${r.v}"${open.has(i) ? ' open' : ''}><summary><span><b>${r.name}</b><small class="est">${EST[r.v]}</small><small class="cel"> · ${r.w} de ${n}</small></span><span class="sq ten" role="img" aria-label="${r.w} ganadas de ${n}">${r.z.map(e => `<i class="${e.win ? 'w1' : ''}"></i>`).join('')}</span>
    <span class="num hit">${r.w} de ${n}</span><span class="num ${m >= 0 ? 'p' : 'n'}">${n ? ac(r.w, n) : '–'}<small class="mute">${n ? money(m) : ''}</small></span></summary>
    <div class="more"><p>${r.what}</p><p class="mute">En todo lo leído: ${W} de ${r.e.length}${r.e.length ? ` (${ac(W, r.e.length)}). Necesita más de ${pc(1 / (1 + pay))} para ganar plata` : ''}.</p>${curva(r.e)}</div></details>`;
  }).join('');
  futuro(R); chart(); log();
}
$('rows').addEventListener('toggle', e => { const i = +e.target.dataset.i; if (e.target.isConnected) e.target.open ? open.add(i) : open.delete(i); }, true);

function chart() {
  const B = S.blocks[S.blocks.length - 1], svg = $('ch'); if (!B) { svg.innerHTML = ''; $('cd').textContent = ''; return; }
  const W = svg.clientWidth || 480, H = 230, N = Math.min(70, B.length), f = B.length - N, v = B.slice(f), hi = Math.max(...v.map(c => c.h)), lo = Math.min(...v.map(c => c.l));
  const y = p => 20 + (hi - p) / (hi - lo || 1) * (H - 40), st = W / N, x = i => (i - f) * st + st / 2;
  $('cd').textContent = `${N} velas`; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  let o = v.map((c, j) => { const k = c.k === 'V' ? 'var(--win)' : c.k === 'N' ? '#999' : 'var(--lose)', a = y(Math.max(c.o, c.c)), b = y(Math.min(c.o, c.c)), i = j + f; return `<path d="M${x(i)} ${y(c.h)}V${y(c.l)}" stroke="${k}"/><rect x="${x(i) - st * .34}" y="${a}" width="${st * .68}" height="${Math.max(1.5, b - a)}" fill="${k}"/>`; }).join('');
  for (const e of L.entries(B)) { if (e.i < f) continue; const X0 = x(e.i), up = e.d === 'R', Y = up ? y(B[e.i].h) - 5 : y(B[e.i].l) + 5, s = up ? -8 : 8;
    o += `<path d="M${X0 - 5} ${Y}h10L${X0} ${Y + s}z" fill="#c77d0a"/><rect x="${x(e.at) - 3.5}" y="${up ? 3 : H - 10}" width="7" height="7" fill="${e.win ? 'var(--win)' : 'var(--lose)'}"/>`; }
  svg.innerHTML = o;
}

async function take(files) {
  for (const f of files) {
    if (!f || !f.type.startsWith('image/')) continue;
    say('Leyendo la captura…');
    try {
      const u = URL.createObjectURL(f), im = new Image(); im.src = u; await im.decode(); URL.revokeObjectURL(u);
      const k = Math.min(1, 3000 / im.naturalWidth), c = document.createElement('canvas'); c.width = im.naturalWidth * k; c.height = im.naturalHeight * k;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, c.width, c.height);
      const r = L.read(g.getImageData(0, 0, c.width, c.height));
      if (!r.candles.length) { say(r.why); continue; }
      const a = L.merge(S.blocks, r.candles);
      if (a.fresh) { S.own = true; horas(S.blocks); save(); subir(); }
      paint(); say(!a.fresh ? 'Esa captura ya estaba. No sumé nada.' : a.joined ? `Listo: ${a.fresh} velas nuevas, unidas a la captura anterior.` : `Listo: ${a.fresh} velas nuevas. Compara el dibujo con tu gráfico.`);
    } catch (e) { say('No pude abrir esa imagen.'); }
  }
}
addEventListener('paste', e => { const f = [...e.clipboardData.files]; if (f.length) { e.preventDefault(); take(f); } });
for (const t of ['dragover', 'drop']) addEventListener(t, e => { e.preventDefault(); if (t === 'drop') take([...e.dataTransfer.files]); });
$('pick').onclick = () => $('file').click(); $('file').onchange = e => { take([...e.target.files]).then(() => { e.target.value = ''; }); };
$('set').oninput = () => { if (+$('pay').value > 0) S.pay = +$('pay').value; if (+$('bet').value > 0) S.bet = +$('bet').value; save(); paint(); };
$('set').onsubmit = e => e.preventDefault();

// ---- En vivo: mira la pestaña de Binomo que ella comparte y lee las velas cada pocos segundos ----
const V = { track: null, cap: null, busy: false, bad: 0, t: null, last: 0, pend: new Map() };
const video = $('vid'), cv = document.createElement('canvas');
const hora = d => d.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit', second: '2-digit' });
const live = (s, t) => { $('st').dataset.ok = s; $('st').textContent = t; };
if (!navigator.mediaDevices?.getDisplayMedia) { $('go').hidden = true; $('nolive').hidden = false; }
// El reloj va en un worker para que no se frene cuando esta ventana queda atrás
const tick = f => { try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),4000)']))); w.onmessage = f; return () => w.terminate(); } catch (e) { const i = setInterval(f, 4000); return () => clearInterval(i); } };

$('go').onclick = async () => {
  if (V.track) return stop('');
  let s;
  try { s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 5 }, audio: false, selfBrowserSurface: 'exclude', surfaceSwitching: 'exclude' }); }
  catch (e) { return say('No se compartió ninguna pestaña. Intenta otra vez y elige la de Binomo.'); }
  V.track = s.getVideoTracks()[0]; V.bad = 0; V.last = 0; V.pend = new Map(); V.cap = 'ImageCapture' in window ? new ImageCapture(V.track) : null;
  video.srcObject = s; video.play().catch(() => {}); $('see').hidden = false; $('go').textContent = 'Apagar visor'; say(''); live(0, 'Conectando…');
  V.track.onended = () => stop('Se dejó de compartir Binomo. Enciende el visor otra vez.');
  V.t = tick(look); setTimeout(look, 900);
};
function stop(t) { V.t?.(); V.track?.stop(); V.track = V.cap = V.t = null; video.srcObject = null; $('see').hidden = true; $('go').textContent = 'Ver Crypto IDX en vivo'; estado(); say(t); }
// Una vela nueva se acepta cuando se lee igual 2 veces seguidas; una sin cuerpo, 6 veces. Así una imagen a medias no se guarda.
function firmes(B, u) {
  const b = B.find(x => x[x.length - 1].t > u), P = new Map(); if (!b) return; let corte = 0;
  for (const c of b) if (c.t > u) { const q = V.pend.get(c.t), igual = q && q.k === c.k && Math.abs(q.h - c.h) < 8 && Math.abs(q.l - c.l) < 8, n = igual ? q.n + 1 : 1; P.set(c.t, { k: c.k, h: c.h, l: c.l, n }); if (!corte && n < (c.k === 'N' ? 6 : 2)) corte = c.t; }
  V.pend = P; if (corte) b.splice(b.findIndex(c => c.t === corte));
}
async function look() {
  if (V.busy || !V.track) return; V.busy = true;
  try {
    let im = video, w = video.videoWidth, h = video.videoHeight;
    if (V.cap && document.hidden) { const b = await Promise.race([V.cap.grabFrame().catch(() => null), new Promise(r => setTimeout(r, 2500))]); if (b) { im = b; w = b.width; h = b.height; } }
    if (!w || !V.track) return;
    cv.width = w; cv.height = h; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, w, h);
    const r = L.read(g.getImageData(0, 0, w, h));
    if (r.candles.length < 15) { if (++V.bad > 2) live(0, 'No veo las velas. Deja a la vista la gráfica de 1 minuto.'); return; }
    const B = S.blocks.map(b => b.slice()), a = L.merge(B, r.candles);
    // Ya venía unida y de pronto no encaja: puede ser otro activo u otro tiempo. No se mezcla.
    const u0 = S.blocks.flat().reduce((x, c) => Math.max(x, c.t || 0), 0), debe = Date.now() / 6e4 - u0 < r.candles.length - 12; // por la hora, estas velas tenían que coincidir
    if (!a.joined && (debe || Date.now() - V.last < 15 * 6e4)) { if (++V.bad > 2) live(0, 'Esta gráfica no coincide. Vuelve a Crypto IDX en 1 minuto.'); return; }
    V.bad = 0; V.last = Date.now();
    if (a.fresh) {
      if (!a.joined) { const b = B[B.length - 1], m = Math.floor(Date.now() / 6e4); b.forEach((c, i) => { c.t = m - b.length + 1 + i; });
        // Tramo nuevo con otra escala: deja un hueco para no pegarlo a las velas viejas
        const u = S.blocks.flat().reduce((x, c) => Math.max(x, c.t || 0), 0); B[B.length - 1] = b.filter(c => c.t > u + 1); if (!B[B.length - 1].length) return; }
      horas(B); if (a.joined) firmes(B, u0);
      const antes = S.blocks.reduce((x, b) => x + b.length, 0); S.blocks = unir(trim(B), []); S.own = true;
      if (S.blocks.reduce((x, b) => x + b.length, 0) !== antes) { save(); paint(); subir(); }
    }
    live(1, N.ok === false ? `En vivo · sin conexión, guardo aquí` : `En vivo · leído a las ${hora(new Date())}`);
  } catch (e) { live(0, 'No pude leer la imagen. Sigo intentando.'); } finally { V.busy = false; }
}
// Guarda como máximo una semana de velas
const trim = B => { let n = B.reduce((a, b) => a + b.length, 0) - 10000; while (n > 0) { if (B[0].length <= n) n -= B.shift().length; else { B[0] = B[0].slice(n); n = 0; } } return B; };

// ---- Velas compartidas: la página de cada una baja las mismas velas; solo el visor con clave las sube ----
const N = { en: new Set(), max: 0, ok: null, busy: false };
const cab = x => ({ apikey: NUBE.key, 'Content-Type': 'application/json', ...x });
// Junta velas por su minuto y vuelve a cortar en bloques donde haya huecos. Mandan las compartidas.
function unir(B, rows) {
  const M = new Map(), sin = []; let fin = -9;
  // Dos tramos leídos aparte pueden tener otra escala: el nuevo nunca pisa ni toca al viejo
  for (const b of [...B].sort((x, y) => (x[0]?.t || 0) - (y[0]?.t || 0))) if (b[0]?.t) { const u = fin; for (const c of b) if (c.t > u + 1) { M.set(c.t, c); fin = c.t; } } else if (b.length) sin.push(b);
  for (const r of rows) M.set(r.t, r);
  const out = []; for (const c of [...M.values()].sort((a, b) => a.t - b.t)) { const u = out[out.length - 1]; if (u && u[u.length - 1].t === c.t - 1) u.push(c); else out.push([c]); }
  return [...sin, ...out];
}
async function bajar(todo) {
  if (N.busy) return; N.busy = true;
  try {
    let rows = [];
    for (let p = 0; p < (todo === 'todo' ? 10 : 1); p++) {
      const r = await fetch(`${NUBE.url}?select=t,k,h,l,o,c,g&t=gt.${todo ? 0 : N.max}&order=t.desc&limit=1000&offset=${p * 1000}`, { headers: cab(), cache: 'no-store' });
      if (!r.ok) throw 0; const z = await r.json(); rows = rows.concat(z); if (z.length < 1000) break;
    }
    N.ok = true; for (const r of rows) { N.en.add(r.t); if (r.t > N.max) N.max = r.t; }
    if (rows.length) { S.blocks = trim(unir(S.blocks, rows)); save(); paint(); }
  } catch (e) { N.ok = false; } finally { N.busy = false; estado(); }
}
let sube = false;
async function subir() {
  if (!window.CLAVE || sube) return; sube = true;
  try {
    const min = Date.now() / 6e4 - 14000, R = S.blocks.flat().filter(c => c.t > min && !N.en.has(c.t)), d = v => Math.round(v * 10) / 10;
    for (let i = 0; i < R.length; i += 500) {
      const z = R.slice(i, i + 500), r = await fetch(`${NUBE.url}?on_conflict=t`, { method: 'POST', headers: cab({ 'x-clave': CLAVE, Prefer: 'resolution=ignore-duplicates,return=minimal' }), body: JSON.stringify(z.map(c => ({ t: c.t, k: c.k, h: d(c.h), l: d(c.l), o: d(c.o), c: d(c.c), g: c.g || 0 }))) });
      if (!r.ok) throw 0; z.forEach(c => N.en.add(c.t));
    }
    N.ok = true;
  } catch (e) { N.ok = false; } finally { sube = false; estado(); }
}
function corta(t) { return new Date(t * 6e4).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }); }
function estado() {
  if (V.track) return;
  const u = S.blocks.flat().reduce((a, c) => Math.max(a, c.t || 0), 0);
  if (N.ok === false) return live(0, 'Sin conexión. Reintentando…');
  if (!u) return live(0, 'Aún no hay velas');
  if (Date.now() / 6e4 - u >= 3 && $('ans').dataset.s === 'go') paint();
  Date.now() / 6e4 - u < 3 ? live(1, `En vivo · última vela ${corta(u)}`) : live(0, `Visor apagado · última vela ${corta(u)}`);
}
if (window.NUBE) { let vez = 0; bajar('todo').then(subir); setInterval(() => { if (!document.hidden || V.track) bajar(++vez % 18 === 0).then(() => { if (window.CLAVE) subir(); }); }, 10000); addEventListener('visibilitychange', () => { if (!document.hidden) bajar(false); }); }
if (!window.CLAVE) { for (const x of ['go', 'pick', 'nolive']) $(x).hidden = true; $('auto').hidden = false; }

// ---- Registro manual ----
function log() {
  const be = 1 / (1 + S.pay / 100), T = [['mañana', 5, 12], ['tarde', 12, 19], ['noche', 19, 29]];
  $('log').replaceChildren(...S.names.map((name, i) => {
    const o = S.ops.filter(x => x.s === i), w = o.filter(x => x.g).length, d = document.createElement('div'); d.className = 'lr r'; d.dataset.v = L.judge(w, o.length, S.pay / 100).v;
    d.innerHTML = `<div><b></b><small>${o.length ? `${w} ganadas de ${o.length} (${pc(w / o.length)})` + T.map(([t, a, b]) => { const z = o.filter(x => { const h = new Date(x.t).getHours(), k = h < 5 ? h + 24 : h; return k >= a && k < b; }); return z.length ? ` · ${t} ${z.filter(x => x.g).length}/${z.length}` : ''; }).join('') : 'Sin operaciones todavía'}</small></div>${bar(o.length, w, be)}<div class="b"><button>Gané</button><button>Perdí</button></div>`;
    d.querySelector('b').textContent = name;
    d.querySelectorAll('button').forEach((b, k) => { b.setAttribute('aria-label', `${k ? 'Perdí' : 'Gané'} con ${name}`); b.onclick = () => { S.ops.push({ s: i, g: k ? 0 : 1, t: Date.now() }); save(); log(); }; });
    return d;
  }));
}
$('add').onsubmit = e => { e.preventDefault(); const n = $('nn').value.trim(); if (!n || S.names.includes(n)) return; S.names.push(n); $('nn').value = ''; save(); log(); };
$('uop').onclick = () => { S.ops.pop(); save(); log(); };
$('hb').onclick = () => $('help').showModal(); $('cl').onclick = () => $('help').close();
addEventListener('resize', chart);
paint();
}
