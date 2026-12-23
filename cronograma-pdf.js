/* PDF do cronograma de estudos (v2, 23/12/2026): A4 paisagem, uma página, com jsPDF (vendor/) e Saira Condensed (fontes/).
   Ideia do desenho: cada dia é uma linha contínua. Aulas e estudos são blocos na linha; encontros de 10 e 20 minutos são cápsulas;
   intervalos e pausas são paradas. A manhã usa escala menor que a tarde, igual em todos os dias. */
let CP_LIB = null;
const cpB64 = async u => { const b = new Uint8Array(await (await fetch(u)).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(s); };
function cpCarregar() {
  if (!CP_LIB) CP_LIB = (async () => {
    if (!window.jspdf) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/jspdf.umd.min.js'; s.onload = ok; s.onerror = () => no(new Error('não foi possível carregar o gerador de PDF')); document.head.appendChild(s); });
    const [r, s, b] = await Promise.all(['Regular', 'SemiBold', 'Bold'].map(w => cpB64('fontes/SairaCondensed-' + w + '.ttf')));
    return {r, s, b, logo: 'data:image/png;base64,' + await cpB64('assessores/logo.png')};
  })().catch(e => { CP_LIB = null; throw e; });
  return CP_LIB;
}
const cpMin = h => +h.slice(0, 2) * 60 + +h.slice(3, 5), cpH = h => h.replace(/^0/, '').replace(':', 'h').replace(/h00$/, 'h');
const CP = {tinta: '#232323', cinza: '#6b6b6b', claro: '#ececec', linha: '#b9b9b9', teal: '#51a8b1', tealE: '#1f6b74', mag: '#a53692', ama: '#fbb030', amaC: '#fff0c9'};
const CP_MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const cpSemana = (a, b) => { const [, m1, d1] = a.split('-').map(Number), [, m2, d2] = b.split('-').map(Number); return m1 === m2 ? `${d1} a ${d2} de ${CP_MES[m1 - 1]}` : `${d1} de ${CP_MES[m1 - 1]} a ${d2} de ${CP_MES[m2 - 1]}`; };
/* D = {nome, turma, assessor, semana, dias:[{data, aviso, semAula, itens:[{i,f,h,t,p,s,tp}], blocos:[{i,f,disc,tp,as}]}], geekie:{sem,eng,ac,fez,atr}, frase:[txt,autor,fonte], criadoPor, criadoEm:Date} */
async function cronogramaPdf(D) {
  const L = await cpCarregar(), doc = new window.jspdf.jsPDF({orientation: 'landscape', unit: 'mm', format: 'a4', compress: true});
  [['r', 'normal'], ['s', 'semi'], ['b', 'bold']].forEach(([k, st]) => { doc.addFileToVFS('S' + k + '.ttf', L[k]); doc.addFont('S' + k + '.ttf', 'Saira', st); });
  const W = 297, H = 210, PT = .3528, fonte = (st, fs) => { doc.setFont('Saira', st); doc.setFontSize(fs); }, larg = (s, fs, st) => { fonte(st, fs); return doc.getTextWidth(s); };
  const T = (s, x, y, o = {}) => { fonte(o.st || 'normal', o.fs || 8); doc.setTextColor(o.c || CP.tinta); doc.text(s, x, y, {align: o.al || 'left'}); };
  const cabe = (s, w, fs, st = 'normal') => { if (larg(s, fs, st) <= w) return s; while (s.length > 1 && doc.getTextWidth(s + '…') > w) s = s.slice(0, -1); return s.trimEnd() + '…'; };
  const quebra = (s, w, fs, n, st = 'normal') => { fonte(st, fs); let l = doc.splitTextToSize(s, w); if (l.length > n) { l = l.slice(0, n); l[n - 1] = cabe(l[n - 1] + '…', w, fs, st); } return l; };
  const ajusta = (s, w, fs, min, st) => { while (fs > min && larg(s, fs, st) > w) fs -= .2; return fs; };
  /* forma com raio por canto [cima-esq, cima-dir, baixo-dir, baixo-esq] */
  const forma = (x, y, w, h, r, cor, traco) => { const k = .5523, [a, b, c, d] = r.map(z => Math.min(z, w / 2 + .001, h)); if (cor) doc.setFillColor(cor); if (traco) { doc.setDrawColor(traco); doc.setLineWidth(.35); }
    doc.lines([[w - a - b, 0], [b * k, 0, b, b * (1 - k), b, b], [0, h - b - c], [0, c * k, -c * (1 - k), c, -c, c], [-(w - c - d), 0], [-d * k, 0, -d, -d * (1 - k), -d, -d], [0, -(h - d - a)], [0, -a * k, a * (1 - k), -a, a, -a]], x + a, y, [1, 1], cor && traco ? 'FD' : traco ? 'S' : 'F', true); };
  /* bloco de linhas centralizado nos dois sentidos: cada linha é um texto ou pedaços [[txt, estilo]] */
  const centro = (ls, x, y, w, h) => { const alt = l => l.fs * PT * 1.06; let yy = y + (h - ls.reduce((s, l) => s + alt(l), 0)) / 2;
    ls.forEach(l => { const ps = l.ps || [[l.t, l.st || 'normal']], tw = ps.reduce((s, [t, st]) => s + larg(t, l.fs, st), 0); let xx = x + (w - tw) / 2; ps.forEach(([t, st]) => { T(t, xx, yy + l.fs * PT * .83, {st, fs: l.fs, c: l.c}); xx += larg(t, l.fs, st); }); yy += alt(l); }); };
  /* ---------- cabeçalho ---------- */
  doc.addImage(L.logo, 'PNG', 8, 5.5, 19.5, 19.5 * 300 / 293, undefined, 'FAST');
  const nf = ajusta(D.nome, 106, 25, 14, 'bold'); T(D.nome, 33, 14, {st: 'bold', fs: nf});
  T(cabe('Turma: ' + D.turma, 106, 10.5), 33, 19.6, {fs: 10.5}); T(cabe('Assessor(a): ' + D.assessor, 106, 10.5), 33, 24.2, {fs: 10.5});
  const g = D.geekie, anel = (cx, v, cor, nome, det) => { const cy = 11, n = 28, r1 = 6.2, r2 = 8.5;
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i + .16) / n * 2 * Math.PI, b = -Math.PI / 2 + (i + .84) / n * 2 * Math.PI, P = (r, t) => [cx + r * Math.cos(t), cy + r * Math.sin(t)], q = [P(r1, a), P(r2, a), P(r2, b), P(r1, b)]; doc.setFillColor(v != null && i < Math.round(v * n) ? cor : '#dedede'); doc.lines(q.slice(1).map((z, j) => [z[0] - q[j][0], z[1] - q[j][1]]), q[0][0], q[0][1], [1, 1], 'F', true); }
    T(v == null ? '–' : Math.round(v * 100) + '%', cx, cy + 1.7, {st: 'bold', fs: 13, al: 'center'}); T(nome, cx, 23, {st: 'semi', fs: 8.6, al: 'center'}); T(det, cx, 26, {fs: 7.4, al: 'center', c: CP.cinza}); };
  anel(154, g && g.eng, CP.teal, 'Engajamento', g ? `${g.fez} de ${g.atr} atividades` : 'sem atividades na semana');
  anel(189, g && g.ac, CP.mag, 'Desempenho geral', g && g.ac != null ? 'acerto nas questões' : 'sem questões na semana');
  if (g) T('Geekie, semana de ' + cpSemana(g.sem, rdAdd(g.sem, 6)), 171.5, 29.6, {fs: 7.4, al: 'center', c: CP.cinza});
  forma(212, 0, 85, 31, [0, 0, 0, 24], CP.mag);
  { let fs = 15, l; do { l = quebra('“' + D.frase[0] + '”', 62, fs, 9, 'semi'); fs -= .5; } while (l.length * (fs + .5) > 34 && fs > 8); centro(l.map(t => ({t, st: 'semi', fs: fs + .5, c: '#ffffff'})).concat([{t: ' ', fs: 3}, {t: cabe(D.frase[1] + ', ' + D.frase[2], 66, 8), fs: 8, c: '#ffe2a8'}]), 223, 1.5, 68, 27.5); }
  /* ---------- eixo do tempo ---------- */
  const top = 42.6, base = 201, ka = .158, kb = (base - top - 360 * ka) / 480, Y = m => { m = Math.max(480, Math.min(1320, m)); return m < 840 ? top + (m - 480) * ka : top + 360 * ka + (m - 840) * kb; }, x0 = 15, cw = (W - 7 - x0) / 7, IN = .5;
  const DN = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
  D.dias.forEach((d, k) => { if (d.semAula) { doc.setFillColor(CP.amaC); doc.rect(x0 + k * cw + 1, 32.4, cw - 2, base - 32.4, 'F'); } });
  for (let m = 480; m <= 1320; m += 60) { doc.setDrawColor('#e2e2e2'); doc.setLineWidth(.12); doc.line(x0, Y(m), W - 7, Y(m)); T(m / 60 + 'h', x0 - 2, Y(m) + (m === 1320 ? 0 : 1), {fs: 7.6, al: 'right', c: CP.cinza}); }
  D.dias.forEach((d, k) => {
    const x = x0 + k * cw + 1, w = cw - 2, cx = x + w / 2, dia = String(+d.data.slice(8)), fds = k > 4;
    if (d.semAula) forma(x, 32.4, w, 9, [0, 6, 0, 0], CP.ama);
    const av = d.semAula ? 'Sem aula' + (d.aviso ? ': ' + d.aviso : '') : d.aviso;
    centro([{ps: [[DN[k] + ' ', 'normal'], [dia, 'bold']], fs: av ? 13 : 15, c: fds ? CP.tealE : CP.tinta}].concat(av ? [{t: cabe(av, w - 3, 7, 'semi'), st: 'semi', fs: 7, c: d.semAula ? CP.tinta : CP.mag}] : []), x, 32.4, w, 9);
    /* a linha do dia */
    doc.setDrawColor(d.semAula ? CP.ama : CP.linha); doc.setLineWidth(.45); doc.line(cx, top, cx, base);
    const parada = (s, y, h, fs) => { const tw = larg(s, fs, 'normal') + 2.4; doc.setFillColor(d.semAula ? CP.amaC : '#ffffff'); const hb = Math.min(h, fs * PT * 1.24); doc.rect(cx - tw / 2, y + (h - hb) / 2, tw, hb, 'F'); centro([{t: s, fs, c: CP.cinza}], x, y, w, h); };
    d.itens.forEach(z => {
      const a = cpMin(z.i), y = Y(a) + IN, h = Y(cpMin(z.f)) - Y(a) - IN * 2, hora = z.h || `${cpH(z.i)} às ${cpH(z.f)}`;
      if (z.tp === 'int' || z.tp === 'almoco') return parada(z.tp === 'int' ? `intervalo de ${cpMin(z.f) - a} min` : `almoço, ${hora}`, y, h, 7.2);
      if (z.tp === 'lab' || z.tp === 'ass') { const s = z.tp === 'lab' ? z.curto : `${cpH(z.i)} Assessoria`, fs = ajusta(s, w - 5, z.tp === 'lab' ? 6.8 : 7.8, 5, 'semi'), y2 = y - .3, h2 = h + .6; forma(x, y2, w, h2, [h2 / 2, h2 / 2, h2 / 2, h2 / 2], z.tp === 'lab' ? CP.mag : CP.tinta); return centro([{t: s, st: 'semi', fs, c: '#ffffff'}], x, y2, w, h2); }
      const [bg, tr, tx] = {aula: [CP.claro, null, CP.tinta], prod: ['#ffffff', CP.mag, '#7d2470'], prova: [CP.ama, null, CP.tinta], comp: ['#ffffff', CP.linha, CP.tinta]}[z.tp];
      forma(x, y, w, h, [0, Math.min(5, h * .6), 0, 0], bg, tr);
      const ls = [{t: cabe(z.t, w - 3, 8.8, 'bold'), st: 'bold', fs: 8.8, c: tx}]; let sobra = h - .3 - 8.8 * PT * 1.06;
      const poe = (l, onde) => { const a2 = l.fs * PT * 1.06; if (sobra < a2) return; sobra -= a2; onde === 'antes' ? ls.unshift(l) : ls.push(l); };
      poe({t: hora, fs: 6.6, c: z.tp === 'aula' ? CP.cinza : tx}, 'antes'); if (z.p) poe({t: cabe(z.p, w - 3, 7.2), fs: 7.2, c: tx});
      if (z.s) quebra(z.s, w - 3, 6.6, Math.max(0, Math.min(4, Math.floor(sobra / (6.6 * PT * 1.06) + .01))), 'semi').forEach(t => poe({t, st: 'semi', fs: 6.6, c: tx}));
      centro(ls, x, y, w, h);
    });
    const B = d.blocos;
    B.forEach((b, i) => {
      const a = cpMin(b.i), y = Y(a) + IN, h = Y(a + 45) - Y(a) - IN * 2, sub = [b.tp, b.as].filter(Boolean).join(': ');
      forma(x, y, w, h, [0, Math.min(5, h * .6), 0, 0], CP.teal);
      const n = Math.max(0, Math.floor((h - .4 - 8.3 * PT * 1.06) / (6.3 * PT * 1.06))), tit = cabe(b.disc, w - 4 - larg(cpH(b.i) + '  ', 8.3, 'normal'), 8.3, 'bold');
      centro([{ps: [[cpH(b.i) + '  ', 'normal'], [tit, 'bold']], fs: 8.3, c: '#0c2023'}].concat(sub && n ? quebra(sub, w - 3, 6.3, n).map(t => ({t, fs: 6.3, c: '#0c2023'})) : []), x, y, w, h);
      const px = B[i + 1]; if (px && cpMin(px.i) - (a + 45) <= 10) { const y1 = Y(a + 45) - IN, h1 = Y(cpMin(px.i)) + IN - y1; parada(`pausa de ${cpMin(px.i) - a - 45} min`, y1, h1, 5.4); }
    });
    if (d.semAula && !B.length) { doc.setFillColor(CP.amaC); doc.rect(x, 100, w, 22, 'F'); centro([{t: 'Sem aula', st: 'bold', fs: 17}].concat(d.aviso ? quebra(d.aviso, w - 4, 9, 2).map(t => ({t, fs: 9})) : []), x, 100, w, 22); }
  });
  /* ---------- rodapé ---------- */
  const quando = new Intl.DateTimeFormat('pt-BR', {timeZone: 'America/Fortaleza', dateStyle: 'short', timeStyle: 'short'}).format(D.criadoEm).replace(',', ' às');
  T('Semana de ' + cpSemana(D.semana, rdAdd(D.semana, 6)), x0, 206.4, {st: 'bold', fs: 8.6}); let lx = x0 + larg('Semana de ' + cpSemana(D.semana, rdAdd(D.semana, 6)), 8.6, 'bold') + 8;
  [[CP.teal, 'Estudo de 45 min'], [CP.claro, 'Aula'], [CP.ama, 'Prova ou dia sem aula'], [CP.mag, 'Laboratório de Redação'], [CP.tinta, 'Assessoria']].forEach(([c, n]) => { forma(lx, 204, 3.4, 2.8, [0, 1.6, 0, 0], c); T(n, lx + 4.4, 206.4, {fs: 7.8}); lx += 9 + larg(n, 7.8, 'normal'); });
  T(`Criado por ${D.criadoPor} em ${quando}`, W - 7, 206.4, {fs: 7.8, al: 'right', c: CP.cinza});
  doc.setProperties({title: `Cronograma de Estudos - ${D.nome} - ${D.semana}`, author: 'Habilis, Assessoria'});
  return doc;
}
