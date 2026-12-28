/* =====================================================================
   App "Time Olímpico" do Painel de Desempenho Habilis (v12 · 08/12/2026)
   Guia das olimpíadas, trilhas de preparação, calendário olímpico,
   alunos por trilha, acompanhamento por aluno (Medalhei + relatórios
   dos professores) e acompanhamento olímpico (páginas e Drive por trilha).
   Dados editáveis no Supabase (olimp_*), leitura para todos os usuários
   do painel e edição só para quem tem edita_olimpico (Arthur e Emilly).
   Textos de acompanhamento são cifrados no navegador (mesma senha dos dados).
   ===================================================================== */
let OLIMP = null, OLIMP_TXT = {}, OLIMP_ERR = '', OLIMP_PROMISE = null;
const OL_SUBS = [['visao','Visão geral'],['trilhas','Trilhas'],['calendario','Calendário olímpico'],['acomp','Acompanhamento olímpico'],['alunos','Alunos do Time'],['aluno','Acompanhamento do aluno'],['medalhei','Medalhei']];
const olState = {sub:'visao', trilha:'mat', calTrilha:'todas', calTipo:'todos', calSoPrev:false, calMes:'', aluno:'', addTurma:'', addUni:'', addTri:'', alUni:'todas', alTur:'todas', alTri:'todas', acUni:'todas', acTur:'todas'};
const OL_TIPO = {inscricao:['Inscrição','#d98f12'], prova:['Prova','#a53692'], resultado:['Resultado','#2f8a93'], outro:['Conferir','#6b6b73']};
const OL_SIT = {paga:['Paga pelo Time','bad'], gratuita:['Gratuita','ok'], classificacao:['Por classificação','muted']};
const OL_RES = ['Ouro','Prata','Bronze','Menção honrosa','Classificado(a) para a próxima fase','Participou','Não participou'];
const OL_MESES = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const OL_MESES_L = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

(function olCss(){
  const s = document.createElement('style');
  s.textContent = `
  .ol-sub{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0 16px}
  .ol-sub button{border:1px solid var(--line);background:var(--card);color:var(--ink-2);border-radius:999px;padding:6px 13px;font-size:.84rem;cursor:pointer}
  .ol-sub button.on{background:var(--accent,#fbb030);border-color:transparent;color:#fff;font-weight:700}
  .ol-chip{display:inline-block;font-size:.68rem;font-weight:800;letter-spacing:.3px;text-transform:uppercase;padding:2px 8px;border-radius:999px;white-space:nowrap;vertical-align:1px}
  .ol-chip.ok{background:var(--ok-bg);color:var(--ok)} .ol-chip.bad{background:var(--flag-bad-bg);color:var(--flag-bad)}
  .ol-chip.warn{background:var(--flag-warn-bg);color:var(--warn);border:1px dashed var(--warn)} .ol-chip.muted{background:var(--surface-2);color:var(--ink-2)}
  .ol-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px}
  .ol-card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:13px 15px;border-top:4px solid var(--c,#fbb030)}
  .ol-card h4{margin:0 0 4px;color:var(--ink);font-size:.98rem}
  .ol-card .m{font-size:.8rem;color:var(--ink-2);margin:2px 0}
  .ol-card a.btn,.ol-a{display:inline-block;margin-top:8px;font-size:.8rem;font-weight:700;color:var(--accent,#a53692);text-decoration:none}
  .ol-flow{display:flex;align-items:stretch;gap:0;overflow-x:auto;padding:4px 0 8px}
  .ol-step{flex:1;min-width:150px;background:var(--card);border:1.5px solid var(--line);border-radius:10px;padding:9px 11px}
  .ol-step:nth-child(4n+1){border-color:#d98f12;background:color-mix(in srgb,#fbb030 10%,var(--card))}
  .ol-step:nth-child(4n+3){border-color:#a53692;background:color-mix(in srgb,#a53692 8%,var(--card))}
  .ol-step b{display:block;font-size:.95rem} .ol-step .t{font-weight:700;font-size:.86rem;margin:2px 0} .ol-step .x{font-size:.8rem;color:var(--ink-2);line-height:1.35}
  .ol-arw{flex:none;width:18px;display:flex;align-items:center;justify-content:center;color:var(--ink-3);font-size:1.1rem}
  .ol-month{margin:18px 0 6px;font-weight:800;font-size:1rem;border-bottom:2px solid var(--line);padding-bottom:4px}
  .ol-ev{display:grid;grid-template-columns:88px 92px 1fr auto;gap:10px;align-items:center;padding:7px 4px;border-bottom:1px solid var(--line);font-size:.86rem}
  .ol-ev .d{font-weight:800;font-variant-numeric:tabular-nums}
  .ol-ev .o b{font-weight:750} .ol-ev .o .s{color:var(--ink-3);font-size:.76rem}
  .ol-ev .obs{grid-column:3/5;color:var(--ink-3);font-size:.76rem;margin-top:-4px}
  .ol-tl{border-left:3px solid var(--line);margin:8px 0 8px 6px;padding-left:14px}
  .ol-tl .it{margin:0 0 12px;position:relative}
  .ol-tl .it::before{content:"";position:absolute;left:-21px;top:4px;width:11px;height:11px;border-radius:50%;background:var(--accent,#a53692)}
  .ol-tl .it .h{font-size:.78rem;color:var(--ink-3)} .ol-tl .it .b{white-space:pre-wrap;font-size:.88rem;margin-top:2px}
  .ol-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-top:8px}
  .ol-form label{display:flex;flex-direction:column;font-size:.72rem;color:var(--ink-2);gap:4px;font-weight:700;text-transform:uppercase}
  .ol-form input,.ol-form select,.ol-form textarea,.modal input,.modal select,.modal textarea{padding:7px 9px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);font:inherit;font-size:.88rem}
  .ol-form textarea{min-height:90px;grid-column:1/-1}
  .ol-checks{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:4px 12px;margin:8px 0;font-size:.86rem}
  .ol-bar{height:7px;background:var(--surface-2);border-radius:99px;overflow:hidden;min-width:80px}.ol-bar>span{display:block;height:100%;background:#51a8b1}
  .ol-edit{font-size:.75rem;border:1px solid var(--line);background:transparent;color:var(--ink-2);border-radius:7px;padding:2px 8px;cursor:pointer}
  .ol-ro{font-size:.8rem;color:var(--ink-3);margin:-6px 0 12px}
  @media (max-width:700px){.ol-ev{grid-template-columns:70px 1fr}.ol-ev .t,.ol-ev .c{grid-column:2}.ol-ev .obs{grid-column:1/-1}}
  .fam-report .folimp td,.fam-report .folimp th{font-size:9.5pt}
  `;
  document.head.appendChild(s);
})();

const OL_ANO = 2027;
const OL_INSC = {feita:['Inscrição feita','ok'], pendente:['Inscrição pendente','warn'], nao_vai:['Não vamos participar','muted']};
const OL_CRIT = [
  ['freq','Frequência e pontualidade nos encontros'],
  ['part','Participação e envolvimento nas aulas'],
  ['tare','Entrega das listas e tarefas propostas'],
  ['auto','Estudo autônomo (Medalhei, provas anteriores, materiais)'],
  ['dom','Domínio dos conteúdos da trilha'],
  ['racio','Raciocínio e resolução de problemas'],
  ['simu','Desempenho nos simulados e provas anteriores'],
  ['evol','Evolução desde a última avaliação'],
  ['org','Organização e cumprimento de prazos'],
  ['post','Postura, colaboração e trabalho em equipe']];
const OL_NIVEL = ['', 'Insuficiente', 'Em desenvolvimento', 'Adequado', 'Bom', 'Excelente'];
const OL_DIAS = ['Segunda','Terça','Quarta','Quinta','Sexta'];
const OL_MESABR = ['JAN','FEV','MAR','ABR','MAI','JUN','JUL','AGO','SET','OUT','NOV','DEZ'];
(function olCss2(){
  const s = document.createElement('style');
  s.textContent = `
  .ol-2col{display:grid;grid-template-columns:repeat(auto-fit,minmax(420px,1fr));gap:14px}
  .ol-2col>.panel{margin:0}
  .ol-tbl{width:100%;border-collapse:collapse;font-size:.84rem}
  .ol-tbl th{font-size:.7rem;text-transform:uppercase;letter-spacing:.3px;color:var(--ink-3);text-align:left;padding:6px 8px;border-bottom:2px solid var(--line);white-space:nowrap}
  .ol-tbl td{padding:6px 8px;border-bottom:1px solid var(--line);vertical-align:middle}
  .ol-tbl td.n,.ol-tbl th.n{text-align:right;font-variant-numeric:tabular-nums}
  .ol-tbl tr.hl td{background:color-mix(in srgb,#fbb030 9%,transparent)}
  .ol-tbl tr.hl5 td{background:color-mix(in srgb,#c0392b 11%,transparent)}
  .ol-chip.warn2{background:#fbb030;color:#3a3a3a}
  .ol-ult{margin:0 0 14px;padding:11px 15px;border-radius:12px;border-left:5px solid #c0392b;background:color-mix(in srgb,#c0392b 10%,var(--card));font-size:.92rem}
  .ol-sel{padding:3px 6px;border:1px solid var(--line);border-radius:7px;background:var(--card);color:var(--ink);font:inherit;font-size:.8rem}
  .ol-hor{display:grid;grid-template-columns:70px repeat(5,minmax(0,1fr));gap:4px;font-size:.8rem}
  .ol-hor .h{font-weight:800;text-align:center;padding:4px;color:var(--ink-2);font-size:.72rem;text-transform:uppercase}
  .ol-hor .t{font-weight:700;color:var(--ink-3);display:flex;align-items:center;justify-content:flex-end;padding-right:6px;font-variant-numeric:tabular-nums}
  .ol-hor .c{min-height:44px;border:1px dashed var(--line);border-radius:8px;padding:4px}
  .ol-hor .c .a{border-radius:7px;padding:5px 7px;color:#fff;font-weight:700;line-height:1.2;font-size:.78rem}
  .ol-hor .c .a small{display:block;font-weight:500;opacity:.9;font-size:.7rem}
  .ol-gantt{width:100%;border-collapse:separate;border-spacing:2px;font-size:.72rem;table-layout:fixed}
  .ol-gantt th{font-size:.68rem;color:var(--ink-3);font-weight:800;padding:3px}
  .ol-gantt th.tr{width:150px;text-align:left}
  .ol-gantt td{vertical-align:top;border-radius:6px;padding:4px 4px 5px;min-height:38px;background:var(--surface-2)}
  .ol-gantt td.tr{background:transparent;font-weight:800;font-size:.8rem;border-left:4px solid var(--c);padding-left:8px}
  .ol-gantt td.on{background:color-mix(in srgb,var(--c) 20%,var(--card))}
  .ol-gantt .st{font-weight:700;line-height:1.15;margin-bottom:3px;color:var(--ink)}
  .ol-gantt .pv,.ol-gantt .pi{white-space:normal!important;max-width:100%;overflow-wrap:anywhere}
  .ol-gantt .pv{display:inline-block;background:#a53692;color:#fff;border-radius:5px;padding:0 4px;margin:1px 1px 0 0;font-weight:700;font-size:.66rem;white-space:nowrap}
  .ol-gantt .pi{display:inline-block;background:#d98f12;color:#fff;border-radius:5px;padding:0 4px;margin:1px 1px 0 0;font-weight:700;font-size:.66rem;white-space:nowrap}
  .ol-gantt td.now{outline:2px solid var(--today,#e5413b);outline-offset:-2px}
  .ol-cal{border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--card)}
  .ol-cal .bar{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--line)}
  .ol-cal .bar b{font-size:1.15rem;margin-right:auto}
  .ol-cal .bar button{border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:8px;padding:3px 11px;cursor:pointer;font-size:.9rem}
  .ol-cal .dow{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border-bottom:1px solid var(--line)}
  .ol-cal .dow div{font-size:.7rem;color:var(--ink-3);text-align:right;padding:5px 8px;text-transform:uppercase;font-weight:700;letter-spacing:.05em}
  .ol-cal .wk{display:grid;grid-template-columns:repeat(7,minmax(0,1fr))}
  .ol-cal .cell{min-height:92px;border-right:1px solid var(--line);border-bottom:1px solid var(--line);padding:3px 4px 4px;display:flex;flex-direction:column;gap:2px;min-width:0}
  .ol-cal .cell:nth-child(7n){border-right:0}
  .ol-cal .cell.out{background:var(--surface-2)} .ol-cal .cell.out .dn{opacity:.45}
  .ol-cal .cell.we{background:color-mix(in srgb,var(--surface-2) 55%,var(--card))}
  .ol-cal .dn{align-self:flex-end;font-size:.8rem;font-variant-numeric:tabular-nums;min-width:22px;height:22px;border-radius:11px;display:flex;align-items:center;justify-content:center;padding:0 5px}
  .ol-cal .cell.tdy .dn{background:var(--today,#e5413b);color:#fff;font-weight:800}
  .ol-cal .ev{--c:#888;font-size:.7rem;line-height:17px;height:17px;padding:0 5px;border-radius:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;background:color-mix(in srgb,var(--c) 18%,var(--card));border-left:3px solid var(--c);color:var(--ink);cursor:default}
  .ol-cal .ev.prev{background:repeating-linear-gradient(135deg,color-mix(in srgb,var(--c) 16%,var(--card)) 0 5px,color-mix(in srgb,var(--c) 7%,var(--card)) 5px 10px)}
  .ol-cal .ev.ed{cursor:pointer}
  .ol-cal .more{font-size:.68rem;color:var(--ink-2);font-weight:700;padding-left:4px}
  .ol-cal .leg{display:flex;gap:14px;flex-wrap:wrap;padding:8px 12px;font-size:.75rem;color:var(--ink-2);border-top:1px solid var(--line)}
  .ol-cal .leg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}
  @media (max-width:700px){.ol-cal .cell{min-height:64px}.ol-cal .ev{font-size:.6rem}}
  .ol-crit{display:grid;grid-template-columns:minmax(200px,1fr) repeat(5,44px);gap:3px 4px;align-items:center;font-size:.84rem;margin:8px 0}
  .ol-crit .hd{font-size:.66rem;color:var(--ink-3);text-align:center;font-weight:800;line-height:1.1}
  .ol-crit label.r{display:flex;justify-content:center;cursor:pointer}
  .ol-crit label.r input{width:17px;height:17px;accent-color:#a53692;cursor:pointer}
  .ol-crit .q{padding:5px 0;border-bottom:1px solid var(--line)}
  .ol-chip.warn{white-space:nowrap}
  .ol-chips-x{display:inline-flex;align-items:center;gap:4px;margin:1px 4px 1px 0}
  .ol-chips-x button{border:0;background:transparent;color:var(--ink-3);cursor:pointer;font-size:.9rem;padding:0 2px}
  `;
  document.head.appendChild(s);
})();
/* inscrições, prazos, formulários */
const olInsc = oid => (OLIMP.inscricoes || []).find(s => s.olimp_id === oid && +s.ano === OL_ANO);
const olInscStatus = i => i.situacao === 'classificacao' ? 'classificacao' : ((olInsc(i.id) || {}).status || 'pendente');
function olInscChip(i) {
  const s = olInscStatus(i);
  if (s === 'classificacao') return '<span class="ol-chip muted">Por classificação</span>';
  const [l, c] = OL_INSC[s] || OL_INSC.pendente; return `<span class="ol-chip ${c}">${l}</span>`;
}
function olInscSel(i) {
  if (i.situacao === 'classificacao') return '<span class="ol-chip muted">Por classificação</span>';
  if (!olEditor()) return olInscChip(i);
  const s = olInscStatus(i);
  return `<select class="ol-sel" data-insc="${esc(i.id)}">${Object.entries(OL_INSC).map(([k, v]) => `<option value="${k}"${k === s ? ' selected' : ''}>${v[0]}</option>`).join('')}</select>`;
}
function olBindInsc(box) {
  box.querySelectorAll('select[data-insc]').forEach(s => s.onchange = () => olSalvar('olimp_marcar_inscricao', {p_olimp: s.dataset.insc, p_ano: OL_ANO, p_status: s.value, p_obs: null}, 'Não foi possível marcar a inscrição'));
}
/* próximo prazo de inscrição de uma olimpíada (a partir de hoje) */
function olPrazoInsc(i) {
  const hoje = olHoje();
  const evs = olEventosDe(i.id).filter(e => e.tipo === 'inscricao' && (e.data_fim || e.data_ini) >= hoje);
  if (!evs.length) return null;
  const e = evs[0], fim = e.data_fim || e.data_ini;
  const dias = Math.round((new Date(fim + 'T12:00:00') - new Date(hoje + 'T12:00:00')) / 864e5);
  return {e, fim, dias, aberta: !!e.data_fim && e.data_ini <= hoje};
}
const olDataBR = iso => { const [y, m, d] = iso.split('-'); return `${d}/${m}/${y.slice(2)}`; };
/* formulários dos professores (texto cifrado em JSON: {c:[10 notas], p:periodo, txt}) */
function olFormDe(r) { if (r.tipo !== 'form_prof') return null; try { const j = JSON.parse(OLIMP_TXT[r.id] || 'null'); return j && Array.isArray(j.c) ? j : null; } catch (e) { return null; } }
function olFormsDe(st) { return olAcompDe(st).map(r => ({r, f: olFormDe(r)})).filter(x => x.f); }
const olMediaForm = f => { const v = f.c.filter(x => +x > 0); return v.length ? v.reduce((s, x) => s + (+x), 0) / v.length : null; };
function olFormsDaTrilha(tid) { return (OLIMP.acomp || []).filter(r => r.trilha_id === tid).map(r => ({r, f: olFormDe(r)})).filter(x => x.f); }
const olFmtMedia = m => m == null ? '—' : m.toFixed(1).replace('.', ',');
const olProfTrilhas = () => (OLIMP && OLIMP.prof_trilhas) || [];
const olPodeAvaliar = tid => olEditor() || olProfTrilhas().includes(tid);
/* filtros de unidade e turma (respeitam a unidade do usuário) */
function olTurmasDe(uni) {
  return Object.keys(ALUNOS_POR_TURMA).filter(t => { const l = ALUNOS_POR_TURMA[t] || []; const u = (l[0] || {}).unit; return UNITS.includes(u) && (uni === 'todas' || u === uni); }).sort((a, b) => a.localeCompare(b, 'pt', {numeric: true}));
}
function olFiltroUT(prefix) {
  const uni = olState[prefix + 'Uni'] || 'todas', tur = olState[prefix + 'Tur'] || 'todas';
  const unis = UNITS.length > 1 ? ['todas', ...UNITS] : UNITS;
  const turmas = olTurmasDe(uni);
  return `<label class="ol-fl">UNIDADE<br><select class="inline" data-f="${prefix}Uni">${unis.map(u => `<option value="${u}"${u === uni ? ' selected' : ''}>${u === 'todas' ? 'Todas' : 'Unidade ' + esc(u)}</option>`).join('')}</select></label>
    <label class="ol-fl">TURMA<br><select class="inline" data-f="${prefix}Tur"><option value="todas">Todas</option>${turmas.map(t => `<option${t === tur ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
}
function olBindFiltro(box) {
  box.querySelectorAll('select[data-f]').forEach(s => s.onchange = () => { const k = s.dataset.f; olState[k] = s.value; if (k.endsWith('Uni')) olState[k.replace('Uni', 'Tur')] = 'todas'; render(); });
}
const olPassaFiltro = (st, prefix) => { const uni = olState[prefix + 'Uni'] || 'todas', tur = olState[prefix + 'Tur'] || 'todas'; return (uni === 'todas' || st.unit === uni) && (tur === 'todas' || st.turma === tur) && UNITS.includes(st.unit); };
/* períodos das etapas ("FEV–ABR", "2º SEM", "ATÉ ~13/03") → meses (1–12) */
function olMesesEtapa(p) {
  const s = String(p || '').toUpperCase();
  if (/2º\s*SEM/.test(s)) return [7, 8, 9, 10, 11, 12];
  if (/1º\s*SEM/.test(s)) return [1, 2, 3, 4, 5, 6];
  const ms = [...s.matchAll(/JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ/g)].map(m => OL_MESABR.indexOf(m[0]) + 1);
  if (!ms.length) { const d = s.match(/\/(\d{2})/); if (d) { const n = +d[1]; return Array.from({length: n}, (_, k) => k + 1); } return []; }
  const a = ms[0], b = ms[ms.length - 1], out = [];
  if (a <= b) for (let m = a; m <= b; m++) out.push(m); else { for (let m = a; m <= 12; m++) out.push(m); for (let m = 1; m <= b; m++) out.push(m); }
  return out;
}
/* "Quarta, 17h–18h" → {dia:'Quarta', h:17} */
function olHorarioDe(t) { const m = String(t.horario || '').match(/(Segunda|Terça|Quarta|Quinta|Sexta)[^\d]*(\d{1,2})h/i); return m ? {dia: m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(), h: +m[2]} : null; }
/* ---------- carga ---------- */
function loadOlimp(force) {
  if (OLIMP_PROMISE && !force) return OLIMP_PROMISE;
  OLIMP_PROMISE = (async () => {
    try {
      OLIMP = await rpc('olimp_dados');
      try { await buildHashes(); } catch(e) {}
      OLIMP_TXT = {};
      for (const c of OLIMP.acomp || []) if (c.texto_enc) OLIMP_TXT[c.id] = await decObs(c.texto_enc);
      OLIMP_ERR = '';
    } catch (e) { OLIMP_ERR = e.message || String(e); OLIMP = null; }
    return OLIMP;
  })();
  return OLIMP_PROMISE;
}
const olEditor = () => !!(OLIMP && OLIMP.editor);
const olTrilha = id => (OLIMP.trilhas || []).find(t => t.id === id);
const olItem = id => (OLIMP.itens || []).find(i => i.id === id);
const olItensDe = tid => (OLIMP.itens || []).filter(i => i.trilha_id === tid).sort((a, b) => a.ordem - b.ordem);
const olEventosDe = oid => (OLIMP.eventos || []).filter(e => e.olimp_id === oid).sort((a, b) => a.data_ini.localeCompare(b.data_ini));
const olHoje = () => new Date(Date.now() - 108e5).toISOString().slice(0, 10);
const olDataTxt = e => { const a = e.data_ini, b = e.data_fim; const f = iso => { const [y, m, d] = iso.split('-'); return `${d}/${m}`; };
  return b && b !== a ? `${f(a)} a ${f(b)}` : f(a); };
const olAno = iso => iso.slice(0, 4);
/* associação aluno ↔ trilha (por hash, como a Busca Ativa) */
function olAssocDe(st) {
  if (!OLIMP || !st) return [];
  const hs = HASHES[st.key] || [];
  return (OLIMP.alunos || []).filter(a => a.ativo && hs.includes(a.aluno_hash));
}
function olAlunosDaTrilha(tid) {
  const out = [];
  for (const a of (OLIMP.alunos || []).filter(x => x.ativo && x.trilha_id === tid)) {
    const st = STUDENTS.find(s => (HASHES[s.key] || []).includes(a.aluno_hash));
    if (st) out.push({st, a});
  }
  return out.sort((x, y) => x.st.nome.localeCompare(y.st.nome, 'pt'));
}
function olAlunosDoTime() {
  const seen = new Map();
  for (const a of (OLIMP.alunos || []).filter(x => x.ativo)) {
    const st = STUDENTS.find(s => (HASHES[s.key] || []).includes(a.aluno_hash));
    if (st && !seen.has(st.key)) seen.set(st.key, st);
  }
  return [...seen.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
}
function olAcompDe(st) {
  const hs = HASHES[st.key] || [];
  return (OLIMP.acomp || []).filter(c => hs.includes(c.aluno_hash));
}
/* Medalhei: retrato cifrado (source medalhei) */
function olMedalhei() { return (DATA && DATA.medalhei) || null; }
function olMedDe(st) {
  const M = olMedalhei(); if (!M || !st) return null;
  const ids = olAssocDe(st).map(a => a.medalhei_id).filter(Boolean).map(String);
  let m = (M.alunos || []).find(x => ids.includes(String(x.id)));
  if (!m) { const nn = normName(st.nome); m = (M.alunos || []).find(x => normName(x.n) === nn); }
  return m || null;
}
const olSoma = obj => Object.values(obj || {}).reduce((s, x) => s + (+x || 0), 0);

/* ---------- RPC de edição ---------- */
async function olSalvar(fn, args, msg) {
  try { await rpc(fn, args); await loadOlimp(true); render(); }
  catch (e) { alert((msg || 'Não foi possível salvar') + ': ' + (e.message || e)); }
}

/* ---------- aba ---------- */
function tabOlimpico(root) {
  if (!OLIMP) {
    root.appendChild(el('div', {class:'notice'}, OLIMP_ERR ? 'Não foi possível carregar o Time Olímpico: ' + esc(OLIMP_ERR) : 'Carregando o Time Olímpico…'));
    loadOlimp().then(() => { if (state.tab === 'olimpico') render(); });
    return;
  }
  const nav = el('div', {class:'ol-sub noprint'});
  OL_SUBS.forEach(([id, lb]) => { const b = el('button', {class: olState.sub === id ? 'on' : ''}, lb); b.onclick = () => { olState.sub = id; render(); window.scrollTo(0, 0); }; nav.appendChild(b); });
  root.appendChild(nav);
  if (!olEditor()) root.appendChild(el('p', {class:'ol-ro noprint'}, 'Você tem acesso de leitura. As edições do Time Olímpico ficam com a Direção de Desempenho (Arthur) e a Coordenação de Desempenho (Emilly).'));
  ({visao:olVisao, trilhas:olTrilhas, calendario:olCalendario, acomp:olAcompOlimp, alunos:olAlunos, aluno:olAluno, medalhei:olMedalheiTab}[olState.sub] || olVisao)(root);
}

/* régua de inscrições do plano de Emilly: 60 dias, conferir a data oficial; 15, inscrever; 5, último alerta, que vai a Arthur */
const olRegua = d => d <= 5 ? ['bad', 'Último alerta', 'hl5'] : d <= 15 ? ['warn2', 'Inscrever agora', 'hl'] : d <= 60 ? ['muted', 'Conferir a data', ''] : null;

/* ---------- visão geral ---------- */
function olVisao(root) {
  const it = OLIMP.itens || [], hoje = olHoje(), time = olAlunosDoTime().filter(st => UNITS.includes(st.unit));
  const comInsc = it.filter(i => i.situacao !== 'classificacao');
  const feitas = comInsc.filter(i => olInscStatus(i) === 'feita').length, pend = comInsc.filter(i => olInscStatus(i) === 'pendente').length;
  const prazos = comInsc.map(i => ({i, p: olPrazoInsc(i)})).filter(x => x.p && x.p.dias <= 120).sort((a, b) => a.p.fim.localeCompare(b.p.fim));
  root.appendChild(el('h2', {}, 'Time Olímpico Habilis 2027'));
  root.appendChild(el('p', {class:'hint'}, `Preparação para as olimpíadas do conhecimento em ${(OLIMP.trilhas||[]).length} trilhas, com 1 h-aula por semana e professor responsável. Direção de Desempenho: Arthur Lira · Coordenação de Desempenho: Emilly Duarte.`));
  const pendAte = n => prazos.filter(x => x.p.dias <= n && olInscStatus(x.i) === 'pendente').length;
  const cards = el('div', {class:'cards'});
  cards.innerHTML = `<div class="card"><div class="k">Olimpíadas</div><div class="v">${it.length}</div><div class="d">em ${(OLIMP.trilhas||[]).length} trilhas de preparação</div></div>
    <div class="card" style="border-top-color:#a53692"><div class="k">Alunos no Time</div><div class="v">${time.length}</div><div class="d">${(OLIMP.alunos||[]).filter(a=>a.ativo).length} vínculos aluno–trilha</div></div>
    <div class="card" style="border-top-color:#3fa96b"><div class="k">Inscrições ${OL_ANO} feitas</div><div class="v">${feitas}</div><div class="d">de ${comInsc.length} olimpíadas com inscrição da escola</div></div>
    <div class="card" style="border-top-color:#d98f12"><div class="k">Inscrições pendentes</div><div class="v">${pend}</div><div class="d">vencem em 60 dias: ${pendAte(60)} · em 15: ${pendAte(15)} · em 5: ${pendAte(5)}</div></div>`;
  root.appendChild(cards);
  const ult = prazos.filter(x => x.p.dias <= 5 && olInscStatus(x.i) === 'pendente');
  if (ult.length) root.appendChild(el('div', {class:'ol-ult'}, `<b>Último alerta de inscrição:</b> ${ult.map(x => `${esc(x.i.sigla)} (${x.p.dias === 0 ? 'vence hoje' : x.p.dias === 1 ? 'falta 1 dia' : 'faltam ' + x.p.dias + ' dias'})`).join(', ')}. O que não sair a tempo vai para Arthur hoje.`));

  /* inscrições abertas e prazos próximos */
  const pI = el('div', {class:'panel'});
  const linhaI = ({i, p}) => { const t = olTrilha(i.trilha_id) || {}; const rg = olInscStatus(i) === 'pendente' ? olRegua(p.dias) : null;
    return `<tr class="${rg ? rg[2] : ''}"><td><b>${esc(i.sigla)}</b> <span class="muted" style="font-size:.76rem">· ${esc(t.nome||'')}</span></td>
      <td>${p.aberta ? `aberta até <b>${olDataBR(p.fim)}</b>` : `<b>${olDataBR(p.fim)}</b> · ${esc(p.e.titulo)}`}${p.e.confirmado ? '' : ' <span class="ol-chip warn">previsão</span>'}</td>
      <td class="n">${p.dias === 0 ? '<b>hoje</b>' : p.dias + ' dia' + (p.dias === 1 ? '' : 's')}${rg ? `<br><span class="ol-chip ${rg[0]}">${rg[1]}</span>` : ''}</td><td>${olInscSel(i)}</td>
      <td>${i.site ? `<a href="${esc(i.site)}" target="_blank" rel="noopener">site ↗</a>` : ''}</td></tr>`; };
  const todas = comInsc.slice().sort((a, b) => { const pa = olPrazoInsc(a), pb = olPrazoInsc(b); return (pa ? pa.fim : '9999').localeCompare(pb ? pb.fim : '9999') || a.sigla.localeCompare(b.sigla); });
  pI.innerHTML = `<h3 style="margin-top:0">Olimpíadas com inscrições abertas ou com prazo nos próximos 4 meses</h3>
    ${olEditor() ? '<p class="hint" style="margin-top:-4px">Marque cada inscrição como feita assim que ela for concluída. Pendentes: a 60 dias do prazo, conferir a data no site oficial; a 15, fazer a inscrição (amarelo); a 5, último alerta, que também vai para Arthur (vermelho).</p>' : ''}
    ${prazos.length ? `<table class="ol-tbl"><thead><tr><th>Olimpíada</th><th>Prazo de inscrição</th><th class="n">Faltam</th><th>Situação</th><th></th></tr></thead><tbody>${prazos.map(linhaI).join('')}</tbody></table>` : '<p class="muted">Nenhum prazo de inscrição nos próximos 4 meses.</p>'}
    <details style="margin-top:12px"><summary style="cursor:pointer;font-weight:700">Todas as inscrições de ${OL_ANO} (${feitas} feitas · ${pend} pendentes)</summary>
    <table class="ol-tbl" style="margin-top:8px"><thead><tr><th>Olimpíada</th><th>Trilha</th><th>Próximo prazo</th><th>Situação</th></tr></thead><tbody>
    ${todas.map(i => { const p = olPrazoInsc(i), t = olTrilha(i.trilha_id) || {}; return `<tr><td><b>${esc(i.sigla)}</b></td><td>${esc(t.nome||'')}</td><td>${p ? olDataBR(p.fim) + ' · ' + esc(p.e.titulo) : '<span class="muted">sem prazo de inscrição no calendário</span>'}</td><td>${olInscSel(i)}</td></tr>`; }).join('')}
    </tbody></table></details>`;
  root.appendChild(pI); olBindInsc(pI);

  /* engajamento: trilhas e alunos */
  const eng = el('div', {class:'ol-2col', style:'margin:14px 0'});
  const pT = el('div', {class:'panel'});
  const linhasT = (OLIMP.trilhas || []).map(t => {
    const al = olAlunosDaTrilha(t.id).filter(x => UNITS.includes(x.st.unit)), med = al.map(x => olMedDe(x.st)).filter(Boolean);
    const q = med.reduce((s, m) => s + (+m.q || 0), 0), v = med.reduce((s, m) => s + (+m.v || 0), 0);
    const fs = olFormsDaTrilha(t.id).map(x => olMediaForm(x.f)).filter(x => x != null);
    const ativos = med.filter(m => m.last && (Date.now() - new Date(m.last).getTime()) < 15 * 864e5).length;
    return {t, n: al.length, q, v, qm: med.length ? q / med.length : null, ativos, nm: med.length, av: fs.length ? fs.reduce((s, x) => s + x, 0) / fs.length : null, nf: fs.length};
  });
  pT.innerHTML = `<h3 style="margin-top:0">Engajamento por trilha</h3><div style="overflow-x:auto"><table class="ol-tbl"><thead><tr><th>Trilha</th><th class="n">Alunos</th><th class="n" title="Questões resolvidas no Medalhei no ano">Questões</th><th class="n">Por aluno</th><th class="n" title="Alunos com acesso ao Medalhei nos últimos 15 dias">Ativos 15d</th><th class="n" title="Média de 1 a 5 do formulário dos professores">Avaliação</th></tr></thead><tbody>
    ${linhasT.map(x => `<tr><td><span style="display:inline-block;width:9px;height:9px;border-radius:3px;background:${x.t.cor};margin-right:6px"></span><b>${esc(x.t.nome)}</b></td><td class="n">${x.n}</td><td class="n">${x.nm ? fmt(x.q, 0) : '—'}</td><td class="n">${x.qm == null ? '—' : fmt(x.qm, 0)}</td><td class="n">${x.nm ? x.ativos + '/' + x.nm : '—'}</td><td class="n">${x.av == null ? '—' : olFmtMedia(x.av) + ' <span class="muted" style="font-size:.72rem">(' + x.nf + ')</span>'}</td></tr>`).join('')}
    </tbody></table></div><p class="muted" style="font-size:.74rem;margin-bottom:0">Questões e ativos: Medalhei. Avaliação: média de 1 a 5 dos 10 critérios do formulário dos professores (entre parênteses, quantas avaliações).</p>`;
  const pA = el('div', {class:'panel'});
  const linhasA = time.map(st => { const m = olMedDe(st), fs = olFormsDe(st).map(x => olMediaForm(x.f)).filter(x => x != null);
    return {st, m, tr: olAssocDe(st).map(a => olTrilha(a.trilha_id)).filter(Boolean), av: fs.length ? fs.reduce((s, x) => s + x, 0) / fs.length : null}; })
    .sort((a, b) => ((b.m || {}).q || 0) - ((a.m || {}).q || 0) || a.st.nome.localeCompare(b.st.nome, 'pt'));
  pA.innerHTML = `<h3 style="margin-top:0">Engajamento dos alunos</h3>` + (linhasA.length ? `<div style="max-height:420px;overflow:auto"><table class="ol-tbl"><thead><tr><th>Aluno</th><th>Trilhas</th><th class="n">Questões</th><th class="n">Aulas</th><th>Último acesso</th><th class="n">Avaliação</th></tr></thead><tbody>
    ${linhasA.map(x => `<tr><td><a href="#" data-olal="${esc(x.st.key)}">${esc(x.st.nome)}</a><div class="muted" style="font-size:.72rem">${esc(x.st.turma)}</div></td>
      <td>${x.tr.map(t => `<span title="${esc(t.nome)}" style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${t.cor};margin-right:3px"></span>`).join('')}</td>
      <td class="n">${x.m ? fmt(x.m.q, 0) : '—'}</td><td class="n">${x.m ? fmt(x.m.v, 0) : '—'}</td><td>${x.m && x.m.last ? brDateFull(String(x.m.last).slice(0, 10)) : '<span class="muted">—</span>'}</td><td class="n">${olFmtMedia(x.av)}</td></tr>`).join('')}
    </tbody></table></div>` : '<p class="muted">Nenhum aluno associado ao Time ainda. Associe em <b>Alunos do Time</b>.</p>');
  eng.appendChild(pT); eng.appendChild(pA); root.appendChild(eng);
  pA.querySelectorAll('a[data-olal]').forEach(a => a.onclick = ev => { ev.preventDefault(); olState.aluno = a.dataset.olal; olState.sub = 'aluno'; render(); window.scrollTo(0, 0); });

  /* horário das aulas */
  const pH = el('div', {class:'panel'});
  const slots = {}; (OLIMP.trilhas || []).forEach(t => { const h = olHorarioDe(t); if (h) (slots[h.dia + '|' + h.h] = slots[h.dia + '|' + h.h] || []).push(t); });
  const horas = [...new Set(Object.keys(slots).map(k => +k.split('|')[1]))].sort((a, b) => a - b);
  pH.innerHTML = `<h3 style="margin-top:0">Horário das aulas do Time</h3><div class="ol-hor"><div></div>${OL_DIAS.map(d => `<div class="h">${d}</div>`).join('')}
    ${horas.map(h => `<div class="t">${h}h–${h + 1}h</div>${OL_DIAS.map(d => `<div class="c">${(slots[d + '|' + h] || []).map(t => `<div class="a" style="background:${t.cor}">${esc(t.nome)}<small>${esc(String(t.professores||'').replace(/ \(.*?\)/g, ''))}</small></div>`).join('')}</div>`).join('')}`).join('')}</div>
    <p class="muted" style="font-size:.76rem;margin-bottom:0">Sexta-feira fica livre para simulados, reposições e provas presenciais.</p>`;
  root.appendChild(pH);

  /* cronograma de preparação e de provas */
  const pC = el('div', {class:'panel', style:'overflow-x:auto'});
  const mesHoje = hoje.slice(0, 4) === String(OL_ANO) ? +hoje.slice(5, 7) : 0;
  const provasMes = (tid, m) => (OLIMP.eventos || []).filter(e => e.tipo === 'prova' && (olItem(e.olimp_id) || {}).trilha_id === tid && e.data_ini.slice(0, 4) === String(OL_ANO) && +e.data_ini.slice(5, 7) === m);
  const inscMes = (tid, m) => (OLIMP.eventos || []).filter(e => e.tipo === 'inscricao' && (olItem(e.olimp_id) || {}).trilha_id === tid && (e.data_fim || e.data_ini).slice(0, 4) === String(OL_ANO) && +(e.data_fim || e.data_ini).slice(5, 7) === m);
  const uniq = arr => [...new Set(arr.map(x => String(x || '').replace(/\s*\(.*?\)/g, '').replace(/^Olimpíada de Português$/, 'OP')))];
  pC.innerHTML = `<h3 style="margin-top:0">Cronograma de preparação e de provas · ${OL_ANO}</h3>
    <table class="ol-gantt"><thead><tr><th class="tr">Trilha</th>${OL_MESABR.map((m, k) => `<th>${m}</th>`).join('')}</tr></thead><tbody>
    ${(OLIMP.trilhas || []).map(t => { const et = (t.info && t.info.etapas) || []; const porMes = {}; const inicio = {};
      et.forEach(e => { const ms = olMesesEtapa(e[0]); ms.forEach(m => (porMes[m] = porMes[m] || []).push(e[1])); if (ms.length) (inicio[ms[0]] = inicio[ms[0]] || []).push(e[1]); });
      return `<tr style="--c:${t.cor}"><td class="tr">${esc(t.nome)}</td>${OL_MESABR.map((_, k) => { const m = k + 1, on = porMes[m], pv = uniq(provasMes(t.id, m).map(e => (olItem(e.olimp_id) || {}).sigla)), pi = uniq(inscMes(t.id, m).map(e => (olItem(e.olimp_id) || {}).sigla));
        return `<td class="${on ? 'on' : ''}${m === mesHoje ? ' now' : ''}" title="${esc((on || []).join(' · '))}">${(inicio[m] || []).map(x => `<div class="st">${esc(x)}</div>`).join('')}${pi.map(s => `<span class="pi">✎ ${esc(s)}</span>`).join('')}${pv.map(s => `<span class="pv">${esc(s)}</span>`).join('')}</td>`; }).join('')}</tr>`; }).join('')}
    </tbody></table>
    <p class="muted" style="font-size:.76rem;margin-bottom:0">Faixa colorida: etapa de preparação da trilha (o nome aparece no mês em que ela começa). <span class="pi">✎ sigla</span> prazo de inscrição · <span class="pv">sigla</span> prova. Datas de ${OL_ANO} ainda não divulgadas seguem o calendário de 2026.</p>`;
  root.appendChild(pC);

  /* próximas datas */
  const lim = new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10);
  const prox = (OLIMP.eventos || []).filter(e => (e.data_fim || e.data_ini) >= hoje && e.data_ini <= lim).sort((a, b) => a.data_ini.localeCompare(b.data_ini));
  const p1 = el('div', {class:'panel'});
  p1.innerHTML = `<h3 style="margin-top:0">Próximas datas (60 dias)</h3>` + (prox.length ? prox.map(e => olEvLinha(e, false)).join('') : '<p class="muted">Nenhum prazo ou prova nos próximos 60 dias.</p>');
  root.appendChild(p1);

  const g = el('div', {class:'ol-grid'});
  (OLIMP.trilhas || []).forEach(t => {
    const n = olItensDe(t.id).length, al = olAlunosDaTrilha(t.id).filter(x => UNITS.includes(x.st.unit)).length;
    const c = el('div', {class:'ol-card', style:`--c:${t.cor||'#fbb030'}`});
    c.innerHTML = `<h4>${esc(t.nome)}</h4><div class="m"><b>${esc(t.professores||'')}</b></div><div class="m">${esc(t.horario||'')} · ${esc(t.periodo||'')}</div>
      <div class="m">${n} olimpíadas · ${al} aluno${al===1?'':'s'}</div><a href="#" class="btn">Ver trilha →</a>`;
    c.querySelector('a').onclick = ev => { ev.preventDefault(); olState.trilha = t.id; olState.sub = 'trilhas'; render(); window.scrollTo(0, 0); };
    g.appendChild(c);
  });
  root.appendChild(g);
}
/* ---------- trilhas ---------- */
function olTrilhaPicker(root, key) {
  const nav = el('div', {class:'ol-sub noprint', style:'margin-top:-6px'});
  (OLIMP.trilhas || []).forEach(t => { const b = el('button', {class: olState[key] === t.id ? 'on' : '', style: olState[key] === t.id ? `background:${t.cor}` : ''}, esc(t.nome)); b.onclick = () => { olState[key] = t.id; render(); }; nav.appendChild(b); });
  root.appendChild(nav);
}
function olFluxo(t) {
  const et = (t.info && t.info.etapas) || [];
  if (!et.length) return '';
  return `<div class="ol-flow">${et.map((e, i) => `${i ? '<div class="ol-arw">➜</div>' : ''}<div class="ol-step"><b>${esc(e[0])}</b><div class="t">${esc(e[1])}</div><div class="x">${esc(e[2])}</div></div>`).join('')}</div>`;
}
function olTrilhas(root) {
  olTrilhaPicker(root, 'trilha');
  const t = olTrilha(olState.trilha) || OLIMP.trilhas[0]; if (!t) return;
  const I = t.info || {};
  const head = el('div', {class:'panel', style:`border-top:4px solid ${t.cor}`});
  head.innerHTML = `<h2 style="margin:0">${esc(t.nome)}</h2>
    <p class="hint" style="margin:4px 0 8px">Professor(es): <b>${esc(t.professores||'—')}</b> · Encontros: <b>${esc(t.horario||'—')}</b> · Período: <b>${esc(t.periodo||'—')}</b></p>
    <div class="toolbar" style="gap:8px;display:flex;flex-wrap:wrap">${t.drive_url ? `<a class="primary" href="${esc(t.drive_url)}" target="_blank" rel="noopener" style="text-decoration:none;padding:7px 12px;border-radius:8px;background:${t.cor};color:#fff;font-weight:700">📁 Materiais no Drive</a>` : '<span class="muted" style="font-size:.85rem">Pasta do Drive ainda não vinculada.</span>'}
    ${olEditor() ? '<button class="ghost" id="olEdT">Editar trilha</button>' : ''}</div>`;
  root.appendChild(head);
  if (olEditor()) head.querySelector('#olEdT').onclick = () => olModalTrilha(t);
  const flow = el('div', {class:'panel'});
  flow.innerHTML = `<h3 style="margin-top:0">Fluxograma de preparação em 2027</h3>${olFluxo(t)}${I.dica ? `<p class="hint" style="margin-top:8px">💡 ${esc(I.dica)}</p>` : ''}`;
  root.appendChild(flow);
  if (I.conteudos || I.formato) {
    const p = el('div', {class:'panel'});
    p.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:18px">
      <div><h3 style="margin-top:0">O que as provas cobram</h3><ul style="margin:0;padding-left:18px;font-size:.88rem">${(I.formato||[]).map(x=>`<li style="margin-bottom:5px">${esc(x)}</li>`).join('')}</ul></div>
      <div><h3 style="margin-top:0">O que o aluno precisa dominar</h3><table class="grid" style="min-width:0">${(I.conteudos||[]).map(c=>`<tr><td style="font-weight:700;color:${t.cor}">${esc(c[0])}</td><td class="wrap">${esc(c[1])}</td></tr>`).join('')}</table></div>
      <div><h3 style="margin-top:0">Materiais e plataformas</h3><div style="font-size:.86rem"><b class="ol-chip ok">Gratuitos</b><ul style="padding-left:18px">${(I.gratis||[]).map(g=>`<li><b>${esc(g[0])}</b> — ${esc(g[1])}</li>`).join('')}</ul>
        ${(I.pagos||[]).length ? `<b class="ol-chip bad">Pagos</b><ul style="padding-left:18px">${I.pagos.map(g=>`<li><b>${esc(g[0])}</b> (${esc(g[1])}) — ${esc(g[2])}</li>`).join('')}</ul>` : ''}
        ${I.medalhei ? `<p><b>${esc(I.plataforma||'No Medalhei')}:</b> ${esc(I.medalhei)}</p>` : ''}${I.livro ? `<p><b>Leitura de apoio:</b> ${esc(I.livro)}</p>` : ''}</div></div></div>`;
    root.appendChild(p);
  }
  root.appendChild(el('h3', {}, `Olimpíadas da trilha (${olItensDe(t.id).length})`));
  const g = el('div', {class:'ol-grid'});
  olItensDe(t.id).forEach(i => g.appendChild(olItemCard(i, t)));
  root.appendChild(g);
}
function olItemCard(i, t) {
  const I = i.info || {};
  const evs = olEventosDe(i.id);
  const c = el('div', {class:'ol-card', style:`--c:${t.cor}`});
  c.innerHTML = `<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start"><h4>${esc(i.sigla)}</h4>${olInscChip(i)}</div>
    <div class="m" style="margin-bottom:6px">${esc(I.nome_completo || i.nome)}</div>
    ${I.org ? `<div class="m"><b>Organização:</b> ${esc(I.org)}</div>` : ''}${I.series ? `<div class="m"><b>Séries:</b> ${esc(I.series)}</div>` : ''}
    ${I.sede ? `<div class="m"><b>Sede e data:</b> ${esc(I.sede)}</div>` : ''}${I.como_chegar ? `<div class="m"><b>Como chegar:</b> ${esc(I.como_chegar)}</div>` : ''}
    ${I.nf ? `<div class="m"><b>Fases:</b> ${esc(I.nf)}</div>` : ''}${I.premio ? `<div class="m"><b>Premiação:</b> ${esc(I.premio)}</div>` : ''}
    ${evs.length ? `<div class="m" style="margin-top:6px">${evs.map(e => `<div>• <b>${olDataTxt(e)}/${olAno(e.data_ini).slice(2)}</b> ${esc(e.titulo)} ${e.confirmado ? '' : '<span class="ol-chip warn">previsão</span>'}</div>`).join('')}</div>` : ''}
    ${olEditor() && i.situacao !== 'classificacao' ? `<div class="m" style="margin-top:6px"><b>Inscrição ${OL_ANO}:</b> ${olInscSel(i)}</div>` : ''}
    ${i.site ? `<a class="ol-a" href="${esc(i.site)}" target="_blank" rel="noopener">Página oficial ↗</a>` : ''}${I.drive_url ? ` <a class="ol-a" style="margin-left:12px" href="${esc(I.drive_url)}" target="_blank" rel="noopener">📁 Provas e materiais ↗</a>` : ''}`;
  olBindInsc(c);
  return c;
}
function olModalTrilha(t) {
  const bg = el('div', {class:'modal-bg'});
  bg.innerHTML = `<div class="modal" style="width:min(560px,94vw)"><h3>Editar trilha — ${esc(t.nome)}</h3>
    <label>Professor(es)</label><input id="mProf" value="${esc(t.professores||'')}">
    <label>Horário dos encontros</label><input id="mHor" value="${esc(t.horario||'')}">
    <label>Período</label><input id="mPer" value="${esc(t.periodo||'')}">
    <label>Link da pasta no Drive</label><input id="mDrv" value="${esc(t.drive_url||'')}" placeholder="https://drive.google.com/drive/folders/…">
    <div class="row"><button class="ghost" id="mX">Cancelar</button><button class="primary" id="mOk">Salvar</button></div></div>`;
  document.body.appendChild(bg);
  bg.querySelector('#mX').onclick = () => bg.remove();
  bg.querySelector('#mOk').onclick = async () => {
    const v = id => bg.querySelector(id).value.trim();
    bg.remove();
    await olSalvar('olimp_salvar_trilha', {p_id: t.id, p: {professores: v('#mProf'), horario: v('#mHor'), periodo: v('#mPer'), drive_url: v('#mDrv')}});
  };
}

/* ---------- calendário olímpico ---------- */
function olEvLinha(e, editar) {
  const i = olItem(e.olimp_id) || {}, t = olTrilha(i.trilha_id) || {}, [tl, tc] = OL_TIPO[e.tipo] || OL_TIPO.outro;
  const conf = e.confirmado ? '<span class="ol-chip ok">2027 confirmado</span>' : '<span class="ol-chip warn" title="Data de 2026 projetada para 2027">previsão · editar</span>';
  return `<div class="ol-ev"><div class="d">${olDataTxt(e)}${olAno(e.data_ini) !== '2027' ? '/' + olAno(e.data_ini).slice(2) : ''}</div>
    <div class="t"><span class="ol-chip" style="background:color-mix(in srgb,${tc} 16%,transparent);color:${tc}">${tl}</span></div>
    <div class="o"><b>${esc(i.sigla || e.olimp_id)}</b> · ${esc(e.titulo)} <span class="s">· ${esc(t.nome || '')}</span></div>
    <div class="c">${conf}${editar ? ` <button class="ol-edit" data-ev="${e.id}">Editar</button>` : ''}</div>
    ${e.obs ? `<div class="obs">${esc(e.obs)}</div>` : ''}</div>`;
}
function olCalendario(root) {
  const ed = olEditor();
  root.appendChild(el('h2', {}, 'Calendário olímpico ' + OL_ANO));
  root.appendChild(el('p', {class:'hint'}, 'Prazos de inscrição, provas e resultados das olimpíadas do Time. As datas marcadas como <span class="ol-chip warn">previsão · editar</span> repetem o calendário de 2026 e precisam ser corrigidas quando cada olimpíada publicar o de 2027.'));
  const tb = el('div', {class:'toolbar noprint', style:'display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin-bottom:10px'});
  tb.innerHTML = `<label style="font-size:.72rem;font-weight:700;color:var(--ink-2)">TRILHA<br><select class="inline" id="cT"><option value="todas">Todas</option>${(OLIMP.trilhas||[]).map(t=>`<option value="${t.id}"${olState.calTrilha===t.id?' selected':''}>${esc(t.nome)}</option>`).join('')}</select></label>
    <label style="font-size:.72rem;font-weight:700;color:var(--ink-2)">TIPO<br><select class="inline" id="cP"><option value="todos">Todos</option>${Object.entries(OL_TIPO).map(([k,v])=>`<option value="${k}"${olState.calTipo===k?' selected':''}>${v[0]}</option>`).join('')}</select></label>
    <label style="font-size:.85rem;display:flex;gap:6px;align-items:center"><input type="checkbox" id="cS"${olState.calSoPrev?' checked':''}> só previsões a revisar</label>
    <button class="ghost" id="cIcs">Baixar para a agenda (.ics)</button>${ed ? '<button class="primary" id="cNovo">+ Nova data</button>' : ''}`;
  root.appendChild(tb);
  tb.querySelector('#cT').onchange = e => { olState.calTrilha = e.target.value; render(); };
  tb.querySelector('#cP').onchange = e => { olState.calTipo = e.target.value; render(); };
  tb.querySelector('#cS').onchange = e => { olState.calSoPrev = e.target.checked; render(); };
  tb.querySelector('#cIcs').onclick = () => olIcs();
  if (ed) tb.querySelector('#cNovo').onclick = () => olModalEvento(null);
  let evs = (OLIMP.eventos || []).slice();
  if (olState.calTrilha !== 'todas') evs = evs.filter(e => (olItem(e.olimp_id) || {}).trilha_id === olState.calTrilha);
  if (olState.calTipo !== 'todos') evs = evs.filter(e => e.tipo === olState.calTipo);
  if (olState.calSoPrev) evs = evs.filter(e => !e.confirmado);
  evs.sort((a, b) => a.data_ini.localeCompare(b.data_ini));

  /* grade do mês, no estilo do app Calendário */
  const hoje = olHoje();
  if (!olState.calMes) olState.calMes = hoje.slice(0, 7);
  const [cy, cm] = olState.calMes.split('-').map(Number);
  const first = new Date(cy, cm - 1, 1), start = new Date(cy, cm - 1, 1 - first.getDay());
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const doDia = {};
  evs.forEach(e => {
    const a = new Date(e.data_ini + 'T12:00:00'), b = new Date((e.data_fim || e.data_ini) + 'T12:00:00');
    const dur = Math.round((b - a) / 864e5);
    if (dur <= 7) { for (let d = new Date(a); d <= b; d.setDate(d.getDate() + 1)) (doDia[iso(d)] = doDia[iso(d)] || []).push([e, '']); }
    else { (doDia[e.data_ini] = doDia[e.data_ini] || []).push([e, 'início · ']); (doDia[e.data_fim] = doDia[e.data_fim] || []).push([e, 'fim · ']); }
  });
  const cal = el('div', {class:'ol-cal'});
  let wk = '';
  for (let w = 0; w < 6; w++) {
    let row = '';
    for (let d = 0; d < 7; d++) {
      const dt = new Date(start); dt.setDate(start.getDate() + w * 7 + d);
      const k = iso(dt), lst = doDia[k] || [];
      const cls = ['cell', dt.getMonth() !== cm - 1 ? 'out' : '', d === 0 || d === 6 ? 'we' : '', k === hoje ? 'tdy' : ''].join(' ');
      row += `<div class="${cls}"><span class="dn">${dt.getDate()}</span>${lst.slice(0, 3).map(([e, pre]) => { const i = olItem(e.olimp_id) || {}, [tl, tc] = OL_TIPO[e.tipo] || OL_TIPO.outro;
        return `<div class="ev${e.confirmado ? '' : ' prev'}${ed ? ' ed' : ''}" style="--c:${tc}" data-ev="${e.id}" title="${esc(`${i.sigla || ''} · ${tl}: ${e.titulo}${e.confirmado ? '' : ' (previsão)'}`)}">${esc(pre)}${esc(i.sigla || '')} · ${esc(e.titulo)}</div>`; }).join('')}${lst.length > 3 ? `<span class="more">+${lst.length - 3}</span>` : ''}</div>`;
    }
    wk += `<div class="wk">${row}</div>`;
    const nx = new Date(start); nx.setDate(start.getDate() + (w + 1) * 7); if (nx.getMonth() !== cm - 1 && w >= 3) break;
  }
  cal.innerHTML = `<div class="bar"><b>${OL_MESES_L[cm - 1]} de ${cy}</b><button data-nav="-1">‹</button><button data-nav="0">Hoje</button><button data-nav="1">›</button></div>
    <div class="dow">${['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(x => `<div>${x}</div>`).join('')}</div>${wk}
    <div class="leg">${Object.values(OL_TIPO).map(([l, c]) => `<span><i style="background:${c}"></i>${l}</span>`).join('')}<span><i style="background:repeating-linear-gradient(135deg,#999 0 3px,#ddd 3px 6px)"></i>Previsão (com base em 2026)</span></div>`;
  root.appendChild(cal);
  cal.querySelectorAll('button[data-nav]').forEach(b => b.onclick = () => { const n = +b.dataset.nav; if (!n) olState.calMes = hoje.slice(0, 7); else { const d = new Date(cy, cm - 1 + n, 1); olState.calMes = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; } render(); });
  if (ed) cal.querySelectorAll('.ev[data-ev]').forEach(x => x.onclick = () => olModalEvento((OLIMP.eventos || []).find(e => e.id === x.dataset.ev)));

  if ((OLIMP.eventos || []).some(e => !e.confirmado)) root.appendChild(el('div', {class:'notice', style:'margin:12px 0 8px'}, `Há datas que ainda são previsões com base em 2026.${ed ? ' Clique em <b>Editar</b> (ou na data, no calendário) para corrigir e marcar como confirmada.' : ''}`));
  const box = el('div', {class:'panel', style:'margin-top:12px'});
  let html = '', mes = '';
  evs.forEach(e => { const m = e.data_ini.slice(0, 7); if (m !== mes) { mes = m; html += `<div class="ol-month">${OL_MESES_L[+m.slice(5) - 1]} de ${m.slice(0, 4)}</div>`; } html += olEvLinha(e, ed); });
  box.innerHTML = html || '<p class="muted">Nenhuma data com esses filtros.</p>';
  root.appendChild(box);
  box.querySelectorAll('button[data-ev]').forEach(b => b.onclick = () => olModalEvento((OLIMP.eventos || []).find(e => e.id === b.dataset.ev)));
}
function olModalEvento(e) {
  const novo = !e; e = e || {tipo:'prova', titulo:'', data_ini:'', data_fim:'', confirmado:true, obs:'', olimp_id: olItensDe(olState.calTrilha !== 'todas' ? olState.calTrilha : 'mat')[0]?.id};
  const bg = el('div', {class:'modal-bg'});
  bg.innerHTML = `<div class="modal" style="width:min(560px,94vw)"><h3>${novo ? 'Nova data' : 'Editar data'}</h3>
    <label>Olimpíada</label><select id="eO">${(OLIMP.trilhas||[]).map(t=>`<optgroup label="${esc(t.nome)}">${olItensDe(t.id).map(i=>`<option value="${i.id}"${i.id===e.olimp_id?' selected':''}>${esc(i.sigla)}</option>`).join('')}</optgroup>`).join('')}</select>
    <label>Tipo</label><select id="eT">${Object.entries(OL_TIPO).map(([k,v])=>`<option value="${k}"${k===e.tipo?' selected':''}>${v[0]}</option>`).join('')}</select>
    <label>Descrição</label><input id="eD" value="${esc(e.titulo)}" placeholder="ex.: 1ª fase (na escola)">
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div><label>Data (início)</label><input type="date" id="eI" value="${esc(e.data_ini)}"></div><div><label>Até (opcional)</label><input type="date" id="eF" value="${esc(e.data_fim||'')}"></div></div>
    <label style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" id="eC"${e.confirmado?' checked':''}> Data confirmada pelo calendário oficial de 2027</label>
    <label>Observação</label><input id="eB" value="${esc(e.obs||'')}">
    <div class="row">${novo ? '' : '<button class="ghost" id="eDel" style="color:var(--flag-bad)">Excluir</button>'}<button class="ghost" id="eX">Cancelar</button><button class="primary" id="eOk">Salvar</button></div></div>`;
  document.body.appendChild(bg);
  const v = id => bg.querySelector(id).value.trim();
  bg.querySelector('#eX').onclick = () => bg.remove();
  bg.querySelector('#eC').onchange = ev => { if (ev.target.checked && /projetada/.test(v('#eB'))) bg.querySelector('#eB').value = ''; };
  if (!novo) bg.querySelector('#eDel').onclick = async () => { if (!confirm('Excluir esta data do calendário?')) return; bg.remove(); await olSalvar('olimp_excluir_evento', {p_id: e.id}); };
  bg.querySelector('#eOk').onclick = async () => {
    if (!v('#eD') || !v('#eI')) return alert('Preencha a descrição e a data.');
    const p = {olimp_id: v('#eO'), tipo: v('#eT'), titulo: v('#eD'), data_ini: v('#eI'), data_fim: v('#eF'), confirmado: bg.querySelector('#eC').checked, obs: v('#eB')};
    if (!novo) p.id = e.id;
    bg.remove();
    await olSalvar('olimp_salvar_evento', {p});
  };
}
function olIcs() {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Habilis//Time Olimpico//PT-BR', 'X-WR-CALNAME:Time Olímpico Habilis 2027'];
  const d = s => s.replace(/-/g, '');
  const mais1 = s => { const x = new Date(s + 'T12:00:00'); x.setDate(x.getDate() + 1); return x.toISOString().slice(0, 10).replace(/-/g, ''); };
  (OLIMP.eventos || []).forEach(e => {
    const i = olItem(e.olimp_id) || {}, [tl] = OL_TIPO[e.tipo] || OL_TIPO.outro;
    const esc2 = s => String(s || '').replace(/[,;\\]/g, m => '\\' + m).replace(/\n/g, '\\n');
    lines.push('BEGIN:VEVENT', 'UID:' + e.id + '@habilis-olimpico', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z',
      'DTSTART;VALUE=DATE:' + d(e.data_ini), 'DTEND;VALUE=DATE:' + mais1(e.data_fim || e.data_ini),
      'SUMMARY:' + esc2(`${i.sigla || ''} · ${tl}: ${e.titulo}${e.confirmado ? '' : ' (previsão)'}`),
      'DESCRIPTION:' + esc2((e.obs || '') + (i.site ? ' ' + i.site : '')), 'END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lines.join('\r\n')], {type:'text/calendar'}));
  a.download = 'Time Olimpico Habilis 2027.ics'; a.click();
}

/* ---------- acompanhamento olímpico (páginas e Drive por trilha) ---------- */
function olAcompOlimp(root) {
  root.appendChild(el('h2', {}, 'Acompanhamento olímpico'));
  root.appendChild(el('p', {class:'hint'}, 'Acesso rápido às páginas oficiais de todas as olimpíadas, divididas por trilha, com a situação da inscrição, o próximo prazo de cada uma e a pasta de materiais no Drive.'));
  const hoje = olHoje();
  (OLIMP.trilhas || []).forEach(t => {
    const p = el('div', {class:'panel', style:`border-top:4px solid ${t.cor}`});
    const itens = olItensDe(t.id);
    p.innerHTML = `<div style="display:flex;justify-content:space-between;gap:10px;align-items:center;flex-wrap:wrap"><h3 style="margin:0">${esc(t.nome)} <span class="muted" style="font-weight:400;font-size:.82rem">· ${esc(t.professores||'')} · ${esc(t.horario||'')}</span></h3>
      ${t.drive_url ? `<a href="${esc(t.drive_url)}" target="_blank" rel="noopener" style="font-weight:700;font-size:.85rem;color:${t.cor}">📁 Pasta da trilha no Drive ↗</a>` : '<span class="muted" style="font-size:.8rem">Drive não vinculado</span>'}</div>
      <table class="grid" style="margin-top:8px"><thead><tr><th>Olimpíada</th><th style="text-align:left">Inscrição ${OL_ANO}</th><th style="text-align:left">Próxima data</th><th style="text-align:left">Página oficial</th><th style="text-align:left">Materiais</th></tr></thead><tbody>
      ${itens.map(i => { const nx = olEventosDe(i.id).find(e => (e.data_fim || e.data_ini) >= hoje);
        return `<tr><td><b>${esc(i.sigla)}</b></td><td style="text-align:left">${olInscSel(i)}</td>
        <td style="text-align:left">${nx ? `${olDataTxt(nx)}/${olAno(nx.data_ini).slice(2)} · ${esc(nx.titulo)} ${nx.confirmado ? '' : '<span class="ol-chip warn">previsão</span>'}` : '<span class="muted">—</span>'}</td>
        <td style="text-align:left">${i.site ? `<a href="${esc(i.site)}" target="_blank" rel="noopener">${esc(i.site.replace(/^https?:\/\//,'').replace(/\/$/,''))} ↗</a>` : '<span class="muted">sem site fixo</span>'}</td><td style="text-align:left">${(i.info||{}).drive_url ? `<a href="${esc(i.info.drive_url)}" target="_blank" rel="noopener">📁 Drive ↗</a>` : '—'}</td></tr>`; }).join('')}
      </tbody></table>
      <h4 style="margin-top:14px">Fluxograma de preparação</h4>${olFluxo(t)}`;
    root.appendChild(p); olBindInsc(p);
  });
}
/* ---------- alunos do Time ---------- */
function olAlunos(root) {
  const ed = olEditor();
  root.appendChild(el('h2', {}, 'Alunos do Time Olímpico'));
  root.appendChild(el('p', {class:'hint'}, 'Alunos do painel associados às trilhas. Um aluno pode estar em mais de uma trilha. Use os filtros de unidade, turma e trilha para encontrar os alunos.'));
  if (!olState.alTri) olState.alTri = 'todas';
  const tb = el('div', {class:'toolbar noprint', style:'display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin-bottom:10px'});
  tb.innerHTML = olFiltroUT('al') + `<label class="ol-fl">TRILHA<br><select class="inline" id="alT"><option value="todas">Todas</option>${(OLIMP.trilhas||[]).map(t => `<option value="${t.id}"${olState.alTri === t.id ? ' selected' : ''}>${esc(t.nome)}</option>`).join('')}</select></label>`;
  root.appendChild(tb); olBindFiltro(tb);
  tb.querySelector('#alT').onchange = e => { olState.alTri = e.target.value; render(); };
  tb.querySelectorAll('.ol-fl').forEach(l => l.setAttribute('style', 'font-size:.72rem;font-weight:700;color:var(--ink-2)'));
  const lista = olAlunosDoTime().filter(st => olPassaFiltro(st, 'al') && (olState.alTri === 'todas' || olAssocDe(st).some(a => a.trilha_id === olState.alTri)));
  const p = el('div', {class:'panel'});
  p.innerHTML = `<h3 style="margin-top:0">${lista.length} aluno${lista.length === 1 ? '' : 's'} ${olState.alTri !== 'todas' ? 'em ' + esc((olTrilha(olState.alTri) || {}).nome || '') : 'no Time'}</h3>` + (lista.length ? `<table class="ol-tbl"><thead><tr><th>Aluno</th><th>Unidade</th><th>Turma</th><th>Trilhas</th><th>Medalhei</th><th class="n">Avaliação</th></tr></thead><tbody>
    ${lista.map(st => { const m = olMedDe(st), fs = olFormsDe(st).map(x => olMediaForm(x.f)).filter(x => x != null);
      return `<tr><td><a href="#" data-olal="${esc(st.key)}">${esc(st.nome)}</a></td><td>${esc(st.unit)}</td><td>${esc(st.turma)}</td>
      <td>${olAssocDe(st).map(a => { const t = olTrilha(a.trilha_id) || {}; return `<span class="ol-chips-x"><span class="ol-chip" style="background:color-mix(in srgb,${t.cor} 18%,transparent);color:var(--ink)">${esc(t.nome || a.trilha_id)}</span>${ed ? `<button title="Retirar desta trilha" data-rm="${esc(a.aluno_hash)}|${esc(a.turma)}|${esc(a.trilha_id)}">×</button>` : ''}</span>`; }).join('')}</td>
      <td>${m ? `<span class="ol-chip ok">vinculado</span> ${fmt(m.q,0)} questões` : '<span class="muted">não encontrado</span>'}</td><td class="n">${fs.length ? olFmtMedia(fs.reduce((s, x) => s + x, 0) / fs.length) : '—'}</td></tr>`; }).join('')}</tbody></table>` : '<p class="muted">Nenhum aluno com esses filtros.</p>');
  root.appendChild(p);
  p.querySelectorAll('a[data-olal]').forEach(a => a.onclick = ev => { ev.preventDefault(); olState.aluno = a.dataset.olal; olState.sub = 'aluno'; render(); window.scrollTo(0, 0); });
  p.querySelectorAll('button[data-rm]').forEach(b => b.onclick = async () => { const [h, tu, tr] = b.dataset.rm.split('|'); if (!confirm('Retirar este aluno da trilha ' + ((olTrilha(tr) || {}).nome || '') + '?')) return; await olSalvar('olimp_associar', {p_hash: h, p_turma: tu, p_trilha: tr, p_ativo: false}); });
  if (!ed) return;
  /* adicionar: listas suspensas de unidade → turma → aluno → trilha */
  const add = el('div', {class:'panel'});
  const unis = UNITS;
  if (!olState.addUni || !unis.includes(olState.addUni)) olState.addUni = unis[0];
  const turmas = olTurmasDe(olState.addUni);
  if (!turmas.includes(olState.addTurma)) olState.addTurma = turmas[0] || '';
  const trAdd = olState.addTri && olTrilha(olState.addTri) ? olState.addTri : (olState.alTri !== 'todas' ? olState.alTri : (OLIMP.trilhas[0] || {}).id);
  const naTrilha = new Set(olAlunosDaTrilha(trAdd).map(x => x.st.key));
  const alunos = (ALUNOS_POR_TURMA[olState.addTurma] || []).slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
  add.innerHTML = `<h3 style="margin-top:0">Adicionar aluno ao Time</h3><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end">
    <label class="ol-fl">UNIDADE<br><select class="inline" id="aU">${unis.map(u => `<option${u === olState.addUni ? ' selected' : ''}>${esc(u)}</option>`).join('')}</select></label>
    <label class="ol-fl">TURMA<br><select class="inline" id="aT">${turmas.map(x => `<option${x === olState.addTurma ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
    <label class="ol-fl">ALUNO<br><select class="inline" id="aA" style="min-width:260px"><option value="">Escolha o aluno…</option>${alunos.map(s => `<option value="${esc(s.key)}"${naTrilha.has(s.key) ? ' disabled' : ''}>${esc(s.nome)}${naTrilha.has(s.key) ? ' (já está na trilha)' : ''}</option>`).join('')}</select></label>
    <label class="ol-fl">TRILHA<br><select class="inline" id="aR">${(OLIMP.trilhas||[]).map(t => `<option value="${t.id}"${t.id === trAdd ? ' selected' : ''}>${esc(t.nome)}</option>`).join('')}</select></label>
    <button class="primary" id="aOk">Adicionar</button></div>`;
  root.appendChild(add);
  add.querySelectorAll('.ol-fl').forEach(l => l.setAttribute('style', 'font-size:.72rem;font-weight:700;color:var(--ink-2)'));
  add.querySelector('#aU').onchange = e => { olState.addUni = e.target.value; olState.addTurma = ''; render(); };
  add.querySelector('#aT').onchange = e => { olState.addTurma = e.target.value; render(); };
  add.querySelector('#aR').onchange = e => { olState.addTri = e.target.value; render(); };
  add.querySelector('#aOk').onclick = async () => {
    const k = add.querySelector('#aA').value, tr = add.querySelector('#aR').value;
    if (!k) return alert('Escolha o aluno.');
    try { const st = BY_KEY[k]; const hs = await hashesOf(st); await rpc('olimp_associar', {p_hash: hs[0], p_turma: st.turma, p_trilha: tr, p_ativo: true}); olState.addTri = tr; await loadOlimp(true); render(); }
    catch (e) { alert('Não foi possível associar: ' + (e.message || e)); }
  };
}
/* ---------- acompanhamento do aluno ---------- */
function olMedResumoHTML(m, compacto) {
  if (!m) return '<p class="muted">Sem dados do Medalhei para este aluno (ainda não cadastrado no Medalhei Escolas ou sem atualização).</p>';
  const areas = Object.entries(m.qs || {}).map(([a, mm]) => [a, olSoma(mm)]).sort((x, y) => y[1] - x[1]);
  const vids = Object.entries(m.vs || {}).map(([a, mm]) => [a, olSoma(mm)]).sort((x, y) => y[1] - x[1]);
  const mx = Math.max(1, ...areas.map(x => x[1]));
  return `<div class="cards" style="margin:6px 0">
    <div class="card"><div class="k">Questões no ano</div><div class="v">${fmt(m.q,0)}</div></div>
    <div class="card" style="border-top-color:#a53692"><div class="k">Aulas assistidas</div><div class="v">${fmt(m.v,0)}</div></div>
    <div class="card" style="border-top-color:#51a8b1"><div class="k">Medalhas</div><div class="v">${fmt(m.med,0)}</div></div>
    <div class="card" style="border-top-color:#3a3a40"><div class="k">Posição nacional</div><div class="v">${m.rank ? fmt(m.rank,0) + 'º' : '—'}</div><div class="d">último acesso ${m.last ? brDateFull(String(m.last).slice(0,10)) : '—'}</div></div></div>
    ${areas.length ? `<table class="grid" style="min-width:0"><thead><tr><th>Área (questões)</th><th>Total</th><th style="text-align:left"></th></tr></thead><tbody>${areas.slice(0, compacto ? 5 : 20).map(([a, n]) => `<tr><td>${esc(a)}</td><td>${fmt(n,0)}</td><td><div class="ol-bar"><span style="width:${100*n/mx}%"></span></div></td></tr>`).join('')}</tbody></table>` : ''}
    ${vids.length && !compacto ? `<p class="muted" style="font-size:.8rem">Aulas por área: ${vids.map(([a, n]) => esc(a) + ' ' + n).join(' · ')}</p>` : ''}`;
}
function olAluno(root) {
  const ed = olEditor();
  root.appendChild(el('h2', {}, 'Acompanhamento do aluno'));
  const todos = olAlunosDoTime().filter(st => UNITS.includes(st.unit));
  if (!todos.length) { root.appendChild(el('div', {class:'notice'}, 'Nenhum aluno associado ao Time ainda. Associe em <b>Alunos do Time</b>.')); return; }
  if (olState.aluno && BY_KEY[olState.aluno] && !olPassaFiltro(BY_KEY[olState.aluno], 'ac')) { olState.acUni = 'todas'; olState.acTur = 'todas'; }
  const time = todos.filter(st => olPassaFiltro(st, 'ac'));
  if (!olState.aluno || !time.some(s => s.key === olState.aluno)) olState.aluno = (time[0] || todos[0]).key;
  const sel = el('div', {class:'toolbar noprint', style:'display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin-bottom:8px'});
  sel.innerHTML = olFiltroUT('ac') + `<label class="ol-fl">ALUNO<br><select class="inline" id="olA" style="min-width:300px">${time.map(s => `<option value="${esc(s.key)}"${s.key===olState.aluno?' selected':''}>${esc(s.nome)} · ${esc(s.turma)}</option>`).join('')}</select></label>
    <button class="primary" id="olPdf" style="margin-left:auto">⬇ Exportar relatório em PDF</button>`;
  root.appendChild(sel); olBindFiltro(sel);
  sel.querySelectorAll('.ol-fl').forEach(l => l.setAttribute('style', 'font-size:.72rem;font-weight:700;color:var(--ink-2)'));
  sel.querySelector('#olA').onchange = e => { olState.aluno = e.target.value; render(); };
  const st = BY_KEY[olState.aluno]; if (!st) return;
  sel.querySelector('#olPdf').onclick = () => olExportarPDF(st);
  const as = olAssocDe(st), reg = olAcompDe(st);
  const head = el('div', {class:'panel'});
  head.innerHTML = `<h3 style="margin-top:0">${esc(st.nome)} <span class="muted" style="font-weight:400">· ${esc(st.turma)} · Unidade ${esc(st.unit)}</span></h3>
    <div style="display:flex;gap:8px;flex-wrap:wrap">${as.map(a => { const t = olTrilha(a.trilha_id) || {}; return `<span class="ol-chip" style="background:color-mix(in srgb,${t.cor} 18%,transparent);color:var(--ink)">${esc(t.nome)} · ${esc(t.horario||'')}</span>`; }).join('')}</div>
    <p class="hint" style="margin-top:8px">Para ver notas, faltas e Geekie deste aluno, abra o <b>Raio-X do Aluno</b>: ele traz um capítulo do Time Olímpico.</p>`;
  root.appendChild(head);
  const med = el('div', {class:'panel'});
  const M = olMedalhei();
  med.innerHTML = `<h3 style="margin-top:0">Medalhei ${M ? `<span class="muted" style="font-weight:400;font-size:.8rem">· retrato de ${brDateFull(M.extraido_em)}</span>` : ''}</h3>${olMedResumoHTML(olMedDe(st))}`;
  root.appendChild(med);

  /* avaliação dos professores (formulário de 10 critérios) */
  const forms = olFormsDe(st);
  const pf = el('div', {class:'panel'});
  const medias = OL_CRIT.map((_, k) => { const v = forms.map(x => +x.f.c[k]).filter(x => x > 0); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; });
  pf.innerHTML = `<h3 style="margin-top:0">Avaliação dos professores (${forms.length})</h3>` + (forms.length ? `
    <table class="ol-tbl"><thead><tr><th>Critério</th><th class="n">Média</th><th style="width:40%"></th><th>Nível</th></tr></thead><tbody>
    ${OL_CRIT.map(([, l], k) => `<tr><td>${k + 1}. ${esc(l)}</td><td class="n"><b>${olFmtMedia(medias[k])}</b></td><td><div class="ol-bar"><span style="width:${medias[k] ? medias[k] / 5 * 100 : 0}%;background:${medias[k] >= 4 ? '#3fa96b' : medias[k] >= 3 ? '#51a8b1' : '#d98f12'}"></span></div></td><td class="muted" style="font-size:.76rem">${medias[k] ? OL_NIVEL[Math.round(medias[k])] : '—'}</td></tr>`).join('')}
    </tbody></table>
    <h4 style="margin:14px 0 6px">Formulários respondidos</h4>
    <table class="ol-tbl"><thead><tr><th>Data</th><th>Trilha</th><th>Professor(a)</th><th>Período</th><th class="n">Média</th><th>Comentário</th>${ed ? '<th></th>' : ''}</tr></thead><tbody>
    ${forms.map(({r, f}) => `<tr><td>${brDateFull(r.data)}</td><td>${esc((olTrilha(r.trilha_id) || {}).nome || '')}</td><td>${esc(r.autor || '')}</td><td>${esc(f.p || '')}</td><td class="n"><b>${olFmtMedia(olMediaForm(f))}</b></td><td class="wrap" style="max-width:340px">${esc(f.txt || '')}</td>${ed ? `<td><button class="ol-edit" data-del="${r.id}">Excluir</button></td>` : ''}</tr>`).join('')}
    </tbody></table>` : '<p class="muted">Nenhum formulário respondido ainda.</p>');
  root.appendChild(pf);

  const res = reg.filter(r => r.tipo === 'resultado'), rel = reg.filter(r => r.tipo === 'relatorio_prof' || r.tipo === 'observacao');
  const pr = el('div', {class:'panel'});
  pr.innerHTML = `<h3 style="margin-top:0">Resultados em olimpíadas (${res.length})</h3>` + (res.length ? `<table class="grid"><thead><tr><th>Olimpíada</th><th style="text-align:left">Resultado</th><th style="text-align:left">Data</th><th style="text-align:left">Observação</th>${ed?'<th></th>':''}</tr></thead><tbody>${res.map(r => `<tr><td>${esc((olItem(r.olimp_id)||{}).sigla||'—')}</td><td style="text-align:left"><b>${esc(r.resultado||'—')}</b></td><td style="text-align:left">${brDateFull(r.data)}</td><td class="wrap">${esc(OLIMP_TXT[r.id]||'')}</td>${ed?`<td><button class="ol-edit" data-del="${r.id}">Excluir</button></td>`:''}</tr>`).join('')}</tbody></table>` : '<p class="muted">Nenhum resultado registrado.</p>');
  root.appendChild(pr);
  const pt = el('div', {class:'panel'});
  pt.innerHTML = `<h3 style="margin-top:0">Relatórios dos professores e observações (${rel.length})</h3>` + (rel.length ? `<div class="ol-tl">${rel.map(r => `<div class="it"><div class="h">${brDateFull(r.data)} · ${r.tipo==='relatorio_prof'?'Relatório do professor':'Observação'} · ${esc((olTrilha(r.trilha_id)||{}).nome||'')}${r.autor?' · '+esc(r.autor):''}${ed?` <button class="ol-edit" data-del="${r.id}">Excluir</button>`:''}</div><div class="b">${esc(OLIMP_TXT[r.id]||'')}</div></div>`).join('')}</div>` : '<p class="muted">Nenhum relatório registrado.</p>');
  root.appendChild(pt);
  [pf, pr, pt].forEach(p => p.querySelectorAll('button[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Excluir este registro?')) return; await olSalvar('olimp_excluir_acomp', {p_id: b.dataset.del}); }));

  /* formulário do professor */
  const trsAval = (as.length ? as.map(a => olTrilha(a.trilha_id)).filter(Boolean) : []).filter(t => olPodeAvaliar(t.id));
  if (trsAval.length) {
    const ff = el('div', {class:'panel', style:'border-top:4px solid #a53692'});
    ff.innerHTML = `<h3 style="margin-top:0">Formulário do professor · 10 critérios</h3>
      <p class="hint" style="margin-top:-4px">Avalie de 1 (insuficiente) a 5 (excelente). As respostas e o comentário são cifrados antes de sair do navegador e entram no relatório do aluno.</p>
      <div class="ol-form"><label>Trilha<select id="qT">${trsAval.map(t => `<option value="${t.id}">${esc(t.nome)}</option>`).join('')}</select></label>
        <label>Período<select id="qP"><option>1º trimestre ${OL_ANO}</option><option>2º trimestre ${OL_ANO}</option><option>3º trimestre ${OL_ANO}</option><option>Avaliação extra</option></select></label>
        <label>Professor(a)<input id="qA"></label><label>Data<input type="date" id="qD" value="${olHoje()}"></label></div>
      <div class="ol-crit"><div></div>${[1,2,3,4,5].map(n => `<div class="hd">${n}<br><span style="font-weight:500">${['insuf.','em desenv.','adequado','bom','excelente'][n-1]}</span></div>`).join('')}
        ${OL_CRIT.map(([id, l], k) => `<div class="q">${k + 1}. ${esc(l)}</div>${[1,2,3,4,5].map(n => `<label class="r q"><input type="radio" name="c_${id}" value="${n}"></label>`).join('')}`).join('')}</div>
      <div class="ol-form"><textarea id="qX" placeholder="Comentário do professor: pontos fortes, o que precisa melhorar, combinados com o aluno…"></textarea></div>
      <div style="margin-top:10px"><button class="primary" id="qOk">Enviar avaliação</button></div>`;
    root.appendChild(ff);
    const fillA = () => { const t = olTrilha(ff.querySelector('#qT').value); ff.querySelector('#qA').value = ed && t ? String(t.professores || '').split(' (')[0] : ((USER && USER.nome) || ''); };
    ff.querySelector('#qT').onchange = fillA; fillA();
    ff.querySelector('#qOk').onclick = async () => {
      const c = OL_CRIT.map(([id]) => +((ff.querySelector(`input[name="c_${id}"]:checked`) || {}).value || 0));
      if (c.some(x => !x)) return alert('Responda os 10 critérios antes de enviar.');
      const v = id => ff.querySelector(id).value.trim();
      try {
        const hs = await hashesOf(st);
        const enc = await encObs(JSON.stringify({c, p: v('#qP'), txt: v('#qX')}));
        if (!enc) throw new Error('não foi possível cifrar as respostas');
        await rpc('olimp_salvar_acomp', {p: {aluno_hash: hs[0], turma: st.turma, trilha_id: v('#qT'), olimp_id: '', tipo: 'form_prof', data: v('#qD'), autor: v('#qA'), resultado: '', texto_enc: enc}});
        await loadOlimp(true); render();
      } catch (e) { alert('Não foi possível enviar: ' + (e.message || e)); }
    };
  }
  if (!ed) return;
  const f = el('div', {class:'panel'});
  const trs = as.length ? as.map(a => olTrilha(a.trilha_id)).filter(Boolean) : OLIMP.trilhas;
  f.innerHTML = `<h3 style="margin-top:0">Novo registro</h3><div class="ol-form">
    <label>Tipo<select id="fT"><option value="relatorio_prof">Relatório do professor</option><option value="resultado">Resultado em olimpíada</option><option value="observacao">Observação da coordenação</option></select></label>
    <label>Trilha<select id="fR">${trs.map(t=>`<option value="${t.id}">${esc(t.nome)}</option>`).join('')}</select></label>
    <label>Olimpíada<select id="fO"></select></label>
    <label>Resultado<select id="fS"><option value="">—</option>${OL_RES.map(x=>`<option>${x}</option>`).join('')}</select></label>
    <label>Data<input type="date" id="fD" value="${olHoje()}"></label>
    <label>Autor<input id="fA" placeholder="professor ou coordenação"></label>
    <textarea id="fX" placeholder="Frequência nos encontros, evolução, pontos fortes, o que precisa melhorar, combinados…"></textarea></div>
    <div style="margin-top:10px"><button class="primary" id="fOk">Salvar registro</button> <span class="muted" style="font-size:.78rem">O texto é cifrado antes de sair do navegador.</span></div>`;
  root.appendChild(f);
  const fillO = () => { const tid = f.querySelector('#fR').value; f.querySelector('#fO').innerHTML = '<option value="">—</option>' + olItensDe(tid).map(i => `<option value="${i.id}">${esc(i.sigla)}</option>`).join(''); const t = olTrilha(tid); f.querySelector('#fA').value = t ? String(t.professores||'').split(' (')[0] : ''; };
  f.querySelector('#fR').onchange = fillO; fillO();
  f.querySelector('#fOk').onclick = async () => {
    const v = id => f.querySelector(id).value.trim(), tipo = v('#fT');
    if (tipo === 'resultado' && (!v('#fO') || !v('#fS'))) return alert('Para um resultado, escolha a olimpíada e o resultado.');
    if (tipo !== 'resultado' && !v('#fX')) return alert('Escreva o texto do registro.');
    try {
      const hs = await hashesOf(st);
      const enc = v('#fX') ? await encObs(v('#fX')) : null;
      if (v('#fX') && !enc) throw new Error('não foi possível cifrar o texto');
      await rpc('olimp_salvar_acomp', {p: {aluno_hash: hs[0], turma: st.turma, trilha_id: v('#fR'), olimp_id: v('#fO'), tipo, data: v('#fD'), autor: v('#fA'), resultado: v('#fS'), texto_enc: enc}});
      await loadOlimp(true); render();
    } catch (e) { alert('Não foi possível salvar: ' + (e.message || e)); }
  };
}
/* relatório do aluno em PDF (janela de impressão: "Salvar como PDF") */
function olExportarPDF(st) {
  const as = olAssocDe(st), reg = olAcompDe(st), m = olMedDe(st), M = olMedalhei(), forms = olFormsDe(st);
  const res = reg.filter(r => r.tipo === 'resultado'), rel = reg.filter(r => r.tipo === 'relatorio_prof' || r.tipo === 'observacao');
  const e = s => esc(s == null ? '' : String(s));
  const medias = OL_CRIT.map((_, k) => { const v = forms.map(x => +x.f.c[k]).filter(x => x > 0); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; });
  const areas = m ? Object.entries(m.qs || {}).map(([a, mm]) => [a, olSoma(mm)]).sort((x, y) => y[1] - x[1]).slice(0, 8) : [];
  const mx = Math.max(1, ...areas.map(x => x[1]));
  const hoje = olHoje(), prox = (OLIMP.eventos || []).filter(ev => as.some(a => (olItem(ev.olimp_id) || {}).trilha_id === a.trilha_id) && ev.tipo !== 'resultado' && (ev.data_fim || ev.data_ini) >= hoje).sort((a, b) => a.data_ini.localeCompare(b.data_ini)).slice(0, 8);
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Time Olímpico - ${e(st.nome)}</title>
  <style>@page{size:A4;margin:14mm}*{box-sizing:border-box}body{font-family:'Open Sans',Arial,sans-serif;color:#2a2a30;font-size:10.5pt;margin:0}
  .top{height:6px;background:linear-gradient(90deg,#fbb030 0 33%,#a53692 33% 66%,#51a8b1 66%)}header{display:flex;align-items:center;gap:14px;margin:12px 0 4px}header img{height:46px}
  h1{font-size:17pt;margin:0}h1 span{color:#a53692}.sub{color:#666;font-size:9.5pt}h2{font-size:12pt;margin:16px 0 6px;padding-bottom:3px;border-bottom:2px solid #fbb030}
  table{width:100%;border-collapse:collapse;font-size:9.5pt}th{text-align:left;font-size:8pt;text-transform:uppercase;color:#777;border-bottom:1.5px solid #ccc;padding:4px 6px}td{padding:4px 6px;border-bottom:1px solid #e5e5e5;vertical-align:top}
  .n{text-align:right}.k{display:flex;gap:8px;margin:6px 0}.k div{flex:1;border:1px solid #ddd;border-top:4px solid #fbb030;border-radius:8px;padding:6px 8px}.k b{display:block;font-size:15pt}.k small{color:#777;font-size:8pt;text-transform:uppercase}
  .bar{height:7px;background:#eee;border-radius:9px;overflow:hidden}.bar span{display:block;height:100%;background:#51a8b1}.chip{display:inline-block;border-radius:99px;padding:1px 8px;font-size:8.5pt;font-weight:700;margin:0 4px 3px 0;color:#fff}
  .muted{color:#888}.tl p{margin:0 0 7px}footer{margin-top:18px;font-size:8pt;color:#999;border-top:1px solid #eee;padding-top:6px}</style></head><body>
  <div class="top"></div><header><img src="${LOGO.light}" alt="Habilis"><div><h1>Time Olímpico <span>Habilis ${OL_ANO}</span></h1><div class="sub">Relatório de acompanhamento do aluno · emitido em ${brDateFull(hoje)}</div></div></header>
  <h2>${e(st.nome)}</h2><div>${e(st.turma)} · Unidade ${e(st.unit)}</div>
  <div style="margin-top:6px">${as.map(a => { const t = olTrilha(a.trilha_id) || {}; return `<span class="chip" style="background:${t.cor}">${e(t.nome)}</span>`; }).join('')}</div>
  <table style="margin-top:6px"><thead><tr><th>Trilha</th><th>Professor(a)</th><th>Encontros</th></tr></thead><tbody>${as.map(a => { const t = olTrilha(a.trilha_id) || {}; return `<tr><td>${e(t.nome)}</td><td>${e(t.professores)}</td><td>${e(t.horario)}</td></tr>`; }).join('')}</tbody></table>
  <h2>Estudo na plataforma Medalhei</h2>${m ? `<div class="k"><div><small>Questões no ano</small><b>${fmt(m.q,0)}</b></div><div style="border-top-color:#a53692"><small>Aulas assistidas</small><b>${fmt(m.v,0)}</b></div><div style="border-top-color:#51a8b1"><small>Medalhas</small><b>${fmt(m.med,0)}</b></div><div style="border-top-color:#555"><small>Último acesso</small><b style="font-size:11pt">${m.last ? brDateFull(String(m.last).slice(0,10)) : '—'}</b></div></div>
    ${areas.length ? `<table><thead><tr><th>Área</th><th class="n">Questões</th><th style="width:45%"></th></tr></thead><tbody>${areas.map(([a, n]) => `<tr><td>${e(a)}</td><td class="n">${fmt(n,0)}</td><td><div class="bar"><span style="width:${100*n/mx}%"></span></div></td></tr>`).join('')}</tbody></table>` : ''}
    <div class="muted" style="font-size:8.5pt;margin-top:4px">Retrato do Medalhei de ${M ? brDateFull(M.extraido_em) : '—'}.</div>` : '<p class="muted">Sem dados do Medalhei para este aluno.</p>'}
  <h2>Avaliação dos professores</h2>${forms.length ? `<table><thead><tr><th>Critério</th><th class="n">Média (1 a 5)</th><th style="width:35%"></th></tr></thead><tbody>${OL_CRIT.map(([, l], k) => `<tr><td>${k + 1}. ${e(l)}</td><td class="n"><b>${olFmtMedia(medias[k])}</b></td><td><div class="bar"><span style="width:${medias[k] ? medias[k] / 5 * 100 : 0}%;background:#a53692"></span></div></td></tr>`).join('')}</tbody></table>
    <div class="tl" style="margin-top:8px">${forms.filter(x => x.f.txt).map(({r, f}) => `<p><b>${e(r.autor || (olTrilha(r.trilha_id) || {}).nome || '')}</b> · ${e(f.p || '')} (${brDateFull(r.data)}): ${e(f.txt)}</p>`).join('')}</div>` : '<p class="muted">Nenhum formulário respondido ainda.</p>'}
  <h2>Resultados em olimpíadas</h2>${res.length ? `<table><thead><tr><th>Olimpíada</th><th>Resultado</th><th>Data</th></tr></thead><tbody>${res.map(r => `<tr><td>${e((olItem(r.olimp_id)||{}).sigla)}</td><td><b>${e(r.resultado)}</b></td><td>${brDateFull(r.data)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Ainda não há resultados registrados.</p>'}
  ${rel.length ? `<h2>Relatórios dos professores</h2><div class="tl">${rel.map(r => `<p><b>${brDateFull(r.data)} · ${e((olTrilha(r.trilha_id)||{}).nome)}${r.autor ? ' · ' + e(r.autor) : ''}:</b> ${e(OLIMP_TXT[r.id] || '')}</p>`).join('')}</div>` : ''}
  ${prox.length ? `<h2>Próximas datas</h2><table><tbody>${prox.map(ev => `<tr><td style="width:110px"><b>${olDataTxt(ev)}/${olAno(ev.data_ini).slice(2)}</b></td><td>${e((olItem(ev.olimp_id)||{}).sigla)}: ${e(ev.titulo)}${ev.confirmado ? '' : ' <span class="muted">(previsão)</span>'}</td></tr>`).join('')}</tbody></table>` : ''}
  <footer>Habilis · A escola em sua melhor versão · Direção de Desempenho e Coordenação de Desempenho · documento com dados pessoais do aluno, uso interno e da família.</footer>
  <script>window.onload=()=>setTimeout(()=>window.print(),300)<\/script></body></html>`;
  const w = window.open('', '_blank');
  if (!w) { alert('O navegador bloqueou a janela do relatório. Permita pop-ups para o painel e tente de novo.'); return; }
  w.document.open(); w.document.write(html); w.document.close();
}
/* ---------- Medalhei ---------- */
const OL_BMK = "javascript:(function()%7B'use%20strict'%3B%20var%20SB%3D'https%3A%2F%2Flnwkkomjfidfqqsxtznd.supabase.co',K%3D'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imxud2trb21qZmlkZnFxc3h0em5kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODUyNDgwODcsImV4cCI6MjEwMDgyNDA4N30.pyIKIqe_VuJIjJ-eD_12ugAVygvALy21IA9f1GRwyso',T%3D'7e259352a8cfc7b16d3e9e520cdc4cf5b40f8ba76f362ddc'%3B%20if(!%2Fmedalhei%5C.com%24%2Fi.test(location.hostname))%7Balert('Este%20favorito%20funciona%20dentro%20do%20Medalhei%20Escolas%20(escolas.medalhei.com).%20Abra%20o%20Medalhei%20Escolas%20logado%20e%20clique%20de%20novo.')%3Breturn%3B%7D%20if(window.__habMedRodando)%7Balert('A%20atualiza%C3%A7%C3%A3o%20j%C3%A1%20est%C3%A1%20rodando%20nesta%20aba.')%3Breturn%3B%7D%20window.__habMedRodando%3Dtrue%3B%20var%20box%3Ddocument.createElement('div')%3B%20box.setAttribute('style','position%3Afixed%3Bright%3A16px%3Bbottom%3A16px%3Bz-index%3A2147483647%3Bwidth%3A330px%3Bbackground%3A%2311161d%3Bcolor%3A%23e7edf5%3Bfont%3A13px%2F1.45%20system-ui,sans-serif%3Bborder-radius%3A12px%3Bbox-shadow%3A0%2010px%2040px%20rgba(0,0,0,.45)%3Boverflow%3Ahidden')%3B%20box.innerHTML%3D'%3Cdiv%20style%3D%22padding%3A10px%2014px%3Bbackground%3A%231b2430%3Bfont-weight%3A700%3Bdisplay%3Aflex%3Balign-items%3Acenter%3Bgap%3A8px%22%3E%3Cspan%20style%3D%22width%3A9px%3Bheight%3A9px%3Bborder-radius%3A50%25%3Bbackground%3A%23f9b233%3Bdisplay%3Ainline-block%22%3E%3C%2Fspan%3EAtualizando%20o%20Time%20Ol%C3%ADmpico%20(Medalhei)%3C%2Fdiv%3E%3Cdiv%20id%3D%22hmF%22%20style%3D%22padding%3A10px%2014px%204px%3Bfont-weight%3A600%22%3E%3C%2Fdiv%3E%3Cdiv%20style%3D%22padding%3A0%2014px%208px%22%3E%3Cdiv%20style%3D%22height%3A6px%3Bbackground%3A%23263041%3Bborder-radius%3A99px%3Boverflow%3Ahidden%22%3E%3Cdiv%20id%3D%22hmB%22%20style%3D%22height%3A100%25%3Bwidth%3A0%25%3Bbackground%3A%2352a8b0%3Btransition%3Awidth%20.3s%22%3E%3C%2Fdiv%3E%3C%2Fdiv%3E%3C%2Fdiv%3E%3Cdiv%20id%3D%22hmL%22%20style%3D%22padding%3A0%2014px%2012px%3Bmax-height%3A190px%3Boverflow%3Aauto%3Bcolor%3A%239fb0c4%3Bfont-size%3A12px%22%3E%3C%2Fdiv%3E'%3B%20document.documentElement.appendChild(box)%3B%20var%20F%3Dbox.querySelector('%23hmF'),B%3Dbox.querySelector('%23hmB'),L%3Dbox.querySelector('%23hmL')%3B%20function%20fase(t)%7BF.textContent%3Dt%3B%7Dfunction%20bar(p)%7BB.style.width%3DMath.max(0,Math.min(100,p))%2B'%25'%3B%7D%20function%20log(t)%7Bvar%20d%3Ddocument.createElement('div')%3Bd.textContent%3Dt%3BL.appendChild(d)%3BL.scrollTop%3DL.scrollHeight%3B%7D%20function%20fim(ok,t)%7Bfase(t)%3BB.style.background%3Dok%3F'%233fa96b'%3A'%23d64545'%3Bbar(100)%3Bwindow.__habMedRodando%3Dfalse%3Bif(ok)%7Blog('Pode%20voltar%20para%20o%20painel%20%E2%80%94%20ele%20recarrega%20sozinho.')%3BsetTimeout(function()%7Bbox.remove()%3B%7D,30000)%3B%7D%7D%20function%20sleep(ms)%7Breturn%20new%20Promise(function(r)%7BsetTimeout(r,ms)%3B%7D)%3B%7D%20function%20hoje()%7Breturn%20new%20Date(Date.now()-108e5).toISOString().slice(0,10)%3B%7D%20async%20function%20api(p)%7Bvar%20last%3Dnull%3Bfor(var%20i%3D0%3Bi%3C3%3Bi%2B%2B)%7Btry%7Bvar%20r%3Dawait%20fetch('https%3A%2F%2Fapi.medalhei.com%2Fschools%2F'%2Bp,%7Bcredentials%3A'include'%7D)%3Bif(r.ok)return%20await%20r.json()%3Blast%3D'HTTP%20'%2Br.status%3Bif(r.status%3D%3D%3D401%7C%7Cr.status%3D%3D%3D403)break%3B%7Dcatch(e)%7Blast%3DString(e).slice(0,80)%3B%7Dawait%20sleep(700*(i%2B1))%3B%7Dthrow%20new%20Error(last%7C%7C'falha')%3B%7D%20function%20hdr(x)%7Bvar%20h%3D%7Bapikey%3AK,Authorization%3A'Bearer%20'%2BK,'Content-Type'%3A'application%2Fjson'%7D%3Bfor(var%20k%20in%20x%7C%7C%7B%7D)h%5Bk%5D%3Dx%5Bk%5D%3Breturn%20h%3B%7D%20async%20function%20rpcSB(fn,args)%7Bvar%20r%3Dawait%20fetch(SB%2B'%2Frest%2Fv1%2Frpc%2F'%2Bfn,%7Bmethod%3A'POST',headers%3Ahdr(),body%3AJSON.stringify(args)%7D)%3Bvar%20t%3Dawait%20r.text()%3Bif(!r.ok)throw%20new%20Error(fn%2B'%3A%20'%2Bt.slice(0,160))%3Btry%7Breturn%20JSON.parse(t)%3B%7Dcatch(e)%7Breturn%20t%3B%7D%7D%20async%20function%20up(row)%7Bfor(var%20i%3D0%3Bi%3C3%3Bi%2B%2B)%7Btry%7Bvar%20r%3Dawait%20fetch(SB%2B'%2Frest%2Fv1%2Fhabilis_staging',%7Bmethod%3A'POST',headers%3Ahdr(%7BPrefer%3A'return%3Dminimal'%7D),body%3AJSON.stringify(row)%7D)%3Bif(r.ok)return%3B%7Dcatch(e)%7B%7Dawait%20sleep(1000)%3B%7Dthrow%20new%20Error('falha%20ao%20enviar%20'%2Brow.chunk_key)%3B%7D%20function%20porMes(data)%7Bvar%20out%3D%7B%7D%3BObject.keys(data%7C%7C%7B%7D).forEach(function(area)%7Bvar%20m%3D%7B%7D%3BObject.keys(data%5Barea%5D%7C%7C%7B%7D).forEach(function(d)%7Bvar%20k%3Dd.slice(0,7)%3Bm%5Bk%5D%3D(m%5Bk%5D%7C%7C0)%2B(%2Bdata%5Barea%5D%5Bd%5D%7C%7C0)%3B%7D)%3Bout%5Barea%5D%3Dm%3B%7D)%3Breturn%20out%3B%7D%20async%20function%20pool(items,n,fn)%7Bvar%20i%3D0%3Bawait%20Promise.all(Array.from(%7Blength%3An%7D,async%20function()%7Bwhile(i%3Citems.length)%7Bvar%20idx%3Di%2B%2B%3Btry%7Bawait%20fn(items%5Bidx%5D)%3B%7Dcatch(e)%7Berros.push(String(e%26%26e.message%7C%7Ce).slice(0,100))%3B%7D%7D%7D))%3B%7D%20var%20erros%3D%5B%5D%3B%20(async%20function()%7B%20fase('Conferindo%20a%20sess%C3%A3o%20do%20Medalhei%20Escolas%E2%80%A6')%3Bbar(3)%3B%20var%20ESC%3D163%3B%20var%20lista%3D%5B%5D,pag%3D1,tot%3D1%3B%20do%7Bvar%20j%3Dawait%20api('users%2Foverview%2F'%2BESC%2B'%2F0%2F%3Fpage%3D'%2Bpag%2B'%26period%3Dyear%26sort%3Dname%26order%3Dasc')%3Blista%3Dlista.concat(j.items%7C%7C%5B%5D)%3Btot%3Dj.num_pages%7C%7C1%3Bpag%2B%2B%3B%7Dwhile(pag%3C%3Dtot%26%26pag%3C60)%3B%20log(lista.length%2B'%20alunos%20cadastrados%20no%20Medalhei%20Escolas.')%3B%20if(!lista.length)throw%20new%20Error('Nenhum%20aluno%20cadastrado%20no%20Medalhei%20Escolas%20%E2%80%94%20nada%20foi%20gravado.')%3B%20fase('Lendo%20quest%C3%B5es,%20aulas%20e%20medalhas%20de%20cada%20aluno%E2%80%A6')%3B%20var%20alunos%3D%5B%5D,feito%3D0%3B%20await%20pool(lista,3,async%20function(a)%7B%20var%20q%3Dawait%20api('users%2F'%2Ba.id%2B'%2Fcompleted-questions%2F%3Fperiod%3Dyear').catch(function()%7Breturn%20null%3B%7D)%3B%20var%20w%3Dawait%20api('users%2F'%2Ba.id%2B'%2Fwatched%2F%3Fperiod%3Dyear').catch(function()%7Breturn%20null%3B%7D)%3B%20var%20m%3Dawait%20api('users%2F'%2Ba.id%2B'%2Fmedals%2F%3Fpage%3D1').catch(function()%7Breturn%20null%3B%7D)%3B%20alunos.push(%7Bid%3Aa.id,n%3Aa.name,med%3Aa.medals%7C%7C0,q%3Aa.questions%7C%7C0,v%3Aa.videos%7C%7C0,i%3Aa.interactions%7C%7C0,rank%3Aa.rank%7C%7Cnull,last%3Aa.last_access%7C%7Cnull,%20qs%3AporMes(q%26%26q.data),vs%3AporMes(w%26%26w.data),medalhas%3A((m%26%26m.items)%7C%7C%5B%5D).slice(0,40)%7D)%3B%20feito%2B%2B%3Bbar(5%2B80*feito%2Flista.length)%3Bif(feito%255%3D%3D%3D0)fase('Lendo%20alunos%E2%80%A6%20'%2Bfeito%2B'%2F'%2Blista.length)%3B%20%7D)%3B%20var%20acertos%3Dawait%20api('users%2Fcorrect-questions%2F%3Fperiod%3Dyear%26school%3D'%2BESC).catch(function()%7Breturn%20null%3B%7D)%3B%20fase('Enviando%20para%20o%20painel%E2%80%A6')%3Bbar(88)%3B%20await%20rpcSB('habilis_preparar_staging',%7Bp_source%3A'medalhei',p_token%3AT%7D)%3B%20var%20partes%3D%5B%5D,cur%3D%5B%5D,len%3D2%3Balunos.forEach(function(a)%7Bvar%20s%3DJSON.stringify(a).length%2B1%3Bif(len%2Bs%3E170000%26%26cur.length)%7Bpartes.push(cur)%3Bcur%3D%5B%5D%3Blen%3D2%3B%7Dcur.push(a)%3Blen%2B%3Ds%3B%7D)%3Bif(cur.length)partes.push(cur)%3B%20for(var%20i%3D0%3Bi%3Cpartes.length%3Bi%2B%2B)%7Bawait%20up(%7Bsource%3A'medalhei',chunk_key%3Ai%3F('m_v1_'%2Bi)%3A'm_v1',payload%3Ai%3F%7Balunos%3Apartes%5Bi%5D%7D%3A%7Bextraido_em%3Ahoje(),escola%3AESC,acertos_escola%3Aacertos%26%26acertos.data%7C%7Cnull,alunos%3Apartes%5Bi%5D%7D%7D)%3B%7D%20fase('Criptografando%E2%80%A6')%3Bbar(95)%3B%20var%20res%3Dawait%20rpcSB('habilis_promover_retrato',%7Bp_source%3A'medalhei',p_data%3Ahoje(),p_token%3AT%7D)%3B%20log('Retrato%20de%20'%2B(res.extraido_em%7C%7Choje())%2B'%20gravado%20('%2Bres.chunks%2B'%20bloco(s)).')%3B%20if(erros.length)log('Avisos%3A%20'%2Berros.length%2B'%20consultas%20falharam.')%3B%20fim(true,'Medalhei%20atualizado%3A%20'%2Balunos.length%2B'%20alunos.')%3B%20%7D)().catch(function(e)%7Bfim(false,'N%C3%A3o%20deu%20certo.')%3Blog(String(e%26%26e.message%7C%7Ce).slice(0,300))%3Blog('Se%20a%20sess%C3%A3o%20caiu,%20entre%20de%20novo%20no%20Medalhei%20Escolas%20e%20clique%20no%20favorito.')%3B%7D)%3B%20%7D)()%3B";
function olMedalheiTab(root) {
  const M = olMedalhei();
  root.appendChild(el('h2', {}, 'Medalhei'));
  root.appendChild(el('p', {class:'hint'}, 'Retrato do Medalhei Escolas (questões e aulas por área, medalhas, posição e último acesso). A atualização fica no botão <b>Atualizar Medalhei</b>, no cabeçalho e na tela inicial, como a da Geekie e a do ActiveSoft.'));
  if (!M) { root.appendChild(el('div', {class:'notice'}, 'Ainda não há retrato do Medalhei no painel. Os alunos do Time precisam estar cadastrados no Medalhei Escolas; depois, use “Atualizar Medalhei”.')); return; }
  const time = olAlunosDoTime().filter(st => UNITS.includes(st.unit)), ligados = time.map(st => [st, olMedDe(st)]);
  const p = el('div', {class:'panel'});
  p.innerHTML = `<h3 style="margin-top:0">Alunos do Time · retrato de ${brDateFull(M.extraido_em)} · ${(M.alunos||[]).length} alunos no Medalhei Escolas</h3>` +
    (ligados.length ? `<table class="grid"><thead><tr><th>Aluno</th><th style="text-align:left">Turma</th><th>Questões</th><th>Aulas</th><th>Medalhas</th><th>Posição</th><th style="text-align:left">Último acesso</th></tr></thead><tbody>${ligados.sort((a,b)=>((b[1]||{}).q||0)-((a[1]||{}).q||0)).map(([st, m]) => `<tr><td><a href="#" data-olal="${esc(st.key)}">${esc(st.nome)}</a></td><td style="text-align:left">${esc(st.turma)}</td>${m ? `<td>${fmt(m.q,0)}</td><td>${fmt(m.v,0)}</td><td>${fmt(m.med,0)}</td><td>${m.rank?fmt(m.rank,0)+'º':'—'}</td><td style="text-align:left">${m.last?brDateFull(String(m.last).slice(0,10)):'—'}</td>` : '<td colspan="5" class="muted" style="text-align:left">não encontrado no Medalhei</td>'}</tr>`).join('')}</tbody></table>` : '<p class="muted">Associe alunos ao Time para ver os dados deles aqui.</p>');
  root.appendChild(p);
  p.querySelectorAll('a[data-olal]').forEach(a => a.onclick = ev => { ev.preventDefault(); olState.aluno = a.dataset.olal; olState.sub = 'aluno'; render(); });
}
function olModalMedalhei() {
  const bg = el('div', {class:'modal-bg'});
  bg.innerHTML = `<div class="modal" style="width:min(540px,94vw)"><h3 style="color:#d98f12">Atualizar Medalhei</h3>
    <div class="muted" style="font-size:.85rem">Lê do Medalhei Escolas os alunos cadastrados, com questões e aulas por área no ano, medalhas, posição e último acesso, e grava o retrato cifrado no painel (Time Olímpico, Raio-X e Boletim Consolidado). Leva cerca de 1 minuto.</div>
    <ol class="steps"><li><b>Só na primeira vez:</b> arraste este botão para a barra de favoritos do Chrome.<br><a class="bmk" id="mbk" href="${OL_BMK}" draggable="true">🏅 Atualizar Medalhei</a>
      <div class="muted" style="font-size:.75rem;margin-top:5px">Se a barra estiver escondida: Ctrl/⌘ + Shift + B.</div></li>
      <li>Abra o Medalhei Escolas <b>já logado</b>: <div style="margin-top:6px"><button class="primary" id="mAbr" style="background:#d98f12;border-color:#d98f12">Abrir o Medalhei Escolas</button></div></li>
      <li>Lá dentro, clique no favorito <b>🏅 Atualizar Medalhei</b> e acompanhe a janelinha no canto.</li>
      <li>Volte para cá — este painel recarrega sozinho quando o retrato novo chegar.</li></ol>
    <div class="updStatus"><span class="spin"></span><span id="mSt">Último retrato do Medalhei: carregando…</span></div>
    <div class="row"><button class="ghost" id="mF">Fechar</button></div></div>`;
  document.body.appendChild(bg);
  const txt = bg.querySelector('#mSt');
  let inicial = null, n = 0;
  const timer = setInterval(async () => {
    if (!bg.isConnected || ++n > 120) { clearInterval(timer); return; }
    const iso = await retratoDe('medalhei');
    if (iso && iso !== inicial && inicial !== null) { clearInterval(timer); txt.textContent = 'Retrato novo recebido. Recarregando o painel…'; setTimeout(() => location.reload(), 1200); }
  }, 10000);
  retratoDe('medalhei').then(iso => { inicial = iso || ''; txt.textContent = 'Último retrato do Medalhei: ' + desdeTexto(iso) + '. Aguardando a atualização…'; });
  bg.querySelector('#mbk').onclick = e => { e.preventDefault(); alert('Arraste o botão até a barra de favoritos — ele só funciona dentro do Medalhei Escolas.'); };
  bg.querySelector('#mAbr').onclick = () => window.open('https://escolas.medalhei.com/dashboard/', '_blank', 'noopener');
  bg.querySelector('#mF').onclick = () => { clearInterval(timer); bg.remove(); if (typeof marcarRetratos === 'function') marcarRetratos(); };
}
/* ---------- capítulo no Raio-X do Aluno ---------- */
function olimpSecaoRaiox(st, n) {
  if (!OLIMP || !st) return null;
  const as = olAssocDe(st); if (!as.length) return null;
  const reg = olAcompDe(st), res = reg.filter(r => r.tipo === 'resultado'), rel = reg.filter(r => r.tipo === 'relatorio_prof' || r.tipo === 'observacao').slice(0, 6);
  const forms = olFormsDe(st);
  const medias = OL_CRIT.map((_, k) => { const v = forms.map(x => +x.f.c[k]).filter(x => x > 0); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; });
  const box = el('div');
  box.innerHTML = `<h3>${n}. Time Olímpico</h3>
    <p>${esc(st.nome)} participa ${as.length === 1 ? 'da trilha' : 'das trilhas'} ${as.map(a => { const t = olTrilha(a.trilha_id) || {}; return `<b>${esc(t.nome)}</b> (${esc(t.professores||'')}, ${esc(t.horario||'')})`; }).join(', ')}.</p>
    <h4>Medalhei</h4>${olMedResumoHTML(olMedDe(st), true)}
    <h4>Avaliação dos professores</h4>${forms.length ? `<table class="grid" style="min-width:0"><tbody>${OL_CRIT.map(([, l], k) => `<tr><td>${esc(l)}</td><td><b>${olFmtMedia(medias[k])}</b></td><td><div class="ol-bar"><span style="width:${medias[k] ? medias[k] / 5 * 100 : 0}%"></span></div></td></tr>`).join('')}</tbody></table><p class="muted" style="font-size:.8rem">Média de ${forms.length} formulário${forms.length === 1 ? '' : 's'} (1 a 5).</p>` : '<p class="muted">Nenhum formulário respondido ainda.</p>'}
    <h4>Resultados em olimpíadas</h4>${res.length ? `<table class="grid"><tbody>${res.map(r => `<tr><td>${esc((olItem(r.olimp_id)||{}).sigla||'—')}</td><td style="text-align:left"><b>${esc(r.resultado||'')}</b></td><td style="text-align:left">${brDateFull(r.data)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Nenhum resultado registrado.</p>'}
    <h4>Relatórios dos professores</h4>${rel.length ? `<div class="ol-tl">${rel.map(r => `<div class="it"><div class="h">${brDateFull(r.data)} · ${esc((olTrilha(r.trilha_id)||{}).nome||'')}${r.autor?' · '+esc(r.autor):''}</div><div class="b">${esc(OLIMP_TXT[r.id]||'')}</div></div>`).join('')}</div>` : '<p class="muted">Nenhum relatório registrado.</p>'}`;
  return box;
}
/* ---------- página no Relatório Trimestral (à família) ---------- */
function olimpPaginaFam(st, page, head) {
  if (!OLIMP || !st) return '';
  const as = olAssocDe(st); if (!as.length) return '';
  const curto = String(st.nome).split(' ')[0];
  const m = olMedDe(st), reg = olAcompDe(st), res = reg.filter(r => r.tipo === 'resultado'), rel = reg.filter(r => r.tipo === 'relatorio_prof').slice(0, 3);
  const hoje = olHoje();
  const prox = (OLIMP.eventos || []).filter(e => as.some(a => (olItem(e.olimp_id) || {}).trilha_id === a.trilha_id) && e.tipo !== 'resultado' && (e.data_fim || e.data_ini) >= hoje).sort((a, b) => a.data_ini.localeCompare(b.data_ini)).slice(0, 6);
  const areas = m ? Object.entries(m.qs || {}).map(([a, mm]) => [a, olSoma(mm)]).sort((x, y) => y[1] - x[1]).slice(0, 4) : [];
  return page(head(`${esc(curto)} no Time Olímpico Habilis`, 'Time Olímpico') + `
    <p class="flead">${esc(curto)} faz parte do Time Olímpico do Habilis, ${as.length === 1 ? 'na trilha' : 'nas trilhas'} ${as.map(a => { const t = olTrilha(a.trilha_id) || {}; return `<b>${esc(t.nome)}</b>`; }).join(', ')}, com encontros semanais e preparação para as olimpíadas do conhecimento.</p>
    <table class="fcomp folimp"><thead><tr><th class="lab">Trilha</th><th>Professor(a)</th><th>Encontros</th><th>Olimpíadas da trilha</th></tr></thead><tbody>
    ${as.map(a => { const t = olTrilha(a.trilha_id) || {}; return `<tr><td class="lab">${esc(t.nome)}</td><td>${esc(t.professores||'')}</td><td>${esc(t.horario||'')}</td><td style="text-align:left">${olItensDe(t.id).filter(i=>i.situacao!=='classificacao').map(i=>esc(i.sigla)).join(', ')}</td></tr>`; }).join('')}</tbody></table>
    <h3>Estudo na plataforma Medalhei</h3>${m ? `<p>No ano, ${esc(curto)} resolveu <b>${fmt(m.q,0)} questões</b> e assistiu a <b>${fmt(m.v,0)} aulas</b> no Medalhei${areas.length ? ', principalmente em ' + areas.map(([a, n]) => `${esc(a)} (${n})`).join(', ') : ''}. Medalhas na plataforma: ${fmt(m.med,0)}.</p>` : '<p>Os dados do Medalhei ainda não estão disponíveis para este período.</p>'}
    <h3>Resultados em olimpíadas</h3>${res.length ? `<table class="fcomp folimp"><tbody>${res.map(r => `<tr><td class="lab">${esc((olItem(r.olimp_id)||{}).sigla||'')}</td><td><b>${esc(r.resultado||'')}</b></td><td>${brDateFull(r.data)}</td></tr>`).join('')}</tbody></table>` : '<p>Ainda não há resultados no período.</p>'}
    ${rel.length ? `<h3>Palavra dos professores</h3>${rel.map(r => `<p><b>${esc(r.autor || (olTrilha(r.trilha_id)||{}).nome || '')}</b> (${brDateFull(r.data)}): ${esc(OLIMP_TXT[r.id]||'')}</p>`).join('')}` : ''}
    ${prox.length ? `<h3>Próximas datas</h3><p>${prox.map(e => `${olDataTxt(e)} · ${esc((olItem(e.olimp_id)||{}).sigla||'')}: ${esc(e.titulo)}${e.confirmado ? '' : ' (previsão)'}`).join('<br>')}</p>` : ''}`);
}
