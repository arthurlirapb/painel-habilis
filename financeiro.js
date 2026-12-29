/* =====================================================================
   Módulo financeiro do Painel Habilis (v1 · 29/12/2026): partes comuns às
   folhas e a aba "Salário, FGTS e premiação" da Folha de Professores.
   Pagamento total (hora-aula) = salário + FGTS + premiação. O valor global
   não muda; a premiação é o que sobra. Banco: fin_prof_mes, fin_tarifas,
   func_salarios e fin_log (SQL em dev/v21/01_folhas_financeiro.sql).
   ===================================================================== */
const FI_ANO = 2027;
const FI_NM = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const FI_MES = FI_NM.map((_, i) => FI_ANO + '-' + String(i + 1).padStart(2, '0'));
const fiR2 = v => Math.round((v + Number.EPSILON) * 100) / 100;
const fiBRL = v => (v == null || isNaN(v)) ? '—' : (+v).toLocaleString('pt-BR', {style:'currency', currency:'BRL'});
const fiCampo = v => v == null ? '' : (+v).toLocaleString('pt-BR', {minimumFractionDigits:2, maximumFractionDigits:2});
const fiNum = t => { const s = String(t == null ? '' : t).trim().replace(/[R$\s]/g, ''); if (!s) return null; const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s); return isFinite(n) ? n : NaN; };
const fiHoje = () => new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10);
const fiMesAtual = () => { const m = fiHoje().slice(0, 7); return FI_MES.includes(m) ? m : FI_MES[0]; };
const fiOpcMes = sel => FI_MES.map((m, i) => `<option value="${m}"${m === sel ? ' selected' : ''}>${FI_NM[i]} ${FI_ANO}</option>`).join('');
/* dias trabalhados dos funcionários: segunda a sexta, fora feriados e recessos do Calendário 2027.
   Em julho os alunos estão de férias, mas os funcionários trabalham. */
const FI_FOLGAS = new Set(['01-01','02-08','02-09','02-10','03-25','03-26','04-21','05-01','05-27','06-24','06-25','08-05','09-07','10-12','10-18','11-02','11-15','11-20','12-08','12-24','12-25','12-31'].map(d => FI_ANO + '-' + d));
const fiDias = mes => { const r = [], [a, m] = mes.split('-').map(Number), n = new Date(Date.UTC(a, m, 0)).getUTCDate();
  for (let d = 1; d <= n; d++) { const iso = mes + '-' + String(d).padStart(2, '0'), w = new Date(iso + 'T12:00:00Z').getUTCDay(); if (w > 0 && w < 6 && !FI_FOLGAS.has(iso)) r.push(iso); } return r; };
/* vale-transporte do mês: 2 passagens por dia, pela tarifa em vigor em cada dia */
const FI_PASSAGENS = 2;
const fiTarifa = (iso, T) => { let v = 0; (T || []).forEach(t => { if (t.desde <= iso) v = +t.valor; }); return v; };
const fiVT = (mes, T) => fiR2(fiDias(mes).reduce((a, d) => a + FI_PASSAGENS * fiTarifa(d, T), 0));

/* ---------- divisão do Pagamento total dos professores ---------- */
let CG_DIV = [], CG_EDIV = [], CG_OC = [];
/* faltas sem atestado e aulas extras do mês, em horas-aula */
const fiOc = (prof, u, mes) => CG_OC.reduce((a, x) => { if (x.p === prof && x.u === u && x.d.startsWith(mes)) { if (x.t === 'extra') a.e += +x.ha; else if (!x.at) a.f += +x.ha; } return a; }, {f:0, e:0});
/* Pagamento total do mês: horário fixo − faltas sem atestado + aulas extras */
function fiPag(p, u, mes) { const v = CG_VAL && CG_VAL[p.nome] != null ? +CG_VAL[p.nome] : null, o = fiOc(p.nome, u, mes);
  if (v == null) return {total:null, f:0, e:0}; const f = fiR2(o.f * v), e = fiR2(o.e * v); return {total: fiR2(p.sem[u] * 4 * v - f + e), f, e, hf: o.f, he: o.e}; }
/* lançamento em vigor no mês: o do próprio mês ou o último anterior */
function fiLanc(prof, u, mes) { let r = null; CG_DIV.forEach(x => { if (x.p === prof && x.u === u && x.m <= mes && (!r || x.m > r.m)) r = x; }); return r; }
function fiDivide(total, l) {
  if (total == null || !l) return null;
  const s = +l.s, f = l.f == null ? fiR2(s * .08) : +l.f;
  return {s, f, p: fiR2(total - s - f), auto: l.f == null, m: l.m, o: l.o};
}
function fiLinhas(mes, us) {
  const L = [];
  CG_DATA.professores.forEach(p => us.forEach(u => { const g = fiPag(p, u, mes); if (!(p.sem[u] > 0) && !g.e) return;
    /* quem só deu aula extra nesta unidade não tem salário aqui: tudo é premiação */
    const l = fiLanc(p.nome, u, mes) || (p.sem[u] > 0 ? null : {s:0, f:0, m:mes, o:'extra'});
    L.push({p, u, total: g.total, g, d: fiDivide(g.total, l)}); }));
  return L;
}
const fiSoma = L => L.reduce((a, r) => { a.t += r.total || 0; if (r.d) { a.s += r.d.s; a.f += r.d.f; a.p += r.d.p; } else { a.a += r.total || 0; a.n++; } return a; }, {t:0, s:0, f:0, p:0, a:0, n:0});
const fiAbas = (id, abas, cur) => `<div class="cg-seg fi-abas" id="${id}">${abas.map(([k, n]) => `<button data-k="${k}" class="${cur === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;

function fiTelaDivisao(wrap) {
  const us = cgUnis(), dupla = us.length === 2, M = cgState.dmes || (cgState.dmes = fiMesAtual()), nome = FI_NM[+M.slice(5) - 1].toLowerCase();
  const q = normName(cgState.q), todas = fiLinhas(M, us), T = fiSoma(todas);
  let L = todas.filter(r => !q || normName(r.p.nome + ' ' + r.p.disc.join(' ')).includes(q));
  if (cgState.dfal) L = L.filter(r => !r.d || r.d.p < 0);
  L.sort((a, b) => a.p.nome.localeCompare(b.p.nome, 'pt') || a.u.localeCompare(b.u));
  const oc = todas.reduce((a, r) => { a.f += r.g.f; a.e += r.g.e; return a; }, {f:0, e:0});
  const neg = todas.filter(r => r.d && r.d.p < 0).length;
  const card = (t, v, s) => `<div class="cg-card"><span>${t}</span><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`;
  const S = fiSoma(L);
  const linha = r => { const e = CG_EDIV.includes(r.u) && r.p.sem[r.u] > 0, d = r.d, herd = d && d.m !== M;
    const inS = e ? `<input class="cg-in" data-c="s" inputmode="decimal" aria-label="Salário de ${esc(r.p.nome)}, ${r.u}" value="${d ? fiCampo(d.s) : ''}" placeholder="R$ 0,00">` : fiBRL(d && d.s);
    const inF = e ? `<input class="cg-in" data-c="f" inputmode="decimal" aria-label="FGTS de ${esc(r.p.nome)}, ${r.u}"${d ? '' : ' disabled'} value="${d && !d.auto ? fiCampo(d.f) : ''}" placeholder="${d ? fiCampo(d.f) : '8%'}">` : fiBRL(d && d.f);
    const nota = !d ? '' : herd ? `valendo desde ${FI_NM[+d.m.slice(5) - 1].toLowerCase()}` : d.o === 'extra' ? 'só aula extra aqui' : d.o === 'arquivo' ? 'do arquivo da contabilidade' : 'lançado neste mês';
    return `<tr data-p="${esc(r.p.nome)}" data-u="${r.u}"><td class="cg-nome"><b>${esc(r.p.nome)}</b><small>${esc(r.p.disc.join(' · '))}</small></td><td><span class="cg-t u-${r.u.toLowerCase()}">${r.u}</span></td><td class="n b">${fiBRL(r.total)}${r.g.f ? `<small class="fi-nt fi-neg">− ${fiBRL(r.g.f)} em faltas</small>` : ''}${r.g.e ? `<small class="fi-nt">+ ${fiBRL(r.g.e)} em aulas extras</small>` : ''}</td>
      <td class="n${e ? ' cg-v' : ''}">${inS}${nota ? `<small class="fi-nt">${nota}</small>` : ''}</td><td class="n${e ? ' cg-v' : ''}">${inF}${d && d.auto ? '<small class="fi-nt">8% do salário</small>' : ''}</td>
      <td class="n b${d && d.p < 0 ? ' fi-neg' : ''}">${d ? fiBRL(d.p) : '<span class="fi-pend">a lançar</span>'}${d && d.p < 0 ? '<small class="fi-nt">passa do total</small>' : ''}</td></tr>`; };
  const ano = us.map(u => { const X = FI_MES.map(m => fiSoma(fiLinhas(m, [u]))), A = X.reduce((a, x) => { 'tsfpa'.split('').forEach(k => a[k] += x[k]); return a; }, {t:0, s:0, f:0, p:0, a:0});
    const tr = x => `<td class="n b">${fiBRL(x.t)}</td><td class="n">${fiBRL(x.s)}</td><td class="n">${fiBRL(x.f)}</td><td class="n">${fiBRL(x.p)}</td><td class="n">${x.a ? fiBRL(x.a) : '—'}</td>`;
    return `<div class="fn-cons"><h4 style="box-shadow:inset 0 3px 0 ${u === 'Bessa' ? '#51a8b1' : '#a53692'}">Habilis ${u}</h4><div class="cg-scroll"><table class="cg-tab"><thead><tr><th>Mês</th><th class="n">Pagamento total</th><th class="n">Salário</th><th class="n">FGTS</th><th class="n">Premiação</th><th class="n">A dividir</th></tr></thead><tbody>${X.map((x, i) => `<tr><td><b>${FI_NM[i]}</b></td>${tr(x)}</tr>`).join('')}</tbody><tfoot><tr class="cg-tot"><td>Ano</td>${tr(A)}</tr></tfoot></table></div></div>`; }).join('');
  const filtroU = UNITS.length === 2 ? `<div class="cg-seg" id="cgUni">${['Ambas','Bessa','Sul'].map(u => `<button data-u="${u}" class="${cgState.uni === u ? 'on' : ''}">${u}</button>`).join('')}</div>` : '';
  wrap.innerHTML = `<div class="cg-tools"><select id="fiMes" aria-label="Mês">${fiOpcMes(M)}</select>${filtroU}<input id="cgQ" type="search" placeholder="Buscar professor ou disciplina" value="${esc(cgState.q)}">
      <label class="fn-ck"><input type="checkbox" id="fiFal"${cgState.dfal ? ' checked' : ''}> Só pendentes</label><button class="cg-btn" id="fiCsv">Baixar planilha (CSV)</button></div>
    <div class="cg-cards">${card('Pagamento total', fiBRL(T.t), 'pela hora-aula, em ' + nome)}${card('Salário', fiBRL(T.s))}${card('FGTS', fiBRL(T.f))}${card('Premiação', fiBRL(T.p), 'o que sobra')}${card('A dividir', fiBRL(T.a), T.n ? T.n + ' sem salário lançado' : 'tudo lançado')}</div>
    ${oc.f || oc.e ? `<div class="cg-aviso">Em ${nome}: ${oc.f ? `faltas sem atestado descontaram <b>${fiBRL(oc.f)}</b>` : ''}${oc.f && oc.e ? ' e ' : ''}${oc.e ? `aulas extras somaram <b>${fiBRL(oc.e)}</b> na premiação` : ''}. Os valores acima já consideram isso.</div>` : ''}
    ${neg ? `<div class="cg-aviso">Em ${neg} linha${neg > 1 ? 's' : ''}, salário e FGTS passam do Pagamento total. Confira o salário ou a hora-aula.</div>` : ''}
    <div class="cg-scroll"><table class="cg-tab fi-div"><thead><tr><th>Professor</th><th>Unidade</th><th class="n">Pagamento<br>total</th><th class="n">Salário</th><th class="n">FGTS</th><th class="n">Premiação</th></tr></thead><tbody>${L.map(linha).join('') || '<tr><td colspan="6" class="fn-vazio">Nenhum professor com esse filtro.</td></tr>'}</tbody>
      <tfoot><tr class="cg-tot"><td>Total</td><td></td><td class="n">${fiBRL(S.t)}</td><td class="n">${fiBRL(S.s)}</td><td class="n">${fiBRL(S.f)}</td><td class="n">${fiBRL(S.p)}</td></tr></tfoot></table></div>
    <p class="cg-nota">Premiação = Pagamento total − salário − FGTS. O Pagamento total do mês já desconta as faltas sem atestado e soma as aulas extras, lançadas no app Faltas e Aulas Extras. ${CG_EDIV.length ? 'O salário lançado vale do mês escolhido em diante, até outro lançamento. O FGTS é calculado em 8% do salário; digite outro valor se a contabilidade informar diferente. Para voltar aos 8%, apague o campo. ' : ''}A ajuda de custo de Campina Grande fica fora desta conta e é paga à parte. 13º, férias e INSS não estão incluídos.</p>
    <h3 class="cg-h3">Divisão mês a mês</h3><div class="fn-grid">${ano}</div>${fiHistBox('carga')}`;
  wrap.querySelector('#fiMes').onchange = e => { cgState.dmes = e.target.value; render(); };
  wrap.querySelector('#fiFal').onchange = e => { cgState.dfal = e.target.checked; render(); };
  const i = wrap.querySelector('#cgQ'); i.oninput = () => { cgState.q = i.value; const p = i.selectionStart; render(); const n = $('#cgQ'); if (n) { n.focus(); n.setSelectionRange(p, p); } };
  const su = wrap.querySelector('#cgUni'); if (su) su.onclick = e => { const b = e.target.closest('button'); if (b) { cgState.uni = b.dataset.u; render(); } };
  wrap.querySelector('#fiCsv').onclick = () => fiCsv(`Folha_Professores_Divisao_${M}.csv`, [['Professor', 'Unidade', 'Desconto por faltas', 'Aulas extras', 'Pagamento total', 'Salário', 'FGTS', 'Premiação']].concat(L.map(r => [r.p.nome, r.u, r.g.f, r.g.e, r.total, r.d && r.d.s, r.d && r.d.f, r.d && r.d.p])));
  wrap.querySelectorAll('.fi-div tr[data-p] input').forEach(inp => {
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); });
    inp.addEventListener('change', async () => {
      const tr = inp.closest('tr'), g = c => fiNum(tr.querySelector(`[data-c="${c}"]`).value), s = g('s'), f = g('f');
      if (Number.isNaN(s) || Number.isNaN(f) || s < 0 || f < 0) { inp.classList.add('err'); alertMsg('Valor inválido. Use o formato 1.234,56.'); return; }
      const at = fiLanc(tr.dataset.p, tr.dataset.u, M);
      if (s == null && at && at.m !== M) { alertMsg('Este salário vem de ' + FI_NM[+at.m.slice(5) - 1].toLowerCase() + '. Para apagar, escolha esse mês. Para zerar daqui em diante, digite 0.'); render(); return; }
      inp.disabled = true;
      /* salário novo sem FGTS digitado agora: volta para os 8% */
      const fg = inp.dataset.c === 's' ? null : f;
      try { cgReceber(await rpc('fin_prof_salvar', {p: {professor: tr.dataset.p, unidade: tr.dataset.u, mes: M, salario: s, fgts: s == null ? null : fg}})); render(); }
      catch (e) { inp.disabled = false; inp.classList.add('err'); alertMsg('Não foi possível salvar: ' + e.message); }
    });
  });
  fiHistLigar(wrap, 'carga');
}
function fiCsv(nome, linhas) {
  const c = v => { const s = v == null ? '' : typeof v === 'number' ? String(fiR2(v)).replace('.', ',') : String(v); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + linhas.map(l => l.map(c).join(';')).join('\n')], {type:'text/csv;charset=utf-8'})); a.download = nome; a.click();
}
/* ---------- histórico de alterações (não aparece para a Tesouraria) ---------- */
const fiVeHist = () => !!USER && USER.papel !== 'tesouraria' && !USER.unidade;
const fiHistBox = app => fiVeHist() ? `<details class="cg-como fi-hist" data-app="${app}"><summary>Últimas alterações</summary><div>Carregando…</div></details>` : '';
function fiHistLigar(w, app) {
  const d = w.querySelector('.fi-hist'); if (!d) return;
  const v = o => !o ? '—' : [o.salario != null && fiBRL(o.salario), o.fgts != null && 'FGTS ' + fiBRL(o.fgts), o.valor != null && fiBRL(o.valor), o.funcao && esc(o.funcao), o.ferias && 'férias em ' + FI_NM[o.ferias - 1].toLowerCase(), o.vt != null && (o.vt ? 'com VT' : 'sem VT'), o.carga != null && o.carga + ' h/semana', o.de && FI_NM[o.de - 1].slice(0, 3) + ' a ' + FI_NM[o.ate - 1].slice(0, 3)].filter(Boolean).join(' · ');
  d.addEventListener('toggle', async () => { if (!d.open) return; const b = d.querySelector('div');
    try { const H = await rpc('fin_historico', {p_app: app});
      b.innerHTML = H.length ? `<div class="cg-scroll"><table class="cg-tab"><thead><tr><th>Quando</th><th>Quem</th><th>O quê</th><th>Antes</th><th>Depois</th></tr></thead><tbody>${H.map(h => `<tr><td>${new Date(h.em).toLocaleString('pt-BR', {timeZone:'America/Fortaleza', dateStyle:'short', timeStyle:'short'})}</td><td>${esc(h.login)}</td><td><b>${esc(h.alvo)}</b>${h.unidade ? ' · ' + esc(h.unidade) : ''}<br><small>${esc(h.acao)}</small></td><td>${v(h.antes)}</td><td>${v(h.depois)}</td></tr>`).join('')}</tbody></table></div>` : 'Nenhuma alteração registrada desde 29/12/2026.';
    } catch (e) { b.textContent = 'Não foi possível carregar: ' + e.message; } });
}
(function fiCss() { const s = document.createElement('style'); s.textContent = `
  .fi-abas{margin-bottom:14px;max-width:100%;overflow-x:auto}.fi-abas button{white-space:nowrap;padding:9px 16px;font-weight:600}
  .fi-nt{display:block;font-size:.72rem;font-weight:400;color:var(--ink-2);margin-top:2px;white-space:nowrap}.fi-neg{color:var(--flag-bad)}.fi-pend{color:var(--ink-2);font-weight:400;font-size:.82rem}
  .fi-div td{vertical-align:middle}.fi-div .cg-t.u-bessa{color:#2f8a93;font-weight:600}.fi-div .cg-t.u-sul{color:#a53692;font-weight:600}
  .fi-hist>div{margin-top:8px}.fi-vt{display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:.86rem;margin:0 0 10px}.fi-vt input,.fi-vt select{padding:7px 10px;border:1px solid var(--line);border-radius:9px;background:var(--surface);color:var(--ink);font-size:.86rem}.fi-vt input[inputmode]{width:90px;text-align:right}
  @media(max-width:640px){.fn-grid{grid-template-columns:minmax(0,1fr)!important}}`; document.head.appendChild(s); })();
