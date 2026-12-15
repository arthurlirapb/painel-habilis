/* =====================================================================
   App "Acompanhamento de Aulas" do Painel de Desempenho Habilis (v1 · 15/12/2026)
   Plano de aulas 2027 (aula a aula) de cada disciplina × turma, lido de
   acompanhamento-2027.json (gerado do mesmo código dos PDFs de plano de aulas).
   Marcações no Supabase: tabela acomp_marcas (+ histórico em acomp_log),
   RPCs acomp_dados e acomp_marcar.
   - "Aula dada" = o professor deu a aula; "Verificada" = o representante de sala confirmou.
   - Só Taciana (Bessa), Lorenna (Sul) e Arthur marcam; fica registrado quem marcou, com dia e hora.
   - Visão geral: aulas do dia por série (separadas por unidade), professores atrasados
     (aulas de dias anteriores sem "aula dada") e conteúdos pendentes de verificação.
   ===================================================================== */
let AC = null, AC_M = null, AC_ERR = '', AC_PROMISE = null;
const AC_ORD = ['6º ano', '7º ano', '8º ano', '9º ano', '1ª série', '2ª série', '3ª série', '9º ano, 1ª e 2ª séries (juntos)'];
const acState = {aba: 'geral', data: null, uni: 'Ambas', turma: '', disc: '', busca: '', abertos: {}, sel: null};
const AC_DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const acHoje = () => new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Fortaleza'}).format(new Date());
const acDm = iso => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '';
const acDia = iso => { const d = new Date(iso + 'T12:00:00'); return AC_DIAS[d.getDay()]; };
const acAdd = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
function acStamp(login, ts) {
  if (!login || !ts) return '';
  const nome = String((AC_M.nomes || {})[login] || login).split(' ')[0];
  const f = new Intl.DateTimeFormat('pt-BR', {timeZone: 'America/Fortaleza', day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit'}).format(new Date(ts));
  return `${nome} · ${f.replace(',', '')}`;
}
async function acCarregar(force) {
  if (AC && AC_M && !force) return;
  if (!AC_PROMISE) AC_PROMISE = Promise.all([
    AC && !force ? AC : fetch('acompanhamento-2027.json?v=20261215').then(r => { if (!r.ok) throw new Error('plano de aulas não encontrado'); return r.json(); }),
    rpc('acomp_dados')
  ]).then(([j, m]) => {
    AC = j; AC_M = m || {marcas: {}, eu: {}, nomes: {}}; AC_ERR = '';
    AC.idx = {};
    AC.tabelas.forEach(t => t.aulas.forEach(a => { AC.idx[t.id + '|' + a[1]] = {t, a}; }));
  }).catch(e => { AC_ERR = e.message; }).finally(() => { AC_PROMISE = null; });
  return AC_PROMISE;
}
const acPode = () => !!(AC_M && AC_M.eu && AC_M.eu.pode_marcar);
const acPodeUni = u => acPode() && (!AC_M.eu.unidade || AC_M.eu.unidade === u);
function acUnis() { return UNITS.length === 1 ? UNITS : (acState.uni === 'Ambas' ? ['Bessa', 'Sul'] : [acState.uni]); }
const acMarca = id => (AC_M.marcas || {})[id] || {};
function acCorPer(nome) {
  if (!nome) return '#999';
  if (nome.startsWith('1º')) return '#FBB030';
  if (nome.startsWith('2º')) return '#A53692';
  if (nome.startsWith('3º')) return '#51A8B1';
  if (nome.startsWith('Revisão')) return '#1F3A6E';
  return '#3E3E3E';
}
function acTabelas() { const us = acUnis(); return AC.tabelas.filter(t => us.includes(t.u)); }
/* todas as aulas (planas) das unidades visíveis */
function acAulas() {
  const out = [];
  acTabelas().forEach(t => t.aulas.forEach(a => out.push({id: t.id + '|' + a[1], t, n: a[0], data: a[1], hora: a[2], tema: a[3], cont: a[4], per: t.per[a[5]]})));
  return out;
}
function acConteudo(x) {
  const tema = x.tema ? `<b class="ac-tema">${esc(x.tema)}</b>` : '';
  const c = x.cont ? `<span>${esc(x.cont)}</span>` : (x.tema ? '' : '<span class="ac-vazio">Conteúdo a preencher no planejamento</span>');
  return tema + c;
}
function acBotoes(x) {
  const m = acMarca(x.id), pode = acPodeUni(x.t.u);
  const b = (campo, on, rot, stamp, dis) => `<div class="ac-mk"><button class="ac-tg ${campo}${on ? ' on' : ''}" data-aula="${esc(x.id)}" data-campo="${campo}" data-v="${on ? 0 : 1}"${(!pode || dis) ? ' disabled' : ''}>${on ? '✓ ' : ''}${rot}</button>${stamp ? `<small>${esc(stamp)}</small>` : ''}</div>`;
  return b('dada', m.d, 'Aula dada', m.d ? acStamp(m.dp, m.de) : '', m.v) +
         b('verificada', m.v, 'Verificada', m.v ? acStamp(m.vp, m.ve) : '', !m.d);
}
function acStatus(x, hoje) {
  const m = acMarca(x.id);
  if (m.v) return ['ok', 'Verificada'];
  if (m.d) return ['pend', 'Aguardando verificação'];
  if (x.data < hoje) return ['atr', 'Atrasada'];
  if (x.data === hoje) return ['hoje', 'Hoje'];
  return ['fut', 'Prevista'];
}
function tabAcompanhamento(root) {
  if (!AC || !AC_M) {
    if (AC_ERR) { root.appendChild(el('div', {class: 'notice'}, 'Não foi possível carregar o acompanhamento: ' + esc(AC_ERR))); return; }
    root.appendChild(el('div', {class: 'notice'}, 'Carregando o plano de aulas…'));
    acCarregar().then(() => state.tab === 'acompanhamento' && render()); return;
  }
  const hoje = acHoje();
  if (!acState.data) acState.data = hoje;
  const wrap = el('div', {class: 'cg ac'});
  const filtroU = UNITS.length === 2 ? `<div class="cg-seg" id="acUni">${['Ambas', 'Bessa', 'Sul'].map(u => `<button data-u="${u}" class="${acState.uni === u ? 'on' : ''}">${u}</button>`).join('')}</div>` : '';
  const abas = `<div class="cg-seg" id="acAba">${[['geral', 'Visão geral'], ['turma', 'Por turma e disciplina']].map(([k, n]) => `<button data-a="${k}" class="${acState.aba === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  const quem = acPode() ? `Você marca as aulas${AC_M.eu.unidade ? ' do Habilis ' + AC_M.eu.unidade : ''}.` : 'Só Taciana, Lorenna e Arthur marcam as aulas; você vê o acompanhamento.';
  const temConteudo = AC.tabelas.some(t => t.aulas.some(a => a[4]));
  let html = `<div class="cg-tools">${abas}${filtroU}<button class="cg-btn" id="acAtual">Atualizar marcações</button><span class="cg-ver">Plano de aulas · versão ${esc(AC.versao)}</span></div>
    <div class="ac-info">${quem} “Aula dada” é a confirmação do professor; “Verificada” é a confirmação do representante de sala. Cada marcação guarda quem marcou, com dia e hora.${temConteudo ? '' : ' <b>Os conteúdos ainda estão em branco:</b> entram depois do planejamento com os professores.'}</div>`;
  html += acState.aba === 'geral' ? acGeral(hoje) : acTurma(hoje);
  wrap.innerHTML = html;
  root.appendChild(wrap);
  acEventos(wrap);
}
function acGeral(hoje) {
  const A = acAulas(), us = acUnis(), dia = acState.data;
  const doDia = A.filter(x => x.data === dia);
  const atras = A.filter(x => x.data < hoje && !acMarca(x.id).d);
  const pend = A.filter(x => acMarca(x.id).d && !acMarca(x.id).v);
  const dadas = A.filter(x => acMarca(x.id).d && x.data <= hoje).length, ate = A.filter(x => x.data < hoje).length;
  const card = (t, v, s, cls) => `<div class="cg-card ${cls || ''}"><span>${t}</span><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`;
  let h = `<div class="cg-cards">
    ${card('Aulas no dia', doDia.length, `${acDia(dia)}, ${acDm(dia)}`)}
    ${card('Professores atrasados', new Set(atras.map(x => x.t.u + x.t.p)).size, `${atras.length} aula(s) sem “aula dada”`, atras.length ? 'ac-c-atr' : '')}
    ${card('Pendentes de verificação', pend.length, 'aula dada, sem verificação do representante', pend.length ? 'ac-c-pend' : '')}
    ${card('Aulas dadas até hoje', dadas, ate ? `de ${ate} previstas até ontem` : 'o ano letivo ainda não começou')}
  </div>`;
  /* aulas do dia */
  h += `<div class="ac-h"><h3>Aulas do dia</h3><div class="ac-nav"><button class="cg-btn" data-dd="-1">‹</button><input type="date" id="acData" value="${dia}"><button class="cg-btn" data-dd="1">›</button><button class="cg-btn" data-dd="0">Hoje</button></div></div>`;
  us.forEach(u => {
    const L = doDia.filter(x => x.t.u === u);
    h += `<div class="ac-uni u-${u.toLowerCase()}"><h4>Habilis ${u}</h4>`;
    if (!L.length) { h += `<p class="ac-nada">Sem aulas no plano para ${acDia(dia)}, ${acDm(dia)}.</p></div>`; return; }
    const turmas = [...new Set(L.map(x => x.t.t))].sort((a, b) => AC_ORD.indexOf(a) - AC_ORD.indexOf(b));
    h += '<div class="ac-grid">' + turmas.map(tt => {
      const it = L.filter(x => x.t.t === tt).sort((a, b) => a.hora.localeCompare(b.hora, 'pt', {numeric: true}));
      return `<div class="ac-turma"><h5>${esc(tt)}</h5>${it.map(x => {
        const [st, stn] = acStatus(x, hoje);
        return `<div class="ac-aula st-${st}" style="--per:${acCorPer(x.per)}"><div class="ac-l1"><span class="ac-hora">${esc(x.hora)}</span><b>${esc(x.t.d)}</b><span class="ac-st">${stn}</span></div>
          <div class="ac-l2">${esc(x.t.p)} · aula ${x.n}</div><div class="ac-c">${acConteudo(x)}</div><div class="ac-bts">${acBotoes(x)}</div></div>`;
      }).join('')}</div>`;
    }).join('') + '</div></div>';
  });
  /* professores atrasados */
  h += `<div class="ac-h"><h3>Professores atrasados</h3><span>aulas de dias anteriores sem a marcação “aula dada”</span></div>`;
  if (!atras.length) h += `<p class="ac-nada">Nenhum professor atrasado.</p>`;
  else {
    const g = {};
    atras.forEach(x => { const k = x.t.u + '|' + x.t.p; (g[k] = g[k] || []).push(x); });
    const ks = Object.keys(g).sort((a, b) => g[b].length - g[a].length || a.localeCompare(b, 'pt'));
    h += `<div class="cg-scroll"><table class="cg-tab ac-tab"><thead><tr><th>Professor</th><th>Unidade</th><th class="n">Aulas atrasadas</th><th>Mais antiga</th><th>Turmas e disciplinas</th><th></th></tr></thead><tbody>` +
      ks.map(k => {
        const L = g[k].sort((a, b) => a.data.localeCompare(b.data)), [u, p] = k.split('|'), ab = acState.abertos[k];
        const td = [...new Set(L.map(x => x.t.t + ' · ' + x.t.d))].join('<br>');
        let r = `<tr><td class="b">${esc(p)}</td><td>${u}</td><td class="n b">${L.length}</td><td>${acDm(L[0].data)}</td><td class="ac-small">${td}</td><td><button class="cg-btn ac-ab" data-k="${esc(k)}">${ab ? 'Fechar' : 'Ver aulas'}</button></td></tr>`;
        if (ab) r += `<tr class="ac-det"><td colspan="6">${L.map(x => `<div class="ac-linha" style="--per:${acCorPer(x.per)}"><span class="ac-dt">${acDia(x.data).slice(0, 3)} ${acDm(x.data)}</span><span>${esc(x.t.t)} · ${esc(x.t.d)} · aula ${x.n}</span><span class="ac-c">${acConteudo(x)}</span><span class="ac-bts">${acBotoes(x)}</span></div>`).join('')}</td></tr>`;
        return r;
      }).join('') + '</tbody></table></div>';
  }
  /* pendentes de verificação */
  h += `<div class="ac-h"><h3>Conteúdos pendentes de verificação</h3><span>o professor deu a aula, mas o representante ainda não verificou</span></div>`;
  if (!pend.length) h += `<p class="ac-nada">Nenhum conteúdo pendente de verificação.</p>`;
  else h += `<div class="cg-scroll"><table class="cg-tab ac-tab"><thead><tr><th>Data</th><th>Unidade · turma</th><th>Disciplina · professor</th><th>Conteúdo</th><th>Marcações</th></tr></thead><tbody>` +
    pend.sort((a, b) => a.data.localeCompare(b.data)).map(x => `<tr><td>${acDia(x.data).slice(0, 3)} ${acDm(x.data)}</td><td>${x.t.u} · ${esc(x.t.t)}</td><td><b>${esc(x.t.d)}</b><br><small>${esc(x.t.p)} · aula ${x.n}</small></td><td class="ac-c">${acConteudo(x)}</td><td><div class="ac-bts">${acBotoes(x)}</div></td></tr>`).join('') + '</tbody></table></div>';
  return h;
}
function acTurma(hoje) {
  const T = acTabelas();
  const turmas = [...new Set(T.map(t => t.u + '|' + t.t))].sort((a, b) => a.split('|')[0].localeCompare(b.split('|')[0]) || AC_ORD.indexOf(a.split('|')[1]) - AC_ORD.indexOf(b.split('|')[1]));
  if (!turmas.includes(acState.turma)) acState.turma = turmas[0] || '';
  const discs = T.filter(t => t.u + '|' + t.t === acState.turma);
  if (!discs.some(t => t.id === acState.disc)) acState.disc = discs[0] ? discs[0].id : '';
  const t = AC.tabelas.find(x => x.id === acState.disc);
  let h = `<div class="cg-tools"><select id="acTurma">${turmas.map(k => `<option value="${esc(k)}"${k === acState.turma ? ' selected' : ''}>${k.split('|')[0]} · ${esc(k.split('|')[1])}</option>`).join('')}</select>
    <select id="acDisc">${discs.map(x => `<option value="${esc(x.id)}"${x.id === acState.disc ? ' selected' : ''}>${esc(x.d)} — ${esc(x.p)}</option>`).join('')}</select></div>`;
  if (!t) return h + '<p class="ac-nada">Sem tabelas para esta seleção.</p>';
  const X = t.aulas.map(a => ({id: t.id + '|' + a[1], t, n: a[0], data: a[1], hora: a[2], tema: a[3], cont: a[4], per: t.per[a[5]]}));
  const nd = X.filter(x => acMarca(x.id).d).length, nv = X.filter(x => acMarca(x.id).v).length, na = X.filter(x => x.data < hoje && !acMarca(x.id).d).length;
  h += `<div class="ac-resumo"><b>${esc(t.d)}</b> · ${esc(t.p)} · ${t.u} · ${esc(t.t)} <span>${X.length} aulas no plano · ${nd} dadas · ${nv} verificadas${na ? ` · <em>${na} atrasada(s)</em>` : ''}</span></div>`;
  let last = null;
  h += `<div class="cg-scroll"><table class="cg-tab ac-tab ac-plano"><thead><tr><th class="n">Nº</th><th>Data</th><th>Conteúdo</th><th>Aula dada (professor)</th><th>Verificada (representante)</th></tr></thead><tbody>` +
    X.map(x => {
      let r = '';
      if (x.per !== last) { r += `<tr class="ac-band"><td colspan="5" style="background:${acCorPer(x.per)}">${esc(x.per)}</td></tr>`; last = x.per; }
      const m = acMarca(x.id), pode = acPodeUni(t.u), [st] = acStatus(x, hoje);
      const tg = (campo, on, rot, stamp, dis) => `<button class="ac-tg ${campo}${on ? ' on' : ''}" data-aula="${esc(x.id)}" data-campo="${campo}" data-v="${on ? 0 : 1}"${(!pode || dis) ? ' disabled' : ''}>${on ? '✓ ' : ''}${rot}</button>${stamp ? `<small>${esc(stamp)}</small>` : ''}`;
      return r + `<tr class="st-${st}"><td class="n b">${x.n}</td><td>${acDia(x.data).slice(0, 3)} ${acDm(x.data)}${x.hora ? `<br><small>${esc(x.hora)}</small>` : ''}</td><td class="ac-c">${acConteudo(x)}</td>
        <td><div class="ac-mk">${tg('dada', m.d, 'Aula dada', m.d ? acStamp(m.dp, m.de) : '', m.v)}</div></td><td><div class="ac-mk">${tg('verificada', m.v, 'Verificada', m.v ? acStamp(m.vp, m.ve) : '', !m.d)}</div></td></tr>`;
    }).join('') + '</tbody></table></div>';
  return h;
}
function acEventos(w) {
  w.querySelectorAll('#acAba button').forEach(b => b.onclick = () => { acState.aba = b.dataset.a; render(); });
  w.querySelectorAll('#acUni button').forEach(b => b.onclick = () => { acState.uni = b.dataset.u; render(); });
  const at = w.querySelector('#acAtual'); if (at) at.onclick = async () => { at.disabled = true; at.textContent = 'Atualizando…'; await acCarregar(true); render(); };
  const dt = w.querySelector('#acData'); if (dt) dt.onchange = () => { if (dt.value) { acState.data = dt.value; render(); } };
  w.querySelectorAll('[data-dd]').forEach(b => b.onclick = () => { const n = +b.dataset.dd; acState.data = n ? acAdd(acState.data, n) : acHoje(); render(); });
  w.querySelectorAll('.ac-ab').forEach(b => b.onclick = () => { const k = b.dataset.k; acState.abertos[k] = !acState.abertos[k]; render(); });
  const st = w.querySelector('#acTurma'); if (st) st.onchange = () => { acState.turma = st.value; acState.disc = ''; render(); };
  const sd = w.querySelector('#acDisc'); if (sd) sd.onchange = () => { acState.disc = sd.value; render(); };
  w.querySelectorAll('.ac-tg').forEach(b => b.onclick = async () => {
    if (b.disabled) return;
    b.disabled = true; const old = b.textContent; b.textContent = 'Salvando…';
    try {
      const r = await rpc('acomp_marcar', {p_aula: b.dataset.aula, p_campo: b.dataset.campo, p_valor: b.dataset.v === '1'});
      AC_M.marcas[r.aula] = r; render();
    } catch (e) { b.textContent = old; b.disabled = false; alert('Não foi possível salvar: ' + e.message); }
  });
}
(function acCss() {
  const s = document.createElement('style');
  s.textContent = `
  .ac-info{font-size:.84rem;color:var(--ink-2);background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px 12px;margin-bottom:12px}
  .ac .cg-card.ac-c-atr{border-color:#d93838;box-shadow:inset 4px 0 0 #d93838}.ac .cg-card.ac-c-pend{border-color:#fbb030;box-shadow:inset 4px 0 0 #fbb030}
  .ac-h{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:20px 0 10px}.ac-h h3{margin:0;font-size:1.05rem}.ac-h>span{color:var(--ink-2);font-size:.84rem}
  .ac-nav{display:flex;gap:6px;align-items:center;margin-left:auto}.ac-nav input{padding:6px 8px;border:1px solid var(--line);border-radius:9px;background:var(--surface);color:var(--ink)}
  .ac-uni{margin-bottom:14px}.ac-uni h4{margin:0 0 8px;font-size:.95rem}.ac-uni.u-bessa h4{color:#2f8a93}.ac-uni.u-sul h4{color:#a53692}
  .ac-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:10px}
  .ac-turma{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px}
  .ac-turma h5{margin:0 0 8px;font-size:.9rem}
  .ac-aula{border:1px solid var(--line);border-left:4px solid var(--per);border-radius:9px;padding:8px 9px;margin-bottom:8px;background:var(--surface)}
  .ac-aula:last-child{margin-bottom:0}
  .ac-l1{display:flex;gap:6px;align-items:baseline;flex-wrap:wrap}.ac-hora{font-size:.74rem;color:var(--ink-2);font-variant-numeric:tabular-nums}
  .ac-l1 b{font-size:.88rem}.ac-st{margin-left:auto;font-size:.68rem;font-weight:700;border-radius:20px;padding:1px 7px;background:var(--line)}
  .st-ok .ac-st{background:#1e9e5a;color:#fff}.st-pend .ac-st{background:#fbb030;color:#3a3a3a}.st-atr .ac-st{background:#d93838;color:#fff}.st-hoje .ac-st{background:#51a8b1;color:#fff}
  .ac-l2{font-size:.78rem;color:var(--ink-2);margin:2px 0 4px}
  .ac-c{font-size:.82rem}.ac-c span,.ac-c b{display:block}.ac-tema{color:#a53692}.ac-vazio{color:var(--ink-2);font-style:italic}
  .ac-bts{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}
  .ac-mk{display:flex;flex-direction:column;gap:2px;align-items:flex-start}.ac-mk small{font-size:.7rem;color:var(--ink-2)}
  .ac-tg{border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:8px;padding:5px 10px;font-size:.8rem;cursor:pointer;white-space:nowrap}
  .ac-tg.dada.on{background:#51a8b1;border-color:#51a8b1;color:#fff}.ac-tg.verificada.on{background:#1e9e5a;border-color:#1e9e5a;color:#fff}
  .ac-tg:disabled{cursor:default;opacity:.55}.ac-tg.on:disabled{opacity:.85}
  .ac-nada{color:var(--ink-2);font-size:.86rem;margin:4px 0 10px}
  .ac-small{font-size:.8rem;color:var(--ink-2)}
  .ac-det td{background:var(--surface)}
  .ac-linha{display:grid;grid-template-columns:90px 1.2fr 1.5fr auto;gap:10px;align-items:start;border-left:4px solid var(--per);padding:6px 8px;margin:4px 0;background:var(--card);border-radius:7px}
  .ac-dt{font-weight:700;font-size:.82rem}
  .ac-resumo{margin:2px 0 10px;font-size:.92rem}.ac-resumo span{color:var(--ink-2);font-size:.84rem;margin-left:6px}.ac-resumo em{color:#d93838;font-style:normal;font-weight:700}
  .ac-plano tr.ac-band td{color:#fff;font-weight:700;font-size:.76rem;text-transform:uppercase;letter-spacing:.04em;padding:6px 10px}
  .ac-plano tr.st-atr td:first-child{box-shadow:inset 4px 0 0 #d93838}.ac-plano tr.st-pend td:first-child{box-shadow:inset 4px 0 0 #fbb030}.ac-plano tr.st-ok td:first-child{box-shadow:inset 4px 0 0 #1e9e5a}
  @media (max-width:700px){.ac-linha{grid-template-columns:1fr}.ac-nav{margin-left:0}}
  `;
  document.head.appendChild(s);
})();
