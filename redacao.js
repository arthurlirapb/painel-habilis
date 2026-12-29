/* =====================================================================
   Apps "Laboratório de Redação" e "Atestados" do Painel (v1 · 22/12/2026)
   Datas dos textos e dos laboratórios: redacao-2027.json?v=20261223 (gerado do Calendário 2027).
   Regras do Arthur:
   - AE1 = média dos textos do trimestre (0 a 1.000 ÷ 100). Texto não feito, sem atestado = 0.
   - AQ  = presenças ÷ laboratórios do trimestre × 10. Falta sem atestado conta.
   - AE2 = texto do simulado.
   - Atestado entregue em até 48h da falta e aplicado pela supervisão tira a data da conta.
   - Bessa e Sul: o banco só entrega a cada pessoa os alunos da unidade dela (painel_usuarios.unidade).
   Supabase: red_* e at_* (RPCs red_dados, red_salvar, red_aluno_config, at_dados, at_acao).
   ===================================================================== */
let RD_CAL = null, RD = null, RD_ERR = '', RD_P = null, AT = null, AT_ERR = '', AT_P = null;
const RD_SER = ['9º ano', '1ª série', '2ª série', '3ª série'];
const RD_CQ = ['Diego Rangel', 'Thiago Calixto', "Alicia D'Araújo", 'Joelma', 'Maria Eduarda'], RD_CS = ['Carol Patrício', 'Victor Medeiros'];
const rdState = {aba: 'lancar', enc: '', cor: '', txt: '', serie: '1ª série', tri: 0, al: null, pend: {}, msg: ''};
const rdHoje = () => new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Fortaleza'}).format(new Date());
const rdBr = iso => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '—';
const rdDow = iso => ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][new Date(iso + 'T12:00:00Z').getUTCDay()];
const rdAdd = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const rdF = (v, d = 1) => v == null || isNaN(v) ? '—' : (+v).toLocaleString('pt-BR', {minimumFractionDigits: d, maximumFractionDigits: d});
const rdCurta = s => s.replace(' série', '').replace(' ano', '');
async function rdCal() { if (!RD_CAL) { const r = await fetch('redacao-2027.json?v=20261223'); if (!r.ok) throw new Error('calendário da Redação não encontrado'); RD_CAL = await r.json(); } return RD_CAL; }
/* prazo do atestado: 48 horas depois da falta; se cair em dia sem aula, o próximo dia letivo */
function rdPrazo(data) { let d = rdAdd(data, 2); while (!avUtil(d)) d = rdAdd(d, 1); return d; }
const rdAbona = (abonos, data) => (abonos || []).some(x => data >= x.de && data <= x.ate && (x.ex || x.ent <= rdPrazo(data)));
/* organiza o pacote do banco por aluno */
function rdMapa(p) {
  const m = {T: {}, P: {}, S: {}, A: {}};
  (p.textos || []).forEach(([a, d, c, q]) => { (m.T[a] = m.T[a] || {})[d] = {c, q}; });
  (p.pres || []).forEach(([a, d, v]) => { (m.P[a] = m.P[a] || {})[d] = v; });
  (p.ae2 || []).forEach(([a, t, c]) => { (m.S[a] = m.S[a] || {})[t] = {c}; });
  (p.abonos || []).forEach(x => { (m.A[x.a] = m.A[x.a] || []).push(x); });
  return m;
}
const rdSoma = c => c ? c.reduce((x, y) => x + y, 0) : 0;
/* notas de um aluno em um trimestre. entrada = data em que o aluno chegou (o que veio antes não conta) */
function rdCalc(serie, tri, id, M, entrada, hoje) {
  const o = RD_CAL.series[serie][tri - 1], ab = M.A[id] || [], T = M.T[id] || {}, P = M.P[id] || {};
  const base = (d, tem, ok) => entrada && d < entrada ? 'antes' : tem ? (ok ? 'ok' : (rdAbona(ab, d) ? 'abonado' : 'zero')) : (rdAbona(ab, d) ? 'abonado' : (d <= hoje ? 'pend' : 'fut'));
  const tx = o.textos.map(x => { const l = T[x.data], st = base(x.data, !!l, l && l.c); return {data: x.data, lab: x.lab, depois: x.depois, st, nota: st === 'ok' ? rdSoma(l.c) : st === 'zero' ? 0 : null, c: l && l.c, q: l && l.q}; });
  const lb = o.labs.map(d => ({data: d, st: base(d, d in P, P[d])}));
  const ct = tx.filter(x => x.nota != null), cl = lb.filter(x => x.st === 'ok' || x.st === 'zero');
  const r1 = v => Math.round(v * 10 + 1e-9) / 10;
  const ae1 = ct.length ? r1(ct.reduce((s, x) => s + x.nota, 0) / ct.length / 100) : null;
  const aq = cl.length ? r1(cl.filter(x => x.st === 'ok').length / cl.length * 10) : null;
  const s = (M.S[id] || {})[tri], ae2 = s ? r1(rdSoma(s.c) / 100) : null;
  return {tx, lb, ae1, aq, ae2, ae2c: s, media: ae1 != null && aq != null && ae2 != null ? r1((ae1 + aq + ae2) / 3) : null,
    nT: ct.length, nL: cl.length, pres: cl.filter(x => x.st === 'ok').length, faltas: cl.filter(x => x.st === 'zero').length, pendT: tx.filter(x => x.st === 'pend').length, pendL: lb.filter(x => x.st === 'pend').length};
}
function rdTriAtual(serie, hoje) { const t = RD_CAL.series[serie], i = t.findIndex(o => hoje <= o.nota_ate); return i < 0 ? 3 : i + 1; }
/* encontros do ano: laboratórios de quarta (9º, 1ª e 2ª) e de segunda (3ª). Todo texto é corrigido em um deles */
let RD_ENC = null;
function rdEncontros() {
  if (RD_ENC) return RD_ENC;
  const m = {}, ord = {Q: [], S: []};
  RD_SER.forEach(s => RD_CAL.series[s].forEach(o => {
    o.labs.forEach(d => { const k = 'L|' + d + '|' + (s === '3ª série' ? 'S' : 'Q'); (m[k] = m[k] || {k, tipo: 'lab', data: d, g: s === '3ª série' ? 'S' : 'Q', series: []}).series.push(s); });
  }));
  const L = Object.values(m).sort((a, b) => a.data.localeCompare(b.data) || a.k.localeCompare(b.k));
  L.filter(x => x.tipo === 'lab').forEach(x => { x.w = ord[x.g].length; ord[x.g].push(x); });
  RD_ENC = L; return L;
}
/* rodízio: na semana w, o corretor i recebe o grupo (i + w); dentro do grupo, a ordem gira toda semana */
const rdGrupos = g => g === 'S' ? 'AB' : 'ABCDE';
const rdCorretor = (g, w, grupo) => { const L = g === 'S' ? RD_CS : RD_CQ, n = L.length, k = rdGrupos(g).indexOf(grupo); return k < 0 ? '' : L[((k - w) % n + n) % n]; };
/* horário do aluno no laboratório: antes = alunos do grupo nas séries anteriores; rank = posição na série */
const rdHoraLab = (w, antes, rank, n) => { const m = 870 + 10 * (antes + (rank + w) % n); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
function rdFila(enc) {
  const out = [];
  rdGrupos(enc.g).split('').concat(['']).forEach(gr => {
    let antes = 0;
    RD_SER.filter(s => enc.series.includes(s) || (enc.g === 'Q' && s !== '3ª série')).forEach(s => {
      const L = RD.alunos.filter(a => a.at && a.s === s && (a.g || '') === gr && (enc.g === 'S') === (s === '3ª série'));
      L.forEach((a, i) => { if (enc.series.includes(s)) out.push({a, gr, cor: gr && enc.tipo === 'lab' ? rdCorretor(enc.g, enc.w, gr) : '', h: gr && enc.tipo === 'lab' ? rdHoraLab(enc.w, antes, i, L.length) : ''}); });
      if (enc.series.includes(s)) antes += L.length;
    });
  });
  return out.sort((x, y) => x.cor.localeCompare(y.cor, 'pt') || x.h.localeCompare(y.h) || RD_SER.indexOf(x.a.s) - RD_SER.indexOf(y.a.s) || 0);
}
/* cada unidade tem a sua lista; quem é de uma unidade só recebe do banco os alunos dela */
function rdUni(u) { rdState.uni = u; RD.alunos = RD.todos.filter(a => a.u === u); }
async function rdCarregar(force) {
  if (RD && !force) return;
  if (!RD_P) RD_P = Promise.all([rdCal(), rpc('red_dados')]).then(([, r]) => { RD = r; RD.M = rdMapa(r); RD.todos = r.alunos; rdUni(RD.eu.unidade || rdState.uni || 'Bessa'); RD_ERR = ''; }).catch(e => { RD_ERR = e.message; }).finally(() => { RD_P = null; });
  return RD_P;
}
const rdSeg = (id, L, v) => `<div class="cg-seg" id="${id}">${L.map(([k, n]) => `<button data-v="${esc(k)}" class="${String(v) === String(k) ? 'on' : ''}">${esc(n)}</button>`).join('')}</div>`;
const rdOn = (w, id, fn) => { const e = w.querySelector('#' + id); if (e) e.querySelectorAll('button').forEach(b => b.onclick = () => fn(b.dataset.v)); };
function tabLaboratorio(root) {
  if (!RD) { root.appendChild(el('div', {class: 'notice'}, RD_ERR ? 'Não foi possível carregar o laboratório: ' + esc(RD_ERR) : 'Carregando os alunos e as notas…')); if (!RD_ERR) rdCarregar().then(() => state.tab === 'laboratorio' && render()); return; }
  const w = el('div', {class: 'cg rd'}), sul = rdState.uni === 'Sul', un = RD.eu.unidade ? '' : rdSeg('rdUn', [['Bessa', 'Bessa'], ['Sul', 'Sul']], rdState.uni);
  w.innerHTML = `<div class="cg-tools">${un}${sul ? '' : rdSeg('rdAba', [['lancar', 'Lançar'], ['notas', 'Notas'], ['resumo', 'Resumo da semana'], ['grupos', 'Alunos e grupos'], ['cal', 'Calendário']], rdState.aba)}<button class="cg-btn" id="rdRec">Atualizar</button><span class="rd-sv" id="rdSv">${esc(rdState.msg)}</span></div><div id="rdCorpo"></div>`;
  root.appendChild(w);
  rdOn(w, 'rdUn', async v => { await rdSalvarJa(); rdUni(v); rdState.al = null; rdState.cor = ''; render(); });
  rdOn(w, 'rdAba', v => { rdSalvarJa(); rdState.aba = v; rdState.al = null; render(); });
  w.querySelector('#rdRec').onclick = async () => { await rdSalvarJa(); await rdCarregar(true); render(); };
  (sul ? rdSulTela : {lancar: rdLancar, notas: rdNotas, resumo: rdResumo, grupos: rdGruposTela, cal: rdCalTela}[rdState.aba])(w.querySelector('#rdCorpo'));
}
/* Sul (Arthur, 23/12/2026): laboratório só para o integral; dias e corretores ainda não definidos. Por enquanto, marca quem é do integral */
function rdSulTela(w) {
  const s = rdState.serie, L = RD.alunos.filter(a => a.s === s && a.at), ed = RD.eu.edita, n = x => RD.alunos.filter(a => a.at && a.s === x && a.int).length;
  w.innerHTML = `<div class="notice">No Sul, o laboratório atende os alunos do integral. As notas e presenças entram aqui quando Arthur definir os dias e os corretores da unidade. Até lá, marque quem é do integral.</div>
    <div class="cg-cards">${RD_SER.map(x => `<div class="cg-card"><span>${x}</span><b>${n(x)}</b><small>do integral, de ${RD.alunos.filter(a => a.at && a.s === x).length} alunos</small></div>`).join('')}</div>
    <div class="cg-tools">${rdSeg('rdSer', RD_SER.map(x => [x, rdCurta(x)]), s)}</div>
    <div class="cg-scroll"><table class="cg-tab"><thead><tr><th>Aluno</th><th>Integral</th></tr></thead><tbody>${L.map(a => `<tr><td class="b">${esc(a.n)}</td><td><label class="at-ck"><input type="checkbox" data-int="${a.id}"${a.int ? ' checked' : ''}${ed ? '' : ' disabled'}> ${a.int ? 'sim' : 'não'}</label></td></tr>`).join('')}</tbody></table></div>`;
  rdFiltroST(w);
  w.querySelectorAll('[data-int]').forEach(x => x.onchange = async () => { const a = RD.alunos.find(y => y.id === x.dataset.int), y = scrollY; a.int = x.checked; rdMsg('Salvando…'); try { await rpc('red_aluno_config', {p: [{a: a.id, int: x.checked}]}); rdMsg('Tudo salvo ✓'); } catch (e) { a.int = !a.int; rdMsg('Não salvou: ' + e.message, true); } render(); scrollTo(0, y); });
}
/* ---------- salvamento automático ---------- */
let RD_TM = null;
function rdMsg(t, erro) { rdState.msg = t; const e = document.querySelector('#rdSv'); if (e) { e.textContent = t; e.classList.toggle('err', !!erro); } }
function rdFila1(x) { rdState.pend[x.t + '|' + x.a + '|' + x.ref] = x; rdMsg('Salvando…'); clearTimeout(RD_TM); RD_TM = setTimeout(rdSalvarJa, 900); }
async function rdSalvarJa() {
  clearTimeout(RD_TM); const L = Object.values(rdState.pend); if (!L.length) return;
  rdState.pend = {};
  try { await rpc('red_salvar', {p: L}); rdMsg(Object.keys(rdState.pend).length ? 'Salvando…' : 'Tudo salvo ✓'); }
  catch (e) { L.forEach(x => { const k = x.t + '|' + x.a + '|' + x.ref; if (!rdState.pend[k]) rdState.pend[k] = x; }); rdMsg('Não salvou: ' + e.message + '. Confira a internet e toque em Atualizar.', true); }
}
window.addEventListener('beforeunload', e => { if (Object.keys(rdState.pend).length) { e.preventDefault(); e.returnValue = ''; } });
/* aplica no mapa local e põe na fila */
function rdGravar(t, a, ref, v) {
  const M = RD.M, mp = {texto: M.T, pres: M.P, ae2: M.S}[t], x = {t, a, ref: String(ref)};
  mp[a] = mp[a] || {};
  if (v === null) { delete mp[a][ref]; x.limpar = true; }
  else if (t === 'pres') { mp[a][ref] = v; x.v = v; }
  else { mp[a][ref] = {c: v.c, q: v.q}; x.fez = !!v.c; if (v.c) x.c = v.c; if (v.q) x.cor = v.q; }
  rdFila1(x);
}
/* campo de competência: aceita 0 a 200 de 40 em 40, ou o atalho de 0 a 5 */
function rdNota(s) { s = String(s).trim(); if (!/^\d{1,3}$/.test(s)) return null; let n = +s; if (s.length === 1 && n <= 5) n *= 40; return n % 40 === 0 && n <= 200 ? n : null; }
function rdLinhaC(id, ref, tipo, l, edita) {
  const c = l && l.c;
  return `<td class="rd-cs" data-a="${id}" data-ref="${ref}" data-t="${tipo}">${[0, 1, 2, 3, 4].map(i => `<input class="rd-c" inputmode="numeric" maxlength="3" aria-label="Competência ${i + 1}" placeholder="C${i + 1}" value="${c ? c[i] : ''}"${edita ? '' : ' disabled'}>`).join('')}<b class="rd-tot">${c ? rdSoma(c) : l ? '0' : ''}</b><button class="rd-nf${l && !c ? ' on' : ''}" data-nf${edita ? '' : ' disabled'}>Não fez</button></td>`;
}
function rdLigaC(w, cor) {
  w.querySelectorAll('.rd-cs').forEach(td => {
    const I = [...td.querySelectorAll('.rd-c')], nf = td.querySelector('[data-nf]'), tot = td.querySelector('.rd-tot'), {a, ref, t} = td.dataset;
    const q = () => cor ? cor(a) : '';
    I.forEach((inp, i) => {
      inp.onfocus = () => inp.select();
      inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); const T = [...w.querySelectorAll('.rd-c')], n = T[T.indexOf(inp) + 1]; if (n) n.focus(); else inp.blur(); } };
      inp.onchange = () => {
        const s = inp.value.trim(), n = rdNota(s); inp.classList.toggle('ruim', s !== '' && n == null);
        if (n != null) inp.value = n;
        const v = I.map(x => rdNota(x.value));
        if (I.every(x => x.value.trim() === '')) { tot.textContent = ''; nf.classList.remove('on'); rdGravar(t, a, ref, null); return; }
        if (v.every(x => x != null)) { tot.textContent = rdSoma(v); nf.classList.remove('on'); rdGravar(t, a, ref, {c: v, q: q()}); } else tot.textContent = '…';
      };
    });
    nf.onclick = () => { const on = !nf.classList.contains('on'); nf.classList.toggle('on', on); I.forEach(x => { x.value = ''; x.classList.remove('ruim'); }); tot.textContent = on ? '0' : ''; rdGravar(t, a, ref, on ? {c: null, q: q()} : null); };
  });
}
function rdLancar(w) {
  const E = rdEncontros(), hoje = rdHoje();
  if (!rdState.enc) { const pas = E.filter(x => x.data <= hoje && x.tipo === 'lab'); rdState.enc = (pas.length ? pas[pas.length - 1] : E.find(x => x.tipo === 'lab')).k; }
  const enc = E.find(x => x.k === rdState.enc), ed = RD.eu.edita;
  const nome = x => 'Laboratório ' + rdDow(x.data) + ' ' + rdBr(x.data) + ' · ' + x.series.map(rdCurta).join(', ');
  const fila = rdFila(enc), cors = [...new Set(fila.map(x => x.cor).filter(Boolean))];
  if (rdState.cor && !cors.includes(rdState.cor)) rdState.cor = '';
  /* textos do encontro, por série */
  const txDe = s => { const r = []; RD_CAL.series[s].forEach(o => o.textos.forEach(x => { if (x.lab === enc.data) r.push(x.data); })); return r; };
  const nTx = Math.max(...enc.series.map(s => txDe(s).length)), i = E.indexOf(enc);
  if (rdState.txt === '' || +rdState.txt >= nTx) rdState.txt = Math.max(0, nTx - 1);
  const L = fila.filter(x => !rdState.cor || x.cor === rdState.cor);
  const falta = L.filter(x => { const d = txDe(x.a.s)[rdState.txt]; return (d && !(RD.M.T[x.a.id] || {})[d] && !rdAbona(RD.M.A[x.a.id], d)) || (enc.tipo === 'lab' && !(enc.data in (RD.M.P[x.a.id] || {})) && !rdAbona(RD.M.A[x.a.id], enc.data)); }).length;
  let h = `<div class="cg-tools"><button class="cg-btn" id="rdAnt"${i ? '' : ' disabled'} aria-label="Encontro anterior">‹</button><select id="rdEnc">${E.map(x => `<option value="${x.k}"${x === enc ? ' selected' : ''}>${esc(nome(x))}</option>`).join('')}</select><button class="cg-btn" id="rdProx"${i < E.length - 1 ? '' : ' disabled'} aria-label="Próximo encontro">›</button>
    ${cors.length ? `<select id="rdCor"><option value="">Todos os corretores</option>${cors.map(c => `<option${c === rdState.cor ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select>` : ''}
    ${nTx > 1 ? rdSeg('rdTx', Array.from({length: nTx}, (_, k) => [k, k + 1 + 'º texto da pasta']), rdState.txt) : ''}</div>`;
  h += `<p class="cg-nota rd-dica">${nTx ? 'Digite de 0 a 200, ou só o degrau: 3 vira 120, 4 vira 160. Enter passa para o próximo campo. Tudo é salvo sozinho.' : 'Não há texto novo para este dia: marque só a presença.'} ${ed ? `<b>${falta ? falta + ' aluno(s) com algo a lançar.' : 'Lançamento completo.'}</b>` : 'Você só visualiza.'}</p>`;
  if (!RD.alunos.some(a => a.g)) h += `<div class="notice">Os alunos ainda não estão divididos nos grupos do rodízio. Em <b>Alunos e grupos</b>, um botão faz a divisão, e a lista passa a sair por corretor.</div>`;
  h += `<div class="cg-scroll"><table class="cg-tab rd-tab"><thead><tr><th>${cors.length ? 'Hora' : ''}</th><th>Aluno</th><th>Turma</th>${nTx ? '<th>Texto: C1 a C5, total</th>' : ''}${enc.tipo === 'lab' ? '<th>Laboratório</th>' : ''}</tr></thead><tbody>`;
  let ult = null;
  L.forEach(x => {
    if (x.cor && x.cor !== ult && !rdState.cor) { h += `<tr class="rd-sep"><td colspan="5">${esc(x.cor)} · grupo ${x.gr}</td></tr>`; } ult = x.cor;
    const id = x.a.id, d = txDe(x.a.s)[rdState.txt], p = (RD.M.P[id] || {})[enc.data], ab = RD.M.A[id];
    h += `<tr><td>${x.h.replace(':', 'h')}</td><td class="b">${esc(x.a.n)}${d && rdAbona(ab, d) ? ' <span class="badge ok">texto abonado</span>' : ''}${enc.tipo === 'lab' && rdAbona(ab, enc.data) ? ' <span class="badge ok">falta abonada</span>' : ''}</td><td>${rdCurta(x.a.s)}${d && nTx ? `<br><small>texto ${rdBr(d)}</small>` : ''}</td>${nTx ? (d ? rdLinhaC(id, d, 'texto', (RD.M.T[id] || {})[d], ed) : '<td class="muted">sem texto novo</td>') : ''}${enc.tipo === 'lab' ? `<td class="rd-pr" data-a="${id}"><button data-p="1" class="${p === true ? 'on' : ''}"${ed ? '' : ' disabled'}>Presente</button><button data-p="0" class="f${p === false ? ' on' : ''}"${ed ? '' : ' disabled'}>Faltou</button></td>` : ''}</tr>`;
  });
  w.innerHTML = h + '</tbody></table></div>';
  const go = k => { rdSalvarJa(); rdState.enc = k; rdState.txt = ''; render(); };
  w.querySelector('#rdEnc').onchange = e => go(e.target.value);
  w.querySelector('#rdAnt').onclick = () => go(E[i - 1].k); w.querySelector('#rdProx').onclick = () => go(E[i + 1].k);
  const c = w.querySelector('#rdCor'); if (c) c.onchange = e => { rdSalvarJa(); rdState.cor = e.target.value; render(); };
  rdOn(w, 'rdTx', v => { rdSalvarJa(); rdState.txt = +v; render(); });
  const corDe = Object.fromEntries(fila.map(x => [x.a.id, x.cor])); rdLigaC(w, a => corDe[a] || '');
  w.querySelectorAll('.rd-pr button').forEach(b => b.onclick = () => { const td = b.parentNode, v = b.dataset.p === '1', on = b.classList.contains('on'); td.querySelectorAll('button').forEach(z => z.classList.remove('on')); if (!on) b.classList.add('on'); rdGravar('pres', td.dataset.a, enc.data, on ? null : v); });
}
const RD_ST = {ok: ['ok', ''], zero: ['bad', ''], abonado: ['neutral', 'abonado'], pend: ['warn', 'a lançar'], fut: ['', ''], antes: ['', 'antes da entrada']};
function rdDetalhe(serie, tri, id, M, entrada, hoje) {
  const r = rdCalc(serie, tri, id, M, entrada, hoje), o = RD_CAL.series[serie][tri - 1];
  const chip = (d, st, v) => `<span class="rd-chip st-${st}">${rdBr(d)}<b>${v}</b></span>`;
  return `<div class="rd-det"><h4>Textos (AE1): ${r.nT} de ${o.textos.length} na conta</h4><div>${r.tx.map(x => chip(x.data, x.st, x.st === 'ok' ? x.nota : x.st === 'zero' ? '0' : x.st === 'fut' ? '·' : RD_ST[x.st][1])).join('')}</div>
    <h4>Laboratórios (AQ): ${r.pres} presença(s) em ${r.nL} na conta, de ${o.labs.length}</h4><div>${r.lb.map(x => chip(x.data, x.st, x.st === 'ok' ? '✓' : x.st === 'zero' ? 'faltou' : x.st === 'fut' ? '·' : RD_ST[x.st][1])).join('')}</div>
    ${r.tx.some(x => x.c) ? `<h4>Média por competência</h4><div>${[0, 1, 2, 3, 4].map(k => { const v = r.tx.filter(x => x.c).map(x => x.c[k]); return `<span class="rd-chip">C${k + 1}<b>${Math.round(v.reduce((a, b) => a + b, 0) / v.length)}</b></span>`; }).join('')}</div>` : ''}</div>`;
}
function rdFiltroST(w) {
  rdOn(w, 'rdSer', v => { rdState.serie = v; rdState.tri = 0; rdState.al = null; render(); }); rdOn(w, 'rdTri', v => { rdState.tri = +v; rdState.al = null; render(); });
}
function rdNotas(w) {
  const hoje = rdHoje(), s = rdState.serie, tri = rdState.tri || rdTriAtual(s, hoje), o = RD_CAL.series[s][tri - 1], ed = RD.eu.edita;
  const L = RD.alunos.filter(a => a.s === s && a.at).map(a => ({a, r: rdCalc(s, tri, a.id, RD.M, a.ent, hoje)}));
  const med = k => { const v = L.map(x => x.r[k]).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const card = (t, v, x) => `<div class="cg-card"><span>${t}</span><b>${v}</b><small>${x}</small></div>`;
  const cel = v => `<td class="n${v != null && v < 7 ? ' bad' : ''}">${rdF(v)}</td>`;
  w.innerHTML = `<div class="cg-tools">${rdSeg('rdSer', RD_SER.map(x => [x, rdCurta(x)]), s)}${rdSeg('rdTri', [1, 2, 3].map(t => [t, t + 'º tri']), tri)}<button class="cg-btn" id="rdCsv">Baixar planilha (CSV)</button></div>
    <div class="cg-cards">${card('AE1 da turma', rdF(med('ae1')), `${o.textos.length} textos até ${rdBr(o.textos[o.textos.length - 1].data)}`)}${card('AQ da turma', rdF(med('aq')), `${o.labs.length} laboratórios; cada um vale ${rdF(10 / o.labs.length, 2)}`)}${card('AE2 da turma', rdF(med('ae2')), 'simulado de ' + rdBr(o.ae2[0]))}${card('Fechamento da AQ', rdBr(o.fecha), 'lançar tudo até ' + rdBr(o.nota_ate))}</div>
    <p class="cg-nota">Notas parciais: só entra o que já foi lançado. O que está abonado sai da conta. Toque no aluno para ver cada data e lançar a AE2.</p>
    <div class="cg-scroll"><table class="cg-tab"><thead><tr><th>Aluno</th><th class="n">AE1</th><th class="n">AQ</th><th class="n">AE2</th><th class="n">Média</th><th class="n">Textos na conta</th><th class="n">Presenças</th><th>A lançar</th></tr></thead><tbody>${L.map(({a, r}) => `<tr class="rd-al" data-a="${a.id}" tabindex="0"><td class="b">${rdState.al === a.id ? '▾' : '▸'} ${esc(a.n)}</td>${cel(r.ae1)}${cel(r.aq)}${cel(r.ae2)}${cel(r.media)}<td class="n">${r.nT}/${o.textos.length}</td><td class="n">${r.pres}/${r.nL}</td><td>${r.pendT || r.pendL ? `<span class="badge warn">${r.pendT + r.pendL}</span>` : ''}</td></tr>${rdState.al === a.id ? `<tr class="rd-exp"><td colspan="8">${rdDetalhe(s, tri, a.id, RD.M, a.ent, hoje)}<h4>AE2: texto do simulado</h4><table><tr>${rdLinhaC(a.id, tri, 'ae2', (RD.M.S[a.id] || {})[tri], ed)}</tr></table></td></tr>` : ''}`).join('')}</tbody></table></div>`;
  rdFiltroST(w); rdLigaC(w);
  w.querySelectorAll('.rd-al').forEach(tr => { tr.onclick = async () => { await rdSalvarJa(); rdState.al = rdState.al === tr.dataset.a ? null : tr.dataset.a; const y = scrollY; render(); scrollTo(0, y); }; tr.onkeydown = e => { if (e.key === 'Enter') tr.onclick(); }; });
  w.querySelector('#rdCsv').onclick = () => rdCsv(`Redacao_${s}_${tri}tri_2027.csv`, [['Aluno', 'Turma', 'AE1', 'AQ', 'AE2', 'Média', 'Textos na conta', 'Presenças', 'Laboratórios na conta']].concat(L.map(({a, r}) => [a.n, s, rdF(r.ae1), rdF(r.aq), rdF(r.ae2), rdF(r.media), r.nT, r.pres, r.nL])));
}
function rdCsv(nome, R) {
  const t = '\ufeff' + R.map(l => l.map(c => { c = String(c == null ? '' : c); return /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(';')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], {type: 'text/csv;charset=utf-8'})); a.download = nome.replace(/[ªº]/g, 'a').replace(/ /g, '_'); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function rdResumo(w) {
  const hoje = rdHoje(), sem = rdAdd(hoje, -7);
  const B = RD_SER.map(s => {
    const tri = rdTriAtual(s, hoje), o = RD_CAL.series[s][tri - 1], A = RD.alunos.filter(a => a.at && a.s === s).map(a => ({a, r: rdCalc(s, tri, a.id, RD.M, a.ent, hoje)}));
    const t7 = A.flatMap(x => x.r.tx.filter(y => y.lab ? y.lab > sem && y.lab <= hoje : y.data > sem && y.data <= hoje)), l7 = A.flatMap(x => x.r.lb.filter(y => y.data > sem && y.data <= hoje));
    const ok = t7.filter(x => x.st === 'ok'), cl = l7.filter(x => x.st === 'ok' || x.st === 'zero');
    const alerta = A.map(({a, r}) => { const z = r.tx.filter(x => ['ok', 'zero'].includes(x.st)).slice(-2), f = r.lb.filter(x => ['ok', 'zero'].includes(x.st)).slice(-2), u = r.tx.filter(x => x.c).slice(-1)[0], m = [];
      if (z.length === 2 && z.every(x => x.st === 'zero')) m.push('2 textos seguidos sem fazer'); if (f.length === 2 && f.every(x => x.st === 'zero')) m.push('2 faltas seguidas'); if (u && u.c.filter(x => x <= 80).length >= 2) m.push('duas ou mais competências em 80 ou menos'); return {a, m}; }).filter(x => x.m.length);
    return {s, n: A.length, ok, media: ok.length ? ok.reduce((x, y) => x + y.nota, 0) / ok.length : null, nf: t7.filter(x => x.st === 'zero').length, pres: cl.length ? cl.filter(x => x.st === 'ok').length / cl.length : null, falt: cl.filter(x => x.st === 'zero').length, comp: ok.length ? [0, 1, 2, 3, 4].map(k => ok.reduce((x, y) => x + y.c[k], 0) / ok.length) : null, alerta, pend: t7.concat(l7).filter(x => x.st === 'pend').length};
  });
  const txt = 'Laboratório de Redação, resumo de ' + rdBr(rdAdd(sem, 1)) + ' a ' + rdBr(hoje) + '\n\n' + B.map(b => `${b.s}: ${b.ok.length} textos corrigidos, média ${b.media == null ? '—' : Math.round(b.media)}; ${b.nf} não feitos; presença ${b.pres == null ? '—' : Math.round(b.pres * 100) + '%'} (${b.falt} faltas).` + (b.comp ? ` Competência mais baixa: C${b.comp.indexOf(Math.min(...b.comp)) + 1} (${Math.round(Math.min(...b.comp))}).` : '') + (b.alerta.length ? '\nEm alerta:\n' + b.alerta.map(x => '- ' + x.a.n + ': ' + x.m.join('; ')).join('\n') : '')).join('\n\n');
  w.innerHTML = `<div class="cg-tools"><button class="cg-btn rd-pri" id="rdCop">Copiar resumo para Emilly</button><span class="cg-ver">últimos 7 dias</span></div><div class="rd-res">${B.map(b => `<article class="panel"><h3>${b.s} <small class="muted">${b.n} alunos</small></h3><div class="cg-cards"><div class="cg-card"><span>Média dos textos</span><b>${b.media == null ? '—' : Math.round(b.media)}</b><small>${b.ok.length} corrigidos, ${b.nf} não feitos</small></div><div class="cg-card"><span>Presença</span><b>${b.pres == null ? '—' : Math.round(b.pres * 100) + '%'}</b><small>${b.falt} falta(s) sem abono</small></div></div>
    ${b.comp ? `<div class="rd-comp">${b.comp.map((v, k) => `<div><span>C${k + 1}</span><i><u style="width:${v / 2}%"></u></i><b>${Math.round(v)}</b></div>`).join('')}</div>` : ''}${b.pend ? `<p><span class="badge warn">${b.pend} lançamento(s) em falta</span></p>` : ''}<h4>Alunos em alerta</h4>${b.alerta.length ? `<ul>${b.alerta.map(x => `<li><b>${esc(x.a.n)}</b>: ${x.m.join('; ')}</li>`).join('')}</ul>` : '<p class="muted">Nenhum.</p>'}</article>`).join('')}</div>`;
  w.querySelector('#rdCop').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(txt); b.textContent = 'Copiado ✓'; } catch (_) { prompt('Copie o resumo:', txt); } setTimeout(() => { b.textContent = 'Copiar resumo para Emilly'; }, 2500); };
}
function rdGruposTela(w) {
  const s = rdState.serie, G = rdGrupos(s === '3ª série' ? 'S' : 'Q'), L = RD.alunos.filter(a => a.s === s && a.at), ed = RD.eu.edita;
  const tot = g => (s === '3ª série' ? L : RD.alunos.filter(a => a.at && a.s !== '3ª série')).filter(a => a.g === g).length;
  w.innerHTML = `<div class="cg-tools">${rdSeg('rdSer', RD_SER.map(x => [x, rdCurta(x)]), s)}${ed ? `<button class="cg-btn rd-pri" id="rdDiv">Dividir quem está sem grupo</button>` : ''}</div>
    <p class="cg-nota">Cada grupo muda de corretor toda semana. ${s === '3ª série' ? 'Na 3ª são 2 grupos.' : 'Na quarta são 5 grupos, somando 9º, 1ª e 2ª.'} Total por grupo: ${G.split('').map(g => `<b>${g}</b> ${tot(g)}`).join(' · ')} (limite de 25). Use a data de entrada só para quem chegou depois do início das aulas: o que veio antes não conta na nota.</p>
    <div class="cg-scroll"><table class="cg-tab"><thead><tr><th>Aluno</th><th>Grupo</th><th>Entrou em</th></tr></thead><tbody>${L.map(a => `<tr><td class="b">${esc(a.n)}</td><td><select data-g="${a.id}"${ed ? '' : ' disabled'}><option value="">sem grupo</option>${G.split('').map(g => `<option${a.g === g ? ' selected' : ''}>${g}</option>`).join('')}</select></td><td><input type="date" data-e="${a.id}" value="${a.ent || ''}"${ed ? '' : ' disabled'}></td></tr>`).join('')}</tbody></table></div>`;
  rdFiltroST(w);
  const env = async p => { rdMsg('Salvando…'); try { await rpc('red_aluno_config', {p}); rdMsg('Tudo salvo ✓'); } catch (e) { rdMsg('Não salvou: ' + e.message, true); await rdCarregar(true); } render(); };
  w.querySelectorAll('[data-g]').forEach(x => x.onchange = () => { RD.alunos.find(a => a.id === x.dataset.g).g = x.value || null; env([{a: x.dataset.g, g: x.value}]); });
  w.querySelectorAll('[data-e]').forEach(x => x.onchange = () => { RD.alunos.find(a => a.id === x.dataset.e).ent = x.value || null; env([{a: x.dataset.e, ent: x.value}]); });
  const d = w.querySelector('#rdDiv'); if (d) d.onclick = () => {
    /* equilibra dentro de cada série e no total da quarta */
    const p = [], q = s === '3ª série' ? ['3ª série'] : ['9º ano', '1ª série', '2ª série'];
    q.forEach(sr => { const S = RD.alunos.filter(a => a.at && a.s === sr); S.filter(a => !a.g).forEach(a => {
      const n = g => [S.filter(x => x.g === g).length, RD.alunos.filter(x => x.at && q.includes(x.s) && x.g === g).length];
      a.g = G.split('').sort((x, y) => n(x)[0] - n(y)[0] || n(x)[1] - n(y)[1] || x.localeCompare(y))[0]; p.push({a: a.id, g: a.g}); }); });
    if (p.length) env(p); else rdMsg('Todos já têm grupo.');
  };
}
function rdCalTela(w) {
  w.innerHTML = RD_SER.filter(s => s !== '2ª série').map(s => `<h3 class="cg-h3">${s === '1ª série' ? '1ª e 2ª séries' : s}</h3><div class="cg-scroll"><table class="cg-tab"><thead><tr><th>Trimestre</th><th>Textos (AE1)</th><th>Laboratórios (AQ)</th><th>AE2</th><th>Fechamento</th></tr></thead><tbody>${RD_CAL.series[s].map(o => `<tr><td class="b">${o.tri}º</td><td><b>${o.textos.length} textos</b><br>${o.textos.map(x => rdBr(x.data) + (x.depois ? '*' : '')).join(', ')}</td><td><b>${o.labs.length} dias, ${rdF(10 / o.labs.length, 2)} ponto cada</b><br>${o.labs.map(rdBr).join(', ')}</td><td>${rdBr(o.ae2[0])}</td><td>AQ em ${rdBr(o.fecha)}<br>lançar até ${rdBr(o.nota_ate)}</td></tr>`).join('')}</tbody></table></div>`).join('') + '<p class="cg-nota">* Texto corrigido pelos professores do laboratório no próximo dia de correção, já depois do fechamento da AQ. A nota vale para o trimestre em que ele foi escrito.</p>';
}

/* ===================================================================== ATESTADOS */
const atState = {aba: 'fila', f: {aluno: '', de: '', ate: '', entregue: '', obs: '', pdf: null}, rep: {aluno: '', data: '', sel: {}}, q: '', st: 'Todos', msg: '', err: ''};
const AT_ST = {registrado: ['warn', 'Registrado'], encaminhado: ['neutral', 'Com a supervisão'], aplicado: ['ok', 'Aplicado']};
async function atCarregar(force) {
  if (AT && !force) return;
  if (!AT_P) AT_P = Promise.all([rdCal(), rpc('at_dados')]).then(([, r]) => { AT = r; AT_ERR = ''; }).catch(e => { AT_ERR = e.message; }).finally(() => { AT_P = null; });
  return AT_P;
}
async function atAcao(p, ok) { let bom = false; atState.err = ''; try { AT = await rpc('at_acao', {p}); atState.msg = ok || 'Salvo ✓'; if (RD) RD = null; bom = true; } catch (e) { atState.err = e.message; atState.msg = ''; } render(); return bom; }
/* PDF do atestado: sai daqui direto para a pasta restrita do Drive (função de borda atestado-drive); no banco fica só quem enviou e quando */
const AT_MB = 8, atDrive = c => fetch(SB_URL + '/functions/v1/atestado-drive', {method: 'POST', headers: authHeaders(SESSION && SESSION.access_token), body: JSON.stringify(c)});
async function atLerPdf(f) {
  if (f.size > AT_MB * 1048576) throw new Error(`o arquivo tem ${rdF(f.size / 1048576, 1)} MB e o limite é ${AT_MB} MB`);
  const b = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(new Error('não consegui ler o arquivo')); r.readAsDataURL(f); });
  if (!b.startsWith('JVBERi')) throw new Error('o arquivo precisa ser um PDF'); return b;
}
async function atEnviarPdf(id, f) {
  const t = AT.atestados.find(x => x.id === id); if (!t || atState.envia) return; atState.envia = id; atState.err = ''; atState.msg = 'Enviando o PDF ao Drive…'; render();
  try { const pdf = await atLerPdf(f), r = await atDrive({id, pdf}), j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(j.erro || 'sem resposta do Drive'); await atCarregar(true); atState.msg = 'PDF guardado no Drive ✓'; }
  catch (e) { atState.msg = ''; atState.err = 'O PDF não foi enviado: ' + e.message + '.'; }
  atState.envia = null; render();
}
async function atAbrirPdf(id) {
  const j = window.open('', '_blank'); if (j) j.document.body.textContent = 'Abrindo o atestado…'; atState.err = '';
  try { const r = await atDrive({id, abrir: true}); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).erro || 'sem resposta do Drive'); const u = URL.createObjectURL(await r.blob()); if (j) j.location.replace(u); else { const a = el('a', {href: u, download: 'atestado.pdf'}); a.click(); } setTimeout(() => URL.revokeObjectURL(u), 6e4); }
  catch (e) { if (j) j.close(); atState.msg = ''; atState.err = 'Não consegui abrir o PDF: ' + e.message + '.'; render(); }
}
/* provas perdidas no período: AE1 por disciplina; simulado (AE2 e Evolucional) por dia */
function atProvas(al, de, ate) {
  const I = avBuild().filter(o => o.unidade === al.u && o.turma === al.s), out = [];
  const rep = (tri, tipos, disc) => { const r = I.filter(o => o.tri === tri && tipos.includes(o.tipo) && (!disc || o.disc === disc)).map(o => o.D).sort(); return r[0] || null; };
  I.filter(o => ['AE1', 'REC', 'FIN'].includes(o.tipo) && o.D >= de && o.D <= ate).forEach(o => out.push({prova: o.id, tipo: AV_TIPO_N[o.tipo], disc: o.disc, data: o.D, rep: o.tipo === 'AE1' ? rep(o.tri, ['REP1'], o.disc) : null}));
  [1, 2, 3].forEach(tri => { const D = [...new Set(I.filter(o => o.tri === tri && o.tipo === 'AE2').map(o => o.D))].sort(); D.forEach((d, i) => { if (d >= de && d <= ate) out.push({prova: `2027|${tri}|AE2|${al.u}|${al.s}|dia${i + 1}`, tipo: 'AE2 (simulado)', disc: `${i + 1}º dia, ${i ? 'Natureza e Matemática' : 'Linguagens, Humanas e Redação'}`, data: d, rep: rep(tri, ['REP2', 'REPU'])}); }); });
  I.filter(o => o.tipo === 'EVO').forEach(o => [o.D1, o.D].forEach((d, i) => { if (d >= de && d <= ate) out.push({prova: o.id + '|dia' + (i + 1), tipo: 'AE1 (Evolucional)', disc: `${i + 1}º dia`, data: d, rep: rep(o.tri, ['REPU'])}); }));
  return out.sort((a, b) => a.data.localeCompare(b.data) || a.disc.localeCompare(b.disc, 'pt'));
}
function atEfeitos(t, al) {
  const S = al.u === 'Bessa' && RD_CAL.series[al.s], ok = d => t.excecao || t.entregue <= rdPrazo(d), dentro = d => d >= t.de && d <= t.ate, r = {tx: [], lb: [], as: [], pv: [], dias: 0};
  if (S) S.forEach(o => { o.textos.filter(x => dentro(x.data)).forEach(x => r.tx.push([x.data, ok(x.data)])); o.labs.filter(dentro).forEach(d => r.lb.push([d, ok(d)])); });
  for (let d = t.de; d <= t.ate; d = rdAdd(d, 1)) { if (avUtil(d)) r.dias++; if (al.dia && new Date(d + 'T12:00:00Z').getUTCDay() === al.dia && avUtil(d)) r.as.push(d); }
  r.pv = atProvas(al, t.de, t.ate); return r;
}
const atApto = r => r.isento || r.pago;
const atFase = r => r.isento ? ['ok', 'Apto, com atestado'] : r.pago ? ['ok', 'Apto, pago'] : r.boleto ? ['warn', 'Boleto gerado'] : ['neutral', 'Na Tesouraria'];
function tabAtestados(root) {
  if (!AT) { root.appendChild(el('div', {class: 'notice'}, AT_ERR ? 'Não foi possível carregar os atestados: ' + esc(AT_ERR) : 'Carregando os atestados…')); if (!AT_ERR) atCarregar().then(() => state.tab === 'atestados' && render()); return; }
  const w = el('div', {class: 'cg rd at'}), n = s => AT.atestados.filter(t => t.status === s).length, abertas = AT.repos.filter(r => r.situacao === 'pendente');
  const card = (t, v, x) => `<div class="cg-card"><span>${t}</span><b>${v}</b><small>${x}</small></div>`, tes = AT.eu.so_tes, pg = abertas.filter(r => !r.isento), ap = abertas.filter(atApto).length;
  if (tes && atState.aba !== 'como') atState.aba = 'tes';
  w.innerHTML = `<div class="cg-tools">${rdSeg('atAba', (tes ? [] : [['fila', 'Atestados'], ['rep', 'Reposição de provas']]).concat(AT.eu.tesouraria ? [['tes', 'Tesouraria']] : [], [['como', 'Como funciona']]), atState.aba)}<button class="cg-btn" id="atRec">Atualizar</button><span class="rd-sv${atState.err ? ' err' : ''}">${esc(atState.err || atState.msg)}</span></div>
    <div class="cg-cards">${tes ? card('Gerar boleto', pg.filter(r => !r.boleto && !r.pago).length, 'prova(s) informada(s)') + card('Aguardando pagamento', pg.filter(r => r.boleto && !r.pago).length, 'com boleto gerado') + card('Aptos', pg.filter(r => r.pago).length, 'pagamento confirmado') : card('A encaminhar', n('registrado'), 'com a coordenação') + card('A aplicar', n('encaminhado'), 'com a supervisão') + card('Aptos para repor', ap, `de ${abertas.length} prova(s) pendente(s)`)}${card('A receber', 'R$ ' + rdF(pg.filter(r => !r.pago).reduce((t, r) => t + +r.valor, 0), 2), 'R$ 50,00 por prova sem atestado')}</div><div id="atC"></div>`;
  root.appendChild(w); rdOn(w, 'atAba', v => { atState.aba = v; atState.msg = atState.err = ''; render(); });
  w.querySelector('#atRec').onclick = async () => { await atCarregar(true); render(); };
  ({fila: atFila, rep: atRep, tes: atTes, como: atComo})[atState.aba](w.querySelector('#atC'));
}
const atOpc = v => `<option value="">Escolha o aluno</option>` + [...new Set(AT.alunos.map(a => a.u + '|' + a.s))].sort((a, b) => a.split('|')[0].localeCompare(b.split('|')[0]) || SERIES.indexOf(a.split('|')[1]) - SERIES.indexOf(b.split('|')[1])).map(k => { const [u, s] = k.split('|'); return `<optgroup label="${s} · ${u}">${AT.alunos.filter(a => a.u === u && a.s === s).map(a => `<option value="${a.id}"${a.id === v ? ' selected' : ''}>${esc(a.n)}</option>`).join('')}</optgroup>`; }).join('');
function atHtmlEf(t, al) {
  const e = atEfeitos(t, al), f = (L, n, fora) => L.length ? `<li><b>${n}:</b> ${L.map(([d, k]) => rdBr(d) + (k ? '' : ` <span class="badge bad">fora de 48h, prazo ${rdBr(rdPrazo(d))}</span>`)).join(', ')}</li>` : '';
  return `<ul class="at-ef">${f(e.tx, 'Texto (AE1)')}${f(e.lb, 'Laboratório (AQ)')}${e.as.length ? `<li><b>Assessoria:</b> ${e.as.map(rdBr).join(', ')}${al.ass ? ', com ' + esc(al.ass) : ''}: falta abonada, remarcar</li>` : ''}${e.pv.length ? `<li><b>Provas a repor, sem custo:</b> ${e.pv.map(p => `${esc(p.disc)} (${p.tipo}, ${rdBr(p.data)}${p.rep ? '; reposição ' + rdBr(p.rep) : ''})`).join('; ')}</li>` : ''}<li><b>Presença:</b> ${e.dias} dia(s) letivo(s) a justificar na Active</li></ul>`;
}
function atFila(w) {
  const f = atState.f, eu = AT.eu, hoje = rdHoje(), al = AT.alunos.find(a => a.id === f.aluno), completo = al && f.de && f.ate && f.ate >= f.de && f.entregue;
  const L = AT.atestados.filter(t => (atState.st === 'Todos' || t.status === atState.st) && (!atState.q || normName(t.n).includes(normName(atState.q))));
  const enc = AT.atestados.filter(t => t.status === 'registrado');
  w.innerHTML = `${eu.registra ? `<details class="panel at-novo"${f.aluno || !AT.atestados.length ? ' open' : ''}><summary>Registrar atestado</summary><div class="at-form">
      <label class="g2">Aluno<select id="atAl">${atOpc(f.aluno)}</select></label><label>Faltou de<input type="date" id="atDe" value="${f.de}"></label><label>até<input type="date" id="atAte" value="${f.ate}"></label><label>Entregue em<input type="date" id="atEnt" max="${hoje}" value="${f.entregue || hoje}"></label><label class="g2">Observação, sem o motivo médico<input type="text" id="atObs" maxlength="200" value="${esc(f.obs)}" placeholder="Ex.: entregue pela mãe"></label>${eu.anexa && AT.drive ? (f.pdf ? `<div class="at-arq g2"><span>${esc(f.pdf.name)}</span><button class="cg-btn" id="atPdfX">Tirar</button></div>` : '<label class="g2">Atestado em PDF, até 8 MB<input type="file" id="atPdf" accept="application/pdf,.pdf"></label>') : ''}<button class="cg-btn rd-pri" id="atReg">${f.pdf ? 'Registrar e enviar o PDF' : 'Registrar'}</button></div>
      ${eu.anexa && !AT.drive ? `<p class="cg-nota">O envio do PDF começa quando o Google Drive for ligado ao Painel${eu.excecao ? ': app Assessoria, aba Google Drive' : ' por Arthur'}. Até lá, registre o atestado e anexe depois.</p>` : ''}
      ${completo ? `<h4>O que este atestado resolve</h4>${atHtmlEf({de: f.de, ate: f.ate, entregue: f.entregue || hoje}, al)}` : '<p class="cg-nota">Escolha o aluno e as datas para ver o que o atestado abona.</p>'}</details>` : ''}
    <div class="cg-tools"><input type="search" id="atQ" placeholder="Buscar aluno" value="${esc(atState.q)}">${rdSeg('atSt', [['Todos', 'Todos'], ['registrado', 'A encaminhar'], ['encaminhado', 'A aplicar'], ['aplicado', 'Aplicados']], atState.st)}${eu.encaminha && enc.length ? `<button class="cg-btn rd-pri" id="atEnc">Encaminhar ${enc.length} à supervisão</button>` : ''}</div>
    <div class="at-lista">${L.map(t => { const a = AT.alunos.find(x => x.id === t.aluno) || {u: t.u, s: t.s}, [c, n] = AT_ST[t.status], nm = l => esc(String(AT.nomes[l] || l || '').split(' ')[0]);
      return `<article class="panel" data-id="${t.id}"><div class="at-top"><div><b>${esc(t.n)}</b><span>${t.s} · ${t.u} · faltou ${t.de === t.ate ? 'em ' + rdBr(t.de) : 'de ' + rdBr(t.de) + ' a ' + rdBr(t.ate)} · entregue em ${rdBr(t.entregue)}</span></div><span class="badge ${c}">${n}</span></div>${t.obs ? `<p>${esc(t.obs)}</p>` : ''}${atHtmlEf(t, a)}
        <div class="at-bt">${t.pdf ? '<button class="cg-btn" data-pdf="abrir">Abrir PDF</button>' : '<span class="badge neutral">sem PDF</span>'}${eu.anexa && AT.drive ? `<button class="cg-btn" data-pdf="anexar"${atState.envia ? ' disabled' : ''}>${atState.envia === t.id ? 'Enviando…' : t.pdf ? 'Trocar PDF' : 'Anexar PDF'}</button>` : ''}${eu.aplica && t.status === 'encaminhado' ? '<button class="cg-btn rd-pri" data-ac="aplicar">Aplicar</button>' : ''}${eu.aplica && t.status === 'aplicado' ? `<label class="at-ck"><input type="checkbox" data-ac="active"${t.active ? ' checked' : ''}> Presença justificada na Active</label><button class="cg-btn" data-ac="desfazer">Desfazer</button>` : ''}${eu.excecao ? `<label class="at-ck"><input type="checkbox" data-ac="excecao"${t.excecao ? ' checked' : ''}> Aceitar fora do prazo</label>` : t.excecao ? '<span class="badge neutral">exceção autorizada</span>' : ''}${t.status !== 'aplicado' && eu.registra ? '<button class="cg-btn" data-ac="cancelar">Excluir</button>' : ''}</div>
        <small class="muted">Registrado por ${nm(t.criado_por)}${t.encaminhado_por ? ', encaminhado por ' + nm(t.encaminhado_por) : ''}${t.aplicado_por ? ', aplicado por ' + nm(t.aplicado_por) : ''}${t.pdf ? ', PDF enviado por ' + nm(t.pdf_por) + ' em ' + new Date(t.pdf_em).toLocaleDateString('pt-BR') : ''}</small></article>`; }).join('') || '<p class="ac-nada">Nenhum atestado aqui.</p>'}</div>`;
  const $w = s => w.querySelector(s);
  if (eu.registra) {
    const up = () => { Object.assign(f, {aluno: $w('#atAl').value, de: $w('#atDe').value, ate: $w('#atAte').value || $w('#atDe').value, entregue: $w('#atEnt').value, obs: $w('#atObs').value}); };
    ['#atAl', '#atDe', '#atAte', '#atEnt'].forEach(s => $w(s).onchange = () => { up(); render(); }); $w('#atObs').onchange = up;
    $w('#atReg').onclick = () => { up(); if (!f.aluno || !f.de || !f.entregue) { atState.err = 'Preencha o aluno, as datas da falta e a data de entrega.'; return render(); } const {pdf, ...d} = f, limpa = () => { atState.f = {aluno: '', de: '', ate: '', entregue: '', obs: '', pdf: null}; };
      (async () => { if (pdf) { try { await atLerPdf(pdf); } catch (e) { atState.msg = ''; atState.err = 'Confira o PDF: ' + e.message + '.'; return render(); } }
        if (!await atAcao({acao: 'registrar', ...d}, 'Atestado registrado ✓')) return; limpa(); render();
        const novo = AT.atestados.find(t => t.aluno === d.aluno && t.criado_por === eu.login && !t.pdf); if (pdf && novo) atEnviarPdf(novo.id, pdf); })(); };
    const ar = $w('#atPdf'); if (ar) ar.onchange = () => { up(); f.pdf = ar.files[0] || null; render(); }; const ax = $w('#atPdfX'); if (ax) ax.onclick = () => { up(); f.pdf = null; render(); };
  }
  const q = $w('#atQ'); q.oninput = () => { atState.q = q.value; const p = q.selectionStart; render(); const n = document.querySelector('#atQ'); n.focus(); n.setSelectionRange(p, p); };
  rdOn(w, 'atSt', v => { atState.st = v; render(); });
  const e = $w('#atEnc'); if (e) e.onclick = () => atAcao({acao: 'encaminhar', ids: enc.map(t => t.id)}, 'Encaminhado à supervisão ✓');
  w.querySelectorAll('[data-pdf]').forEach(b => { const id = +b.closest('article').dataset.id; b.onclick = () => { if (b.dataset.pdf === 'abrir') return atAbrirPdf(id); const i = el('input', {type: 'file', accept: 'application/pdf,.pdf', style: 'display:none'}); document.body.appendChild(i); i.onchange = () => { const a = i.files[0]; i.remove(); if (a) atEnviarPdf(id, a); }; i.oncancel = () => i.remove(); i.click(); }; });
  w.querySelectorAll('[data-ac]').forEach(b => { const id = +b.closest('article').dataset.id, t = AT.atestados.find(x => x.id === id), ac = b.dataset.ac;
    b[b.type === 'checkbox' ? 'onchange' : 'onclick'] = () => { if (ac === 'cancelar' && !confirm('Excluir este atestado?' + (t.pdf ? ' O PDF continua guardado no Drive.' : ''))) return; const p = {acao: ac, id}; if (b.type === 'checkbox') p.v = b.checked; if (ac === 'aplicar') { const a = AT.alunos.find(x => x.id === t.aluno); p.provas = a ? atProvas(a, t.de, t.ate) : []; } atAcao(p, {aplicar: t.u === 'Bessa' && RD_SER.includes(t.s) ? 'Aplicado: as notas de Redação já saem sem essas datas ✓' : 'Aplicado ✓'}[ac]); }; });
}
function atRep(w) {
  const r = atState.rep, eu = AT.eu, al = AT.alunos.find(a => a.id === r.aluno), P = al && r.data ? atProvas(al, r.data, r.data) : [], sel = P.filter(p => r.sel[p.prova] !== false);
  const fz = atState.fz || 'todas', L = AT.repos.filter(x => (!atState.q || normName(x.n).includes(normName(atState.q))) && (fz === 'todas' || (x.situacao === 'pendente' && (fz === 'aptos') === atApto(x)))), av = AT.repos.filter(x => !atApto(x) && x.situacao === 'pendente');
  w.innerHTML = `${eu.registra ? `<details class="panel at-novo"${r.aluno ? ' open' : ''}><summary>Registrar falta em prova, sem atestado, e informar à Tesouraria</summary><div class="at-form"><label class="g2">Aluno<select id="rpAl">${atOpc(r.aluno)}</select></label><label>Dia da prova<input type="date" id="rpD" value="${r.data}"></label></div>
      ${al && r.data ? (P.length ? `<p>Marque as provas que o aluno vai repor:</p>${P.map(p => `<label class="at-ck"><input type="checkbox" data-pv="${esc(p.prova)}"${r.sel[p.prova] !== false ? ' checked' : ''}> ${esc(p.disc)} · ${p.tipo}${p.rep ? ' · reposição em ' + rdBr(p.rep) : ''}</label>`).join('')}<p><b>${sel.length} prova(s) × R$ 50,00 = R$ ${rdF(sel.length * 50, 2)}</b></p><button class="cg-btn rd-pri" id="rpS"${sel.length ? '' : ' disabled'}>Registrar e informar à Tesouraria</button>` : '<p class="cg-nota">Não há prova desta turma nesse dia.</p>') : ''}</details>` : ''}
    <div class="cg-tools"><input type="search" id="rpQ" placeholder="Buscar aluno" value="${esc(atState.q)}">${rdSeg('rpFz', [['todas', 'Todas'], ['tes', 'Na Tesouraria'], ['aptos', 'Aptos']], fz)}<button class="cg-btn" id="rpCsv">Baixar lista (CSV)</button>${av.length ? '<button class="cg-btn" id="rpAv">Copiar aviso para a Tesouraria</button>' : ''}</div>
    <div class="cg-scroll"><table class="cg-tab"><thead><tr><th>Aluno</th><th>Prova</th><th>Perdeu em</th><th>Data para repor</th><th>Tesouraria</th><th>Reposição</th><th></th></tr></thead><tbody>${L.map(x => `<tr data-id="${x.id}"><td class="b">${esc(x.n)}<br><small>${x.s} · ${x.u}</small></td><td>${esc(x.disciplina)}<br><small>${esc(x.tipo)}</small></td><td>${rdBr(x.data_prova)}</td><td>${rdBr(x.data_reposicao)}</td><td><span class="badge ${atFase(x)[0]}">${atFase(x)[1]}</span>${x.isento ? '' : `<br><small>R$ ${rdF(x.valor, 2)}</small>`}</td><td><select data-rp="rep_situacao"${eu.registra ? '' : ' disabled'}>${[['pendente', 'A fazer']].concat(atApto(x) ? [['feita', 'Feita']] : [], [['nao_fez', 'Não compareceu']]).map(([k, n]) => `<option value="${k}"${k === x.situacao ? ' selected' : ''}>${n}</option>`).join('')}</select></td><td>${eu.registra && !x.isento && !x.boleto && !x.pago ? '<button class="cg-btn" data-rp="rep_excluir">Excluir</button>' : ''}</td></tr>`).join('') || '<tr><td colspan="7" class="muted">Nenhuma reposição registrada.</td></tr>'}</tbody></table></div>`;
  const $w = s => w.querySelector(s);
  if (eu.registra) { $w('#rpAl').onchange = e => { r.aluno = e.target.value; r.sel = {}; render(); }; $w('#rpD').onchange = e => { r.data = e.target.value; r.sel = {}; render(); };
    w.querySelectorAll('[data-pv]').forEach(c => c.onchange = () => { r.sel[c.dataset.pv] = c.checked; render(); });
    const s = $w('#rpS'); if (s) s.onclick = () => { const p = {acao: 'rep_salvar', aluno: r.aluno, provas: sel}; atState.rep = {aluno: '', data: '', sel: {}}; atAcao(p, 'Registrado. A Tesouraria já vê o aluno e as provas ✓'); }; }
  const q = $w('#rpQ'); q.oninput = () => { atState.q = q.value; const p = q.selectionStart; render(); const n = document.querySelector('#rpQ'); n.focus(); n.setSelectionRange(p, p); };
  rdOn(w, 'rpFz', v => { atState.fz = v; render(); });
  const cv = $w('#rpAv'); if (cv) cv.onclick = async () => { const t = atAviso(av); try { await navigator.clipboard.writeText(t); cv.textContent = 'Aviso copiado ✓'; } catch (_) { prompt('Copie o aviso:', t); } };
  $w('#rpCsv').onclick = () => rdCsv('Reposicoes_2027.csv', [['Aluno', 'Turma', 'Unidade', 'Tipo', 'Prova', 'Perdeu em', 'Reposição', 'Valor', 'Apto', 'Tesouraria', 'Situação']].concat(L.map(x => [x.n, x.s, x.u, x.tipo, x.disciplina, rdBr(x.data_prova), rdBr(x.data_reposicao), rdF(x.valor, 2), atApto(x) ? 'sim' : 'não', atFase(x)[1], x.situacao])));
  w.querySelectorAll('[data-rp]').forEach(b => { const id = +b.closest('tr').dataset.id, ac = b.dataset.rp; b[b.tagName === 'BUTTON' ? 'onclick' : 'onchange'] = () => { if (ac === 'rep_excluir' && !confirm('Excluir esta reposição?')) return; atAcao({acao: ac, id, v: b.type === 'checkbox' ? b.checked : b.value}); }; });
}
const atGrupos = L => { const m = {}; L.forEach(r => { (m[r.aluno] = m[r.aluno] || []).push(r); }); return Object.values(m); };
const atAviso = L => 'Provas a repor sem atestado, R$ 50,00 cada:\n' + atGrupos(L).map(G => `\n${G[0].n} (${G[0].s}, ${G[0].u}): ${G.map(r => r.disciplina + ' · ' + r.tipo).join('; ')}. Total R$ ${rdF(G.length * 50, 2)}${G[0].data_reposicao ? ', reposição a partir de ' + rdBr(G.map(r => r.data_reposicao).filter(Boolean).sort()[0]) : ''}.`).join('') + '\n\nDepois do pagamento, confirme no app Atestados do Painel para liberar o aluno.';
const AT_TES = [['jucimara', 'Jucimara Siqueira', 'Bessa'], ['mariaeduarda', 'Maria Eduarda Gouveia', 'Sul']];
function atTes(w) {
  const P = AT.repos.filter(r => !r.isento && r.situacao === 'pendente'), F = [['Gerar boleto', r => !r.boleto && !r.pago, 'rep_boleto', 'Marcar boleto gerado'], ['Aguardando pagamento', r => r.boleto && !r.pago, 'rep_pago', 'Confirmar pagamento e liberar'], ['Aptos, pagamento confirmado', r => r.pago, null, '']];
  w.innerHTML = `<p class="cg-nota">A supervisão informa o aluno e as provas. Gere um boleto por aluno e, quando o pagamento cair, confirme aqui: a supervisão vê na hora que ele está apto.</p>${F.map(([t, f, ac, bt], k) => { const G = atGrupos(P.filter(f)); return `<h3 class="cg-h3">${t} <small class="muted">${G.length} aluno(s)</small></h3><div class="at-lista">${G.map(g => { const ids = g.map(r => r.id).join(','), rp = g.map(r => r.data_reposicao).filter(Boolean).sort()[0]; return `<article class="panel"><div class="at-top"><div><b>${esc(g[0].n)}</b><span>${g[0].s} · ${g[0].u}${rp ? ` · reposição a partir de ${rdBr(rp)}` : ''}</span></div><b>R$ ${rdF(g.reduce((s, r) => s + +r.valor, 0), 2)}</b></div><ul class="at-ef">${g.map(r => `<li>${esc(r.disciplina)} (${esc(r.tipo)}), prova de ${rdBr(r.data_prova)}</li>`).join('')}</ul><div class="at-bt">${ac ? `<button class="cg-btn rd-pri" data-te="${ac}" data-v="1" data-ids="${ids}">${bt}</button>` : ''}${k ? `<button class="cg-btn" data-te="${k === 1 ? 'rep_boleto' : 'rep_pago'}" data-v="" data-ids="${ids}">Desfazer</button>` : ''}</div></article>`; }).join('') || '<p class="ac-nada">Ninguém aqui.</p>'}</div>`; }).join('')}
    ${AT.eu.excecao ? `<h3 class="cg-h3">Acesso da Tesouraria ao Painel</h3><p class="cg-nota">Esse perfil vê, neste app, só esta aba: aluno, prova, valor e pagamento. Não vê atestados nem notas. Também recebe a Folha de Professores, a Folha de Funcionários, a Folha de Assessores e Monitores e Faltas e Aulas Extras (esta só para ver), sempre da própria unidade.</p>${(AT.tes_login || []).map(t => `<p><b>${esc(t.nome)}</b> · ${t.u} · usuário <code>${esc(t.login)}</code>${t.ativo ? '' : ' (desativado)'} <button class="cg-btn" data-tl="${esc(t.login)}">Nova senha</button></p>`).join('')}${atState.senha ? `<div class="notice"><b>Acesso de ${esc(atState.senha.nome)}</b>: usuário <code>${esc(atState.senha.login)}</code>, senha provisória <code>${esc(atState.senha.senha)}</code>. Anote e envie agora: ela não aparece de novo. No primeiro acesso, a pessoa cria a própria senha.</div>` : ''}${AT_TES.filter(([, , u]) => !(AT.tes_login || []).some(t => t.u === u)).map(([l, n, u]) => `<button class="cg-btn rd-pri" data-tn="${l}">Criar acesso de ${n.split(' ').slice(0, -1).join(' ')} (${u})</button>`).join(' ')}` : ''}`;
  w.querySelectorAll('[data-te]').forEach(b => b.onclick = () => atAcao({acao: b.dataset.te, v: !!b.dataset.v, ids: b.dataset.ids.split(',').map(Number)}, b.dataset.v && b.dataset.te === 'rep_pago' ? 'Pagamento confirmado: aluno apto ✓' : 'Salvo ✓'));
  const cria = async (login, nome, u) => { try { atState.senha = await rpc('at_acesso_tesouraria', {p_login: login, p_nome: nome, p_unidade: u}); await atCarregar(true); atState.err = ''; } catch (e) { atState.err = e.message; } render(); };
  w.querySelectorAll('[data-tn]').forEach(b => b.onclick = () => cria(...AT_TES.find(t => t[0] === b.dataset.tn)));
  w.querySelectorAll('[data-tl]').forEach(b => b.onclick = () => { const t = AT.tes_login.find(x => x.login === b.dataset.tl); if (confirm('Gerar uma senha nova para ' + t.nome + '?')) cria(t.login, t.nome, t.u); });
}
function atComo(w) {
  const p = (n, t, x, c) => `<div class="as-passo" style="--c:${c}"><b>${n}</b><div><strong>${t}</strong><span>${x}</span></div></div>`;
  w.innerHTML = `<div class="as-passos">${p(1, 'A família entrega', 'Até 48 horas depois da falta, na coordenação. Se o prazo cair em dia sem aula, vale o próximo dia letivo.', '#3a3a40')}${p(2, 'A coordenação registra', 'Aluno, datas, dia da entrega e o atestado em PDF, que vai direto para uma pasta restrita no Drive. O motivo médico não é digitado no app.', '#fbb030')}${p(3, 'Uma vez por semana, encaminha', 'Toda sexta, até 11h30, um botão manda todos para a supervisão.', '#fbb030')}${p(4, 'A supervisão aplica', 'Texto e laboratório saem da conta da AE1 e da AQ. As provas perdidas entram na lista de reposição, sem custo.', '#a53692')}${p(5, 'Presença e assessoria', 'A supervisão justifica a falta na Active e avisa o assessor.', '#51a8b1')}</div>
    <h3 class="cg-h3">Sem atestado</h3><ul><li>Texto não feito vale zero, e falta ao laboratório conta na AQ.</li><li>Prova perdida pode ser reposta por R$ 50,00 cada. Na AE1, cada disciplina é uma prova. No simulado, cada dia é uma prova.</li><li>A supervisão registra o aluno e as provas, e a Tesouraria já recebe aqui no app.</li><li>A Tesouraria gera o boleto e, depois do pagamento, confirma. Só então o aluno fica apto à prova.</li><li>Atestado fora do prazo só vale se Arthur marcar "Aceitar fora do prazo".</li></ul>`;
}
(function rdCss() {
  const s = document.createElement('style'); s.textContent = `
  .rd .rd-pri,.as .rd-pri{background:#a53692;border-color:#a53692;color:#fff;font-weight:700}.rd button:disabled,.as button:disabled{opacity:.45;cursor:default}
  .rd-sv{font-size:.84rem;color:var(--ok);font-weight:700}.rd-sv.err{color:var(--flag-bad)}.rd-dica{margin:0 0 10px}
  .rd-tab td{vertical-align:middle}.rd-sep td{background:var(--surface-2);font-weight:700;font-size:.84rem}
  .rd-cs{white-space:nowrap}.rd-c{width:46px;padding:8px 4px;text-align:center;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--ink);font-size:.92rem;margin-right:4px}.rd-c:focus{outline:2px solid #a53692;outline-offset:0}.rd-c.ruim{border-color:var(--flag-bad);background:var(--flag-bad-bg)}
  .rd-c::placeholder{color:var(--ink-3);font-size:.76rem}.rd-tot{display:inline-block;min-width:42px;text-align:right;margin-right:8px;font-variant-numeric:tabular-nums}
  .rd-nf,.rd-pr button{border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:8px;padding:8px 10px;font-size:.82rem;cursor:pointer}.rd-nf.on,.rd-pr .f.on{background:#a53692;border-color:#a53692;color:#fff;font-weight:700}.rd-pr button.on:not(.f){background:#2f8a93;border-color:#2f8a93;color:#fff;font-weight:700}.rd-pr{white-space:nowrap}.rd-pr button+button{margin-left:4px}
  .rd-al{cursor:pointer}.rd-al:hover td{background:var(--surface-2)}.rd-al:focus{outline:2px solid #a53692;outline-offset:-2px}.rd-exp>td{background:var(--surface)}.rd-exp table td{border:0}
  .rd-det h4{margin:10px 0 6px}.rd-chip{display:inline-flex;gap:6px;align-items:center;border:1px solid var(--line);background:var(--card);border-radius:8px;padding:4px 8px;margin:0 6px 6px 0;font-size:.8rem}.rd-chip.st-zero{border-color:var(--flag-bad);color:var(--flag-bad)}.rd-chip.st-ok{border-color:#51a8b1}.rd-chip.st-pend{border-color:#fbb030}.rd-chip.st-fut{opacity:.55}
  .rd-res{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:12px}.rd-res .panel{margin:0}.rd-res h3{margin-top:0}
  .rd-comp div{display:grid;grid-template-columns:28px 1fr 40px;gap:8px;align-items:center;font-size:.84rem;margin:5px 0}.rd-comp i{height:9px;background:var(--surface-2);border-radius:4px;overflow:hidden}.rd-comp u{display:block;height:100%;background:#a53692;border-radius:0 4px 4px 0}.rd-comp b{text-align:right}
  .at-form{align-items:end;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;align-items:end;margin:10px 0}.at-form .g2{grid-column:span 2}.at-form label{display:flex;flex-direction:column;gap:4px;font-size:.78rem;font-weight:600;color:var(--ink-2)}.at-form input,.at-form select,.cg-tab select,.cg-tab input[type=date]{padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--ink);font-size:.9rem;min-width:0;width:100%}
  .at-arq{display:flex;align-items:center;gap:10px;font-size:.88rem;min-width:0}.at-arq span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
  .at-novo summary{cursor:pointer;font-weight:700}.at-lista{display:flex;flex-direction:column;gap:10px}.at-lista .panel{margin:0}.at-top{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}.at-top div{display:flex;flex-direction:column}.at-top div span{font-size:.84rem;color:var(--ink-2)}.at-ef{margin:8px 0;padding-left:18px;font-size:.88rem;line-height:1.5}.at-bt{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:8px 0}.at-ck{display:flex;gap:7px;align-items:center;font-size:.88rem;padding:5px 0}.at-ck input{width:18px;height:18px}
  .as-passos{display:grid;gap:10px}.as-passo{display:flex;gap:12px;align-items:flex-start;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px}.as-passo>b{flex:none;width:30px;height:30px;border-radius:50%;background:var(--c);color:#fff;display:grid;place-items:center}.as-passo strong{display:block}.as-passo span{font-size:.88rem;color:var(--ink-2)}
  @media(max-width:640px){.at-form .g2{grid-column:1/-1}.rd .cg-seg,.as .cg-seg{max-width:100%;overflow-x:auto}.rd .cg-seg button,.as .cg-seg button{white-space:nowrap}.rd select{max-width:100%}}
  @media(max-width:640px){.rd .cg-cards{grid-template-columns:1fr 1fr;display:grid;gap:8px}.rd .cg-card{min-width:0;padding:10px 12px}}`;
  document.head.appendChild(s);
})();
