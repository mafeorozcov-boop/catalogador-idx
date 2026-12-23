// Lee velas verdes y rojas de una captura y mide el Patrón F.
(function (root) {
  // px: {data,width,height} de un canvas. Devuelve velas de izquierda a derecha en píxeles (h,l,o,c: mayor = más alto)
  function read(px) {
    const { data: d, width: W, height: H } = px, m = new Uint8Array(W * H);
    for (let i = 0, k = 0; k < m.length; i += 4, k++) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      if (g - r > 45 && g > 90 && g - b > 32) m[k] = 1; else if (r - g > 50 && r > 110 && r - b > 25) m[k] = 2;
    }
    // Grupos de píxeles del mismo color
    const seen = new Uint8Array(W * H), parts = [], st = new Int32Array(W * H);
    for (let s = 0; s < m.length; s++) {
      if (!m[s] || seen[s]) continue;
      const col = m[s]; let n = 0, x0 = W, x1 = 0, y0 = H, y1 = 0; const rows = new Map(); st[n++] = s; seen[s] = 1; let area = 0;
      while (n) {
        const p = st[--n], x = p % W, y = (p / W) | 0; area++;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        const q = rows.get(y); if (!q) rows.set(y, [x, x]); else { if (x < q[0]) q[0] = x; if (x > q[1]) q[1] = x; }
        for (let dy = -1; dy <= 1; dy++) for (const dx of dy ? [0] : [-1, 1]) {
          const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
          const t = Y * W + X; if (m[t] === col && !seen[t]) { seen[t] = 1; st[n++] = t; }
        }
      }
      if (area >= 5) parts.push({ col, x0, x1, y0, y1, w: x1 - x0 + 1, rows });
    }
    if (parts.length < 10) return { candles: [], why: 'No encontré velas en la imagen.' };
    // Ancho típico de una vela: el más repetido
    const cnt = {}; for (const p of parts) if (p.w >= 3 && p.w < W / 12) for (const e of [-1, 0, 1]) cnt[p.w + e] = (cnt[p.w + e] || 0) + (e ? 1 : 2);
    const bw = +Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0];
    const ok = parts.filter(p => p.w <= bw * 1.45 + 1), full = ok.filter(p => p.w >= bw * .7).map(p => ({ ...p, cx: (p.x0 + p.x1) / 2 })).sort((a, b) => a.cx - b.cx);
    const gaps = full.slice(1).map((p, i) => p.cx - full[i].cx).filter(g => g > bw * .9 && g < bw * 3).sort((a, b) => a - b);
    if (gaps.length < 8) return { candles: [], why: 'Las velas no se ven separadas. Acerca un poco el gráfico y repite la captura.' };
    let step = gaps[gaps.length >> 1];
    // Rejilla regular de velas: ajusta el paso y descarta lo que no cae en ella (logos, botones, líneas)
    let grp = [], cur = [full[0]];
    for (let i = 1; i < full.length; i++) { const g = full[i].cx - cur[cur.length - 1].cx; if (g < step * .3) { if (full[i].y1 - full[i].y0 > cur[cur.length - 1].y1 - cur[cur.length - 1].y0) cur[cur.length - 1] = full[i]; } else if (g < step * 4.3 && Math.abs(g / step - Math.round(g / step)) < .3) cur.push(full[i]); else if (g >= step * 4.3) { if (cur.length > grp.length) grp = cur; cur = [full[i]]; } }
    if (cur.length > grp.length) grp = cur;
    let k = 0; const ix = grp.map((p, i) => i ? (k += Math.round((p.cx - grp[i - 1].cx) / step)) : 0), mk = ix.reduce((a, b) => a + b) / ix.length, mc = grp.reduce((a, p) => a + p.cx, 0) / grp.length;
    let sk = 0, sc = 0; ix.forEach((v, i) => { sk += (v - mk) ** 2; sc += (v - mk) * (grp[i].cx - mc); }); step = sc / sk;
    const x00 = mc - mk * step, at = new Map(grp.map((p, i) => [ix[i], p])), salto = Math.max(6, Math.round(bw * 1.5)), best = [], candles = [];
    // Las líneas de los indicadores parten las velas: se sigue la columna saltando huecos pequeños
    const tinte = (y, x, up) => { const i = (y * W + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2]; return up ? g - r > 18 && g - b > 6 : r - g > 18 && r - b > 12 && g - b < 40; };
    const seguir = (from, dir, ok, jump) => { let y = from, miss = 0, last = from; while (miss < jump && y + dir > 0 && y + dir < H - 1) { y += dir; if (ok(y)) { last = y; miss = 0; } else miss++; } return last; };
    for (let n = 0; n <= k; n++) {
      const cx = x00 + n * step, p = at.get(n), prev = candles[candles.length - 1];
      let q = p;
      if (!q) q = ok.filter(z => Math.abs((z.x0 + z.x1) / 2 - cx) < bw * .5 && z.w >= 2 && prev && Math.abs((z.y0 + z.y1) / 2 + prev.c) < H * .25).sort((a, b) => b.y1 - b.y0 - a.y1 + a.y0)[0];
      if (!q && prev) { // la vela quedó pegada a una línea o a otra: se busca directo en su columna
        const xc = Math.round(cx), e = Math.max(1, Math.round(bw * .3)), lim = H * .3; let top = null;
        for (const col of [1, 2]) { let ini = -1, fin = -1; const cierra = () => { if (ini >= 0 && (!top || fin - ini > top.y1 - top.y0)) top = { col, y0: ini, y1: fin }; };
          for (let y = Math.max(0, Math.round(-prev.c - lim)); y < Math.min(H, -prev.c + lim); y++) if (m[y * W + xc - e] === col && m[y * W + xc + e] === col) { if (ini < 0 || y - fin > salto) { cierra(); ini = y; } fin = y; }
          cierra(); }
        q = top;
      }
      best.push({ cx });
      if (!q) { const v = prev ? prev.c : 0; candles.push({ k: 'N', h: v, l: v, o: v, c: v }); continue; } // vela sin cuerpo: el bróker la pinta casi invisible
      const up = q.col === 1, xc = Math.round(cx), e = Math.max(1, Math.round(bw * .3)), side = y => m[y * W + xc - e] === q.col || m[y * W + xc + e] === q.col, mid = y => tinte(y, xc - 1, up) || tinte(y, xc, up) || tinte(y, xc + 1, up);
      let s0 = q.y0; for (let y = q.y0; y <= q.y1; y++) if (side(y)) { s0 = y; break; }
      const a = seguir(s0, -1, side, salto), b = seguir(s0, 1, side, salto), t = Math.min(a, seguir(a, -1, mid, bw * 4)), u = Math.max(b, seguir(b, 1, mid, bw * 4));
      candles.push({ k: up ? 'V' : 'R', h: -t, l: -u, o: up ? -b : -a, c: up ? -a : -b });
    }
    // Cuadrícula del bróker: filas grises casi continuas a lo ancho de las velas
    const x0 = Math.round(best[0].cx), x1 = Math.round(best[best.length - 1].cx), lum = (x, y) => { const i = (y * W + x) * 4; return (d[i] + d[i + 1] + d[i + 2]) / 3; };
    const off = Math.max(4, Math.round(bw * .7)), grid = []; let run = [];
    const top = Math.max(0, -Math.max(...candles.map(c => c.h)) - off), bot = Math.min(H - 1, -Math.min(...candles.map(c => c.l)) + off), cols = [];
    for (let x = x0; x <= x1; x += 2) { const v = []; if (x >= W) continue; for (let y = top; y <= bot; y += 3) if (!m[y * W + x]) v.push(lum(x, y)); if (v.length > 8) cols.push([x, v.sort((p, q) => p - q)[v.length >> 1]]); }
    for (let y = top; y <= bot + 1; y++) {
      let hit = 0, tot = 0;
      if (y <= bot) for (const [x, bg] of cols) {
        const i = (y * W + x) * 4, sat = Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);
        if (sat > 40) continue; // aquí hay una vela encima
        tot++; if (Math.abs(lum(x, y) - bg) > 12) hit++;
      }
      if (tot > 20 && hit / tot > .75) run.push(y); else if (run.length) { if (run.length <= off) grid.push(-(run[0] + run[run.length - 1]) / 2); run = []; }
    }
    if (grid.length) {
      const rg = candles.map(c => c.h - c.l).sort((a, b) => a - b), t = Math.max(1, rg[rg.length >> 1] * .05);
      for (const c of candles) { const hi = Math.max(c.o, c.c), lo = Math.min(c.o, c.c); c.g = (grid.some(z => c.h >= z - t && hi < z) ? 1 : 0) + (grid.some(z => c.l <= z + t && lo > z) ? 2 : 0); }
    }
    candles.pop(); // la última vela puede no haber cerrado
    return candles.length < 12 ? { candles: [], why: 'Se ven muy pocas velas. Aleja el gráfico y repite la captura.' } : { candles, grid };
  }

  // Une una captura nueva con las anteriores si comparten velas; si no, queda como bloque aparte
  function merge(blocks, add) {
    for (let bi = blocks.length - 1; bi >= 0; bi--) {
      const B = blocks[bi]; let hit = null;
      for (let s = -(add.length - 10); s <= B.length - 10; s++) {
        const a = Math.max(0, s), b = Math.min(B.length, s + add.length), n = b - a; let bad = 0;
        for (let i = a; i < b && bad <= n * .06; i++) if (B[i].k !== add[i - s].k) bad++;
        if (bad > n * .06) continue;
        // Las formas también deben coincidir: ajusta la escala de una captura a la otra
        const P = [], Q = []; for (let i = a; i < b; i++) { P.push(add[i - s].h, add[i - s].l); Q.push(B[i].h, B[i].l); }
        // Una vela mal leída no debe impedir la unión: ajusta, quita las peores y vuelve a ajustar
        const fit = I => { let mp = 0, mq = 0, sp = 0, sq = 0, pq = 0; for (const i of I) { mp += P[i]; mq += Q[i]; } mp /= I.length; mq /= I.length; for (const i of I) { sp += (P[i] - mp) ** 2; sq += (Q[i] - mq) ** 2; pq += (P[i] - mp) * (Q[i] - mq); } const k = pq / (sp || 1); return { r: pq / Math.sqrt(sp * sq || 1), k, m: mq - k * mp }; };
        const med = v => [...v].sort((x, y) => x - y)[v.length >> 1], dif = [];
        for (let i = 0; i + 8 < P.length; i++) for (const j of [i + 8, i + 16]) if (j < P.length && Math.abs(P[j] - P[i]) > 1e-6) dif.push((Q[j] - Q[i]) / (P[j] - P[i]));
        const k0 = dif.length ? med(dif) : 1, m0 = med(P.map((v, i) => Q[i] - k0 * v)), I = P.map((v, i) => [Math.abs(Q[i] - k0 * v - m0), i]).sort((x, y) => x[0] - y[0]).slice(0, Math.ceil(P.length * .94)).map(x => x[1]), f = fit(I);
        if (f.k > 0 && f.r > (n < 12 ? .985 : .97) && (n >= 12 || !bad) && (!hit || n > hit.n)) hit = { s, n, k: f.k, m: f.m };
      }
      if (!hit) continue;
      const T = add.map(c => ({ k: c.k, h: c.h * hit.k + hit.m, l: c.l * hit.k + hit.m, o: c.o * hit.k + hit.m, c: c.c * hit.k + hit.m, g: c.g }));
      const left = hit.s < 0 ? T.slice(0, -hit.s) : [], right = T.slice(Math.max(0, B.length - hit.s));
      blocks[bi] = [...left, ...B, ...right];
      return { fresh: left.length + right.length, joined: true };
    }
    blocks.push(add); return { fresh: add.length, joined: false };
  }

  const ema = (v, p) => { const k = 2 / (p + 1), o = Array(v.length).fill(NaN); if (v.length < p) return o; let e = v.slice(0, p).reduce((a, b) => a + b) / p; o[p - 1] = e; for (let i = p; i < v.length; i++) { e += (v[i] - e) * k; o[i] = e; } return o; };

  // Patrón F: fractal de 5 velas. Vela 1 = fractal, vela 2 = siguiente, se entra al abrir la vela 3.
  // Usa solo lo que se sabía al entrar: si la vela 3 rompe el fractal, el triángulo se borra pero la entrada cuenta.
  function entries(B) {
    const c = B.map(x => x.c), e8 = ema(c, 8), e20 = ema(c, 20), out = [];
    for (let i = 2; i + 2 < B.length; i++) for (const d of ['R', 'V']) {
      if (B.slice(i - 2, i + 3).some(x => x.k === 'N')) continue; // vela sin cuerpo: empate o mecha que no se ve
      const v = d === 'R' ? j => B[j].h : j => -B[j].l;
      if (!(v(i) > v(i - 1) && v(i) > v(i - 2) && v(i) > v(i + 1))) continue;
      // Rechazo: la vela del fractal llega a la zona con la mecha y cierra devuelta
      let band = null, avg = null;
      if (i >= 19) {
        const w = c.slice(i - 19, i + 1), m = w.reduce((a, b) => a + b) / 20, sd = Math.sqrt(w.reduce((a, b) => a + (b - m) ** 2, 0) / 20), t = sd * .1;
        const rej = z => d === 'R' ? B[i].h >= z - t && Math.max(B[i].o, B[i].c) < z : B[i].l <= z + t && Math.min(B[i].o, B[i].c) > z;
        band = rej(d === 'R' ? m + 2 * sd : m - 2 * sd); avg = rej(e8[i]) || rej(e20[i]);
      }
      out.push({ i, d, k: B[i].k, at: i + 2, win: B[i + 2].k === d, gone: v(i + 2) >= v(i), band, avg, grid: B[i].g === undefined ? null : !!(B[i].g & (d === 'R' ? 1 : 2)) });
    }
    // Cómo iban las últimas 10 entradas del mismo patrón, solo las que ya habían terminado. null si no hay 10
    const past = (e, z) => { z = z.filter(x => x.at < e.at).slice(-10); return z.length < 10 ? null : z.filter(x => x.win).length; };
    const pb = out.filter(x => x.d === 'R' && x.k === 'V');
    for (const e of out) { e.back = past(e, out); e.backB = past(e, pb); }
    return out;
  }
  function lg(z) { const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7]; z -= 1; let x = c[0]; for (let i = 1; i < 9; i++) x += c[i] / (z + i); const t = z + 7.5; return .5 * Math.log(2 * Math.PI) + (z + .5) * Math.log(t) - t + Math.log(x); }
  function prob(w, l, be) { const a = w + 1, b = l + 1, q = lg(a) + lg(b) - lg(a + b); let t = 0, u = 0; for (let k = 1; k < 2000; k++) { const p = k / 2000, d = Math.exp((a - 1) * Math.log(p) + (b - 1) * Math.log(1 - p) - q); t += d; if (p > be) u += d; } return t ? u / t : 0; }
  // Con menos de 100 entradas no se recomienda nada, por bien que se vea
  function judge(w, n, pay) { const be = 1 / (1 + pay), p = n ? prob(w, n - w, be) : 0; return { w, n, be, p, v: n < 100 ? (n >= 40 && p < .05 ? 'no' : 'pocos') : p >= .95 ? 'usar' : p <= .25 ? 'no' : 'obs' }; }
  const api = { read, merge, entries, judge };
  if (typeof module !== 'undefined') module.exports = api; else root.Lector = api;
})(this);
