/* =====================================================================
   App "Folha de Assessores e Monitores" do Painel Habilis (v1 · 29/12/2026)
   Assessoria, Monitoria e Laboratório de Redação. Valor fixo por mês (R$ 700;
   Laboratório, R$ 800), nos 12 meses, sem 13º, férias ou 1/3. Falta sem atestado desconta
   valor × horas perdidas ÷ carga do mês (semanal × 4); é lançada no app
   Faltas e Aulas Extras. Tabelas ap_pessoas e ap_faltas (migração v21_folha_apoio).
   ===================================================================== */
const AP_FUN = ['Assessoria', 'Monitoria', 'Laboratório de Redação'], AP_CARGA = {'Assessoria': 7, 'Monitoria': '', 'Laboratório de Redação': 4.17}, AP_VALOR = {'Assessoria': '700,00', 'Monitoria': '700,00', 'Laboratório de Redação': '800,00'};
const apNovo = () => ({nome:'', funcao:'', bessa:false, sul:false, carga:'', valor:'700,00', de:1});
let AP = null, AP_ERR = '', AP_P = null;
const apState = {mes:null, uni:'Ambas', fun:'Todas', q:'', del:null, novo:apNovo(), msg:''};
const apH = h => (+h).toLocaleString('pt-BR', {maximumFractionDigits:2}) + ' h';
async function apCarregar(force) {
  if (AP && !force) return;
  if (!AP_P) AP_P = rpc('ap_dados').then(r => { AP = r; AP_ERR = ''; }).catch(e => { AP_ERR = e.message; }).finally(() => { AP_P = null; });
  return AP_P;
}
const apValor = (p, m) => { let v = +p.valor; const h = p.hist || []; if (h.length) { v = +h[0].v; h.forEach(x => { if (x.m <= m) v = +x.v; }); } return v; };
/* mês m (1–12) de uma pessoa em uma unidade: valor, desconto e quanto pagar */
function apCalc(p, u, m) {
  const na = u === 'Bessa' ? p.bessa : p.sul; if (!na || m < p.de || m > p.ate) return {v:0, d:0, t:0, h:0};
  const cheio = apValor(p, m), v = cheio / (p.bessa && p.sul ? 2 : 1), mes = FI_MES[m - 1];
  const h = AP.faltas.reduce((a, f) => a + (f.p === p.id && f.u === u && !f.at && f.d.startsWith(mes) ? +f.h : 0), 0);
  const d = Math.min(v, fiR2(cheio * h / (p.carga * 4)));
  return {v, d, t: v - d, h};
}
const apSoma = (L, us, m) => L.reduce((a, p) => { us.forEach(u => { const c = apCalc(p, u, m); a.v += c.v; a.d += c.d; a.t += c.t; a.h += c.h; }); return a; }, {v:0, d:0, t:0, h:0});
function tabApoio(root) {
  if (AP_ERR) { root.appendChild(el('div', {class:'notice'}, 'Não foi possível carregar: ' + esc(AP_ERR))); return; }
  if (!AP) { root.appendChild(el('div', {class:'notice'}, 'Carregando a folha…')); apCarregar().then(() => state.tab === 'apoio' && render()); return; }
  const us = UNITS.length === 1 ? UNITS : apState.uni === 'Ambas' ? ['Bessa', 'Sul'] : [apState.uni], dupla = us.length === 2, edita = AP.eu.edita, admin = AP.eu.admin;
  const M = apState.mes || (apState.mes = fiMesAtual()), m = +M.slice(5), nm = FI_NM[m - 1].toLowerCase(), q = normName(apState.q), M12 = FI_NM.map((_, i) => i + 1);
  const T = AP.pessoas.filter(p => us.some(u => u === 'Bessa' ? p.bessa : p.sul)), L = T.filter(p => (apState.fun === 'Todas' || p.funcao === apState.fun) && (!q || normName(p.nome).includes(q)));
  const S = apSoma(L, us, m), ano = M12.reduce((a, i) => a + apSoma(L, us, i).t, 0), N = apState.novo;
  const card = (t, v, s) => `<div class="cg-card"><span>${t}</span><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`;
  const opF = v => AP_FUN.map(x => `<option${x === v ? ' selected' : ''}>${x}</option>`).join(''), opM = v => FI_NM.map((x, i) => `<option value="${i + 1}"${+v === i + 1 ? ' selected' : ''}>${x.slice(0, 3)}</option>`).join('');
  const linha = p => { const e = edita && !(UNITS.length === 1 && p.bessa && p.sul), c = apSoma([p], us, m), fora = m < p.de || m > p.ate;
    const uni = e && UNITS.length === 2 ? ['bessa', 'sul'].map(k => `<label class="fn-ck"><input type="checkbox" data-k="${k}"${p[k] ? ' checked' : ''}> ${k === 'bessa' ? 'Bessa' : 'Sul'}</label>`).join('') : [p.bessa && 'Bessa', p.sul && 'Sul'].filter(Boolean).join(' e ');
    return `<tr data-id="${p.id}"><td class="cg-nome">${e ? `<input class="fn-nome" data-k="nome" aria-label="Nome" value="${esc(p.nome)}">` : `<b>${esc(p.nome)}</b>`}${p.bessa && p.sul && !dupla ? '<small>atua nas duas unidades: a pagar mostra só esta</small>' : ''}</td>
      <td>${e ? `<select class="fn-in" data-k="funcao" aria-label="Função">${opF(p.funcao)}</select>` : esc(p.funcao)}</td><td class="fn-u">${uni}</td>
      <td class="n">${e ? `<input class="cg-in ap-c" data-k="carga" inputmode="decimal" aria-label="Horas por semana" value="${(+p.carga).toLocaleString('pt-BR')}">` : apH(p.carga)}</td>
      <td class="n cg-v">${e ? `<input class="cg-in" data-k="valor" inputmode="decimal" aria-label="Valor por mês" value="${fiCampo(apValor(p, m))}">` : fiBRL(apValor(p, m))}</td>
      <td class="fn-u">${e ? `<select class="fn-in ap-m" data-k="de" aria-label="Entra em">${opM(p.de)}</select> a <select class="fn-in ap-m" data-k="ate" aria-label="Sai em">${opM(p.ate)}</select>` : FI_NM[p.de - 1].slice(0, 3) + ' a ' + FI_NM[p.ate - 1].slice(0, 3)}</td>
      <td class="n${c.d ? ' fi-neg' : ''}">${c.d ? '− ' + fiBRL(c.d) + `<small class="fi-nt">${apH(c.h)} sem atestado</small>` : '—'}</td><td class="n b">${fora ? '<span class="fn-nr">fora do período</span>' : fiBRL(c.t)}</td>
      ${admin ? `<td class="fn-del"><button class="cg-btn${apState.del === p.id ? ' fn-conf' : ''}" data-del="${p.id}">${apState.del === p.id ? 'Confirmar' : 'Remover'}</button></td>` : ''}</tr>`; };
  const cons = (t, uu, cor) => { const X = M12.map(i => AP_FUN.map(f => apSoma(L.filter(p => p.funcao === f), uu, i))), sm = (A, k) => A.reduce((a, x) => a + x[k], 0);
    const tr = (n, A) => `<td>${n}</td>${A.map(x => `<td class="n">${fiBRL(x.v)}</td>`).join('')}<td class="n">${sm(A, 'd') ? '− ' + fiBRL(sm(A, 'd')) : '—'}</td><td class="n b">${fiBRL(sm(A, 't'))}</td>`;
    const A = AP_FUN.map((_, k) => X.reduce((a, r) => ({v: a.v + r[k].v, d: a.d + r[k].d, t: a.t + r[k].t}), {v:0, d:0, t:0}));
    return `<div class="fn-cons"><h4 style="box-shadow:inset 0 3px 0 ${cor}">${t}</h4><div class="cg-scroll"><table class="cg-tab"><thead><tr><th>Mês</th><th class="n">Assessoria</th><th class="n">Monitoria</th><th class="n">Laboratório</th><th class="n">Faltas</th><th class="n">Folha do mês</th></tr></thead><tbody>${X.map((r, i) => `<tr>${tr('<b>' + FI_NM[i] + '</b>', r)}</tr>`).join('')}</tbody><tfoot><tr class="cg-tot">${tr('Ano', A)}</tr></tfoot></table></div></div>`; };
  const w = el('div', {class:'cg fn ap'}); root.appendChild(w);
  w.innerHTML = `<div class="cg-cards">${card('Pessoas', L.length, AP_FUN.map(f => L.filter(p => p.funcao === f).length + ' ' + ({'Assessoria':'assess.', 'Monitoria':'monit.', 'Laboratório de Redação':'lab.'})[f]).join(' · '))}${us.map(u => card('A pagar em ' + nm + ' · ' + u, fiBRL(apSoma(L, [u], m).t))).join('')}${dupla ? card('A pagar em ' + nm + ' · Total', fiBRL(S.t)) : ''}${card('Descontos em ' + nm, fiBRL(S.d), 'faltas sem atestado')}${card('Custo no ano', fiBRL(ano))}</div>
    ${edita ? `<div class="fn-form" id="apForm"><input id="apN" type="text" aria-label="Nome" placeholder="Nome" value="${esc(N.nome)}"><select id="apF" aria-label="Função"><option value="">Função…</option>${opF(N.funcao)}</select>
      ${UNITS.length === 2 ? ['Bessa', 'Sul'].map(u => `<label class="fn-ck"><input type="checkbox" id="ap${u}"${N[u.toLowerCase()] ? ' checked' : ''}> ${u}</label>`).join('') : ''}
      <label class="fn-ck">Horas/semana <input id="apC" class="ap-c" type="text" inputmode="decimal" value="${esc(N.carga)}"></label><label class="fn-ck">R$ por mês <input id="apV" class="ap-v" type="text" inputmode="decimal" value="${esc(N.valor)}"></label>
      <label class="fn-ck">Entra em <select id="apD">${opM(N.de)}</select></label><button class="cg-btn fn-add" id="apAdd">Adicionar</button><span class="fn-msg" role="alert">${esc(apState.msg)}</span></div>` : ''}
    <h3 class="cg-h3">Pessoas</h3><div class="cg-tools"><select id="apM" aria-label="Mês">${fiOpcMes(M)}</select>${UNITS.length === 2 ? `<div class="cg-seg" id="apU">${['Ambas', 'Bessa', 'Sul'].map(u => `<button data-u="${u}" class="${apState.uni === u ? 'on' : ''}">${u}</button>`).join('')}</div>` : ''}
      <select id="apFil" aria-label="Filtrar função"><option>Todas</option>${opF(apState.fun)}</select><input id="apQ" type="search" placeholder="Buscar pessoa" value="${esc(apState.q)}"><button class="cg-btn" id="apCsv">Baixar planilha (CSV)</button></div>
    <div class="cg-scroll"><table class="cg-tab fn-tab"><thead><tr><th>Nome</th><th>Função</th><th>Unidade</th><th class="n">Horas por<br>semana</th><th class="n cg-v">Valor<br>por mês</th><th>Recebe de</th><th class="n">Desconto<br>${nm}</th><th class="n">A pagar<br>${nm}</th>${admin ? '<th></th>' : ''}</tr></thead><tbody>${L.map(linha).join('') || '<tr><td colspan="9" class="fn-vazio">Ninguém com esse filtro.</td></tr>'}</tbody></table></div>
    <p class="cg-nota">Valor fixo por mês, sem 13º, férias ou 1/3 de férias.${edita ? ' Mudança de valor vale do mês escolhido em diante.' : ''} Falta sem atestado desconta: valor × horas perdidas ÷ (horas por semana × 4). As faltas são lançadas pela Supervisão no app Faltas e Aulas Extras. Quem atua nas duas unidades tem o valor dividido igualmente, e o desconto sai da unidade da falta.</p>
    <h3 class="cg-h3">Folha consolidada mês a mês</h3><div class="fn-grid">${us.map(u => cons('Habilis ' + u, [u], u === 'Bessa' ? '#51a8b1' : '#a53692')).join('')}${dupla ? cons('Total das duas unidades', us, '#fbb030') : ''}</div>${fiHistBox('apoio')}`;
  const $w = s => w.querySelector(s); fiHistLigar(w, 'apoio');
  $w('#apM').onchange = e => { apState.mes = e.target.value; render(); }; $w('#apFil').onchange = e => { apState.fun = e.target.value; render(); };
  const su = $w('#apU'); if (su) su.onclick = e => { const b = e.target.closest('button'); if (b) { apState.uni = b.dataset.u; render(); } };
  const i = $w('#apQ'); i.oninput = () => { apState.q = i.value; const p = i.selectionStart; render(); const n = $('#apQ'); n.focus(); n.setSelectionRange(p, p); };
  $w('#apCsv').onclick = () => fiCsv(`Folha_Assessores_Monitores_${M}.csv`, [['Nome', 'Função', 'Unidade', 'Horas por semana', 'Valor por mês', 'Desconto', 'A pagar']].concat(L.map(p => { const c = apSoma([p], us, m); return [p.nome, p.funcao, [p.bessa && 'Bessa', p.sul && 'Sul'].filter(Boolean).join(' e '), +p.carga, apValor(p, m), c.d, c.t]; })));
  if (!edita) return;
  const ler = () => { N.nome = $w('#apN').value; N.funcao = $w('#apF').value; N.carga = $w('#apC').value; N.valor = $w('#apV').value; N.de = +$w('#apD').value; if (UNITS.length === 2) { N.bessa = $w('#apBessa').checked; N.sul = $w('#apSul').checked; } else { N.bessa = UNITS[0] === 'Bessa'; N.sul = UNITS[0] === 'Sul'; } };
  w.querySelectorAll('#apForm input,#apForm select').forEach(x => x.addEventListener(x.type === 'text' ? 'input' : 'change', ler));
  $w('#apF').addEventListener('change', () => { N.carga = N.funcao && AP_CARGA[N.funcao] ? AP_CARGA[N.funcao].toLocaleString('pt-BR') : ''; if (AP_VALOR[N.funcao]) N.valor = AP_VALOR[N.funcao]; render(); });
  const salvar = async (p, ok) => { const er = !p.nome.trim() ? 'Digite o nome.' : !p.funcao ? 'Escolha a função.' : !(p.bessa || p.sul) ? 'Marque a unidade.' : !(p.carga > 0) ? 'Digite as horas por semana.' : p.valor == null || !(p.valor >= 0) ? 'Digite o valor por mês.' : p.ate < p.de ? 'O mês de saída vem antes do de entrada.' : '';
    if (er) { ok(er); return; } try { AP = await rpc('ap_salvar', {p: {...p, mes: m}}); FP = null; ok(''); } catch (e) { ok('Não foi possível salvar: ' + e.message); } };
  $w('#apAdd').onclick = () => { ler(); salvar({nome: N.nome, funcao: N.funcao, bessa: N.bessa, sul: N.sul, carga: fiNum(N.carga), valor: fiNum(N.valor), de: N.de, ate: 12}, er => { apState.msg = er; if (!er) apState.novo = apNovo(); render(); }); };
  w.querySelectorAll('tr[data-id] [data-k]').forEach(x => { x.onkeydown = e => { if (e.key === 'Enter' && x.type !== 'checkbox') x.blur(); }; x.onchange = () => { const tr = x.closest('tr'), p = AP.pessoas.find(y => y.id === tr.dataset.id), g = k => tr.querySelector(`[data-k="${k}"]`);
    salvar({id: p.id, nome: g('nome').value, funcao: g('funcao').value, bessa: g('bessa') ? g('bessa').checked : p.bessa, sul: g('sul') ? g('sul').checked : p.sul, carga: fiNum(g('carga').value), valor: fiNum(g('valor').value), de: +g('de').value, ate: +g('ate').value}, er => { if (er) { x.classList.add('err'); alertFn(er); } else render(); }); }; });
  w.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { const id = b.dataset.del;
    if (apState.del !== id) { apState.del = id; render(); setTimeout(() => { if (apState.del === id) { apState.del = null; if (state.tab === 'apoio') render(); } }, 5000); return; }
    apState.del = null; try { AP = await rpc('ap_remover', {p_id: id}); FP = null; render(); } catch (e) { alertFn('Não foi possível remover: ' + e.message); } });
}
(function apCss() { const s = document.createElement('style'); s.textContent = `.ap .fn-form #apN{min-width:200px;flex:1}.ap .fn-form .ap-c,.ap td .ap-c{width:64px;text-align:right}.ap .fn-form .ap-v{width:96px;text-align:right}.ap .fn-form select{min-width:0}.ap .fn-tab select.ap-m{min-width:0;width:68px}`; document.head.appendChild(s); })();
