/* =====================================================================
   App "Folha de Funcionários" do Painel de Desempenho Habilis (v2 · 29/12/2026)
   Cadastro dos funcionários (nome, função, unidade Bessa/Sul/ambas, salário,
   mês das férias) no Supabase: tabela func_funcionarios, RPCs func_dados,
   func_salvar e func_remover. Arthur edita tudo; a Tesouraria, só quem é da
   própria unidade. Salário com vigência em func_salarios; vale-transporte =
   2 passagens × dias trabalhados × tarifa (fin_tarifas), fora o mês de férias.
   Regras: quem atua nas duas unidades tem o salário dividido por 2 entre elas;
   1/3 de férias pago no mês marcado para as férias; 13º em duas parcelas
   (metade em novembro e metade em dezembro). Direção não recebe 13º nem 1/3
   de férias. Encargos não estão incluídos.
   ===================================================================== */
const FN_FUNCOES = ['Direção', 'Coordenação', 'Gerência Administrativa', 'Tesouraria', 'Auxiliar de Coordenação', 'Inspetoria', 'Recepção', 'Serviços Gerais'];
const FN_SEM_BENEF = new Set(['Direção']);
const FN_MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
let FN = null, FN_ERR = '', FN_PROMISE = null;
const fnState = {desde:null, q:'', uni:'Ambas', fun:'Todas', del:null, novo:{nome:'', funcao:'', bessa:false, sul:false, salario:'', mes_ferias:'', vt:true}};
const fnBRL = v => (v == null || isNaN(v)) ? '—' : (+v).toLocaleString('pt-BR', {style:'currency', currency:'BRL'});
const fnNum = t => { const s = String(t == null ? '' : t).trim().replace(/[R$\s]/g, ''); if (!s) return null; const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s); return isFinite(n) ? n : NaN; };
const fnPode = () => !!(FN && FN.pode_editar), fnAdmin = () => !!(FN && FN.admin);
/* salário em vigor no mês (AAAA-MM) */
function fnSal(f, mes) { const h = f.hist || []; if (!h.length) return +f.salario || 0; let v = +h[0].salario; h.forEach(x => { if (x.desde <= mes) v = +x.salario; }); return v; }
function fnUnis() { return UNITS.length === 1 ? UNITS : (fnState.uni === 'Ambas' ? ['Bessa', 'Sul'] : [fnState.uni]); }
async function fnCarregar(force) {
  if (FN && !force) return;
  if (!FN_PROMISE) FN_PROMISE = rpc('func_dados').then(r => { FN = r || {funcionarios:[], pode_editar:false}; FN_ERR = ''; })
    .catch(e => { FN_ERR = e.message; FN = {funcionarios:[], pode_editar:false}; }).finally(() => { FN_PROMISE = null; });
  return FN_PROMISE;
}
/* valores de um funcionário: por unidade e por mês (1..12) */
function fnCalc(f) {
  const us = [f.bessa && 'Bessa', f.sul && 'Sul'].filter(Boolean), share = us.length ? 1 / us.length : 0;
  const benef = !FN_SEM_BENEF.has(f.funcao), S = FI_MES.map(m => fnSal(f, m)), sal = fnSal(f, fnDesde());
  const por = {};
  ['Bessa', 'Sul'].forEach(u => {
    const k = us.includes(u) ? share : 0, m = {};
    for (let i = 1; i <= 12; i++) m[i] = {sal: S[i - 1] * k, fer: 0, d13: 0, vt: f.vt && !(benef && f.mes_ferias === i) ? fiVT(FI_MES[i - 1], FN.tarifas) * k * (+f.fator || 1) : 0};
    if (k && benef && f.mes_ferias) m[f.mes_ferias].fer = S[f.mes_ferias - 1] / 3 * k;
    if (k && benef) { m[11].d13 = S[10] / 2 * k; m[12].d13 = (S[11] - S[10] / 2) * k; }
    por[u] = m;
  });
  return {us, benef, sal, por, mensal: {Bessa: sal * (us.includes('Bessa') ? share : 0), Sul: sal * (us.includes('Sul') ? share : 0)}, fer: benef && f.mes_ferias ? 1 : 0};
}
const fnVt = (c, us, i) => us.reduce((a, u) => a + c.por[u][i].vt, 0);   /* vale-transporte do mês i, nas unidades à vista */
const fnTot = m => m.sal + m.vt + m.fer + m.d13;
const fnDesde = () => fnState.desde || (fnState.desde = fiMesAtual());
function fnLista() {
  const us = fnUnis(), q = fnState.q.trim().toLowerCase();
  return (FN ? FN.funcionarios : []).filter(f => us.some(u => u === 'Bessa' ? f.bessa : f.sul))
    .filter(f => fnState.fun === 'Todas' || f.funcao === fnState.fun)
    .filter(f => !q || (f.nome + ' ' + f.funcao).toLowerCase().includes(q));
}
function tabFuncionarios(root) {
  if (!FN) { root.appendChild(el('div', {class:'notice'}, 'Carregando a folha de funcionários…')); fnCarregar().then(() => state.tab === 'funcionarios' && render()); return; }
  const us = fnUnis(), dupla = us.length === 2, edit = fnPode(), pode = edit;
  const L = fnLista(), C = L.map(f => ({f, c: fnCalc(f)}));
  const wrap = el('div', {class:'cg fn'});
  /* totais */
  const anoU = u => C.reduce((a, {c}) => { let s = 0; for (let i = 1; i <= 12; i++) { const m = c.por[u][i]; s += fnTot(m); } return a + s; }, 0);
  const mesU = u => C.reduce((a, {c}) => a + c.mensal[u], 0);
  const card = (t, v, s) => `<div class="cg-card"><span>${t}</span><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`;
  let cards = card('Funcionários', L.length, dupla ? `${L.filter(f => f.bessa && f.sul).length} nas duas unidades` : 'Habilis ' + us[0]);
  us.forEach(u => cards += card('Salários por mês · ' + u, fnBRL(mesU(u)), ''));
  if (dupla) cards += card('Salários por mês · Total', fnBRL(mesU('Bessa') + mesU('Sul')), '');
  const iM = +fnDesde().slice(5); cards += card('Vale-transporte · ' + FN_MESES[iM - 1], fnBRL(C.reduce((a, {c}) => a + us.reduce((x, u) => x + c.por[u][iM].vt, 0), 0)), `${C.filter(({f}) => f.vt).length} pessoas · ${fiDias(fnDesde()).length} dias`);
  cards += card('Custo no ano' + (dupla ? ' · Total' : ' · ' + us[0]), fnBRL(us.reduce((a, u) => a + anoU(u), 0)), 'salários + vale-transporte + 1/3 de férias + 13º');
  /* formulário de inclusão */
  const N = fnState.novo;
  const optF = sel => `<option value="">Função…</option>` + FN_FUNCOES.map(x => `<option${x === sel ? ' selected' : ''}>${x}</option>`).join('');
  const optM = (sel, dis) => `<option value="">${dis ? 'Não recebe' : 'Mês das férias…'}</option>` + FN_MESES.map((m, i) => `<option value="${i + 1}"${+sel === i + 1 ? ' selected' : ''}>${m}</option>`).join('');
  const form = edit ? `<div class="fn-form" id="fnForm">
      <input id="fnNome" type="text" placeholder="Nome do funcionário" value="${esc(N.nome)}">
      <select id="fnFun">${optF(N.funcao)}</select>
      ${['Bessa', 'Sul'].map(u => UNITS.includes(u) ? `<label class="fn-ck"><input type="checkbox" id="fn${u[0]}"${N[u.toLowerCase()] || UNITS.length === 1 ? ' checked' : ''}${UNITS.length === 1 ? ' disabled' : ''}> ${u}</label>` : `<input type="checkbox" id="fn${u[0]}" hidden>`).join('')}
      <input id="fnSal" type="text" inputmode="decimal" placeholder="Salário (R$)" value="${esc(N.salario)}">
      <select id="fnMes"${FN_SEM_BENEF.has(N.funcao) ? ' disabled' : ''}>${optM(N.mes_ferias, FN_SEM_BENEF.has(N.funcao))}</select>
      <label class="fn-ck"><input type="checkbox" id="fnVt"${N.vt ? ' checked' : ''}> Vale-transporte</label>
      <button class="cg-btn fn-add" id="fnAdd">Adicionar funcionário</button><span class="fn-msg" id="fnMsg"></span></div>` : '';
  const filtroU = UNITS.length === 2 ? `<div class="cg-seg" id="fnUni">${['Ambas','Bessa','Sul'].map(u => `<button data-u="${u}" class="${fnState.uni === u ? 'on' : ''}">${u}</button>`).join('')}</div>` : '';
  const tools = `<div class="cg-tools">${filtroU}<input id="fnQ" type="search" placeholder="Buscar funcionário ou função" value="${esc(fnState.q)}">
    <select id="fnFil"><option value="Todas">Todas as funções</option>${FN_FUNCOES.map(x => `<option${x === fnState.fun ? ' selected' : ''}>${x}</option>`).join('')}</select>
    <button class="cg-btn" id="fnCsv">Baixar planilha (CSV)</button></div>`;
  /* tabela por funcionário */
  const hU = us.map(u => `<th class="n u-${u.toLowerCase()}">Salário<br>${u}</th>`).join('');
  const rows = C.map(({f, c}) => {
    const db = FN_SEM_BENEF.has(f.funcao), edit = pode && !f.compartilhado;
    const nome = edit ? `<input class="fn-in fn-nome" data-k="nome" value="${esc(f.nome)}">` : `<b>${esc(f.nome)}</b>${f.compartilhado ? '<small>atua nas duas unidades: aqui, só a metade desta</small>' : ''}`;
    const fun = edit ? `<select class="fn-in" data-k="funcao">${FN_FUNCOES.map(x => `<option${x === f.funcao ? ' selected' : ''}>${x}</option>`).join('')}</select>` : esc(f.funcao);
    const uni = edit && UNITS.length === 2 ? `<label class="fn-ck"><input type="checkbox" class="fn-in" data-k="bessa"${f.bessa ? ' checked' : ''}> Bessa</label><label class="fn-ck"><input type="checkbox" class="fn-in" data-k="sul"${f.sul ? ' checked' : ''}> Sul</label>`
      : [f.bessa && 'Bessa', f.sul && 'Sul'].filter(Boolean).join(' e ');
    const sal = edit ? `<input class="fn-in cg-in" data-k="salario" inputmode="decimal" value="${fiCampo(c.sal)}">` : fnBRL(c.sal);
    const vtA = fnVt(c, us, iM), vt = `<label class="fn-ck">${edit ? `<input type="checkbox" class="fn-in" data-k="vt" aria-label="Recebe vale-transporte"${f.vt ? ' checked' : ''}> ` : ''}${!f.vt ? 'não recebe' : vtA ? fnBRL(vtA) : 'férias'}</label>`;
    const mes = db ? '<span class="fn-nr">Não recebe</span>' : (edit ? `<select class="fn-in" data-k="mes_ferias">${optM(f.mes_ferias)}</select>` : (f.mes_ferias ? FN_MESES[f.mes_ferias - 1] : '—'));
    const anoTot = us.reduce((a, u) => { let s = 0; for (let i = 1; i <= 12; i++) { const m = c.por[u][i]; s += fnTot(m); } return a + s; }, 0);
    const del = !pode ? '' : fnAdmin() ? `<td class="fn-del"><button class="cg-btn${fnState.del === f.id ? ' fn-conf' : ''}" data-del="${f.id}">${fnState.del === f.id ? 'Confirmar' : 'Remover'}</button></td>` : '<td></td>';
    return `<tr data-id="${f.id}"><td class="cg-nome">${nome}</td><td>${fun}</td><td class="fn-u">${uni}</td><td class="n cg-v">${sal}</td>`
      + us.map(u => `<td class="n">${c.mensal[u] ? fnBRL(c.mensal[u]) : '—'}</td>`).join('')
      + `<td class="n">${vt}</td><td>${mes}</td><td class="n">${db ? '—' : (c.fer ? fnBRL(us.reduce((a, u) => a + c.por[u][f.mes_ferias].fer, 0)) : '<span class="fn-nr">marcar mês</span>')}</td>`
      + `<td class="n">${db ? '—' : fnBRL(us.reduce((a, u) => a + c.por[u][11].d13 + c.por[u][12].d13, 0))}</td>`
      + `<td class="n b">${fnBRL(anoTot)}</td>${del}</tr>`;
  }).join('');
  const vazio = !L.length ? `<tr><td colspan="${10 + us.length + (edit ? 1 : 0)}" class="fn-vazio">${(FN.funcionarios || []).length ? 'Nenhum funcionário com esse filtro.' : (edit ? 'Nenhum funcionário cadastrado ainda. Use o formulário acima para incluir o primeiro.' : 'Nenhum funcionário cadastrado ainda.')}</td></tr>` : '';
  const tabela = `<div class="cg-scroll"><table class="cg-tab fn-tab"><thead><tr><th>Funcionário</th><th>Função</th><th>Unidade</th><th class="n cg-v">Salário<br>global</th>${hU}<th class="n">Vale-transp.<br>${FN_MESES[iM - 1].toLowerCase()}</th><th>Férias</th><th class="n">1/3 de<br>férias</th><th class="n">13º<br>(nov + dez)</th><th class="n">Custo<br>no ano</th>${edit ? '<th></th>' : ''}</tr></thead><tbody>${rows}${vazio}</tbody></table></div>`;
  /* tabelas consolidadas mês a mês */
  const cons = (titulo, uu, cor) => {
    let T = {sal:0, vt:0, fer:0, d13:0};
    const linhas = FN_MESES.map((nm, i) => {
      const m = i + 1, v = {sal:0, vt:0, fer:0, d13:0};
      C.forEach(({c}) => uu.forEach(u => { const x = c.por[u][m]; v.sal += x.sal; v.vt += x.vt; v.fer += x.fer; v.d13 += x.d13; }));
      T.sal += v.sal; T.vt += v.vt; T.fer += v.fer; T.d13 += v.d13;
      return `<tr><td><b>${nm}</b></td><td class="n">${fnBRL(v.sal)}</td><td class="n">${fnBRL(v.vt)}</td><td class="n">${v.fer ? fnBRL(v.fer) : '—'}</td><td class="n">${v.d13 ? fnBRL(v.d13) : '—'}</td><td class="n b">${fnBRL(fnTot(v))}</td></tr>`;
    }).join('');
    return `<div class="fn-cons"><h4 style="box-shadow:inset 0 3px 0 ${cor}">${titulo}</h4><div class="cg-scroll"><table class="cg-tab"><thead><tr><th>Mês</th><th class="n">Salários</th><th class="n">Vale-transporte</th><th class="n">1/3 de férias</th><th class="n">13º</th><th class="n">Folha do mês</th></tr></thead><tbody>${linhas}</tbody>
      <tfoot><tr class="cg-tot"><td>Ano</td><td class="n">${fnBRL(T.sal)}</td><td class="n">${fnBRL(T.vt)}</td><td class="n">${fnBRL(T.fer)}</td><td class="n">${fnBRL(T.d13)}</td><td class="n">${fnBRL(fnTot(T))}</td></tr></tfoot></table></div></div>`;
  };
  const consHtml = us.map(u => cons('Habilis ' + u, [u], u === 'Bessa' ? '#51a8b1' : '#a53692')).join('') + (dupla ? cons('Total das duas unidades', ['Bessa', 'Sul'], '#fbb030') : '');
  const TF = FN.tarifas || [], tHoje = fiTarifa(fiHoje(), TF), prox = TF.filter(t => t.desde > fiHoje());
  const barra = `<div class="fi-vt"><label>Mês <select id="fnDesde">${fiOpcMes(fnDesde())}</select></label><span>Salários e vale-transporte deste mês.${pode ? ' Mudança de salário vale dele em diante.' : ''}</span></div>
    <div class="fi-vt"><span>Passagem de ônibus: <b>${fnBRL(tHoje)}</b>${prox.map(t => ` · ${fnBRL(t.valor)} a partir de ${t.desde.split('-').reverse().join('/')}`).join('')}</span>${fnAdmin() ? '<label>Novo valor <input id="fnTv" inputmode="decimal" placeholder="0,00"></label><label>a partir de <input id="fnTd" type="date"></label><button class="cg-btn" id="fnTs">Salvar tarifa</button>' : ''}</div>`;
  const CV = C.filter(({f}) => f.vt), somaV = i => CV.reduce((a, {c}) => a + fnVt(c, us, i), 0), M12 = FN_MESES.map((_, i) => i + 1);
  const vtMes = `<h3 class="cg-h3">Vale-transporte mês a mês</h3><div class="cg-scroll"><table class="cg-tab cg-ano" id="fnVtTab"><thead><tr><th>Funcionário</th>${FN_MESES.map((m, i) => `<th class="n">${m.slice(0, 3)}<br>${fiDias(FI_MES[i]).length} dias</th>`).join('')}<th class="n">Ano</th></tr></thead>
    <tbody>${CV.map(({f, c}) => `<tr><td><b>${esc(f.nome)}</b></td>${M12.map(i => { const v = fnVt(c, us, i); return `<td class="n">${v ? fnBRL(v) : '<span class="fn-nr">férias</span>'}</td>`; }).join('')}<td class="n b">${fnBRL(M12.reduce((a, i) => a + fnVt(c, us, i), 0))}</td></tr>`).join('') || '<tr><td colspan="14" class="fn-vazio">Ninguém marcado para receber vale-transporte com esse filtro.</td></tr>'}</tbody>
    <tfoot><tr class="cg-tot"><td>Total</td>${M12.map(i => `<td class="n">${fnBRL(somaV(i))}</td>`).join('')}<td class="n">${fnBRL(M12.reduce((a, i) => a + somaV(i), 0))}</td></tr></tfoot></table></div>`;
  const semMes = C.filter(({f}) => !FN_SEM_BENEF.has(f.funcao) && !f.mes_ferias).length;
  wrap.innerHTML = `<div class="cg-cards">${cards}</div>${FN_ERR ? `<div class="notice">Não foi possível carregar a folha: ${esc(FN_ERR)}</div>` : ''}
    ${form}
    <h3 class="cg-h3">Funcionários</h3>${barra}${tools}${semMes ? `<div class="cg-aviso">${semMes} funcionário${semMes > 1 ? 's' : ''} sem mês de férias marcado: o 1/3 de férias ainda não entra nas tabelas do mês.</div>` : ''}${tabela}${vtMes}
    <h3 class="cg-h3">Folha consolidada mês a mês</h3><div class="fn-grid">${consHtml}</div>
    <p class="cg-nota">Quem atua nas duas unidades tem o salário dividido igualmente entre elas. O 1/3 de férias é pago no mês marcado para as férias; o 13º é pago em duas parcelas, metade em novembro e metade em dezembro. A Direção não recebe 13º nem 1/3 de férias. Vale-transporte: 2 passagens por dia trabalhado (segunda a sexta, fora feriados e recessos do Calendário 2027; em julho há trabalho), sem contar o mês de férias e sem o desconto de até 6% do salário. Encargos (INSS, FGTS) não estão incluídos.</p>${fiHistBox('funcionarios')}`;
  root.appendChild(wrap);
  /* eventos */
  const q = wrap.querySelector('#fnQ'); q.oninput = () => { fnState.q = q.value; const p = q.selectionStart; render(); const n = $('#fnQ'); if (n) { n.focus(); n.setSelectionRange(p, p); } };
  wrap.querySelector('#fnFil').onchange = e => { fnState.fun = e.target.value; render(); };
  const su = wrap.querySelector('#fnUni'); if (su) su.onclick = e => { const b = e.target.closest('button'); if (b) { fnState.uni = b.dataset.u; render(); } };
  wrap.querySelector('#fnCsv').onclick = () => fnCsv(C, us);
  wrap.querySelector('#fnDesde').onchange = e => { fnState.desde = e.target.value; render(); };
  fiHistLigar(wrap, 'funcionarios');
  const ts = wrap.querySelector('#fnTs'); if (ts) ts.onclick = async () => { const v = fiNum(wrap.querySelector('#fnTv').value), d = wrap.querySelector('#fnTd').value;
    if (!v || !(v > 0) || !d) return alertFn('Digite o valor da passagem e a data em que ele começa a valer.');
    try { FN = await rpc('fin_tarifa_salvar', {p_desde: d, p_valor: v}); render(); } catch (e) { alertFn('Não foi possível salvar: ' + e.message); } };
  if (!edit) return;
  const f$ = id => wrap.querySelector(id);
  const lerNovo = () => { N.nome = f$('#fnNome').value; N.funcao = f$('#fnFun').value; N.bessa = f$('#fnB').checked; N.sul = f$('#fnS').checked; N.salario = f$('#fnSal').value; N.mes_ferias = f$('#fnMes').value; N.vt = f$('#fnVt').checked; };
  ['#fnNome', '#fnSal'].forEach(id => f$(id).addEventListener('input', lerNovo));
  ['#fnB', '#fnS', '#fnMes', '#fnVt'].forEach(id => f$(id).addEventListener('change', lerNovo));
  f$('#fnFun').addEventListener('change', () => { lerNovo(); if (FN_SEM_BENEF.has(N.funcao)) { N.mes_ferias = ''; N.vt = false; } else N.vt = true; render(); });
  f$('#fnAdd').onclick = async () => {
    lerNovo();
    const sal = fnNum(N.salario), msg = f$('#fnMsg');
    const erro = !N.nome.trim() ? 'Digite o nome.' : !N.funcao ? 'Escolha a função.' : !(N.bessa || N.sul) ? 'Marque Bessa, Sul ou as duas.' : (sal == null || isNaN(sal) || sal < 0) ? 'Digite o salário.' : '';
    if (erro) { msg.textContent = erro; return; }
    f$('#fnAdd').disabled = true;
    try { FN = await rpc('func_salvar', {p: {nome: N.nome.trim(), funcao: N.funcao, bessa: N.bessa, sul: N.sul, salario: sal, mes_ferias: FN_SEM_BENEF.has(N.funcao) ? null : (N.mes_ferias ? +N.mes_ferias : null), vt: N.vt}});
      fnState.novo = {nome:'', funcao:'', bessa:false, sul:false, salario:'', mes_ferias:'', vt:true}; render(); }
    catch (e) { f$('#fnAdd').disabled = false; msg.textContent = 'Não foi possível salvar: ' + e.message; }
  };
  wrap.querySelectorAll('tr[data-id] .fn-in').forEach(inp => inp.addEventListener('change', async () => {
    const tr = inp.closest('tr'), id = tr.dataset.id, f = FN.funcionarios.find(x => x.id === id); if (!f) return;
    const g = k => tr.querySelector(`[data-k="${k}"]`);
    const sal = fnNum(g('salario').value);
    const p = {id, nome: g('nome').value.trim(), funcao: g('funcao').value, bessa: g('bessa') ? g('bessa').checked : f.bessa, sul: g('sul') ? g('sul').checked : f.sul, vt: g('vt').checked, desde: fnDesde(),
      salario: sal, mes_ferias: g('mes_ferias') ? (g('mes_ferias').value ? +g('mes_ferias').value : null) : f.mes_ferias};
    if (FN_SEM_BENEF.has(p.funcao)) p.mes_ferias = null;
    if (!p.nome || !(p.bessa || p.sul) || sal == null || isNaN(sal) || sal < 0) { inp.classList.add('err'); alertFn(!p.nome ? 'O nome não pode ficar vazio.' : !(p.bessa || p.sul) ? 'Marque pelo menos uma unidade.' : 'Salário inválido.'); return; }
    try { FN = await rpc('func_salvar', {p}); render(); } catch (e) { inp.classList.add('err'); alertFn('Não foi possível salvar: ' + e.message); }
  }));
  wrap.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    const id = b.dataset.del;
    if (fnState.del !== id) { fnState.del = id; render(); setTimeout(() => { if (fnState.del === id) { fnState.del = null; if (state.tab === 'funcionarios') render(); } }, 5000); return; }
    fnState.del = null;
    try { FN = await rpc('func_remover', {p_id: id}); render(); } catch (e) { alertFn('Não foi possível remover: ' + e.message); }
  });
}
function alertFn(m) { const n = el('div', {class:'notice'}, esc(m)); const main = $('#main'); main.prepend(n); setTimeout(() => n.remove(), 5000); }
function fnCsv(C, us) {
  const f = v => v == null ? '' : String(Math.round(v * 100) / 100).replace('.', ',');
  const H = ['Funcionário', 'Função', 'Bessa', 'Sul', 'Salário global'].concat(us.map(u => 'Salário ' + u), ['Mês das férias', '1/3 de férias', '13º (nov + dez)', ...FN_MESES.map(m => 'Vale-transporte ' + m.toLowerCase()), 'Custo no ano']);
  const R = C.map(({f: x, c}) => {
    const ano = us.reduce((a, u) => { let s = 0; for (let i = 1; i <= 12; i++) { const m = c.por[u][i]; s += fnTot(m); } return a + s; }, 0);
    return [x.nome, x.funcao, x.bessa ? 'sim' : '', x.sul ? 'sim' : '', f(c.sal)].concat(us.map(u => f(c.mensal[u])),
      [FN_SEM_BENEF.has(x.funcao) ? 'não recebe' : (x.mes_ferias ? FN_MESES[x.mes_ferias - 1] : ''), f(us.reduce((a, u) => a + (x.mes_ferias ? c.por[u][x.mes_ferias].fer : 0), 0)),
       f(us.reduce((a, u) => a + c.por[u][11].d13 + c.por[u][12].d13, 0)), ...FN_MESES.map((_, i) => f(fnVt(c, us, i + 1))), f(ano)]);
  });
  const csv = '﻿' + [H].concat(R).map(l => l.map(c => /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c).join(';')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], {type:'text/csv;charset=utf-8'})); a.download = 'Folha_Funcionarios_2027_Habilis.csv'; a.click();
}
(function fnCss() {
  const s = document.createElement('style');
  s.textContent = `
  .fn-form{display:flex;flex-wrap:wrap;gap:8px;align-items:center;background:var(--card);border:1px solid var(--line);border-left:4px solid #51a8b1;border-radius:12px;padding:12px;margin:4px 0 6px}
  .fn-form input[type=text],.fn-form select{padding:7px 10px;border:1px solid var(--line);border-radius:9px;background:var(--surface);color:var(--ink);font-size:.88rem}
  .fn-form #fnNome{min-width:220px;flex:1}.fn-form #fnSal{width:130px;text-align:right}
  .fn-ck{display:inline-flex;align-items:center;gap:5px;font-size:.86rem;white-space:nowrap;margin-right:6px}
  .fn-add{background:#51a8b1!important;color:#fff!important;border-color:#51a8b1!important;font-weight:700}
  .fn-msg{font-size:.84rem;color:#d93838}
  .fn-tab td{vertical-align:middle}.fn-tab select.fn-in{padding:5px 6px;border:1px solid var(--line);border-radius:7px;background:var(--surface);color:var(--ink);font-size:.84rem;max-width:200px}.fn-tab select[data-k=funcao]{min-width:172px}.fn-tab select[data-k=mes_ferias]{min-width:112px}
  .fn-nome{width:100%;min-width:170px;padding:5px 8px;border:1px solid var(--line);border-radius:7px;background:var(--surface);color:var(--ink);font-size:.86rem;font-weight:600}
  .fn-u{white-space:nowrap}.fn-nr{color:var(--ink-2);font-size:.8rem}.fn-vazio{text-align:center;color:var(--ink-2);padding:22px!important}
  .fn-del .cg-btn{padding:5px 10px;font-size:.8rem}.fn-del .fn-conf{background:#d93838;color:#fff;border-color:#d93838}
  .fn-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(540px,1fr));gap:12px}
  .fn-cons h4{margin:0 0 6px;padding:8px 10px 2px;font-size:.92rem}.fn-cons td,.fn-cons th{font-size:.8rem;padding:6px 8px}`;
  document.head.appendChild(s);
})();
