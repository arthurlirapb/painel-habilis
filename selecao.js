/* =====================================================================
   App "Seleção de Assessores" do Painel de Desempenho Habilis (v1 · 21/12/2026)
   Inscrições do Processo Seletivo de Assessores 2027 (formulário público em
   /assessores/, exclusivo para ex-alunos; prazo 28/12/2026 às 18h).
   Supabase: tabela assessores_inscricoes, RPCs assessores_dados e
   assessores_atualizar (acesso por quem tem o app "assessores").
   Cada candidato tem status, data/hora da entrevista e observação; fica
   registrado quem alterou por último.
   ===================================================================== */
let SA = null, SA_ERR = '', SA_PROMISE = null;
const SA_STATUS = ['Inscrito', 'Selecionado para entrevista', 'Entrevistado', 'Aprovado', 'Não selecionado'];
const SA_COR = {'Inscrito': '#8a8a92', 'Selecionado para entrevista': '#fbb030', 'Entrevistado': '#51a8b1', 'Aprovado': '#2e9e5b', 'Não selecionado': '#a53692'};
const SA_LINK = 'https://arthurlirapb.github.io/painel-habilis/assessores/';
const saState = {q: '', st: 'Todos', ano: 'Todos', ord: 'recentes', abertos: {}, salvando: {}};
const saFmt = (iso, hora) => iso ? new Intl.DateTimeFormat('pt-BR', Object.assign({timeZone: 'America/Fortaleza', day: '2-digit', month: '2-digit'}, hora ? {hour: '2-digit', minute: '2-digit'} : {})).format(new Date(iso)).replace(',', ' às') : '';
/* timestamptz -> valor de <input type=datetime-local> no horário de Fortaleza (UTC-3, sem horário de verão) */
const saLocal = iso => iso ? new Date(new Date(iso).getTime() - 3 * 36e5).toISOString().slice(0, 16) : '';
const saIso = v => v ? v + ':00-03:00' : '';
const saFone = w => { const d = String(w || '').replace(/\D/g, ''); return d.length >= 10 && d.length <= 11 ? '55' + d : d; };
async function saCarregar(force) {
  if (SA && !force) return;
  if (!SA_PROMISE) SA_PROMISE = rpc('assessores_dados').then(r => { SA = r || {inscricoes: []}; SA_ERR = ''; })
    .catch(e => { SA_ERR = e.message; SA = {inscricoes: []}; }).finally(() => { SA_PROMISE = null; });
  return SA_PROMISE;
}
function saLista() {
  const q = saState.q.trim().toLowerCase();
  const L = (SA ? SA.inscricoes : [])
    .filter(i => saState.st === 'Todos' || i.status === saState.st)
    .filter(i => saState.ano === 'Todos' || i.ultimo_ano === saState.ano)
    .filter(i => !q || [i.nome, i.curso, i.faculdade, i.email, i.observacao].join(' ').toLowerCase().includes(q));
  if (saState.ord === 'recentes') L.sort((a, b) => b.criado_em.localeCompare(a.criado_em));
  else if (saState.ord === 'nome') L.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  else if (saState.ord === 'entrevista') L.sort((a, b) => (a.entrevista || '9999').localeCompare(b.entrevista || '9999') || a.nome.localeCompare(b.nome, 'pt-BR'));
  return L;
}
function tabAssessores(root) {
  if (!SA) { root.appendChild(el('div', {class: 'notice'}, 'Carregando as inscrições…')); saCarregar().then(() => state.tab === 'assessores' && render()); return; }
  const I = SA.inscricoes || [], L = saLista();
  const cont = s => I.filter(i => i.status === s).length;
  const aberto = SA.prazo && new Date() <= new Date(SA.prazo);
  const wrap = el('div', {class: 'cg sa'});
  const card = (t, v, s, cor) => `<div class="cg-card"${cor ? ` style="box-shadow:inset 0 3px 0 ${cor}"` : ''}><span>${t}</span><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`;
  const cards = card('Inscritos', I.length, aberto ? 'inscrições abertas até 28/12 às 18h' : 'inscrições encerradas em 28/12 às 18h', '#8a8a92')
    + card('Para entrevista', cont('Selecionado para entrevista'), 'entrevistas a partir de 04/01', '#fbb030')
    + card('Entrevistados', cont('Entrevistado'), '', '#51a8b1')
    + card('Aprovados', cont('Aprovado'), '', '#2e9e5b');
  /* cursos e faculdades mais comuns */
  const top = k => { const m = {}; I.forEach(i => { const v = String(i[k] || '').trim(); if (v) { const c = v.toUpperCase(); m[c] = m[c] || {v, n: 0}; m[c].n++; } });
    return Object.values(m).sort((a, b) => b.n - a.n).slice(0, 6).map(x => `<span class="sa-chip">${esc(x.v)} <b>${x.n}</b></span>`).join(''); };
  const perfil = I.length ? `<div class="sa-perfil"><div><h4>Cursos</h4>${top('curso')}</div><div><h4>Faculdades</h4>${top('faculdade')}</div></div>` : '';
  const anos = [...new Set(I.map(i => i.ultimo_ano))].sort((a, b) => b.localeCompare(a));
  const tools = `<div class="cg-tools">
    <input id="saQ" type="search" placeholder="Buscar nome, curso, faculdade…" value="${esc(saState.q)}">
    <select id="saSt"><option value="Todos">Todos os status</option>${SA_STATUS.map(s => `<option${s === saState.st ? ' selected' : ''}>${s}</option>`).join('')}</select>
    <select id="saAno"><option value="Todos">Todos os anos</option>${anos.map(a => `<option${a === saState.ano ? ' selected' : ''}>${esc(a)}</option>`).join('')}</select>
    <select id="saOrd"><option value="recentes"${saState.ord === 'recentes' ? ' selected' : ''}>Mais recentes</option><option value="nome"${saState.ord === 'nome' ? ' selected' : ''}>Nome (A–Z)</option><option value="entrevista"${saState.ord === 'entrevista' ? ' selected' : ''}>Data da entrevista</option></select>
    <button class="cg-btn" id="saCsv">Baixar planilha (CSV)</button>
    <button class="cg-btn" id="saLink">Copiar link do formulário</button>
    <button class="cg-btn" id="saRec">Atualizar</button></div>`;
  const itens = L.map(i => {
    const aberto = !!saState.abertos[i.id], longo = i.motivo.length > 260;
    const mot = longo && !aberto ? esc(i.motivo.slice(0, 260).replace(/\s+\S*$/, '')) + '…' : esc(i.motivo);
    const cor = SA_COR[i.status] || '#8a8a92';
    const quem = i.atualizado_em ? `<small class="sa-quem">Alterado por ${esc(String(i.atualizado_por || '').split(' ')[0])} em ${saFmt(i.atualizado_em, true)}</small>` : '';
    return `<article class="sa-item" data-id="${i.id}" style="border-left-color:${cor}">
      <div class="sa-head">
        <div class="sa-who"><b>${esc(i.nome)}</b><span>${esc(i.curso)} · ${esc(i.faculdade)}</span>
          <span class="sa-meta">Ex-aluno até <b>${esc(i.ultimo_ano)}</b> · inscrito em ${saFmt(i.criado_em, true)} · ${i.motivo.length} caracteres</span></div>
        <div class="sa-ct"><a href="https://wa.me/${saFone(i.whatsapp)}" target="_blank" rel="noopener" class="sa-wa">WhatsApp ${esc(i.whatsapp)}</a>
          <a href="mailto:${esc(i.email)}" class="sa-mail">${esc(i.email)}</a></div>
      </div>
      <p class="sa-mot">${mot}${longo ? ` <button class="sa-mais" data-mais="${i.id}">${aberto ? 'ver menos' : 'ler tudo'}</button>` : ''}</p>
      <div class="sa-ed">
        <label>Status<select data-k="status">${SA_STATUS.map(s => `<option${s === i.status ? ' selected' : ''}>${s}</option>`).join('')}</select></label>
        <label>Entrevista<input type="datetime-local" data-k="entrevista" value="${saLocal(i.entrevista)}"></label>
        <label class="sa-obs">Observação<input type="text" data-k="observacao" maxlength="500" placeholder="Anotações da seleção" value="${esc(i.observacao || '')}"></label>
        <span class="sa-ok" id="saOk${i.id}">${saState.salvando[i.id] || ''}</span>${quem}
      </div></article>`;
  }).join('');
  const vazio = !L.length ? `<div class="sa-vazio">${I.length ? 'Nenhum candidato com esse filtro.' : 'Nenhuma inscrição ainda. Compartilhe o link do formulário com os ex-alunos.'}</div>` : '';
  wrap.innerHTML = `<div class="cg-cards">${cards}</div>${SA_ERR ? `<div class="notice">Não foi possível carregar as inscrições: ${esc(SA_ERR)}</div>` : ''}
    <div class="sa-link">Formulário público: <a href="${SA_LINK}" target="_blank" rel="noopener">${SA_LINK.replace('https://', '')}</a></div>
    ${perfil}<h3 class="cg-h3">Candidatos${L.length !== I.length ? ` <small>(${L.length} de ${I.length})</small>` : ''}</h3>${tools}<div class="sa-lista">${itens}${vazio}</div>
    <p class="cg-nota">Inscrições pelo formulário público até 28/12 às 18h (depois disso ele fecha sozinho). Status, data da entrevista e observação ficam salvos para todos que têm este app.</p>`;
  root.appendChild(wrap);
  /* eventos */
  const w$ = s => wrap.querySelector(s);
  const q = w$('#saQ'); q.oninput = () => { saState.q = q.value; const p = q.selectionStart; render(); const n = $('#saQ'); if (n) { n.focus(); n.setSelectionRange(p, p); } };
  w$('#saSt').onchange = e => { saState.st = e.target.value; render(); };
  w$('#saAno').onchange = e => { saState.ano = e.target.value; render(); };
  w$('#saOrd').onchange = e => { saState.ord = e.target.value; render(); };
  w$('#saCsv').onclick = () => saCsv(L);
  w$('#saRec').onclick = async () => { await saCarregar(true); render(); };
  w$('#saLink').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(SA_LINK); b.textContent = 'Link copiado ✓'; } catch (_) { prompt('Copie o link:', SA_LINK); } setTimeout(() => { b.textContent = 'Copiar link do formulário'; }, 2500); };
  wrap.querySelectorAll('[data-mais]').forEach(b => b.onclick = () => { const id = b.dataset.mais; saState.abertos[id] = !saState.abertos[id]; render(); });
  wrap.querySelectorAll('.sa-item [data-k]').forEach(inp => inp.addEventListener('change', async () => {
    const art = inp.closest('.sa-item'), id = +art.dataset.id, g = k => art.querySelector(`[data-k="${k}"]`);
    const p = {id, status: g('status').value, entrevista: saIso(g('entrevista').value), observacao: g('observacao').value};
    const ok = art.querySelector('.sa-ok'); ok.textContent = 'Salvando…';
    try { SA = await rpc('assessores_atualizar', {p}); saState.salvando[id] = 'Salvo ✓'; render(); setTimeout(() => { delete saState.salvando[id]; const o = $('#saOk' + id); if (o) o.textContent = ''; }, 2500); }
    catch (e) { ok.textContent = 'Erro ao salvar: ' + e.message; ok.classList.add('err'); }
  }));
}
function saCsv(L) {
  const H = ['Inscrito em', 'Nome', 'WhatsApp', 'E-mail', 'Último ano no Habilis', 'Curso', 'Faculdade', 'Por que quer ser assessor', 'Status', 'Entrevista', 'Observação'];
  const R = L.map(i => [saFmt(i.criado_em, true), i.nome, i.whatsapp, i.email, i.ultimo_ano, i.curso, i.faculdade, i.motivo, i.status, saFmt(i.entrevista, true), i.observacao || '']);
  const csv = '\ufeff' + [H].concat(R).map(l => l.map(c => { c = String(c == null ? '' : c); return /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(';')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], {type: 'text/csv;charset=utf-8'})); a.download = 'Selecao_Assessores_2027_Habilis.csv'; a.click();
}
(function saCss() {
  const s = document.createElement('style');
  s.textContent = `
  .sa-link{font-size:.86rem;color:var(--ink-2);margin:6px 0 2px}.sa-link a{color:#a53692;font-weight:700;word-break:break-all}
  .sa-perfil{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;margin:10px 0 2px}
  .sa-perfil>div{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 12px}
  .sa-perfil h4{margin:0 0 8px;font-size:.84rem;color:var(--ink-2);text-transform:uppercase;letter-spacing:.06em}
  .sa-chip{display:inline-block;margin:0 6px 6px 0;padding:4px 10px;border-radius:999px;background:var(--surface);border:1px solid var(--line);font-size:.82rem}
  .sa-chip b{color:#a53692;margin-left:3px}
  .sa-lista{display:flex;flex-direction:column;gap:10px}
  .sa-item{background:var(--card);border:1px solid var(--line);border-left:5px solid #8a8a92;border-radius:12px;padding:12px 14px}
  .sa-head{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}
  .sa-who{display:flex;flex-direction:column;gap:2px;min-width:0}.sa-who>b{font-size:1.02rem}.sa-who>span{font-size:.88rem}
  .sa-meta{color:var(--ink-2);font-size:.8rem!important}
  .sa-ct{display:flex;flex-direction:column;align-items:flex-end;gap:4px;font-size:.84rem}
  .sa-wa{color:#1f9d55;font-weight:700;text-decoration:none}.sa-mail{color:var(--ink-2);text-decoration:none;word-break:break-all}
  .sa-mot{margin:10px 0;font-size:.9rem;line-height:1.5;white-space:pre-wrap;background:var(--surface);border-radius:9px;padding:9px 11px}
  .sa-mais{border:0;background:none;color:#a53692;font-weight:700;cursor:pointer;padding:0;font-size:.84rem}
  .sa-ed{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end}
  .sa-ed label{display:flex;flex-direction:column;gap:3px;font-size:.76rem;color:var(--ink-2);font-weight:600}
  .sa-ed select,.sa-ed input{padding:6px 8px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--ink);font-size:.86rem}
  .sa-obs{flex:1;min-width:200px}.sa-obs input{width:100%}
  .sa-ok{font-size:.8rem;color:#2e9e5b;font-weight:700}.sa-ok.err{color:#d93838}
  .sa-quem{font-size:.74rem;color:var(--ink-2);margin-left:auto}
  .sa-vazio{text-align:center;color:var(--ink-2);padding:26px;background:var(--card);border:1px dashed var(--line);border-radius:12px}
  @media (max-width:640px){.sa-ct{align-items:flex-start}.sa-quem{margin-left:0}}`;
  document.head.appendChild(s);
})();
