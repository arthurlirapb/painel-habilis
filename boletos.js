/* =====================================================================
   Leitura de boleto no navegador (v1 · 29/12/2026): código de barras (texto
   ou imagem), QR code e Pix copia e cola de um PDF. Nada sai do computador.
   Tudo é conferido pelos dígitos verificadores antes de aparecer na tela.
   vendor/: pdf.js 4 (texto e desenho) e jsQR (QR code).
   ===================================================================== */
const boSo = s => String(s || '').replace(/\D/g, '');
const boM10 = s => { let a = 0, p = 2; for (let i = s.length - 1; i >= 0; i--) { const x = +s[i] * p; a += x > 9 ? x - 9 : x; p = 3 - p; } return (10 - a % 10) % 10; };
const boSm11 = s => { let a = 0, p = 2; for (let i = s.length - 1; i >= 0; i--) { a += +s[i] * p; p = p === 9 ? 2 : p + 1; } return a % 11; };
const boM11b = s => { const d = 11 - boSm11(s); return d > 9 || d === 0 ? 1 : d; };            /* boleto bancário */
const boM11a = s => { const r = boSm11(s); return r < 2 ? 0 : 11 - r; };                       /* contas e tributos */
/* 44 números do código de barras → linha digitável (47 ou 48), ou null se os dígitos não conferem */
function boDeBarras(b) {
  if (!/^\d{44}$/.test(b)) return null;
  if (b[0] === '8') { const f = '67'.includes(b[2]) ? boM10 : '89'.includes(b[2]) ? boM11a : null; if (!f || f(b.slice(0, 3) + b.slice(4)) !== +b[3]) return null;
    return [0, 11, 22, 33].map(i => { const c = b.slice(i, i + 11); return c + f(c); }).join(''); }
  if (boM11b(b.slice(0, 4) + b.slice(5)) !== +b[4]) return null;
  const c = b.slice(19), x = b.slice(0, 4) + c.slice(0, 5), y = c.slice(5, 15), z = c.slice(15);
  return x + boM10(x) + y + boM10(y) + z + boM10(z) + b[4] + b.slice(5, 19);
}
/* linha digitável → código de barras conferido, ou null */
function boDaLinha(l) {
  if (l.length === 48 && l[0] === '8') { const b = [0, 12, 24, 36].map(i => l.slice(i, i + 11)).join(''); return boDeBarras(b) === l ? b : null; }
  if (l.length === 47) { const b = l.slice(0, 4) + l[32] + l.slice(33, 47) + l.slice(4, 9) + l.slice(10, 20) + l.slice(21, 31); return boDeBarras(b) === l ? b : null; }
  return null;
}
/* valor e vencimento que estão dentro do código. O contador de dias dos bancos recomeçou em 22/02/2025 (fator 1000). */
function boDados(l) {
  const b = boDaLinha(l); if (!b) return null;
  if (b[0] === '8') return {linha: l, valor: '68'.includes(b[2]) && +b.slice(4, 15) ? +b.slice(4, 15) / 100 : null, venc: null, tipo: 'conta'};
  const f = +b.slice(5, 9), v = +b.slice(9, 19) / 100; let venc = null;
  if (f >= 1000) venc = new Date(Date.UTC(2025, 1, 22) + (f - 1000) * 864e5).toISOString().slice(0, 10);
  return {linha: l, valor: v || null, venc, tipo: 'boleto'};
}
const boFmt = l => l.length === 48 ? l.replace(/(\d{11})(\d)/g, '$1-$2 ').trim() : l.replace(/^(\d{5})(\d{5})(\d{5})(\d{6})(\d{5})(\d{6})(\d)(\d{14})$/, '$1.$2 $3.$4 $5.$6 $7 $8');
/* ---------- Pix ---------- */
function boCrc(s) { let c = 0xFFFF; for (const x of new TextEncoder().encode(s)) { c ^= x << 8; for (let i = 0; i < 8; i++) c = c & 0x8000 ? (c << 1 ^ 0x1021) & 0xFFFF : c << 1 & 0xFFFF; } return c.toString(16).toUpperCase().padStart(4, '0'); }
function boPix(s) {
  s = String(s || '').trim(); if (!/^000201/.test(s) || !/6304[0-9A-Fa-f]{4}$/.test(s) || !/br\.gov\.bcb\.pix/i.test(s) || boCrc(s.slice(0, -4)) !== s.slice(-4).toUpperCase()) return null;
  const T = {}; for (let i = 0; i + 4 <= s.length;) { const n = +s.slice(i + 2, i + 4); if (isNaN(n)) break; T[s.slice(i, i + 2)] = s.slice(i + 4, i + 4 + n); i += 4 + n; }
  return {pix: s, valor: T['54'] ? +T['54'] || null : null, nome: T['59'] || ''};
}
function boAcharPix(t) {
  for (const m of t.matchAll(/000201/g)) { const r = t.slice(m.index, m.index + 1500);
    for (const f of [x => x.replace(/[\r\n]+/g, ''), x => x.replace(/ ?[\r\n]+ ?/g, ''), x => x.replace(/[\r\n]+/g, ' '), x => x.replace(/\s+/g, '')]) { const u = f(r);
      for (const e of u.matchAll(/6304[0-9A-Fa-f]{4}/g)) { const p = boPix(u.slice(0, e.index + 8)); if (p) return p; } } }
  return null;
}
function boAcharLinha(t) {
  const C = []; for (const m of t.matchAll(/\d(?:[ .\-\u00a0]{0,3}\d){43,60}/g)) C.push(boSo(m[0]));
  for (const c of C) for (const n of [47, 48, 44]) for (let i = 0; i + n <= c.length; i++) { const x = c.slice(i, i + n); if (n === 44) { if (c.length === 44) { const l = boDeBarras(x); if (l && boDados(l)) return boDados(l); } } else { const d = boDados(x); if (d) return d; } }
  return null;
}
/* ---------- arquivo ---------- */
const boScript = (src, ok) => ok() ? Promise.resolve() : new Promise((y, n) => { const s = document.createElement('script'); s.src = src; s.onload = y; s.onerror = () => n(new Error('não consegui carregar o leitor')); document.head.appendChild(s); });
let BO_PDF = null;
async function boPdfjs() { if (!BO_PDF) { BO_PDF = await import(new URL('vendor/pdfjs/pdf.min.mjs', location.href).href); BO_PDF.GlobalWorkerOptions.workerSrc = new URL('vendor/pdfjs/pdf.worker.min.mjs', location.href).href; } return BO_PDF; }
/* código de barras do boleto (intercalado 2 de 5, 44 números = 227 barras e espaços). Lê linha por linha da imagem;
   em cada grupo de 5, as 2 mais largas formam o número. Só aceita o que passa nos dígitos verificadores. */
const BO_ITF = {12:0, 17:1, 18:2, 3:3, 20:4, 5:5, 6:6, 24:7, 9:8, 10:9};   /* posições largas, em bits (1ª barra = 1) */
function boGrupo(v) { const o = v.map((x, i) => [x, i]).sort((a, b) => b[0] - a[0]); if (o[1][0] < o[2][0] * 1.25) return -1; const d = BO_ITF[(1 << o[0][1]) | (1 << o[1][1])]; return d === undefined ? -1 : d; }
function boTenta(R) {   /* R = larguras de 227 trechos, começando em barra */
  let s = ''; for (let p = 0; p < 22; p++) { const q = 4 + p * 10, b = [], e = []; for (let i = 0; i < 5; i++) { b.push(R[q + i * 2]); e.push(R[q + i * 2 + 1]); } const x = boGrupo(b), y = boGrupo(e); if (x < 0 || y < 0) return null; s += x + '' + y; } return s; }
function boBarras(px, W, H, deitado) {
  const N = deitado ? H : W, M = deitado ? W : H, passo = Math.max(2, Math.round(M / 700)), g = new Float32Array(N);
  for (let r = 1; r < M - 1; r += passo) {
    for (let i = 0; i < N; i++) { let t = 0; for (let k = -1; k <= 1; k++) { const j = 4 * (deitado ? i * W + r + k : (r + k) * W + i); t += px[j] * .3 + px[j + 1] * .59 + px[j + 2] * .11; } g[i] = t / 3; }
    let mn = 255, mx = 0; for (let i = 0; i < N; i++) { if (g[i] < mn) mn = g[i]; if (g[i] > mx) mx = g[i]; } if (mx - mn < 60) continue;
    for (const f of [.5, .38, .62]) { const lim = mn + (mx - mn) * f, T = [0]; let ant = g[0] < lim; const ini = ant;   /* bordas com fração de pixel */
      for (let i = 1; i < N; i++) { const p = g[i] < lim; if (p !== ant) { T.push(i - 1 + (lim - g[i - 1]) / (g[i] - g[i - 1])); ant = p; } } T.push(N);
      const n = T.length - 1; if (n < 227) continue; const L = new Array(n); for (let i = 0; i < n; i++) L[i] = T[i + 1] - T[i];
      for (let i = ini ? 0 : 1; i + 227 <= n; i += 2) { const nar = (L[i] + L[i + 1] + L[i + 2] + L[i + 3]) / 4; if (Math.max(L[i], L[i + 1], L[i + 2], L[i + 3]) > nar * 1.9 || (i > 0 && L[i - 1] < nar * 4) || (i + 227 < n && L[i + 227] < nar * 4)) continue;
        const R = L.slice(i, i + 227); let s = boTenta(R), l = s && boDeBarras(s); if (!l) { s = boTenta([...R].reverse()); l = s && boDeBarras(s); } if (l) return l; } } }
  return null;
}
function boImagem(cv, falta) {
  const out = {}, W = cv.width, H = cv.height, cx = cv.getContext('2d', {willReadFrequently: true});
  const ped = [[0, 0, W, H]]; for (const n of [2, 3]) for (let y = 0; y < n * 2 - 1; y++) for (let x = 0; x < n * 2 - 1; x++) ped.push([x * W / (2 * n), y * H / (2 * n), W / n, H / n].map(Math.floor));
  if (falta.pix) for (const [x, y, w, h] of ped) { const d = cx.getImageData(x, y, w, h), q = jsQR(d.data, w, h, {inversionAttempts: 'dontInvert'}); if (q && q.data) { const p = boPix(q.data); if (p) { out.pix = p; break; } out.qr = q.data; } }
  if (falta.linha) { const l = boBarras(cx.getImageData(0, 0, W, H).data, W, H, false) || boBarras(cx.getImageData(0, 0, W, H).data, W, H, true); if (l) out.linha = boDados(l); }
  return out;
}
/* devolve {linha, pix, valor, venc, nome, avisos, paginas}; paginas = desenho para conferir */
async function boLer(arquivo) {
  const L = await boPdfjs(), doc = await L.getDocument({data: await arquivo.arrayBuffer(), isEvalSupported: false}).promise.catch(e => { throw new Error(e && e.name === 'PasswordException' ? 'o PDF tem senha: tire a senha e anexe de novo' : 'não consegui abrir o PDF'); });
  const n = Math.min(doc.numPages, 6); let linha = null, pix = null, qr = null; const pg = [];
  for (let i = 1; i <= n; i++) { const p = await doc.getPage(i), tc = await p.getTextContent(); pg.push(p);
    const t = tc.items.map(x => x.str + (x.hasEOL ? '\n' : ' ')).join(''), t2 = tc.items.map(x => x.str + (x.hasEOL ? '\n' : '')).join('');
    linha = linha || boAcharLinha(t) || boAcharLinha(t2); pix = pix || boAcharPix(t2) || boAcharPix(t); }
  if (!linha || !pix) { await boScript('vendor/jsqr.min.js', () => !!window.jsQR);
    for (const p of pg) { if (linha && pix) break; const b = p.getViewport({scale: 1}), s = Math.min(3.2, 2600 / Math.max(b.width, b.height)), v = p.getViewport({scale: s}), cv = document.createElement('canvas'); cv.width = Math.ceil(v.width); cv.height = Math.ceil(v.height);
      const cx = cv.getContext('2d', {willReadFrequently: true}); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); await p.render({canvasContext: cx, viewport: v}).promise;
      const r = boImagem(cv, {linha: !linha, pix: !pix}); linha = linha || r.linha || null; pix = pix || r.pix || null; qr = qr || r.qr || null; } }
  doc.destroy();
  const av = []; if (linha && pix && linha.valor && pix.valor && Math.abs(linha.valor - pix.valor) > .005) av.push('O valor do Pix é diferente do valor do código de barras.');
  if (!linha && !pix && qr) av.push('O PDF tem um QR code, mas ele não é de Pix.');
  return {linha: linha && linha.linha, pix: pix && pix.pix, valor: (linha && linha.valor) || (pix && pix.valor) || null, venc: linha && linha.venc, nome: pix && pix.nome, avisos: av};
}
/* o que a pessoa colou: linha digitável, código de barras ou Pix */
function boColado(t) { t = String(t || '').trim(); if (!t) return null; const p = boPix(t) || boAcharPix(t); if (p) return {pix: p.pix, valor: p.valor}; const n = boSo(t), l = n.length === 44 ? boDeBarras(n) : n, d = l && boDados(l); return d ? {linha: d.linha, valor: d.valor, venc: d.venc} : null; }
