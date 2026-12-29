/* =====================================================================
   App "Faltas e Aulas Extras" do Painel Habilis (v1 · 29/12/2026)
   A Supervisão (Taciana no Bessa, Lorenna no Sul) e o Arthur lançam; o
   Financeiro só vê, sem abrir atestado. Falta sem atestado anexado desconta
   as horas-aula na Folha de Professores; com o PDF, não. Aula extra entra na
   premiação, pela hora-aula de quem deu a aula. Aulas de cada dia vêm do
   aula a aula (acompanhamento-2027.json). SQL em dev/v21/02_faltas.sql.
   ===================================================================== */
let FP = null, FP_J = null, FP_ERR = '', FP_P = null;
const fpNovo = () => ({tipo:'falta', u:'', prof:'', sub:'', de:'', ate:'', off:{}, outras:'', pes:'', horas:'', at:null, pdf:null, obs:''});
const fpState = {aba:'', f:fpNovo(), mes:'', fil:'todos', q:'', msg:'', err:'', env:false};
const fpBr = d => d.split('-').reverse().join('/'), FP_DS = ['dom','seg','ter','qua','qui','sex','sáb'];
const fpDia = d => FP_DS[new Date(d + 'T12:00:00Z').getUTCDay()] + ', ' + fpBr(d).slice(0, 5);
const fpH = v => (+v).toLocaleString('pt-BR', {maximumFractionDigits:1}) + ' h/a';
const fpHa = h => h.startsWith('15h–16h') ? 1 : 2;   /* Inglês/Espanhol da 3ª série = 1; os demais blocos = 2 */
async function fpCarregar(force) {
  if (FP && FP_J && !force) return;
  if (!FP_P) FP_P = Promise.all([FP_J ? FP_J : fetch('acompanhamento-2027.json?v=20261215').then(r => { if (!r.ok) throw new Error('aula a aula não encontrado'); return r.json(); }), rpc('fp_dados')])
    .then(([j, r]) => { FP_J = j; FP = r; FP_ERR = ''; }).catch(e => { FP_ERR = e.message; }).finally(() => { FP_P = null; });
  return FP_P;
}
/* aulas de um professor na unidade, dia a dia; turmas juntas no mesmo horário contam uma vez */
function fpAulas(prof, u, de, ate) {
  const D = {};
  FP_J.tabelas.forEach(t => { if (t.p !== prof || t.u !== u) return; t.aulas.forEach(a => { if (a[1] < de || a[1] > ate) return;
    const L = D[a[1]] = D[a[1]] || [], x = L.find(y => y.h === a[2]); if (x) { if (!x.t.includes(t.t)) x.t += ' e ' + t.t; } else L.push({h: a[2], t: t.t, d: t.d, ha: fpHa(a[2])}); }); });
  return Object.keys(D).sort().map(d => ({data: d, aulas: D[d].sort((a, b) => parseInt(a.h) - parseInt(b.h))}));
}
const fpAte = f => f.tipo === 'falta' && f.ate ? f.ate : f.de;
function fpEscolha() {
  const f = fpState.f, u = UNITS.length === 1 ? UNITS[0] : f.u, base = f.tipo === 'falta' ? f.prof : f.sub, ate = fpAte(f);
  const dias = u && base && f.de && ate >= f.de ? fpAulas(base, u, f.de, ate) : [];
  const out = dias.map(d => ({data: d.data, aulas: d.aulas.filter(a => !f.off[d.data + a.h])}));
  const n = parseInt(f.outras) || 0;
  if (n > 0 && f.de) { let d = out.find(x => x.data === f.de); if (!d) out.unshift(d = {data: f.de, aulas: []}); d.aulas = d.aulas.concat({h:'', t:'', d: n + (n > 1 ? ' outras aulas' : ' outra aula'), ha: n * 2}); }
  const sel = out.filter(d => d.aulas.length);
  return {u, base, dias, sel, ha: sel.reduce((a, d) => a + d.aulas.reduce((x, y) => x + y.ha, 0), 0), n: sel.reduce((a, d) => a + d.aulas.reduce((x, y) => x + (y.h ? 1 : y.ha / 2), 0), 0)};
}
const fpDrive = c => fetch(SB_URL + '/functions/v1/atestado-professor', {method: 'POST', headers: authHeaders(SESSION && SESSION.access_token), body: JSON.stringify(c)});
function fpMudou(r) { FP = r; CG_VAL = null; AP = null; }   /* a Folha de Professores relê os lançamentos */
async function fpAnexar(grupo, arq) {
  if (fpState.env) return; fpState.env = true; fpState.err = ''; fpState.msg = 'Enviando o atestado ao Drive…'; render();
  try { const pdf = await atLerPdf(arq), r = await fpDrive({grupo, pdf}), j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(j.erro || 'sem resposta do Drive'); await fpCarregar(true); CG_VAL = null; AP = null; fpState.msg = 'Atestado guardado. Esta falta não desconta ✓'; }
  catch (e) { fpState.msg = ''; fpState.err = 'A falta está lançada, mas o atestado não foi enviado: ' + e.message + '. Enquanto ele não for anexado em Lançamentos, a falta conta como desconto.'; }
  fpState.env = false; render();
}
async function fpAbrir(grupo) {
  const j = window.open('', '_blank'); if (j) j.document.body.textContent = 'Abrindo o atestado…';
  try { const r = await fpDrive({grupo, abrir: true}); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).erro || 'sem resposta do Drive'); const u = URL.createObjectURL(await r.blob()); if (j) j.location.replace(u); else el('a', {href: u, download: 'atestado.pdf'}).click(); setTimeout(() => URL.revokeObjectURL(u), 6e4); }
  catch (e) { if (j) j.close(); fpState.err = 'Não consegui abrir o atestado: ' + e.message + '.'; render(); }
}
function tabFaltas(root) {
  if (FP_ERR) { root.appendChild(el('div', {class:'notice'}, 'Não foi possível carregar: ' + esc(FP_ERR))); return; }
  if (!FP || !FP_J) { root.appendChild(el('div', {class:'notice'}, 'Carregando faltas e aulas extras…')); fpCarregar().then(() => state.tab === 'faltas' && render()); return; }
  const lanca = FP.eu.lanca; if (!fpState.aba || !lanca) fpState.aba = lanca ? (fpState.aba || 'lancar') : 'lista';
  const w = el('div', {class:'cg fp'}); root.appendChild(w);
  w.innerHTML = (lanca ? fiAbas('fpAba', [['lancar', 'Lançar'], ['lista', 'Lançamentos']], fpState.aba) : '') + (fpState.msg ? `<p class="fp-ok" role="status">${esc(fpState.msg)}</p>` : '') + (fpState.err ? `<div class="notice" role="alert">${esc(fpState.err)}</div>` : '') + '<div id="fpC"></div>';
  const ab = w.querySelector('#fpAba'); if (ab) ab.onclick = e => { const b = e.target.closest('button'); if (b) { fpState.aba = b.dataset.k; fpState.msg = fpState.err = ''; render(); } };
  (fpState.aba === 'lancar' ? fpForm : fpLista)(w.querySelector('#fpC'));
}
/* assessores, monitores e Laboratório de Redação: uma falta por dia, em horas */
function fpFormApoio(c, seg, liga) {
  const f = fpState.f, u = UNITS.length === 1 ? UNITS[0] : f.u, P = FP.apoio.filter(p => u && (u === 'Bessa' ? p.bessa : p.sul)), p = P.find(x => x.id === f.pes), h = fiNum(f.horas);
  c.innerHTML = `<div class="panel fp-form">${seg('fpT', FP_TIPOS, f.tipo)}${UNITS.length === 2 ? `<div class="fp-l"><span>Unidade</span>${seg('fpU', [['Bessa', 'Bessa'], ['Sul', 'Sul']], f.u)}</div>` : ''}
    <div class="at-form"><label class="g2">Quem faltou<select id="fpPes"${u ? '' : ' disabled'}><option value="">${!u ? 'Escolha a unidade antes' : P.length ? 'Escolha a pessoa…' : 'Ninguém cadastrado nesta unidade'}</option>${P.map(x => `<option value="${x.id}"${x.id === f.pes ? ' selected' : ''}>${esc(x.nome)} · ${esc(x.funcao)}</option>`).join('')}</select></label>
      <label>Dia<input id="fpDe" type="date" min="2027-01-01" max="2027-12-31" value="${f.de}"></label><label>Horas perdidas<input id="fpHr" type="text" inputmode="decimal" placeholder="ex.: 2,5" value="${esc(f.horas)}"></label></div>
    ${p ? `<p class="cg-nota">${esc(p.nome)} trabalha ${apH(p.carga)} por semana.</p>` : ''}
    <div class="fp-l"><span>Tem atestado?</span>${seg('fpAt', [['sim', 'Sim'], ['nao', 'Não']], f.at)}</div>${f.at === 'sim' ? fpCampoPdf() : ''}
    <label class="fp-obs">Observação (opcional, sem motivo médico)<input id="fpObs" maxlength="300" value="${esc(f.obs)}"></label>
    ${p && h > 0 && f.at ? `<p class="fp-ef">${f.at === 'sim' ? '<b>Não desconta</b>, porque tem atestado.' : `<b>Desconta ${apH(h)}</b>, ${Math.min(100, h / (p.carga * 4) * 100).toLocaleString('pt-BR', {maximumFractionDigits:1})}% do valor do mês.`}</p>` : ''}
    <button class="cg-btn fp-go" id="fpGo"${fpState.env ? ' disabled' : ''}>Lançar falta</button></div>
    <p class="cg-nota">O desconto é proporcional à carga do mês (horas por semana × 4). Quem não aparece na lista precisa ser cadastrado na Folha de Assessores e Monitores.</p>`;
  liga(); const $w = s => c.querySelector(s), on = (s, k) => { $w(s).onchange = e => { f[k] = e.target.value; fpState.msg = fpState.err = ''; render(); }; };
  on('#fpPes', 'pes'); on('#fpDe', 'de'); on('#fpHr', 'horas');
  $w('#fpGo').onclick = async () => { fpState.msg = ''; fpState.err = !u ? 'Escolha a unidade.' : !p ? 'Escolha a pessoa.' : !f.de ? 'Escolha o dia.' : !(h > 0 && h <= 12) ? 'Digite as horas perdidas, até 12.' : !f.at ? 'Responda se tem atestado.' : f.at === 'sim' && !f.pdf ? FP_SEMPDF : ''; if (fpState.err) return render();
    const pdf = f.pdf; if (pdf) { try { await atLerPdf(pdf); } catch (e) { fpState.err = 'Confira o PDF: ' + e.message + '.'; return render(); } }
    fpState.env = true; render();
    try { const r = await rpc('ap_falta_lancar', {p: {pessoa: p.id, unidade: u, data: f.de, horas: h, obs: f.obs}}); fpMudou(r); fpState.env = false; fpState.f = {...fpNovo(), tipo: 'apoio', u: f.u}; if (pdf) return fpAnexar(r.grupo, pdf); fpState.msg = `Falta de ${p.nome} lançada ✓`; }
    catch (e) { fpState.env = false; fpState.err = 'Não foi possível lançar: ' + e.message; } render(); };
}
const FP_TIPOS = [['falta', 'O professor faltou'], ['extra', 'O professor deu aula extra'], ['apoio', 'Assessor, monitor ou laboratório faltou']];
const FP_SEMPDF = 'Anexe o atestado em PDF. Se ele ainda não chegou, marque Não e anexe depois em Lançamentos.';
const fpCampoPdf = () => FP.drive ? `<label class="fp-pdf">Atestado em PDF, até 8 MB <input id="fpPdf" type="file" accept="application/pdf,.pdf"></label>${fpState.f.pdf ? `<p class="cg-nota">Escolhido: <b>${esc(fpState.f.pdf.name)}</b></p>` : ''}` : '<div class="cg-aviso">O Google Drive não está ligado. Arthur liga na aba Google Drive do app Assessoria.</div>';
function fpForm(c) {
  const f = fpState.f, X = fpEscolha(), falta = f.tipo === 'falta', P = CG_DATA.professores.map(p => p.nome).sort((a, b) => a.localeCompare(b, 'pt'));
  const daU = P.filter(n => { const p = CG_DATA.professores.find(x => x.nome === n); return X.u && p.sem[X.u] > 0; });
  const op = (L, v, t) => `<option value="">${t}</option>` + L.map(n => `<option${n === v ? ' selected' : ''}>${esc(n)}</option>`).join('');
  const seg = (id, L, v) => `<div class="cg-seg" id="${id}">${L.map(([k, n]) => `<button type="button" data-k="${k}" class="${v === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  const liga = () => { const $w = s => c.querySelector(s), sg = (s, fn) => { const e = $w(s); if (e) e.onclick = v => { const b = v.target.closest('button'); if (b) { fn(b.dataset.k); fpState.msg = fpState.err = ''; render(); } }; };
    sg('#fpT', k => { fpState.f = {...fpNovo(), tipo: k, u: f.u, ...(k === 'extra' ? {sub: f.sub, de: f.de} : {})}; }); sg('#fpU', k => { Object.assign(f, {u: k, prof: '', sub: '', pes: '', off: {}}); }); sg('#fpAt', k => { f.at = k; if (k === 'nao') f.pdf = null; });
    const ob = $w('#fpObs'); if (ob) ob.oninput = () => { f.obs = ob.value; }; const ar = $w('#fpPdf'); if (ar) ar.onchange = () => { f.pdf = ar.files[0] || null; render(); }; };
  if (f.tipo === 'apoio') return fpFormApoio(c, seg, liga);
  const pronto = X.u && f.prof && f.de && (falta || f.sub);
  const lista = !pronto ? '' : `<fieldset class="fp-dias"><legend>${falta ? 'Aulas que o professor não deu' : 'Aulas de ' + esc(f.sub) + ' que ele deu'}</legend>
      ${X.dias.map(d => `<div class="fp-d"><b>${fpDia(d.data)}</b>${d.aulas.map(a => `<label class="fn-ck"><input type="checkbox" data-a="${d.data + a.h}"${f.off[d.data + a.h] ? '' : ' checked'}> ${esc(a.h)} · ${esc(a.t)} · ${esc(a.d)}</label>`).join('')}</div>`).join('') || `<p class="cg-nota">O aula a aula não tem aula ${falta ? 'dele' : 'de ' + esc(f.sub)} ${f.ate && falta && f.ate !== f.de ? 'nesse período' : 'nesse dia'}. Se houve, informe abaixo.</p>`}
      <label class="fp-out">Outras aulas em ${fpBr(f.de)}, fora da lista <input id="fpOut" type="number" min="0" max="7" value="${esc(f.outras)}" placeholder="0"></label></fieldset>`;
  const efeito = !pronto || !X.ha ? '' : falta
    ? (f.at === 'sim' ? '<b>Não desconta</b>, porque tem atestado.' : f.at === 'nao' ? `<b>Desconta ${fpH(X.ha)}</b> da Folha de Professores.` : '')
    : `<b>Soma ${fpH(X.ha)}</b> na premiação de ${esc(f.prof)}.`;
  c.innerHTML = `<div class="panel fp-form">${seg('fpT', FP_TIPOS, f.tipo)}
    ${UNITS.length === 2 ? `<div class="fp-l"><span>Unidade</span>${seg('fpU', [['Bessa', 'Bessa'], ['Sul', 'Sul']], f.u)}</div>` : ''}
    <div class="at-form"><label class="g2">${falta ? 'Quem faltou' : 'Quem deu a aula'}<select id="fpP"${X.u ? '' : ' disabled'}>${op(falta ? daU : P, f.prof, X.u ? 'Escolha o professor…' : 'Escolha a unidade antes')}</select></label>
      ${falta ? '' : `<label class="g2">Quem ele substituiu<select id="fpS"${X.u ? '' : ' disabled'}>${op(daU.filter(n => n !== f.prof), f.sub, 'Escolha o professor…')}</select></label>`}
      <label>${falta ? 'Primeiro dia' : 'Dia da aula'}<input id="fpDe" type="date" min="2027-01-01" max="2027-12-31" value="${f.de}"></label>${falta ? `<label>Último dia (se mais de um)<input id="fpAte" type="date" min="${f.de || '2027-01-01'}" max="2027-12-31" value="${f.ate}"></label>` : ''}</div>
    ${lista}
    ${falta && pronto ? `<div class="fp-l"><span>Tem atestado?</span>${seg('fpAt', [['sim', 'Sim'], ['nao', 'Não']], f.at)}</div>
      ${f.at === 'sim' ? fpCampoPdf() : ''}` : ''}
    ${pronto ? `<label class="fp-obs">Observação (opcional, sem motivo médico)<input id="fpObs" maxlength="300" value="${esc(f.obs)}"></label>` : ''}
    ${efeito ? `<p class="fp-ef">${X.n} aula${X.n > 1 ? 's' : ''}, ${fpH(X.ha)}. ${efeito}</p>` : ''}
    <button class="cg-btn fp-go" id="fpGo"${fpState.env ? ' disabled' : ''}>${falta ? 'Lançar falta' : 'Lançar aula extra'}</button></div>
    <p class="cg-nota">Cada aula da grade vale 2 horas-aula; Inglês e Espanhol da 3ª série, das 15h às 16h, valem 1. Falta não é reposta: com atestado não há desconto; sem atestado, desconta. Se o atestado chegar depois, anexe em Lançamentos e o desconto sai.</p>`;
  const $w = s => c.querySelector(s), on = (s, k, fn) => { const e = $w(s); if (e) e.onchange = () => { f[k] = e.value; if (fn) fn(); fpState.msg = fpState.err = ''; render(); }; };
  liga();
  const limpa = () => { f.off = {}; }; on('#fpP', 'prof', () => { if (falta) limpa(); if (f.sub === f.prof) f.sub = ''; }); on('#fpS', 'sub', limpa); on('#fpDe', 'de', () => { limpa(); if (f.ate && f.ate < f.de) f.ate = ''; }); on('#fpAte', 'ate', limpa); on('#fpOut', 'outras');
  c.querySelectorAll('[data-a]').forEach(k => k.onchange = () => { f.off[k.dataset.a] = !k.checked; render(); });
  $w('#fpGo').onclick = async () => {
    const er = !X.u ? 'Escolha a unidade.' : !f.prof ? 'Escolha o professor.' : !falta && !f.sub ? 'Escolha quem foi substituído.' : !f.de ? 'Escolha o dia.' : falta && f.ate && f.ate < f.de ? 'O último dia vem antes do primeiro.' : !X.ha ? 'Marque pelo menos uma aula.' : falta && !f.at ? 'Responda se tem atestado.' : falta && f.at === 'sim' && !f.pdf ? FP_SEMPDF : '';
    fpState.msg = ''; fpState.err = er; if (er) return render();
    const pdf = f.pdf; if (pdf) { try { await atLerPdf(pdf); } catch (e) { fpState.err = 'Confira o PDF: ' + e.message + '.'; return render(); } }
    fpState.env = true; render();
    try { const r = await rpc('fp_lancar', {p: {tipo: f.tipo, unidade: X.u, professor: f.prof, substituido: f.sub || null, obs: f.obs, dias: X.sel.map(d => ({data: d.data, aulas: d.aulas}))}});
      fpMudou(r); fpState.env = false; const ant = {...f}; fpState.f = {...fpNovo(), u: f.u};
      if (pdf) return fpAnexar(r.grupo, pdf);
      fpState.msg = falta ? `Falta de ${ant.prof} lançada ✓ Se alguém o substituiu, escolha "O professor deu aula extra".` : `Aula extra de ${ant.prof} lançada ✓`;
      if (falta) Object.assign(fpState.f, {sub: ant.prof, de: ant.de}); }
    catch (e) { fpState.env = false; fpState.err = 'Não foi possível lançar: ' + e.message; }
    render();
  };
}
function fpLista(c) {
  const lanca = FP.eu.lanca, TD = FP.lista.concat((FP.apoio_faltas || []).map(x => ({...x, id: 'a' + x.id, tipo: 'falta', ap: true, ha: 0, aulas: []}))).sort((a, b) => b.d.localeCompare(a.d)), meses = [...new Set(TD.map(x => x.d.slice(0, 7)))].sort(); if (fpState.mes && !meses.includes(fpState.mes)) fpState.mes = '';
  const q = normName(fpState.q), base = TD.filter(x => (!fpState.mes || x.d.startsWith(fpState.mes)) && (!q || normName(x.p + ' ' + (x.sub || '')).includes(q)));
  const F = {todos: () => true, sem: x => x.tipo === 'falta' && !x.pdf, com: x => x.tipo === 'falta' && x.pdf, extra: x => x.tipo === 'extra'}, L = base.filter(F[fpState.fil]);
  const card = (t, k) => { const B = base.filter(F[k]); const pf = B.filter(x => !x.ap), ap = B.filter(x => x.ap); return `<div class="cg-card"><span>${t}</span><b>${B.length} dia${B.length === 1 ? '' : 's'}</b><small>${[pf.length && fpH(pf.reduce((a, x) => a + +x.ha, 0)) + ' de professores', ap.length && apH(ap.reduce((a, x) => a + +x.h, 0)) + ' da equipe'].filter(Boolean).join(' · ') || 'nada lançado'}</small></div>`; };
  const st = x => x.tipo === 'extra' ? '<span class="badge ok">Aula extra</span>' : x.pdf ? '<span class="badge neutral">Falta com atestado</span>' : '<span class="badge bad">Falta sem atestado</span>';
  c.innerHTML = `<div class="cg-tools"><select id="fpM" aria-label="Mês"><option value="">Todos os meses</option>${meses.map(m => `<option value="${m}"${m === fpState.mes ? ' selected' : ''}>${FI_NM[+m.slice(5) - 1]} ${m.slice(0, 4)}</option>`).join('')}</select>
      <select id="fpF" aria-label="Tipo">${[['todos', 'Tudo'], ['sem', 'Faltas sem atestado'], ['com', 'Faltas com atestado'], ['extra', 'Aulas extras']].map(([k, n]) => `<option value="${k}"${k === fpState.fil ? ' selected' : ''}>${n}</option>`).join('')}</select>
      <input id="fpQ" type="search" placeholder="Buscar pessoa" value="${esc(fpState.q)}"><button class="cg-btn" id="fpCsv">Baixar planilha (CSV)</button></div>
    <div class="cg-cards">${card('Descontam', 'sem')}${card('Não descontam', 'com')}${card('Aulas extras', 'extra')}</div>
    <div class="cg-scroll"><table class="cg-tab"><thead><tr><th>Dia</th><th>Quem</th><th>Unidade</th><th>Situação</th><th>Aulas</th><th class="n">Horas</th>${lanca ? '<th></th>' : ''}</tr></thead><tbody>${L.map(x => `<tr data-id="${x.id}" data-g="${x.g}"><td><b>${fpDia(x.d)}</b></td><td class="cg-nome"><b>${esc(x.p)}</b>${x.ap ? `<small>${esc(x.fun)}</small>` : ''}${x.sub ? `<small>no lugar de ${esc(x.sub)}</small>` : ''}${x.obs ? `<small>${esc(x.obs)}</small>` : ''}</td><td>${x.u}</td><td>${st(x)}</td><td><small>${x.aulas.map(a => esc([a.h, a.t, a.d].filter(Boolean).join(' · '))).join('<br>')}</small></td><td class="n b">${x.tipo === 'extra' ? '+' : x.pdf ? '' : '−'}${x.ap ? apH(x.h) : fpH(x.ha)}</td>
      ${lanca ? `<td class="fp-ac">${x.tipo === 'falta' ? (x.pdf ? '<button class="cg-btn" data-ac="abrir">Ver atestado</button>' : `<button class="cg-btn" data-ac="anexar"${fpState.env ? ' disabled' : ''}>Anexar atestado</button>`) : ''}<button class="cg-btn" data-ac="excluir">Excluir</button></td>` : ''}</tr>`).join('') || `<tr><td colspan="7" class="fn-vazio">${TD.length ? 'Nada com esse filtro.' : 'Nenhuma falta ou aula extra lançada ainda.'}</td></tr>`}</tbody></table></div>
    <p class="cg-nota">O valor em reais aparece na Folha de Professores: a falta sem atestado reduz o Pagamento total do mês e a aula extra soma na premiação. O desconto de assessores, monitores e laboratório aparece na folha deles.${lanca ? ' O atestado anexado vale para todos os dias do mesmo lançamento.' : ' Só a Supervisão abre os atestados.'}</p>`;
  const $w = s => c.querySelector(s); $w('#fpM').onchange = e => { fpState.mes = e.target.value; render(); }; $w('#fpF').onchange = e => { fpState.fil = e.target.value; render(); };
  const i = $w('#fpQ'); i.oninput = () => { fpState.q = i.value; const p = i.selectionStart; render(); const n = $('#fpQ'); n.focus(); n.setSelectionRange(p, p); };
  $w('#fpCsv').onclick = () => fiCsv('Faltas_e_Aulas_Extras_2027.csv', [['Dia', 'Nome', 'Função', 'Unidade', 'Tipo', 'Atestado', 'Substituiu', 'Horas-aula', 'Horas']].concat(L.map(x => [fpBr(x.d), x.p, x.ap ? x.fun : 'Professor', x.u, x.tipo === 'extra' ? 'aula extra' : 'falta', x.tipo === 'extra' ? '' : x.pdf ? 'sim' : 'não', x.sub || '', x.ap ? '' : +x.ha, x.ap ? +x.h : ''])));
  c.querySelectorAll('[data-ac]').forEach(b => b.onclick = async () => { const tr = b.closest('tr'), g = tr.dataset.g, x = TD.find(y => String(y.id) === tr.dataset.id); fpState.msg = fpState.err = '';
    if (b.dataset.ac === 'abrir') return fpAbrir(g);
    if (b.dataset.ac === 'anexar') { const a = el('input', {type: 'file', accept: 'application/pdf,.pdf', style: 'display:none'}); document.body.appendChild(a); a.onchange = () => { const k = a.files[0]; a.remove(); if (k) fpAnexar(g, k); }; a.oncancel = () => a.remove(); a.click(); return; }
    if (!confirm(`Excluir ${x.tipo === 'extra' ? 'a aula extra' : 'a falta'} de ${x.p} em ${fpBr(x.d)}?` + (x.pdf ? ' O PDF continua guardado no Drive.' : ''))) return;
    try { fpMudou(await rpc(x.ap ? 'ap_falta_excluir' : 'fp_excluir', {p_id: x.ap ? +x.id.slice(1) : x.id})); fpState.msg = 'Lançamento excluído ✓'; } catch (e) { fpState.err = 'Não foi possível excluir: ' + e.message; } render(); });
}
(function fpCss() { const s = document.createElement('style'); s.textContent = `
  .fp-form{display:flex;flex-direction:column;gap:12px;align-items:flex-start;max-width:860px}.fp-form .at-form{width:100%;margin:0}.fp-l{display:flex;gap:10px;align-items:center;font-size:.86rem;font-weight:600}
  .fp-dias{border:1px solid var(--line);border-radius:10px;padding:10px 14px;width:100%;margin:0;max-height:420px;overflow:auto}.fp-dias legend{font-size:.84rem;font-weight:700;padding:0 6px}.fp-d{padding:7px 0;border-bottom:1px solid var(--line);display:flex;flex-direction:column;gap:5px}.fp-d .fn-ck{white-space:normal}
  .fp-out{display:flex;gap:8px;align-items:center;font-size:.86rem;margin-top:10px;flex-wrap:wrap}.fp-out input{width:70px}.fp-out input,.fp-obs input{padding:7px 10px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--ink);font-size:.88rem}.fp-obs,.fp-pdf{display:flex;flex-direction:column;gap:4px;font-size:.8rem;font-weight:600;color:var(--ink-2);width:100%}
  .fp-ef{margin:0;padding:9px 12px;border-radius:9px;background:var(--surface-2);font-size:.9rem}.fp-go{background:#a53692;border-color:#a53692;color:#fff;font-weight:700;padding:10px 18px}.fp-go:disabled{opacity:.5}.fp-ok{color:var(--ok);font-weight:700;font-size:.9rem;margin:0 0 10px}
  .fp td{vertical-align:middle}.fp-ac{white-space:nowrap}.fp-ac .cg-btn{padding:6px 10px;font-size:.8rem}.fp-ac .cg-btn+.cg-btn{margin-left:6px}`; document.head.appendChild(s); })();
