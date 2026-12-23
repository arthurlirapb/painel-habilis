/* PDF do cronograma de estudos: A4 paisagem, uma página, com jsPDF (vendor/) e Poppins (fontes/). */
let CP_LIB = null;
const cpB64 = async u => { const b = new Uint8Array(await (await fetch(u)).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(s); };
function cpCarregar() {
  if (!CP_LIB) CP_LIB = (async () => {
    if (!window.jspdf) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/jspdf.umd.min.js'; s.onload = ok; s.onerror = () => no(new Error('não foi possível carregar o gerador de PDF')); document.head.appendChild(s); });
    const [r, b, i] = await Promise.all(['Regular', 'Bold', 'Italic'].map(w => cpB64('fontes/Poppins-' + w + '.ttf')));
    return {r, b, i, logo: 'data:image/png;base64,' + await cpB64('assessores/logo.png')};
  })().catch(e => { CP_LIB = null; throw e; });
  return CP_LIB;
}
const CP_COR = {aula: ['#efeef0', '#3a3a3a'], prod: ['#f7e9f4', '#a53692'], lab: ['#a53692', '#ffffff'], ass: ['#3a3a3a', '#ffffff'], prova: ['#fbb030', '#2b2a2e'], comp: ['#e3dfe6', '#3a3a3a'], almoco: ['#ffffff', '#8a8490'], evento: ['#fff3dc', '#7a5200']};
const cpMin = h => +h.slice(0, 2) * 60 + +h.slice(3, 5);
/* D = {nome, turma, assessor, semana, dias:[{data, banner, itens:[{i,f,t,s,tp}], blocos:[{i,f,disc,tp,as}]}], geekie:{sem,eng,ac,fez,atr}, frase:[txt,autor,fonte], criadoPor, criadoEm:Date} */
async function cronogramaPdf(D) {
  const L = await cpCarregar(), doc = new window.jspdf.jsPDF({orientation: 'landscape', unit: 'mm', format: 'a4', compress: true});
  [['r', 'normal'], ['b', 'bold'], ['i', 'italic']].forEach(([k, st]) => { doc.addFileToVFS('P' + k + '.ttf', L[k]); doc.addFont('P' + k + '.ttf', 'Poppins', st); });
  const W = 297, H = 210, M = 8, T = (s, x, y, o = {}) => { doc.setFont('Poppins', o.st || 'normal'); doc.setFontSize(o.fs || 8); doc.setTextColor(o.c || '#3a3a3a'); doc.text(s, x, y, {align: o.al || 'left'}); };
  const R = (x, y, w, h, c, r = 1.2, borda) => { if (c) doc.setFillColor(c); if (borda) { doc.setDrawColor(borda); doc.setLineWidth(.25); } doc.roundedRect(x, y, w, h, r, r, c && borda ? 'FD' : borda ? 'S' : 'F'); };
  const cabe = (s, w, fs, st = 'normal') => { doc.setFont('Poppins', st); doc.setFontSize(fs); if (doc.getTextWidth(s) <= w) return s; while (s.length > 1 && doc.getTextWidth(s + '…') > w) s = s.slice(0, -1); return s.trimEnd() + '…'; };
  const quebra = (s, w, fs, n, st = 'normal') => { doc.setFont('Poppins', st); doc.setFontSize(fs); let l = doc.splitTextToSize(s, w); if (l.length > n) { l = l.slice(0, n); l[n - 1] = cabe(l[n - 1] + '…', w, fs, st); } return l; };
  /* faixa da marca e cabeçalho */
  ['#fbb030', '#a53692', '#51a8b1'].forEach((c, i) => { doc.setFillColor(c); doc.rect(W / 3 * i, 0, W / 3 + .2, 2.2, 'F'); });
  doc.addImage(L.logo, 'PNG', M, 5, 18, 18 * 300 / 293, undefined, 'FAST');
  const x0 = 31;
  T('CRONOGRAMA DE ESTUDOS', x0, 9, {st: 'bold', fs: 8, c: '#a53692'});
  T(cabe(D.nome, 112, 15, 'bold'), x0, 15.6, {st: 'bold', fs: 15});
  T(`${D.turma}  ·  Semana de ${rdBr(D.semana)} a ${rdBr(rdAdd(D.semana, 6))}`, x0, 20.6, {fs: 8.6});
  T('Assessor(a): ' + D.assessor, x0, 25, {fs: 8.6});
  /* Geekie da semana */
  const g = D.geekie, gx = 146;
  T(g ? `GEEKIE, SEMANA DE ${rdBr(g.sem)}` : 'GEEKIE DA SEMANA', gx, 9, {st: 'bold', fs: 7, c: '#2f7f88'});
  [['Engajamento', g && g.eng, g ? `${g.fez} de ${g.atr} atividades` : 'sem atividades'], ['Desempenho geral', g && g.ac, g && g.ac != null ? 'de acerto nas questões' : 'sem questões']].forEach(([n, v, s], i) => {
    const x = gx + i * 32; R(x, 10.6, 30, 15, '#e4f3f4'); T(v == null ? '—' : Math.round(v * 100) + '%', x + 2.4, 17.4, {st: 'bold', fs: 14, c: '#1f5f67'}); T(n, x + 2.4, 21, {st: 'bold', fs: 6.8}); T(s, x + 2.4, 24.2, {fs: 6.2}); });
  /* frase */
  const fx = 213, fw = W - M - fx; R(fx, 6, fw, 19.6, '#fff3dc', 1.6);
  const fl = quebra('“' + D.frase[0] + '”', fw - 6, 8.4, 3, 'italic'); fl.forEach((s, i) => T(s, fx + 3, 11 + i * 3.9, {st: 'italic', fs: 8.4}));
  T(cabe(D.frase[1] + ' · ' + D.frase[2], fw - 6, 6.6, 'bold'), fx + 3, 23.4, {st: 'bold', fs: 6.6, c: '#7a5200'});
  /* grade: 8h às 22h */
  const gy = 36.5, gh = H - gy - 9.5, h0 = 480, h1 = 1320, esc = gh / (h1 - h0), hx = M + 9, cw = (W - M - hx) / 7, Y = m => gy + (Math.max(h0, Math.min(h1, m)) - h0) * esc, DN = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
  for (let m = h0; m <= h1; m += 60) { doc.setDrawColor('#e6e2ea'); doc.setLineWidth(.15); doc.line(hx, Y(m), W - M, Y(m)); T(m / 60 + 'h', hx - 1.4, Y(m) + (m === h1 ? -.2 : 1), {fs: 6.4, al: 'right', c: '#77717c'}); }
  D.dias.forEach((d, k) => {
    const x = hx + k * cw + .6, w = cw - 1.2;
    R(x, 28.6, w, 6.6, k > 4 ? '#51a8b1' : '#3a3a3a'); T(DN[k], x + 2, 33, {st: 'bold', fs: 8.2, c: k > 4 ? '#0f2f33' : '#ffffff'}); T(rdBr(d.data), x + w - 2, 33, {fs: 7.6, al: 'right', c: k > 4 ? '#0f2f33' : '#ffffff'});
    if (d.banner && !d.itens.some(z => z.tp === 'aula')) { R(x, gy, w, 7, '#fff3dc'); quebra(d.banner, w - 3, 6.6, 2, 'bold').forEach((s, i) => T(s, x + 1.5, gy + 3 + i * 2.7, {st: 'bold', fs: 6.6, c: '#7a5200'})); }
    const cx = (it, bg, tx, tit, sub, bd) => { const y = Y(cpMin(it.i)) + .3, h = Math.max(2.6, Y(cpMin(it.f)) - y - .3), hora = it.i.replace(':', 'h').replace(/^0/, '');
      R(x, y, w, h, bg, .9, bd); const f1 = h < 4 ? 5.8 : 7, y1 = y + (h < 4 ? h / 2 + .8 : 2.85);
      const hw = (doc.setFont('Poppins', 'normal'), doc.setFontSize(5.8), doc.getTextWidth(hora)); T(hora, x + w - 1.3, y1, {fs: 5.8, al: 'right', c: tx});
      const tl = h > 10 ? quebra(tit, w - hw - 4, f1, 2, 'bold') : [cabe(tit, w - hw - 4, f1, 'bold')], dy = (tl.length - 1) * 2.9; tl.forEach((s, i) => T(s, x + 1.4, y1 + i * 2.9, {st: 'bold', fs: f1, c: tx}));
      const n = Math.floor((h - 3.4 - dy) / 2.3); if (sub && n > 0) quebra(sub, w - 2.6, 5.8, n).forEach((s, i) => T(s, x + 1.4, y + 5.2 + dy + i * 2.15, {fs: 5.8, c: tx})); };
    d.itens.forEach(it => { const [bg, tx] = CP_COR[it.tp]; cx(it, bg, tx, it.t, it.s, it.tp === 'almoco' ? '#e6e2ea' : null); });
    d.blocos.forEach(b => cx(b, '#e4f3f4', '#143f45', b.disc, (b.tp ? b.tp + (b.as ? ': ' : '') : '') + (b.as || ''), '#51a8b1'));
  });
  /* rodapé */
  const q = D.criadoEm, z = n => String(n).padStart(2, '0'), p = new Intl.DateTimeFormat('pt-BR', {timeZone: 'America/Fortaleza', dateStyle: 'short', timeStyle: 'short'}).format(q).replace(',', ' às');
  const lg = [['#e4f3f4', 'Estudo: 45 min + 5 de pausa'], ['#efeef0', 'Aula'], ['#a53692', 'Laboratório'], ['#3a3a3a', 'Assessoria'], ['#fbb030', 'Prova']]; let lx = hx;
  lg.forEach(([c, n]) => { R(lx, H - 6.7, 3, 2.6, c, .5); T(n, lx + 4, H - 4.6, {fs: 6.4}); lx += 7 + doc.getTextWidth(n); });
  T(`Criado por ${D.criadoPor} em ${p}  ·  Habilis · Assessoria`, W - M, H - 4.6, {fs: 6.4, al: 'right', c: '#5c5662'});
  doc.setProperties({title: `Cronograma de Estudos - ${D.nome} - ${D.semana}`, author: 'Habilis · Assessoria'});
  return doc;
}
