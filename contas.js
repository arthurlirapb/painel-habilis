/* =====================================================================
   App "Contas a Pagar" e aba Notificações do Painel Habilis (v1 · 29/12/2026)
   Fornecedores (valor fixo ou variável, todo mês ou uma vez), boleto em PDF
   com leitura de código de barras, QR code e Pix (boletos.js), e pagamento
   com comprovante. Quem atende as duas unidades tem o custo dividido ao meio.
   Aviso para inserir o boleto: 10 dias antes do vencimento.
   Banco: cp_fornecedores, cp_contas, nt_feitos; arquivos no bucket privado
   "financeiro" (migração v21_contas_a_pagar).
   ===================================================================== */
const CTP_CAT = ['Aluguel', 'Água', 'Energia', 'Internet e telefone', 'Impostos e taxas', 'Material didático', 'Sistemas', 'Contabilidade e jurídico', 'Marketing', 'Limpeza e materiais', 'Manutenção', 'Encargos da folha', 'Tarifas bancárias', 'Empréstimos', 'Pró-labore', 'Outros'];
const CTP_FORMA = {boleto: 'Boleto', pix: 'Pix ou transferência', debito: 'Débito automático'}, CTP_AVISO = 10;
const ctpNovo = () => ({nome:'', categoria:'', bessa:false, sul:false, fixo:true, valor:'', forma:'boleto', chave:'', rep:'mes', dia:'', unica:'', de:+fiMesAtual().slice(5), ate:12, obs:''});
let CTP = null, CTP_ERR = '', CTP_P = null;
const ctpState = {aba:'mes', mes:null, uni:'Ambas', fil:'todas', q:'', edit:null, f:ctpNovo(), abre:null, lido:null, pag:{}, col:'', msg:'', err:'', env:false, del:null};
async function ctpCarregar(force) {
  if (CTP && !force) return;
  if (!CTP_P) CTP_P = rpc('cp_dados').then(r => { if (!r || !r.forn) throw new Error('resposta vazia do banco'); CTP = r; CTP_ERR = ''; }).catch(e => { CTP_ERR = e.message; }).finally(() => { CTP_P = null; });
  return CTP_P;
}
const ctpBr = d => d ? d.split('-').reverse().join('/') : '—', ctpDif = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5);
const ctpUn = f => f.bessa && f.sul ? 'Bessa e Sul (metade cada)' : f.bessa ? 'Bessa' : 'Sul';
/* contas de um mês: o que o fornecedor prevê + o que já foi lançado */
function ctpDoMes(mes) {
  const L = [], ult = new Date(Date.UTC(+mes.slice(0, 4), +mes.slice(5), 0)).getUTCDate(), hoje = fiHoje();
  CTP.forn.forEach(f => { const c = CTP.contas.find(x => x.forn === f.id && x.mes === mes) || null, m = +mes.slice(5);
    const prev = f.ativo && (f.unica ? f.unica.startsWith(mes) : m >= f.de && m <= f.ate), tem = c && (c.pago_em || c.boleto || c.linha || c.pix); if (!prev && !tem) return;
    const venc = (c && c.venc) || f.unica || mes + '-' + String(Math.min(f.dia || ult, ult)).padStart(2, '0'), pago = !!(c && c.pago_em), cod = !!(c && (c.boleto || c.linha || c.pix)) || f.forma !== 'boleto';
    const valor = pago ? +c.pago_valor : c && c.valor != null ? +c.valor : f.valor != null ? +f.valor : null, dias = ctpDif(venc, hoje);
    L.push({f, c, mes, venc, pago, cod, valor, dias, est: !pago && !(c && c.valor != null) && !f.fixo,
      st: pago ? 'paga' : dias < 0 ? 'vencida' : !cod && dias <= CTP_AVISO ? 'boleto' : dias === 0 ? 'hoje' : cod && f.forma === 'boleto' ? 'pronta' : 'futura'}); });
  return L.sort((a, b) => a.venc.localeCompare(b.venc) || a.f.nome.localeCompare(b.f.nome, 'pt'));
}
const CTP_ST = {paga: ['ok', 'Paga'], vencida: ['bad', 'Vencida'], hoje: ['warn', 'Vence hoje'], boleto: ['warn', 'Inserir boleto'], pronta: ['neutral', 'Pronta para pagar'], futura: ['neutral', 'A vencer']};
const ctpParte = (r, us) => r.valor == null ? 0 : us.reduce((a, u) => a + (u === 'Bessa' ? r.f.bessa : r.f.sul) * r.valor / (r.f.bessa && r.f.sul ? 2 : 1), 0);
const ctpUnis = () => UNITS.length === 1 ? UNITS : ctpState.uni === 'Ambas' ? ['Bessa', 'Sul'] : [ctpState.uni];
/* ---------- arquivos (bucket privado) ---------- */
async function ctpSubir(r, tipo, arq) {
  const ext = {'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg'}[arq.type]; if (!ext || (tipo === 'boleto' && ext !== 'pdf')) throw new Error(tipo === 'boleto' ? 'o boleto precisa ser um PDF' : 'use PDF, PNG ou JPG');
  if (arq.size > 8388608) throw new Error('o arquivo passa de 8 MB');
  const {id} = await rpc('cp_conta', {p: {acao: 'abrir', forn: r.f.id, mes: r.mes}}), nome = `${id}/${tipo}-${Array.from(crypto.getRandomValues(new Uint8Array(12)), x => (x % 36).toString(36)).join('')}.${ext}`;
  const h = authHeaders(SESSION && SESSION.access_token); const x = await fetch(SB_URL + '/storage/v1/object/financeiro/' + nome, {method: 'POST', headers: {apikey: h.apikey, Authorization: h.Authorization, 'Content-Type': arq.type}, body: arq});
  if (!x.ok) throw new Error((await x.json().catch(() => ({}))).message || 'o arquivo não foi aceito'); return nome;
}
async function ctpAbrir(nome) {
  const j = window.open('', '_blank'); if (j) j.document.body.textContent = 'Abrindo…';
  try { const h = authHeaders(SESSION && SESSION.access_token), x = await fetch(SB_URL + '/storage/v1/object/authenticated/financeiro/' + nome, {headers: {apikey: h.apikey, Authorization: h.Authorization}}); if (!x.ok) throw new Error('arquivo indisponível');
    const u = URL.createObjectURL(await x.blob()); if (j) j.location.replace(u); else el('a', {href: u, download: nome.split('/')[1]}).click(); setTimeout(() => URL.revokeObjectURL(u), 6e4); }
  catch (e) { if (j) j.close(); ctpState.err = 'Não consegui abrir: ' + e.message + '.'; render(); }
}
async function ctpFaz(fn, ok) { if (ctpState.env) return; ctpState.env = true; ctpState.err = ctpState.msg = ''; render(); try { const r = await fn(); if (r) CTP = r; ctpState.msg = ok; } catch (e) { ctpState.err = e.message.charAt(0).toUpperCase() + e.message.slice(1) + '.'; } ctpState.env = false; render(); }
function tabContas(root) {
  if (CTP_ERR) { root.appendChild(el('div', {class:'notice'}, 'Não foi possível carregar: ' + esc(CTP_ERR))); return; }
  if (!CTP) { root.appendChild(el('div', {class:'notice'}, 'Carregando as contas…')); ctpCarregar().then(() => state.tab === 'contas' && render()); return; }
  const w = el('div', {class:'cg cp'}); root.appendChild(w);
  w.innerHTML = fiAbas('cpAba', [['mes', 'Contas do mês'], ['forn', 'Fornecedores'], ['ano', 'Ano']], ctpState.aba) + (ctpState.msg ? `<p class="fp-ok" role="status">${esc(ctpState.msg)}</p>` : '') + (ctpState.err ? `<div class="notice" role="alert">${esc(ctpState.err)}</div>` : '') + '<div id="cpC"></div>';
  w.querySelector('#cpAba').onclick = e => { const b = e.target.closest('button'); if (b) { Object.assign(ctpState, {aba: b.dataset.k, msg: '', err: ''}); render(); } };
  ({mes: ctpMes, forn: ctpForn, ano: ctpAno})[ctpState.aba](w.querySelector('#cpC'));
}
const ctpSegU = () => UNITS.length === 2 ? `<div class="cg-seg" id="cpU">${['Ambas', 'Bessa', 'Sul'].map(u => `<button data-u="${u}" class="${ctpState.uni === u ? 'on' : ''}">${u}</button>`).join('')}</div>` : '';
const ctpLigaU = c => { const s = c.querySelector('#cpU'); if (s) s.onclick = e => { const b = e.target.closest('button'); if (b) { ctpState.uni = b.dataset.u; render(); } }; };
function ctpMes(c) {
  const M = ctpState.mes || (ctpState.mes = fiMesAtual()), us = ctpUnis(), ed = CTP.eu.edita, q = normName(ctpState.q), nm = FI_NM[+M.slice(5) - 1].toLowerCase();
  const T = ctpDoMes(M).filter(r => us.some(u => u === 'Bessa' ? r.f.bessa : r.f.sul)), F = {todas: () => true, abertas: r => !r.pago, boleto: r => r.st === 'boleto' || (r.st === 'vencida' && !r.cod), vencida: r => r.st === 'vencida', paga: r => r.pago};
  const L = T.filter(F[ctpState.fil]).filter(r => !q || normName(r.f.nome + ' ' + r.f.categoria).includes(q)), som = A => A.reduce((a, r) => a + ctpParte(r, us), 0), semV = T.filter(r => r.valor == null).length;
  const card = (t, v, s) => `<div class="cg-card"><span>${t}</span><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`, pg = T.filter(r => r.pago), vc = T.filter(r => r.st === 'vencida');
  c.innerHTML = `<div class="cg-tools"><select id="cpM" aria-label="Mês">${fiOpcMes(M)}</select>${ctpSegU()}<select id="cpF" aria-label="Situação">${[['todas', 'Todas'], ['abertas', 'Em aberto'], ['boleto', 'Falta o boleto'], ['vencida', 'Vencidas'], ['paga', 'Pagas']].map(([k, n]) => `<option value="${k}"${k === ctpState.fil ? ' selected' : ''}>${n}</option>`).join('')}</select><input id="cpQ" type="search" placeholder="Buscar fornecedor" value="${esc(ctpState.q)}"><button class="cg-btn" id="cpCsv">Baixar planilha (CSV)</button></div>
    <div class="cg-cards">${card('Contas de ' + nm, fiBRL(som(T)), T.length + ' conta' + (T.length === 1 ? '' : 's') + (semV ? ` · ${semV} sem valor` : ''))}${card('Pago', fiBRL(som(pg)), pg.length + ' paga' + (pg.length === 1 ? '' : 's'))}${card('Em aberto', fiBRL(som(T) - som(pg)))}${card('Vencido', fiBRL(som(vc)), vc.length ? vc.length + ' em atraso' : 'nada em atraso')}</div>
    <div class="cp-lista">${L.map(r => ctpLinha(r, us, ed)).join('') || `<div class="panel fn-vazio">${CTP.forn.length ? 'Nenhuma conta com esse filtro.' : ed ? 'Nenhum fornecedor cadastrado. Comece pela aba Fornecedores.' : 'Nenhum fornecedor cadastrado ainda.'}</div>`}</div>${fiHistBox('contas')}`;
  const $w = s => c.querySelector(s); ctpLigaU(c); fiHistLigar(c, 'contas');
  $w('#cpM').onchange = e => { ctpState.mes = e.target.value; ctpState.abre = null; render(); }; $w('#cpF').onchange = e => { ctpState.fil = e.target.value; render(); };
  const i = $w('#cpQ'); i.oninput = () => { ctpState.q = i.value; const p = i.selectionStart; render(); const n = $('#cpQ'); n.focus(); n.setSelectionRange(p, p); };
  $w('#cpCsv').onclick = () => fiCsv(`Contas_a_Pagar_${M}.csv`, [['Fornecedor', 'Categoria', 'Unidade', 'Vencimento', 'Valor da conta', 'Parte ' + us.join(' + '), 'Situação', 'Pago em', 'Código de barras', 'Pix']].concat(L.map(r => [r.f.nome, r.f.categoria, ctpUn(r.f), ctpBr(r.venc), r.valor, r.valor == null ? null : ctpParte(r, us), CTP_ST[r.st][1], r.pago ? ctpBr(r.c.pago_em) : '', r.c && r.c.linha ? boFmt(r.c.linha) : '', (r.c && r.c.pix) || ''])));
  c.querySelectorAll('.cp-it').forEach(it => ctpLigaIt(it, L.find(r => r.f.id === it.dataset.f)));
}
function ctpLinha(r, us, ed) {
  const f = r.f, c = r.c || {}, S = CTP_ST[r.st], ab = ctpState.abre && ctpState.abre.f === f.id ? ctpState.abre.k : '', quando = r.pago ? 'paga em ' + ctpBr(c.pago_em) : r.dias < 0 ? `há ${-r.dias} dia${r.dias === -1 ? '' : 's'}` : r.dias === 0 ? 'hoje' : `em ${r.dias} dia${r.dias === 1 ? '' : 's'}`;
  const cod = (t, v, k) => `<div class="cp-cod"><span>${t}</span><code>${esc(k === 'linha' ? boFmt(v) : v.length > 90 ? v.slice(0, 60) + '…' + v.slice(-14) : v)}</code><button class="cg-btn" data-cp="${esc(v)}">Copiar</button></div>`;
  const pend = !r.pago && ed, dir = f.bessa && f.sul && us.length === 1;
  let form = '';
  if (ab === 'boleto' && pend) { const X = ctpState.lido;
    form = `<div class="cp-form">${X && X.lendo ? '<p>Lendo o PDF…</p>' : X ? `${X.linha || X.pix ? '<p class="fp-ok">Encontrei no PDF. Confira com o boleto antes de salvar.</p>' : '<div class="cg-aviso">Não encontrei código de barras nem Pix neste PDF. Cole o código abaixo, ou salve só o arquivo.</div>'}
        ${X.linha ? cod('Código de barras', X.linha, 'linha') : ''}${X.pix ? cod('Pix copia e cola', X.pix, 'pix') : ''}${X.nome ? `<p class="cg-nota">Quem recebe o Pix: <b>${esc(X.nome)}</b></p>` : ''}${X.avisos.map(a => `<div class="cg-aviso">${esc(a)}</div>`).join('')}
        <div class="at-form"><label>Valor<input id="cpV" inputmode="decimal" value="${esc(X.valorTxt)}" placeholder="0,00"></label><label>Vencimento<input id="cpD" type="date" min="2026-12-01" max="2028-02-28" value="${X.venc || ''}"></label></div>` : ''}
      ${X && X.lendo ? '' : `<label class="fp-pdf">${X ? 'Trocar o PDF' : 'Boleto em PDF, até 8 MB'}<input id="cpA" type="file" accept="application/pdf,.pdf"></label><label class="fp-obs">Ou cole a linha digitável, o código de barras ou o Pix<input id="cpK" value="${esc(ctpState.col)}" autocomplete="off"></label>
      <div class="cp-ac"><button class="cg-btn fp-go" data-ac="bsalvar"${ctpState.env || !X ? ' disabled' : ''}>Salvar</button><button class="cg-btn" data-ac="fechar">Cancelar</button></div>`}</div>`; }
  if (ab === 'pagar' && pend) form = `<div class="cp-form"><div class="at-form"><label>Pago em<input id="cpPd" type="date" max="${fiHoje()}" value="${ctpState.pag.data}"></label><label>Valor pago<input id="cpPv" inputmode="decimal" value="${esc(ctpState.pag.valor)}" placeholder="0,00"></label></div>
      <label class="fp-pdf">Comprovante (PDF, PNG ou JPG, até 8 MB)<input id="cpPa" type="file" accept="application/pdf,image/png,image/jpeg"></label>${ctpState.pag.arq ? `<p class="cg-nota">Escolhido: <b>${esc(ctpState.pag.arq.name)}</b></p>` : ''}<div class="cp-ac"><button class="cg-btn fp-go" data-ac="psalvar"${ctpState.env ? ' disabled' : ''}>Confirmar pagamento</button><button class="cg-btn" data-ac="fechar">Cancelar</button></div></div>`;
  return `<article class="panel cp-it st-${r.st}" data-f="${f.id}"><div class="cp-top"><div><b>${esc(f.nome)}</b><small>${esc(f.categoria)} · ${ctpUn(f)} · ${CTP_FORMA[f.forma]}${f.obs ? ' · ' + esc(f.obs) : ''}</small></div><div class="cp-v"><b>${r.valor == null ? 'valor a informar' : fiBRL(r.valor)}</b>${r.est && r.valor != null ? '<small>valor previsto</small>' : ''}${dir && r.valor != null ? `<small>${fiBRL(ctpParte(r, us))} desta unidade</small>` : ''}</div><div class="cp-q"><span class="badge ${S[0]}">${S[1]}</span><small>vence ${ctpBr(r.venc)} · ${quando}</small></div></div>
    ${!r.pago && c.linha ? cod('Código de barras', c.linha, 'linha') : ''}${!r.pago && c.pix ? cod('Pix copia e cola', c.pix, 'pix') : ''}${!r.pago && f.forma === 'pix' && f.chave ? cod('Chave Pix ou conta', f.chave, 'chave') : ''}
    ${form || `<div class="cp-ac">${pend && f.forma !== 'debito' ? `<button class="cg-btn${r.cod ? '' : ' cp-pri'}" data-ac="boleto">${c.boleto || c.linha || c.pix ? 'Trocar boleto' : f.forma === 'pix' ? 'Lançar cobrança em PDF' : 'Inserir boleto'}</button>` : ''}${pend ? `<button class="cg-btn${r.cod ? ' cp-pri' : ''}" data-ac="pagar">Marcar como paga</button>` : ''}${c.boleto ? '<button class="cg-btn" data-ac="verb">Ver boleto</button>' : ''}${c.comp ? '<button class="cg-btn" data-ac="verc">Ver comprovante</button>' : ''}${r.pago && !c.comp ? '<small class="muted">Pagamento lido no extrato</small>' : ''}${r.pago && ed && c.comp ? '<button class="cg-btn" data-ac="desfazer">Desfazer pagamento</button>' : ''}</div>`}</article>`;
}
function ctpLigaIt(it, r) {
  const $w = s => it.querySelector(s), X = ctpState.lido, fecha = () => Object.assign(ctpState, {abre: null, lido: null, col: '', pag: {}});
  const usa = d => { const av = [...(d.avisos || [])], esp = r.c && r.c.valor != null ? null : r.f.fixo ? +r.f.valor : null;
    if (d.valor && esp && Math.abs(d.valor - esp) > .005) av.push(`O boleto é de ${fiBRL(d.valor)}, mas o valor cadastrado é ${fiBRL(esp)}.`);
    if (d.venc && !d.venc.startsWith(r.mes)) av.push(`O boleto vence em ${ctpBr(d.venc)}, fora do mês desta conta.`);
    if (d.venc && d.venc < fiHoje()) av.push('Este boleto já está vencido.');
    const dup = d.linha && CTP.contas.find(c => c.linha === d.linha && !(c.forn === r.f.id && c.mes === r.mes)); if (dup) av.push('Este mesmo código já foi lançado em outra conta.');
    ctpState.lido = {...d, avisos: av, venc: d.venc || r.venc, valorTxt: fiCampo(d.valor || (r.f.fixo ? r.valor : null))}; };
  it.querySelectorAll('[data-cp]').forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.cp); b.textContent = 'Copiado ✓'; setTimeout(() => { b.textContent = 'Copiar'; }, 2000); } catch (_) { prompt('Copie o código:', b.dataset.cp); } });
  const ar = $w('#cpA'); if (ar) ar.onchange = async () => { const a = ar.files[0]; if (!a) return; ctpState.err = ''; ctpState.lido = {lendo: true, avisos: []}; render();
    try { if (a.size > 8388608) throw new Error('o arquivo passa de 8 MB'); const d = await boLer(a); usa(d); ctpState.lido.arq = a; } catch (e) { ctpState.lido = null; ctpState.err = 'Não consegui ler o boleto: ' + e.message + '.'; } render(); };
  const k = $w('#cpK'); if (k) k.onchange = () => { ctpState.col = k.value; ctpState.err = ''; const d = boColado(k.value); if (!k.value.trim()) return; if (!d) { ctpState.err = 'Este código não confere. Copie de novo, sem faltar números.'; return render(); } const A = X || {avisos: []};
    usa({linha: d.linha || A.linha || null, pix: d.pix || A.pix || null, valor: d.valor || A.valor || null, venc: d.venc || A.venc || null, nome: d.pix ? '' : A.nome, avisos: []}); ctpState.lido.arq = A.arq; render(); };
  const v = $w('#cpV'); if (v) v.oninput = () => { X.valorTxt = v.value; }; const d = $w('#cpD'); if (d) d.onchange = () => { X.venc = d.value; };
  const pd = $w('#cpPd'); if (pd) { pd.onchange = () => { ctpState.pag.data = pd.value; }; $w('#cpPv').oninput = e => { ctpState.pag.valor = e.target.value; }; $w('#cpPa').onchange = e => { ctpState.pag.arq = e.target.files[0] || null; render(); }; }
  it.querySelectorAll('[data-ac]').forEach(b => b.onclick = () => { const a = b.dataset.ac, base = {forn: r.f.id, mes: r.mes};
    if (a === 'verb') return ctpAbrir(r.c.boleto); if (a === 'verc') return ctpAbrir(r.c.comp);
    if (a === 'fechar') { fecha(); ctpState.err = ''; return render(); }
    if (a === 'boleto') { fecha(); ctpState.abre = {f: r.f.id, k: 'boleto'}; ctpState.err = ctpState.msg = ''; return render(); }
    if (a === 'pagar') { fecha(); ctpState.abre = {f: r.f.id, k: 'pagar'}; ctpState.pag = {data: fiHoje(), valor: fiCampo(r.valor), arq: null}; ctpState.err = ctpState.msg = ''; return render(); }
    if (a === 'desfazer') { if (confirm(`Desfazer o pagamento de ${r.f.nome}? A conta volta para "em aberto" e o comprovante sai dela.`)) ctpFaz(() => rpc('cp_conta', {p: {...base, acao: 'desfazer'}}), 'Pagamento desfeito ✓'); return; }
    if (a === 'bsalvar') { const vl = fiNum(X.valorTxt); if (!(vl > 0)) { ctpState.err = 'Digite o valor do boleto.'; return render(); } if (!X.venc) { ctpState.err = 'Informe o vencimento.'; return render(); }
      return ctpFaz(async () => { const n = X.arq ? await ctpSubir(r, 'boleto', X.arq) : null, o = await rpc('cp_conta', {p: {...base, acao: 'boleto', arquivo: n, linha: X.linha, pix: X.pix, valor: vl, venc: X.venc}}); fecha(); return o; }, 'Boleto salvo ✓'); }
    if (a === 'psalvar') { const P = ctpState.pag, vl = fiNum(P.valor); ctpState.err = !P.data ? 'Informe o dia do pagamento.' : !(vl > 0) ? 'Digite o valor pago.' : !P.arq ? 'Anexe o comprovante.' : ''; if (ctpState.err) return render();
      return ctpFaz(async () => { const n = await ctpSubir(r, 'comprovante', P.arq), o = await rpc('cp_conta', {p: {...base, acao: 'pagar', data: P.data, valor: vl, arquivo: n}}); fecha(); return o; }, 'Conta paga ✓'); } });
}
function ctpForn(c) {
  const ed = CTP.eu.edita, f = ctpState.f, L = CTP.forn.filter(x => x.ativo), op = (A, v) => A.map(x => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`).join(''), ms = v => FI_NM.map((x, i) => `<option value="${i + 1}"${+v === i + 1 ? ' selected' : ''}>${x}</option>`).join('');
  const seg = (id, A, v) => `<div class="cg-seg" id="${id}">${A.map(([k, n]) => `<button type="button" data-k="${k}" class="${String(v) === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  c.innerHTML = (ed ? `<div class="panel cp-ff"><h3>${ctpState.edit ? 'Alterar fornecedor' : 'Novo fornecedor'}</h3><div class="at-form"><label class="g2">Nome<input data-k="nome" maxlength="100" value="${esc(f.nome)}"></label><label>Categoria<select data-k="categoria"><option value="">Escolha…</option>${op(CTP_CAT, f.categoria)}</select></label><label>Forma de pagamento<select data-k="forma">${Object.entries(CTP_FORMA).map(([k, n]) => `<option value="${k}"${k === f.forma ? ' selected' : ''}>${n}</option>`).join('')}</select></label></div>
      <div class="fp-l"><span>Unidade</span>${['bessa', 'sul'].map(k => `<label class="fn-ck"><input type="checkbox" data-k="${k}"${f[k] ? ' checked' : ''}> ${k === 'bessa' ? 'Bessa' : 'Sul'}</label>`).join('')}${f.bessa && f.sul ? '<small class="muted">metade para cada uma</small>' : ''}</div>
      <div class="fp-l"><span>Valor</span>${seg('cpFx', [['true', 'Fixo'], ['false', 'Muda todo mês']], f.fixo)}<label class="fn-ck">R$ <input data-k="valor" class="ap-v" inputmode="decimal" value="${esc(f.valor)}" placeholder="${f.fixo ? '0,00' : 'previsto'}"></label></div>
      <div class="fp-l"><span>Quando</span>${seg('cpRp', [['mes', 'Todo mês'], ['uma', 'Uma vez']], f.rep)}${f.rep === 'mes' ? `<label class="fn-ck">dia <input data-k="dia" type="number" min="1" max="31" class="cp-dia" value="${esc(f.dia)}"></label><label class="fn-ck">de <select data-k="de">${ms(f.de)}</select></label><label class="fn-ck">a <select data-k="ate">${ms(f.ate)}</select></label>` : `<label class="fn-ck">vence em <input data-k="unica" type="date" min="2027-01-01" max="2027-12-31" value="${f.unica || ''}"></label>`}</div>
      ${f.forma === 'pix' ? `<label class="fp-obs">Chave Pix ou dados da conta<input data-k="chave" maxlength="700" value="${esc(f.chave)}"></label>` : ''}<label class="fp-obs">Observação (opcional)<input data-k="obs" maxlength="300" value="${esc(f.obs)}"></label>
      <div class="cp-ac"><button class="cg-btn fp-go" id="cpFs"${ctpState.env ? ' disabled' : ''}>${ctpState.edit ? 'Salvar alterações' : 'Adicionar fornecedor'}</button>${ctpState.edit ? '<button class="cg-btn" id="cpFc">Cancelar</button>' : ''}</div></div>` : '')
    + `<div class="cg-scroll"><table class="cg-tab"><thead><tr><th>Fornecedor</th><th>Unidade</th><th class="n">Valor</th><th>Vencimento</th><th>Pagamento</th>${ed ? '<th></th>' : ''}</tr></thead><tbody>${L.map(x => `<tr data-id="${x.id}"><td class="cg-nome"><b>${esc(x.nome)}</b><small>${esc(x.categoria)}${x.obs ? ' · ' + esc(x.obs) : ''}</small></td><td>${ctpUn(x)}</td><td class="n b">${x.valor == null ? '—' : fiBRL(x.valor)}<small class="fi-nt">${x.fixo ? 'fixo' : x.valor == null ? 'muda todo mês' : 'previsto, muda todo mês'}</small></td><td>${x.unica ? ctpBr(x.unica) + '<small class="fi-nt">uma vez</small>' : 'todo dia ' + x.dia + `<small class="fi-nt">${FI_NM[x.de - 1].slice(0, 3)} a ${FI_NM[x.ate - 1].slice(0, 3)}</small>`}</td><td>${CTP_FORMA[x.forma]}</td>${ed ? `<td class="fp-ac"><button class="cg-btn" data-e="1">Alterar</button><button class="cg-btn${ctpState.del === x.id ? ' fn-conf' : ''}" data-d="1">${ctpState.del === x.id ? 'Confirmar' : 'Excluir'}</button></td>` : ''}</tr>`).join('') || '<tr><td colspan="6" class="fn-vazio">Nenhum fornecedor cadastrado ainda.</td></tr>'}</tbody></table></div>
    <p class="cg-nota">Fornecedor que atende as duas unidades tem o valor dividido ao meio, e as duas tesourarias veem a conta. Quando o mês não tem o dia do vencimento, vale o último dia do mês. Excluir um fornecedor mantém o que já foi lançado e pago.</p>`;
  if (!ed) return; const $w = s => c.querySelector(s);
  c.querySelectorAll('.cp-ff [data-k]').forEach(x => { if (x.tagName === 'BUTTON') return; const k = x.dataset.k; x.addEventListener(x.type === 'checkbox' || x.tagName === 'SELECT' || x.type === 'date' ? 'change' : 'input', () => { f[k] = x.type === 'checkbox' ? x.checked : x.value; if (['bessa', 'sul', 'forma'].includes(k)) render(); }); });
  $w('#cpFx').onclick = e => { const b = e.target.closest('button'); if (b) { f.fixo = b.dataset.k === 'true'; render(); } }; $w('#cpRp').onclick = e => { const b = e.target.closest('button'); if (b) { f.rep = b.dataset.k; render(); } };
  const cf = $w('#cpFc'); if (cf) cf.onclick = () => { ctpState.edit = null; ctpState.f = ctpNovo(); render(); };
  $w('#cpFs').onclick = () => { const vl = fiNum(f.valor), dia = +f.dia, mes = f.rep === 'mes';
    ctpState.msg = ''; ctpState.err = f.nome.trim().length < 2 ? 'Digite o nome do fornecedor.' : !f.categoria ? 'Escolha a categoria.' : !(f.bessa || f.sul) ? 'Marque a unidade.' : UNITS.length === 1 && !f[UNITS[0].toLowerCase()] ? 'Marque a sua unidade.' : Number.isNaN(vl) || (vl != null && !(vl > 0)) ? 'Confira o valor.' : f.fixo && vl == null ? 'Digite o valor fixo.' : mes && !(Number.isInteger(dia) && dia >= 1 && dia <= 31) ? 'Digite o dia do vencimento, de 1 a 31.' : mes && +f.ate < +f.de ? 'O último mês vem antes do primeiro.' : !mes && !f.unica ? 'Escolha a data do vencimento.' : ''; if (ctpState.err) return render();
    ctpFaz(async () => { const o = await rpc('cp_fornecedor', {p: {id: ctpState.edit, nome: f.nome, categoria: f.categoria, bessa: f.bessa, sul: f.sul, fixo: f.fixo, valor: vl, forma: f.forma, chave: f.forma === 'pix' ? f.chave : '', dia: mes ? dia : null, unica: mes ? '' : f.unica, de: mes ? +f.de : 1, ate: mes ? +f.ate : 12, obs: f.obs}}); ctpState.edit = null; ctpState.f = ctpNovo(); return o; }, 'Fornecedor salvo ✓'); };
  c.querySelectorAll('tr[data-id]').forEach(tr => { const x = CTP.forn.find(y => y.id === tr.dataset.id); tr.querySelector('[data-e]').onclick = () => { ctpState.edit = x.id; ctpState.f = {...ctpNovo(), ...x, valor: fiCampo(x.valor), chave: x.chave || '', obs: x.obs || '', rep: x.unica ? 'uma' : 'mes', dia: x.dia || '', unica: x.unica || ''}; ctpState.err = ctpState.msg = ''; render(); window.scrollTo(0, 0); };
    tr.querySelector('[data-d]').onclick = () => { if (ctpState.del !== x.id) { ctpState.del = x.id; render(); setTimeout(() => { if (ctpState.del === x.id) { ctpState.del = null; if (state.tab === 'contas') render(); } }, 5000); return; } ctpState.del = null; ctpFaz(() => rpc('cp_fornecedor_excluir', {p_id: x.id}), 'Fornecedor excluído ✓'); }; });
}
function ctpAno(c) {
  const us = ctpUnis(), X = FI_MES.map(m => ctpDoMes(m)), s = (A, u, p) => A.filter(r => !p || r.pago).reduce((a, r) => a + ctpParte(r, u), 0), sv = A => A.filter(r => r.valor == null && us.some(u => u === 'Bessa' ? r.f.bessa : r.f.sul)).length;
  const col = A => us.map(u => `<td class="n">${fiBRL(s(A, [u]))}</td>`).join('') + (us.length === 2 ? `<td class="n b">${fiBRL(s(A, us))}</td>` : '') + `<td class="n">${fiBRL(s(A, us, true))}</td><td class="n">${fiBRL(s(A, us) - s(A, us, true))}</td>`;
  c.innerHTML = `<div class="cg-tools">${ctpSegU()}</div><div class="cg-scroll"><table class="cg-tab"><thead><tr><th>Mês</th>${us.map(u => `<th class="n u-${u.toLowerCase()}">${u}</th>`).join('')}${us.length === 2 ? '<th class="n">Total</th>' : ''}<th class="n">Pago</th><th class="n">Em aberto</th><th class="n">Sem valor</th></tr></thead><tbody>${X.map((A, i) => `<tr><td><b>${FI_NM[i]}</b></td>${col(A)}<td class="n">${sv(A) || '—'}</td></tr>`).join('')}</tbody><tfoot><tr class="cg-tot"><td>Ano</td>${col(X.flat())}<td class="n">${sv(X.flat()) || '—'}</td></tr></tfoot></table></div><p class="cg-nota">Meses futuros usam o valor cadastrado do fornecedor. Conta que muda todo mês e está sem valor previsto não entra na soma até o boleto ser lançado.</p>`;
  ctpLigaU(c);
}
/* ---------- Notificações (tela inicial) ---------- */
let NT = null; const ntState = {aba: 'apps'};
const ntFolha = h => { const u = new Date(Date.UTC(+h.slice(0, 4), +h.slice(5, 7), 0)).getUTCDate(), dia = Math.min(30, u); if (+h.slice(8) >= dia) return h.slice(0, 7); if (+h.slice(8) <= 5) return new Date(Date.UTC(+h.slice(0, 4), +h.slice(5, 7) - 2, 1)).toISOString().slice(0, 7); return null; };
/* [setor, urgência (0 atrasado, 1 hoje, 2 em breve), título, detalhe, app, preparar(), chave para marcar como feito] */
function ntLista() {
  const L = [], n = (NT && NT.n) || {}, F = (NT && NT.feitos) || {}, h = fiHoje(), pl = (q, a, b) => q === 1 ? a : b.replace('#', q);
  if (CTP && CTP.eu.edita) FI_MES.forEach(m => ctpDoMes(m).forEach(r => { if (r.pago) return; const ir = () => Object.assign(ctpState, {aba: 'mes', mes: m, fil: 'todas', q: r.f.nome, uni: 'Ambas', abre: null}), v = `${r.valor == null ? 'valor a informar' : fiBRL(r.valor)} · ${ctpUn(r.f)} · vence ${ctpBr(r.venc)}`;
    if (!r.cod && r.dias <= CTP_AVISO) L.push(['Financeiro', r.dias < 0 ? 0 : r.dias <= 3 ? 1 : 2, 'Inserir o boleto de ' + r.f.nome, v, 'contas', ir]);
    else if (r.cod && r.dias <= 0) L.push(['Financeiro', r.dias < 0 ? 0 : 1, (r.f.forma === 'debito' ? 'Conferir o débito de ' : 'Pagar ') + r.f.nome, v + (r.dias < 0 ? ` · há ${-r.dias} dia${r.dias === -1 ? '' : 's'}` : ''), 'contas', ir]);
    else if (r.cod && r.dias <= 3 && r.f.forma !== 'debito') L.push(['Financeiro', 2, 'Pagar ' + r.f.nome + (r.dias === 1 ? ' amanhã' : ` em ${r.dias} dias`), v, 'contas', ir]); }));
  const fm = n.folha && ntFolha(h); if (fm && FI_MES.includes(fm)) UNITS.forEach(u => { const k = `folha|${fm}|${u}`; if (!F[k]) L.push(['Financeiro', h.slice(0, 7) === fm ? 1 : 0, `Folha da contabilidade de ${FI_NM[+fm.slice(5) - 1].toLowerCase()} · ${u}`, 'Receber o arquivo do Marconi e lançar salário e FGTS', 'carga', () => { cgState.aba = 'divisao'; cgState.dmes = fm; }, k]); });
  if (n.rep_boleto) L.push(['Financeiro', 1, pl(n.rep_boleto, 'Gerar boleto de reposição para 1 aluno', 'Gerar boleto de reposição para # alunos'), 'Provas a repor sem atestado', 'atestados']);
  if (n.rep_pago) L.push(['Financeiro', 2, pl(n.rep_pago, 'Confirmar pagamento de reposição de 1 aluno', 'Confirmar pagamento de reposição de # alunos'), 'Boleto já gerado', 'atestados']);
  if (n.supervisao && FI_MES.includes(h.slice(0, 7)) && typeof avUtil === 'function' && avUtil(h) && h >= '2027-01-18') { const k = `professores|${h}|${USER.login}`; if (!F[k]) L.push(['Supervisão', 1, 'Confirmar os professores do dia', 'Se alguém faltou ou foi substituído, lance em Faltas e Aulas Extras', 'faltas', null, k]); }
  if (n.at_aplicar) L.push(['Supervisão', 1, pl(n.at_aplicar, 'Aplicar 1 atestado', 'Aplicar # atestados'), 'Encaminhados pela coordenação', 'atestados']);
  if (n.at_encaminhar) L.push(['Coordenação', 2, pl(n.at_encaminhar, 'Encaminhar 1 atestado à supervisão', 'Encaminhar # atestados à supervisão'), 'Registrados e ainda não enviados', 'atestados']);
  if (typeof scAvisos === 'function') L.push(...scAvisos());
  return L.sort((a, b) => a[1] - b[1]);
}
async function ntCarregar() { const p = [rpc('nt_dados').then(r => { NT = r; }).catch(() => {})]; if (APPS.some(a => a.id === 'contas')) p.push(ctpCarregar(true)); if (['arthur', 'max'].includes(USER.login) && APPS.some(a => a.id === 'socios')) p.push(scTudo(true).catch(() => {})); await Promise.all(p); }
/* desenha as abas da tela inicial; os apps ficam em .home-rows */
function ntHome(s) {
  const rows = s.querySelector('.home-rows'), bar = el('div', {class: 'nt-abas', role: 'tablist'}), box = el('div', {class: 'nt-box'}); rows.before(bar, box);
  const des = () => { if (!bar.isConnected) return; const L = ntLista(), nt = ntState.aba === 'nt', S = ['Sócios', 'Financeiro', 'Supervisão', 'Coordenação'].filter(x => L.some(y => y[0] === x)), U = [['Atrasado', '#ff6b6b'], ['Hoje', '#fbb030'], ['Em breve', '#7fc3ca']];
    bar.innerHTML = `<button role="tab" aria-selected="${!nt}" data-k="apps">Aplicativos</button><button role="tab" aria-selected="${nt}" data-k="nt">Notificações${L.length ? `<b>${L.length}</b>` : ''}</button>`; rows.style.display = nt ? 'none' : ''; box.style.display = nt ? '' : 'none';
    box.innerHTML = !NT ? '<p class="nt-v">Carregando…</p>' : S.map(x => `<section><h2>${x}</h2>${L.map((y, i) => y[0] !== x ? '' : `<div class="nt-i"><i style="background:${U[y[1]][1]}"></i><div><strong>${esc(y[2])}</strong><span>${U[y[1]][0]} · ${esc(y[3])}</span></div>${y[6] ? `<button data-f="${i}">Marcar como feito</button>` : ''}<button data-i="${i}">Abrir</button></div>`).join('')}</section>`).join('') || '<p class="nt-v">Tudo em dia. Nada pendente para hoje.</p>';
    bar.onclick = e => { const b = e.target.closest('button'); if (b) { ntState.aba = b.dataset.k; des(); } };
    box.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const y = L[+b.dataset.i]; if (y[5]) y[5](); state.tab = y[4]; render(); window.scrollTo(0, 0); });
    box.querySelectorAll('[data-f]').forEach(b => b.onclick = async () => { b.disabled = true; try { NT = await rpc('nt_feito', {p_chave: L[+b.dataset.f][6], p_feito: true}); } catch (e) { b.textContent = 'Não salvou'; return; } des(); }); };
  des(); ntCarregar().then(des);
}
(function ctpCss() { const s = document.createElement('style'); s.textContent = `
  .cp-lista{display:flex;flex-direction:column;gap:10px}.cp-it{margin:0!important;border-left:4px solid var(--line)}.cp-it.st-vencida{border-left-color:#d93838}.cp-it.st-hoje,.cp-it.st-boleto{border-left-color:#fbb030}.cp-it.st-pronta{border-left-color:#51a8b1}.cp-it.st-paga{border-left-color:var(--ok)}
  .cp-top{display:grid;grid-template-columns:minmax(0,1fr) auto 210px;gap:14px;align-items:start}.cp-top small{display:block;font-size:.78rem;color:var(--ink-2);margin-top:2px}.cp-v{text-align:right}.cp-q{text-align:right}
  .cp-cod{display:flex;gap:10px;align-items:center;margin-top:9px;background:var(--surface-2);border-radius:9px;padding:7px 10px;flex-wrap:wrap}.cp-cod span{font-size:.76rem;font-weight:700;color:var(--ink-2)}.cp-cod code{flex:1;min-width:0;overflow-wrap:anywhere;font-size:.86rem}
  .cp-ac{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.cp-pri{background:#a53692;border-color:#a53692;color:#fff;font-weight:700}.cp-form{margin-top:12px;border-top:1px solid var(--line);padding-top:12px;display:flex;flex-direction:column;gap:10px}.cp-form .at-form,.cp-form .cg-aviso,.cp-form p{margin:0}.cp-form .cp-cod{margin:0}
  .cp-ff{display:flex;flex-direction:column;gap:12px;margin-bottom:14px}.cp-ff h3,.cp-ff .at-form,.cp-ff .cp-ac{margin:0}.cp-ff .fp-l{flex-wrap:wrap}.cp-ff .fp-l>span{min-width:62px}.cp-ff .fn-ck input:not([type=checkbox]),.cp-ff .fn-ck select{padding:7px 9px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--ink);font-size:.86rem}.cp-ff .ap-v{width:110px;text-align:right}.cp-dia{width:64px}
  @media(max-width:720px){.cp-top{grid-template-columns:1fr auto}.cp-q{grid-column:1/-1;text-align:left}}
  .nt-abas{display:flex;gap:6px;max-width:1180px;margin:22px auto 0;width:max-content;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.2);border-radius:999px;padding:4px}.nt-abas button{border:0;background:none;color:#fff;font:600 .86rem inherit;font-family:inherit;padding:8px 18px;border-radius:999px;cursor:pointer}.nt-abas button[aria-selected=true]{background:#fff;color:#2a2a30}.nt-abas b{display:inline-block;min-width:20px;margin-left:7px;padding:1px 6px;border-radius:99px;background:#d93838;color:#fff;font-size:.72rem;text-align:center}
  .nt-box{max-width:820px;width:100%;margin:22px auto 0;color:#fff}.nt-box h2{font-size:.78rem;letter-spacing:.12em;text-transform:uppercase;opacity:.8;margin:18px 0 8px 4px}.nt-i{display:flex;gap:12px;align-items:center;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.16);border-radius:14px;padding:11px 14px;margin-bottom:8px}.nt-i i{flex:none;width:10px;height:10px;border-radius:50%}.nt-i div{flex:1;min-width:0}.nt-i strong{display:block;font-size:.92rem}.nt-i span{font-size:.8rem;opacity:.86}.nt-i button{border:1px solid rgba(255,255,255,.4);background:rgba(255,255,255,.14);color:#fff;border-radius:999px;padding:7px 14px;font:600 .78rem inherit;font-family:inherit;cursor:pointer;white-space:nowrap}.nt-i button:hover{background:rgba(255,255,255,.28)}.nt-v{text-align:center;opacity:.9;padding:30px 0}
  @media(max-width:560px){.nt-i{flex-wrap:wrap}.nt-i div{flex-basis:80%}.nt-abas{margin-top:16px}}`; document.head.appendChild(s); })();
