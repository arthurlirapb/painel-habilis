/* =====================================================================
   App "Assessoria" do Painel (v1 · 22/12/2026)
   Assessor (papel "assessor"): vê só os alunos da própria carteira. Os dados chegam já filtrados
   do banco (as_dados, as_aluno); a chave dos dados gerais não é entregue a esse perfil.
   Arthur e Emilly: veem tudo, montam as carteiras e a escala. Arthur cria os acessos e liga o Drive.
   Cronograma: horários fixos saem do plano de aulas (acompanhamento-2027.json), do Calendário 2027,
   do Laboratório de Redação e da carteira. Blocos de 45 min + 5 de pausa. PDF em cronograma-pdf.js;
   cópia no Drive pela função de borda "cronograma-drive".
   ===================================================================== */
let AS = null, AS_ERR = '', AS_P = null, AS_J = null, AS_AL = {};
const DV_CONTA = 'arthurlira@habiliseducacional.com';   /* conta do Google dona das pastas (Arthur, 23/12/2026) */
const AS_PROVA_TARDE = ['14:30', '16:30'];   /* AE1 é à tarde; ajustar aqui quando o horário for definido */
const asState = {aba: 'mapa', ass: '', al: null, sub: 'notas', sem: null, B: null, sujo: false, val: null, msg: '', err: '', ed: null, serie: 'Todas', drive: null, senha: null, at: null};
const AS_DN = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
const asSeg = iso => { const d = new Date(iso + 'T12:00:00Z'), n = (d.getUTCDay() + 6) % 7; return rdAdd(iso, -n); };
const asMin = h => +h.slice(0, 2) * 60 + +h.slice(3, 5), asH = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'), asHh = h => h.replace(/^0/, '').replace(':', 'h').replace(/h00$/, 'h');
const asDn = d => String(d).replace(' – Frente ', ' ');
const asPct = v => v == null ? '—' : Math.round(v * 100) + '%';
async function asBase() { if (!AS_J) { const [a, b] = await Promise.all([fetch('assessoria-2027.json?v=20261222').then(r => r.json()), fetch('acompanhamento-2027.json?v=20261215').then(r => r.json())]); AS_J = a; AS_J.aulas = {}; b.tabelas.forEach(t => t.aulas.forEach(x => { const k = t.u + '|' + x[1]; (AS_J.aulas[k] = AS_J.aulas[k] || []).push({t: t.t, d: t.d, p: t.p, h: x[2], tema: x[3], cont: x[4]}); })); } return AS_J; }
async function asCarregar(force) {
  if (AS && !force) return;
  if (!AS_P) AS_P = Promise.all([asBase(), rdCal(), rpc('as_dados')]).then(([, , r]) => { AS = r; AS_ERR = ''; AS.by = Object.fromEntries(r.alunos.map(a => [a.id, a])); }).catch(e => { AS_ERR = e.message; }).finally(() => { AS_P = null; });
  return AS_P;
}
async function asAluno(id, force) { if (!AS_AL[id] || force) { const r = await rpc('as_aluno', {p_aluno: id}); r.M = rdMapa(r.red); AS_AL[id] = r; } return AS_AL[id]; }
const asMsg = (m, e) => { asState.msg = m || ''; asState.err = e || ''; const x = document.querySelector('#asSv'); if (x) { x.textContent = asState.err || asState.msg; x.classList.toggle('err', !!asState.err); } };
const asLista = () => AS.alunos.filter(a => !AS.eu.gestor || !asState.ass || String(a.ass) === asState.ass);
const asNomeAss = id => { const q = AS.equipe.find(x => x.id === id); return q ? q.nome : ''; };
const asSemana = () => { const h = rdHoje(), s = asSeg(h); return s < '2027-01-18' ? '2027-01-18' : s; };
/* prioridade automática: critério escrito na tela */
function asPrio(a) {
  const r = a.res; if (!r || (r.media == null && r.eng == null)) return ['neutral', 'Sem histórico', ['aluno novo: comece pela entrevista inicial']];
  const g = [], m = [];
  if (r.media != null) (r.media < 6 ? g : r.media < 7 ? m : []).push('média ' + rdF(r.media)); if (r.baixas) (r.baixas >= 4 ? g : m).push(r.baixas + ' disciplina(s) abaixo de 7');
  if (r.eng != null) (r.eng < .6 ? g : r.eng < .85 ? m : []).push('entrega ' + asPct(r.eng)); if (r.pres != null) (r.pres < .75 ? g : r.pres < .9 ? m : []).push('presença ' + asPct(r.pres));
  return g.length ? ['bad', 'Prioridade alta', g.concat(m)] : m.length ? ['warn', 'Atenção', m] : ['ok', 'Em dia', ['sem alerta nos dados']];
}
function tabAssessoria(root) {
  if (!AS) { root.appendChild(el('div', {class: 'notice'}, AS_ERR ? 'Não foi possível carregar a Assessoria: ' + esc(AS_ERR) : 'Carregando os alunos…')); if (!AS_ERR) asCarregar().then(() => state.tab === 'assessoria' && render()); return; }
  const g = AS.eu.gestor, w = el('div', {class: 'cg as rd'}), abas = [['mapa', 'Mapeamento'], ['hor', 'Horários'], ['fluxo', 'Fluxo da semana'], ['crono', 'Cronograma de estudos'], ['geral', 'Visão geral']].concat(g ? [['eq', 'Equipe e carteiras']] : []);   /* a ligação do Drive fica oculta: só Arthur, no rodapé de Equipe e carteiras */
  w.innerHTML = `<div class="cg-tools">${rdSeg('asAba', abas, asState.aba)}${g && !['eq', 'drive'].includes(asState.aba) ? `<select id="asAss" aria-label="Assessor"><option value="">Todos os assessores</option>${AS.equipe.map(q => `<option value="${q.id}"${String(q.id) === asState.ass ? ' selected' : ''}>${esc(q.cod + ' · ' + q.nome)} (${q.n})</option>`).join('')}</select>` : ''}<button class="cg-btn" id="asRec">Atualizar</button><span class="rd-sv${asState.err ? ' err' : ''}" id="asSv">${esc(asState.err || asState.msg)}</span></div><div id="asC"></div>`;
  root.appendChild(w);
  rdOn(w, 'asAba', v => { if (!asLargar()) return; asState.aba = v; asState.msg = asState.err = ''; if (v === 'mapa') asState.al = null; render(); });
  const s = w.querySelector('#asAss'); if (s) s.onchange = () => { if (!asLargar()) return render(); asState.ass = s.value; asState.al = null; render(); };
  w.querySelector('#asRec').onclick = async () => { if (!asLargar()) return; AS_AL = {}; await asCarregar(true); render(); };
  const c = w.querySelector('#asC');
  if (!AS.alunos.length || (!asLista().length && !['eq', 'drive'].includes(asState.aba))) { if (!['eq', 'drive'].includes(asState.aba)) { c.innerHTML = `<div class="notice">${g ? (asState.ass ? 'Este assessor ainda não tem alunos. Monte a carteira em <b>Equipe e carteiras</b>.' : 'Nenhum aluno encontrado.') : 'A sua carteira ainda está vazia. A Emilly vai incluir os seus alunos.'}</div>`; return; } }
  ({mapa: asMapa, hor: asHor, fluxo: asFluxo, crono: asCrono, geral: asGeral, eq: asEquipe, drive: asDrive})[asState.aba](c);
}
function asLargar() { if (asState.sujo && !confirm('Há mudanças no cronograma que não foram salvas. Sair mesmo assim?')) return false; asState.sujo = false; asState.B = null; return true; }

/* ---------- MAPEAMENTO e ficha do aluno ---------- */
const asBarra = (v, max, dest) => `<i class="as-b${dest ? ' d' : ''}"><u style="width:${v == null ? 0 : Math.max(0, Math.min(100, v / max * 100))}%"></u></i>`;
function asMapa(w) {
  if (asState.al) return asFicha(w);
  const L = asLista(), sem = asSemana(), O = {bad: 0, warn: 1, neutral: 2, ok: 3}, P = L.map(a => [a, asPrio(a)]).sort((x, y) => O[x[1][0]] - O[y[1][0]] || x[0].n.localeCompare(y[0].n, 'pt'));
  const n = k => P.filter(x => x[1][0] === k).length, card = (t, v, x, c) => `<div class="cg-card"${c ? ` style="box-shadow:inset 0 3px 0 ${c}"` : ''}><span>${t}</span><b>${v}</b><small>${x}</small></div>`;
  w.innerHTML = `<div class="cg-cards">${card('Alunos', L.length, 'na carteira')}${card('Prioridade alta', n('bad'), 'comece por aqui', '#d93838')}${card('Atenção', n('warn'), 'um ponto a corrigir', '#fbb030')}${card('Em dia', n('ok'), 'manter e desafiar', '#2e9e5b')}${card('Sem histórico', n('neutral'), 'alunos novos')}</div>
    <p class="cg-nota">Prioridade alta: média abaixo de 6, 4 ou mais disciplinas abaixo de 7, entrega na Geekie abaixo de 60% ou presença abaixo de 75%. Atenção: média abaixo de 7, alguma disciplina abaixo de 7, entrega abaixo de 85% ou presença abaixo de 90%.</p>
    <div class="as-grade">${P.map(([a, [c, t, m]]) => { const r = a.res || {}, k = AS.cronos.find(x => x.a === a.id), f = k && k.sem >= sem; return `<article class="panel as-al p-${c}"><div class="at-top"><div><b>${esc(a.n)}</b><span>${a.s} · ${a.u}${AS.eu.gestor ? ' · ' + (esc(asNomeAss(a.ass)) || 'sem assessor') : ''}</span></div><span class="badge ${c}">${t}</span></div><p class="as-mot">${esc(m.join(', '))}</p>
      <dl><div><dt>Média</dt><dd>${rdF(r.media)}</dd></div><div><dt>Entrega</dt><dd>${asPct(r.eng)}</dd></div><div><dt>Acerto</dt><dd>${asPct(r.ac)}</dd></div><div><dt>Presença</dt><dd>${asPct(r.pres)}</dd></div></dl>
      <small class="muted">${a.ctx ? `dados de ${a.ctx.ano}, ${a.ctx.s}` : 'ainda sem dados na Active'}${a.dia ? ` · atendimento ${AS_DN[a.dia - 1].toLowerCase()}, ${asHh(a.hora || '')}` : ''}</small>
      <div class="at-bt"><button class="cg-btn" data-ab="${a.id}">Abrir aluno</button><button class="cg-btn${f ? '' : ' rd-pri'}" data-cr="${a.id}">${f ? 'Ver cronograma' : 'Montar cronograma'}</button></div></article>`; }).join('')}</div>`;
  w.querySelectorAll('[data-ab]').forEach(b => b.onclick = () => { asState.al = b.dataset.ab; asState.sub = 'notas'; render(); scrollTo(0, 0); });
  w.querySelectorAll('[data-cr]').forEach(b => b.onclick = () => asAbrirCrono(b.dataset.cr));
}
function asAbrirCrono(id) { asState.al = id; asState.aba = 'crono'; asState.sem = null; asState.B = null; asState.val = null; render(); scrollTo(0, 0); }
function asEspera(w, id, fn) { if (AS_AL[id]) return fn(AS_AL[id]); w.innerHTML = '<div class="notice">Carregando os dados do aluno…</div>'; asAluno(id).then(() => state.tab === 'assessoria' && render()).catch(e => { w.innerHTML = `<div class="notice">Não foi possível abrir o aluno: ${esc(e.message)}</div>`; }); }
function asComp(a) {
  /* aluno × turma × turma da outra unidade × unidade × escola, no mesmo ano dos dados */
  const c = a.ctx; if (!c) return null;
  const G = (s, u) => AS.grupos.find(g => g.ano === c.ano && g.s === s && g.u === u && g.tri === null) || {}, o = c.u === 'Bessa' ? 'Sul' : 'Bessa';
  return [['Turma', G(c.s, c.u)], [`${c.s} ${o}`, G(c.s, o)], [`Unidade ${c.u}`, G(null, c.u)], ['Escola', G(null, null)]];
}
const AS_MET = [['media', 'Média das disciplinas', 10, v => rdF(v)], ['eng', 'Entrega na Geekie', 1, asPct], ['ac', 'Acerto na Geekie', 1, asPct], ['pres', 'Presença nas aulas', 1, asPct]];
const asQuadro = (nome, val, comp) => `<div class="as-comp">${AS_MET.map(([k, t, mx, f]) => `<section><h4>${t}</h4>${[[nome, val]].concat(comp).map(([n, x], i) => `<div class="as-l${i ? '' : ' eu'}"><span>${esc(n)}</span>${asBarra(x[k], mx, !i)}<b>${f(x[k])}</b></div>`).join('')}</section>`).join('')}</div>`;
function asFicha(w) {
  const a = AS.by[asState.al]; if (!a) { asState.al = null; return asMapa(w); }
  asEspera(w, a.id, D => {
    const S = asState.sub, [c, t] = asPrio(a);
    let h = `<div class="cg-tools"><button class="cg-btn" id="asV">‹ Voltar</button><h2 class="as-h">${esc(a.n)} <small class="muted">${a.s} · ${a.u}</small></h2><span class="badge ${c}">${t}</span><button class="cg-btn rd-pri" id="asK">Cronograma de estudos</button></div>${rdSeg('asSub', [['notas', 'Notas'], ['comp', 'Comparação'], ['gk', 'Geekie'], ['pres', 'Presença'], ['red', 'Redação'], ['at', 'Atendimentos'], ['cfg', 'Rotina e meta']], S)}<div id="asF">`;
    if (S === 'notas') {
      const anos = [...new Set(D.notas.map(x => x.ano))].sort().reverse();
      h += anos.length ? anos.map(y => { const N = D.notas.filter(x => x.ano === y), ds = [...new Set(N.map(x => x.disc))], tr = [1, 2, 3].filter(k => N.some(x => x.tri === k));
        return `<h3 class="cg-h3">${y}</h3><div class="cg-scroll"><table class="cg-tab as-n"><thead><tr><th>Disciplina</th>${tr.map(k => `<th class="n">AE1</th><th class="n">AE2</th><th class="n">AQ</th><th class="n">${k}º tri</th>`).join('')}</tr></thead><tbody>${ds.map(d => `<tr><td class="b">${esc(cleanDisc(d))}</td>${tr.map(k => { const x = N.find(z => z.disc === d && z.tri === k) || {}, r = (D.ref || []).find(z => z.disc === d && z.tri === k), f = x.media == null ? null : Math.max(x.media, x.rec == null ? x.media : x.rec), cc = v => `<td class="n${v != null && v < 7 ? ' bad' : ''}">${rdF(v)}</td>`; return cc(x.ae1) + cc(x.ae2) + cc(x.aq) + `<td class="n as-t${f != null && f < 7 ? ' bad' : ''}"><b>${rdF(f)}</b>${r && D.ctx && y === D.ctx.ano ? `<br><small class="muted">turma ${rdF(r.t)}</small>` : ''}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`; }).join('') + '<p class="cg-nota">A nota do trimestre já considera a recuperação. Em vermelho, abaixo de 7. Abaixo da nota, a média da turma.</p>' : '<p class="ac-nada">Ainda não há notas deste aluno na Active.</p>';
    } else if (S === 'comp') { const k = asComp(a); h += k && a.res ? asQuadro(a.n.split(' ')[0], a.res, k) + `<p class="cg-nota">Dados de ${a.ctx.ano}, quando o aluno estava na ${a.ctx.s} ${a.ctx.u}. A comparação usa médias; nenhum nome de outro aluno aparece.</p>` : '<p class="ac-nada">Ainda não há dados para comparar.</p>';
    } else if (S === 'gk') {
      const W = D.gk_sem.filter(x => x.atr || x.resp).slice(-10).reverse();
      h += W.length ? `<div class="as-2"><section><h3>Últimas semanas</h3><div class="cg-scroll"><table class="cg-tab"><thead><tr><th>Semana</th><th>Entrega</th><th>Acerto</th></tr></thead><tbody>${W.map(x => `<tr><td>${rdBr(x.sem)}</td><td><div class="as-l">${asBarra(x.atr ? x.fez / x.atr : null, 1, true)}<b>${x.fez}/${x.atr}</b></div></td><td class="n">${asPct(x.resp ? x.ac / x.resp : null)}</td></tr>`).join('')}</tbody></table></div></section><section><h3>Por disciplina, no ano</h3><div class="cg-scroll"><table class="cg-tab"><thead><tr><th>Disciplina</th><th>Entrega</th><th>Acerto</th></tr></thead><tbody>${D.gk_disc.map(x => `<tr><td class="b">${esc(x.disc)}</td><td class="n${x.atr && x.fez / x.atr < .85 ? ' bad' : ''}">${asPct(x.atr ? x.fez / x.atr : null)}</td><td class="n${x.resp && x.ac / x.resp < .5 ? ' bad' : ''}">${asPct(x.resp ? x.ac / x.resp : null)}</td></tr>`).join('')}</tbody></table></div></section></div>` : `<p class="ac-nada">${a.gk ? 'Sem atividades na Geekie.' : 'Aluno ainda sem ligação com a Geekie. A Emilly faz essa ligação em Equipe e carteiras.'}</p>`;
    } else if (S === 'pres') {
      const y = D.freq.length ? Math.max(...D.freq.map(x => x.ano)) : null, m = {}; D.freq.filter(x => x.ano === y).forEach(x => { const z = m[x.disc] = m[x.disc] || {p: 0, f: 0, j: 0}; z.p += x.p; z.f += x.f; z.j += x.j; });
      h += y ? `<h3 class="cg-h3">${y}</h3><div class="cg-scroll"><table class="cg-tab"><thead><tr><th>Disciplina</th><th class="n">Presenças</th><th class="n">Faltas</th><th class="n">Justificadas</th><th class="n">Presença</th></tr></thead><tbody>${Object.entries(m).map(([d, z]) => { const p = z.p + z.f + z.j ? z.p / (z.p + z.f + z.j) : null; return `<tr><td class="b">${esc(cleanDisc(d))}</td><td class="n">${z.p}</td><td class="n">${z.f}</td><td class="n">${z.j}</td><td class="n${p != null && p < .75 ? ' bad' : ''}">${asPct(p)}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="ac-nada">Sem frequência lançada.</p>';
    } else if (S === 'red') {
      if (a.u !== 'Bessa') h += '<p class="ac-nada">O laboratório do Sul ainda não entrou no app.</p>';
      else { const hoje = rdHoje(), ta = rdTriAtual(a.s, hoje); h += [1, 2, 3].filter(k => k <= ta).map(k => { const r = rdCalc(a.s, k, a.id, D.M, D.red.ent, hoje); return `<h3 class="cg-h3">${k}º trimestre: AE1 ${rdF(r.ae1)} · AQ ${rdF(r.aq)} · AE2 ${rdF(r.ae2)}</h3>${rdDetalhe(a.s, k, a.id, D.M, D.red.ent, hoje)}`; }).join(''); }
    } else if (S === 'at') h += (D.atends.length ? D.atends.map(x => `<article class="panel"><div class="at-top"><div><b>Semana de ${rdBr(x.semana)}</b><span>${x.presente ? 'presente em ' + rdBr(x.data) : 'faltou em ' + rdBr(x.data)}</span></div>${x.semaforo ? `<span class="badge ${{verde: 'ok', amarelo: 'warn', vermelho: 'bad'}[x.semaforo]}">${x.semaforo}</span>` : ''}</div>${[['anterior', 'Combinado anterior'], ['problema', 'Problema trabalhado'], ['intervencao', 'Intervenção'], ['aluno_diz', 'Eu pensava, agora penso'], ['combinado', 'Próximo combinado'], ['encaminhamento', 'Encaminhamento']].filter(([k]) => x[k]).map(([k, n]) => `<p><b>${n}:</b> ${esc(x[k])}</p>`).join('')}</article>`).join('') : '<p class="ac-nada">Nenhum atendimento registrado. O registro fica em Fluxo da semana.</p>');
    else h += `<div class="panel"><h3 style="margin-top:0">Meta de curso</h3><input type="text" id="asMeta" maxlength="200" placeholder="Ex.: Enfermagem, UFPB" value="${esc(a.meta || '')}"><h3>Compromissos fixos fora da escola</h3><p class="cg-nota">Curso de inglês, esporte, igreja. Entram no cronograma como horário ocupado.</p><div id="asCp">${(a.comp || []).map((x, i) => asCompLin(x, i)).join('')}</div><div class="at-bt"><button class="cg-btn" id="asCpN">Incluir compromisso</button><button class="cg-btn rd-pri" id="asCpS">Salvar</button></div></div>`;
    w.innerHTML = h + '</div>';
    w.querySelector('#asV').onclick = () => { asState.al = null; render(); }; w.querySelector('#asK').onclick = () => asAbrirCrono(a.id);
    rdOn(w, 'asSub', v => { asState.sub = v; render(); });
    if (S === 'cfg') { const box = w.querySelector('#asCp'); const rem = () => box.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => b.closest('.as-cp').remove()); rem();
      w.querySelector('#asCpN').onclick = () => { box.insertAdjacentHTML('beforeend', asCompLin({d: 1, i: '18:00', f: '19:00', t: ''}, Date.now())); rem(); };
      w.querySelector('#asCpS').onclick = async () => { const comp = [...box.querySelectorAll('.as-cp')].map(z => ({t: z.querySelector('[data-t]').value.trim(), d: +z.querySelector('[data-d]').value, i: z.querySelector('[data-i]').value, f: z.querySelector('[data-f]').value})).filter(z => z.t && z.i && z.f && z.f > z.i); try { await rpc('as_acao', {p: {acao: 'aluno_config', aluno: a.id, comp, meta: w.querySelector('#asMeta').value}}); a.comp = comp; a.meta = w.querySelector('#asMeta').value; asMsg('Salvo ✓'); render(); } catch (e) { asMsg('', e.message); } }; }
  });
}
const asCompLin = (x) => `<div class="as-cp"><input data-t type="text" maxlength="60" placeholder="Compromisso" value="${esc(x.t)}"><select data-d>${AS_DN.map((n, i) => `<option value="${i + 1}"${x.d === i + 1 ? ' selected' : ''}>${n}</option>`).join('')}</select><input data-i type="time" value="${x.i}"><input data-f type="time" value="${x.f}"><button class="cg-btn" data-rm aria-label="Remover">Remover</button></div>`;

/* ---------- HORÁRIOS ---------- */
const asVagas = q => (q.turnos || []).flatMap(t => { let m = asMin(t.ini); return t.blocos.flatMap(([s, n]) => Array.from({length: n}, () => { const v = {dia: t.dia, hora: asH(m), s, sala: t.sala}; m += 20; return v; })); });
function asHor(w) {
  const E = AS.eu.gestor ? (asState.ass ? AS.equipe.filter(q => String(q.id) === asState.ass) : AS.equipe) : AS.equipe;
  if (AS.eu.gestor && !asState.ass) {
    w.innerHTML = `<p class="cg-nota">Escala da equipe. Escolha um assessor no alto para ver e distribuir os alunos nos horários.</p><div class="cg-scroll"><table class="cg-tab"><thead><tr><th>Assessor</th>${AS_DN.slice(0, 5).map(d => `<th>${d}</th>`).join('')}<th class="n">Alunos</th></tr></thead><tbody>${E.map(q => `<tr><td class="b">${q.cod} · ${esc(q.nome)}<br><small>${q.u}</small></td>${[1, 2, 3, 4, 5].map(d => { const t = q.turnos.find(x => x.dia === d); if (!t) return '<td class="muted">·</td>'; const n = t.blocos.reduce((s, b) => s + b[1], 0); return `<td><b>${asHh(t.ini)} às ${asHh(asH(asMin(t.ini) + n * 20))}</b><br><small>${t.blocos.map(b => b[0] + ': ' + b[1]).join(', ')}${t.sala ? ' · sala ' + t.sala : ''}</small></td>`; }).join('')}<td class="n">${q.n}/${asVagas(q).length}</td></tr>`).join('')}</tbody></table></div>`; return;
  }
  const q = E[0], V = asVagas(q), L = AS.alunos.filter(a => a.ass === q.id), em = v => L.filter(a => a.dia === v.dia && a.hora === v.hora), fora = L.filter(a => !V.some(v => v.dia === a.dia && v.hora === a.hora));
  const op = v => { const o = em(v)[0]; return `<select data-v="${v.dia}|${v.hora}"><option value="">Livre</option>${L.slice().sort((a, b) => (a.s === v.s ? 0 : 1) - (b.s === v.s ? 0 : 1) || a.n.localeCompare(b.n, 'pt')).map(a => `<option value="${a.id}"${o && o.id === a.id ? ' selected' : ''}>${esc(a.n)}${a.s === v.s ? '' : ' (' + rdCurta(a.s) + ')'}</option>`).join('')}</select>`; };
  w.innerHTML = `<div class="cg-tools"><b>${esc(q.nome)}</b><span class="muted">20 minutos por aluno</span>${fora.length ? `<button class="cg-btn rd-pri" id="asDist">Distribuir ${fora.length} aluno(s) sem horário</button>` : '<span class="badge ok">Todos com horário</span>'}</div>
    <div class="as-dias">${[1, 2, 3, 4, 5].filter(d => V.some(v => v.dia === d)).map(d => `<section class="panel"><h3 style="margin-top:0">${AS_DN[d - 1]}${V.find(v => v.dia === d).sala ? ` <small class="muted">sala ${V.find(v => v.dia === d).sala}</small>` : ''}</h3>${V.filter(v => v.dia === d).map(v => `<div class="as-vg"><b>${asHh(v.hora)}</b><small>${rdCurta(v.s)}</small>${op(v)}</div>`).join('')}</section>`).join('')}</div>${fora.length ? `<h3 class="cg-h3">Sem horário</h3><p>${fora.map(a => esc(a.n) + ' (' + rdCurta(a.s) + ')').join(', ')}</p>` : ''}
    <p class="cg-nota">O horário escolhido aqui aparece sozinho no cronograma do aluno.</p>`;
  const env = async P => { asMsg('Salvando…'); try { for (const [id, dia, hora] of P) { await rpc('as_acao', {p: {acao: 'aluno_config', aluno: id, dia, hora: hora || ''}}); const a = AS.by[id]; a.dia = dia; a.hora = hora; } asMsg('Horários salvos ✓'); } catch (e) { asMsg('', e.message); } render(); };
  w.querySelectorAll('[data-v]').forEach(s => s.onchange = () => { const [d, h] = s.dataset.v.split('|'), P = em({dia: +d, hora: h}).filter(a => a.id !== s.value).map(a => [a.id, null, null]); if (s.value) P.push([s.value, +d, h]); env(P); });
  const b = w.querySelector('#asDist'); if (b) b.onclick = () => { const livres = V.filter(v => !em(v).length), P = []; [true, false].forEach(mesma => fora.forEach(a => { if (P.some(p => p[0] === a.id)) return; const i = livres.findIndex(v => !mesma || v.s === a.s); if (i >= 0) { const v = livres.splice(i, 1)[0]; P.push([a.id, v.dia, v.hora]); } })); if (P.length) env(P); else asMsg('', 'Não há horário livre na escala deste assessor.'); };
}

/* ---------- FLUXO DA SEMANA ---------- */
function asFluxo(w) {
  const L = asLista(), sem = asState.sem || asSemana(), ant = x => AS.cronos.find(c => c.a === x.id);
  const passos = a => { const k = ant(a), at = AS.atends.find(x => x.a === a.id && x.sem === sem); return {pri: !k || (k.sem >= sem && !k.tem_ant), val: !k || k.sem >= sem || k.val, at, cr: !!(k && k.sem >= sem), ex: !!(k && k.sem >= sem && k.exp)}; };
  const T = L.map(a => [a, passos(a)]), n = f => T.filter(([, p]) => f(p)).length, ck = (v, t) => `<span class="as-ck ${v ? 'on' : ''}">${v ? '✓' : '○'} ${t}</span>`, O = a => (a.dia || 9) * 10000 + (a.hora ? asMin(a.hora) : 0);
  const E = [['0 a 2', 'Acolhida', 'O combinado saiu do papel?', '#fbb030'], ['2 a 6', 'Dados na tela', 'Vejo, penso, pergunto', '#51a8b1'], ['6 a 13', 'Intervenção', 'O que te faz dizer isso?', '#a53692'], ['13 a 17', 'Horário de estudo', 'Valide a semana e monte a próxima', '#51a8b1'], ['17 a 20', 'Combinado e registro', 'Eu pensava, agora penso', '#fbb030']];
  w.innerHTML = `<div class="as-min">${E.map(([t, a, x, c]) => `<div style="--c:${c}"><small>${t} min</small><b>${a}</b><span>${x}</span></div>`).join('')}</div>
    <div class="cg-tools"><button class="cg-btn" data-ds="-7" aria-label="Semana anterior">‹</button><b>Semana de ${rdBr(sem)} a ${rdBr(rdAdd(sem, 4))}</b><button class="cg-btn" data-ds="7" aria-label="Próxima semana">›</button><span class="muted">${n(p => p.at)} de ${L.length} atendidos · ${n(p => p.cr)} com cronograma · ${n(p => p.ex)} com PDF</span></div>
    <div class="as-fl">${T.sort((x, y) => O(x[0]) - O(y[0]) || x[0].n.localeCompare(y[0].n, 'pt')).map(([a, p]) => `<article class="panel"><div class="at-top"><div><b>${esc(a.n)}</b><span>${a.s}${a.dia ? ` · ${AS_DN[a.dia - 1].toLowerCase()}, ${asHh(a.hora || '')}` : ' · sem horário'}</span></div>${p.at && p.at.sf ? `<span class="badge ${{verde: 'ok', amarelo: 'warn', vermelho: 'bad'}[p.at.sf]}">${p.at.sf}</span>` : ''}</div>
      <div class="as-cks">${p.pri ? '' : ck(p.val, 'Semana anterior validada')}${ck(!!p.at, p.at ? (p.at.pres ? 'Atendimento registrado' : 'Falta registrada') : 'Atendimento')}${ck(p.cr, 'Cronograma')}${ck(p.ex, 'PDF')}</div><div class="at-bt"><button class="cg-btn${p.at ? '' : ' rd-pri'}" data-at="${a.id}">${p.at ? 'Editar registro' : 'Registrar atendimento'}</button><button class="cg-btn${p.at && !p.cr ? ' rd-pri' : ''}" data-cr="${a.id}">Cronograma</button></div>${asState.at === a.id ? '<div class="as-reg" id="asReg"></div>' : ''}</article>`).join('')}</div>`;
  w.querySelectorAll('[data-ds]').forEach(b => b.onclick = () => { asState.sem = rdAdd(sem, +b.dataset.ds); asState.at = null; render(); });
  w.querySelectorAll('[data-cr]').forEach(b => b.onclick = () => asAbrirCrono(b.dataset.cr));
  w.querySelectorAll('[data-at]').forEach(b => b.onclick = async () => { asState.at = asState.at === b.dataset.at ? null : b.dataset.at; const y = scrollY; if (asState.at) { try { await asAluno(asState.at); } catch (e) { asMsg('', e.message); } } render(); scrollTo(0, y); });
  const box = w.querySelector('#asReg'); if (!box || !AS_AL[asState.at]) return;
  const a = AS.by[asState.at], D = AS_AL[a.id], x = D.atends.find(z => z.semana === sem) || {presente: true, data: a.dia ? rdAdd(sem, a.dia - 1) : rdHoje()}, pv = D.atends.find(z => z.semana < sem), g = asGeekie(D, sem), F = (k, n, ph) => `<label class="g2">${n}<textarea data-k="${k}" rows="2" maxlength="600" placeholder="${ph}">${esc(x[k] || '')}</textarea></label>`;
  box.innerHTML = `<p class="cg-nota"><b>Vejo:</b> ${g ? `${g.fez} de ${g.atr} atividades entregues e ${asPct(g.ac)} de acerto na semana de ${rdBr(g.sem)}.` : 'sem atividades na Geekie na última semana.'}${pv && pv.combinado ? ` <b>Combinado anterior:</b> ${esc(pv.combinado)}` : ''}</p>
    <div class="at-form"><label>Data<input type="date" data-k="data" value="${x.data}"></label><label>Presença<select data-k="presente"><option value="1"${x.presente ? ' selected' : ''}>Presente</option><option value="0"${x.presente ? '' : ' selected'}>Faltou</option></select></label><label>Semáforo<select data-k="semaforo"><option value="">Escolha</option>${['verde', 'amarelo', 'vermelho'].map(s => `<option${x.semaforo === s ? ' selected' : ''}>${s}</option>`).join('')}</select></label>
    ${F('anterior', 'O combinado anterior saiu do papel?', 'Em parte: fez Física, não fez Química')}${F('problema', 'Problema trabalhado, um só', 'Erra porque não desenha as forças')}${F('intervencao', 'Intervenção e rotina usada', 'Refez 3 questões')}${F('aluno_diz', 'Eu pensava, agora penso', 'Nas palavras do aluno')}${F('combinado', 'Próximo combinado', '3 atividades até quinta')}${F('encaminhamento', 'Encaminhamento para Emilly, se precisar', 'Deixe em branco se não houver')}</div><div class="at-bt"><button class="cg-btn rd-pri" id="asRs">Salvar registro</button></div><p class="cg-nota">Escreva fatos, não rótulos. Risco ou sofrimento emocional: coordenação, pessoalmente, na hora.</p>`;
  box.querySelector('#asRs').onclick = async () => { const p = {acao: 'atend_salvar', aluno: a.id, semana: sem}; box.querySelectorAll('[data-k]').forEach(i => { p[i.dataset.k] = i.value; }); p.presente = p.presente === '1'; try { await rpc('as_acao', {p}); await asAluno(a.id, true); AS.atends = AS.atends.filter(z => !(z.a === a.id && z.sem === sem)).concat([{a: a.id, sem, pres: p.presente, sf: p.semaforo || null, enc: p.encaminhamento || null}]); asState.at = null; asMsg('Registro salvo ✓'); render(); } catch (e) { asMsg('', e.message); } };
}

/* ---------- CRONOGRAMA ---------- */
const asGeekie = (D, sem) => { const x = D.gk_sem.filter(z => z.atr > 0 && z.sem < sem && z.sem >= rdAdd(sem, -14)).slice(-1)[0]; return x ? {sem: x.sem, fez: x.fez, atr: x.atr, eng: x.fez / x.atr, ac: x.resp ? x.ac / x.resp : null} : null; };
const asHoraAula = h => { const m = h.match(/(\d{1,2})h(\d{2})?–(\d{1,2})h(\d{2})?/); return m ? [m[1].padStart(2, '0') + ':' + (m[2] || '00'), m[3].padStart(2, '0') + ':' + (m[4] || '00')] : null; };
const asAulas = (a, d) => (AS_J.aulas[a.u + '|' + d] || []).filter(x => x.t === a.s || (x.t.includes('juntos') && a.s !== '3ª série'));
/* horários fixos da semana: devolve 7 dias com faixas ocupadas e aviso do dia */
function asFixos(a, D, sem) {
  return AS_DN.map((_, k) => {
    const d = rdAdd(sem, k), I = [], ev = AS_J.eventos.filter(e => d >= e[0] && d <= e[1] && (!e[5] || e[5].includes(a.s)) && (!e[6] || e[6] === a.u)), fer = ev.find(e => e[2] === 'feriado'), au = asAulas(a, d);
    let banner = fer ? fer[4] : ''; const outro = ev.find(e => ['evento', 'enem'].includes(e[2]) || (e[2] === 'aval' && ['Reposição', 'Recuperação', 'Provas finais', 'AE1'].includes(e[3]))); if (!banner && outro) banner = outro[4];
    if (!fer) {
      au.forEach(x => { const h = asHoraAula(x.h); if (h) I.push({i: h[0], f: h[1], t: asDn(x.d), p: x.p || '', s: [x.tema, x.cont].filter(Boolean).join(': '), vazio: !x.tema && !x.cont, tp: 'aula'}); });
      const H = AS_J.horarios[a.u + '|' + a.s]; if (au.length && H && H[k + 1]) H[k + 1].filter(x => x[2] === 'Produção Textual Assistida').forEach(x => I.push({i: x[0], f: x[1], t: 'Produção textual', s: '', tp: a.s === '9º ano' && a.u === 'Bessa' ? 'prod' : 'aula'}));
      ev.filter(e => e[2] === 'simu').forEach(e => I.push({i: e[7], f: e[8], t: /AE2/.test(e[4]) ? 'AE2, simulado' : /Imers/.test(e[4]) ? 'Imersão ENEM' : 'Simulado Evolucional', s: /dia 2/.test(e[4]) ? '2º dia' : '1º dia', tp: 'prova'}));
      const pv = avBuild().filter(o => o.tipo === 'AE1' && o.unidade === a.u && o.turma === a.s && o.D === d); if (pv.length) I.push({i: AS_PROVA_TARDE[0], f: AS_PROVA_TARDE[1], t: 'Prova AE1', s: pv.map(o => o.disc).join(', '), tp: 'prova'});
      if (a.u === 'Bessa') RD_CAL.series[a.s].forEach(o => {
        /* 9º: na quinta, o texto já é a aula da manhã; sem aula na quinta, escreve à tarde no próximo dia de aula */
        if ((a.s !== '9º ano' || k !== 3) && o.textos.some(x => x.data === d)) I.push({i: '15:00', f: '16:40', t: 'Produção de texto', s: 'Redação da semana', tp: 'prod'});
        if (o.labs.includes(d)) { const e = rdEncontros().find(x => x.tipo === 'lab' && x.data === d && x.series.includes(a.s)), l = D && D.lab; let i, f;
          /* dura 10 minutos; a linha reserva 15, com a troca de sala. Sem grupo definido, mostra a faixa da turma */
          if (l && e) { const ant = e.series.slice(0, e.series.indexOf(a.s)).reduce((s, z) => s + (l.n[z] || 0), 0); i = rdHoraLab(e.w, ant, l.rank, l.n[a.s]); f = asH(asMin(i) + 10); } else [i, f] = {'9º ano': ['14:30', '15:50'], '1ª série': ['15:50', '17:10'], '2ª série': ['17:10', '18:40'], '3ª série': ['14:30', '17:50']}[a.s];
          I.push({i, f: asH(asMin(i) + 15), t: 'Laboratório', h: `${asHh(i)} às ${asHh(f)}`, curto: l ? `${asHh(i)} Laboratório, com ${rdCorretor(e.g, e.w, l.g)}` : `Laboratório: 10 min, de ${asHh(i)} a ${asHh(f)}`, s: '', tp: 'lab'}); }
      });
      if (a.dia === k + 1 && a.hora && au.length && !I.some(z => z.tp === 'prova' && z.i < asH(asMin(a.hora) + 20) && z.f > a.hora)) I.push({i: a.hora, f: asH(asMin(a.hora) + 20), t: 'Assessoria', s: '', tp: 'ass'});
    }
    /* dia de semana sem aula e sem prova: a coluna fica livre para o estudo em casa */
    const semAula = k < 5 && !I.some(z => ['aula', 'prova'].includes(z.tp));
    if (semAula) I.length = 0; else (a.comp || []).filter(c => c.d === k + 1).forEach(c => I.push({i: c.i, f: c.f, t: c.t, s: '', tp: 'comp'}));
    I.sort((x, y) => x.i.localeCompare(y.i));
    /* almoço: logo depois da última aula da manhã, até 50 minutos */
    const mn = I.filter(z => z.tp === 'aula' && z.i < '13:00' || (z.tp === 'prova' && z.i < '12:00') || (z.tp === 'prod' && z.i < '12:00')), li = mn.length ? mn[mn.length - 1].f : '12:00', px = I.find(z => z.i >= li && z.tp !== 'almoco'), lf = asH(Math.min(asMin(li) + (mn.length ? 50 : 60), px ? asMin(px.i) : 1440)); if (lf > li) I.push({i: li, f: lf, t: 'Almoço', s: '', tp: 'almoco'});
    /* intervalos da manhã: o vão entre uma aula e outra */
    mn.slice(1).forEach((z, n) => { const v = asMin(z.i) - asMin(mn[n].f); if (v >= 5 && v <= 45) I.push({i: mn[n].f, f: z.i, t: 'Intervalo', s: '', tp: 'int'}); });
    return {data: d, banner, semAula, aula: au.length > 0, itens: I.sort((x, y) => x.i.localeCompare(y.i)), ini: mn.length ? asMin(li) : 480, fim: k > 4 || !au.length ? 1260 : 1320};
  });
}
/* vagas livres de 45 min (+5 de pausa), descontando fixos e blocos já postos */
function asLivres(dia, blocos) {
  const oc = dia.itens.map(z => [asMin(z.i), asMin(z.f)]).concat(blocos.map(b => [asMin(b.i), asMin(b.i) + 50])).sort((x, y) => x[0] - y[0]), out = []; let t = dia.ini;
  const enche = ate => { while (t + 45 <= ate) { out.push(asH(t)); t += 50; } };
  oc.forEach(([i, f]) => { if (i > t) enche(i); t = Math.max(t, Math.ceil(f / 5) * 5); }); enche(dia.fim); return out;
}
const asChoque = (dia, b) => { const i = asMin(b.i), f = i + 45; return dia.itens.some(z => asMin(z.i) < f && asMin(z.f) > i) || f > 1320; };
/* disciplinas e assuntos da semana, direto do plano de aulas; frentes agrupadas pela disciplina */
function asAssuntos(a, sem) { const m = {}; for (let k = 0; k < 6; k++) asAulas(a, rdAdd(sem, k)).forEach(x => { (m[x.d] = m[x.d] || []).push({d: rdAdd(sem, k), t: [x.tema, x.cont].filter(Boolean).join(': '), p: x.p}); }); if (a.u === 'Bessa' || a.u === 'Sul') m['Redação'] = m['Redação'] || []; return m; }
/* alerta de disciplina fraca (nota < 7 no último trimestre ou acerto < 50% na Geekie) */
function asFracas(D) { const f = new Set(), nm = s => normName(cleanDisc(s)).split(/ ?[-–/] ?| frente/)[0].trim(); if (D.ctx) { const N = D.notas.filter(x => x.ano === D.ctx.ano && x.media != null), t = Math.max(...N.map(x => x.tri)); N.filter(x => x.tri === t && Math.max(x.media, x.rec == null ? 0 : x.rec) < 7).forEach(x => f.add(nm(x.disc))); } D.gk_disc.filter(x => x.resp > 20 && x.ac / x.resp < .5).forEach(x => f.add(nm(x.disc))); return d => f.has(nm(d)); }
const AS_TP = ['Teoria', 'Exercícios', 'Atividade da Geekie', 'Revisão', 'Correção de erros', 'Redação', 'Leitura', 'Simulado'];
function asCrono(w) {
  const L = asLista(); if (!asState.al || !AS.by[asState.al]) asState.al = L[0].id;
  const a = AS.by[asState.al];
  asEspera(w, a.id, D => {
    const ult = D.cronos[0], sem = asState.sem = asState.sem || (ult && ult.semana >= asSemana() ? ult.semana : asSemana()), C = D.cronos.find(c => c.semana === sem), pend = D.cronos.find(c => c.semana < sem && !c.validado);
    const FX = asFixos(a, D, sem); if (!asState.B) asState.B = C ? JSON.parse(JSON.stringify(C.blocos)) : [];
    const B = asState.B, AT_ = asAssuntos(a, sem), fr = asFracas(D), g = asGeekie(D, sem);
    const sel = `<div class="cg-tools"><select id="asSel" aria-label="Aluno">${L.map(x => `<option value="${x.id}"${x.id === a.id ? ' selected' : ''}>${esc(x.n)} · ${rdCurta(x.s)}</option>`).join('')}</select><button class="cg-btn" data-ds="-7" aria-label="Semana anterior">‹</button><b>Semana de ${rdBr(sem)} a ${rdBr(rdAdd(sem, 6))}</b><button class="cg-btn" data-ds="7" aria-label="Próxima semana">›</button>${C ? `<span class="badge ${C.validado ? 'ok' : 'neutral'}">${C.validado ? 'Validado' : 'Salvo'}</span>` : '<span class="badge warn">Ainda não criado</span>'}</div>`;
    if (pend) return asValidar(w, sel, a, D, pend, sem);
    /* eixo do tempo: a manhã usa escala menor que a tarde, igual em todos os dias */
    const Yt = m => { m = Math.max(480, Math.min(1320, m)); return m < 840 ? (m - 480) : 360 + (m - 840) * 1.36; }, pos = (i, f) => `top:${Yt(asMin(i)) + 3}px;height:${Math.max(10, Yt(f) - Yt(asMin(i)) - 6)}px`;
    const tot = B.length, porD = {}, semAs = B.filter(b => !b.as).length; B.forEach(b => { porD[b.disc] = (porD[b.disc] || 0) + 1; });
    const parada = (i, f, t) => `<div class="as-pa" style="top:${Yt(i)}px;height:${Yt(f) - Yt(i)}px"><span>${t}</span></div>`;
    const cel = z => { const hora = z.h || `${asHh(z.i)} às ${asHh(z.f)}`;
      if (z.tp === 'int') return parada(asMin(z.i), asMin(z.f), `intervalo de ${asMin(z.f) - asMin(z.i)} min`);
      if (z.tp === 'almoco') return parada(asMin(z.i), asMin(z.f), `almoço, ${hora}`);
      if (z.tp === 'lab' || z.tp === 'ass') { const t = z.tp === 'lab' ? z.curto : asHh(z.i) + ' Assessoria'; return `<div class="as-x x-cap ${z.tp === 'lab' ? 'x-lab' : 'x-ass'}" style="${pos(z.i, asMin(z.f))}" title="${esc(t)}"><b>${esc(z.tp === 'lab' && !D.lab ? 'Laboratório, 10 min' : z.tp === 'lab' ? t.split(' ').slice(0, 4).join(' ') : t)}</b></div>`; }
      return `<div class="as-x x-${z.tp}" style="${pos(z.i, asMin(z.f))}" title="${esc([z.t, z.p, z.s, hora].filter(Boolean).join(', '))}"><small>${hora}</small><b>${esc(z.t)}</b>${z.p ? `<span>${esc(z.p)}</span>` : ''}${z.s ? `<em>${esc(z.s)}</em>` : z.vazio ? '<em class="vz">conteúdo a preencher</em>' : ''}</div>`; };
    const anel = (v, cor, t, x) => `<div class="as-an"><i style="background:conic-gradient(${cor} ${v == null ? 0 : Math.round(v * 100)}%,var(--line) 0)"><b>${v == null ? '–' : Math.round(v * 100) + '%'}</b></i><span><b>${t}</b>${x}</span></div>`;
    const dia = (d, k) => { const BD = B.filter(b => b.d === k);
      return `<div class="as-dia${d.semAula ? ' semaula' : ''}${k > 4 ? ' fs' : ''}"><header><span>${AS_DN[k].toLowerCase()} <b>${+d.data.slice(8)}</b></span>${d.semAula ? `<small title="${esc(d.banner)}">Sem aula${d.banner ? ': ' + esc(d.banner) : ''}</small>` : d.banner ? `<small title="${esc(d.banner)}">${esc(d.banner)}</small>` : ''}</header><div class="as-col">${d.itens.map(cel).join('')}${BD.map((b, n) => { const px = BD[n + 1], v = px ? asMin(px.i) - asMin(b.i) - 45 : 99; return `<button class="as-x x-est${asChoque(d, b) ? ' x-ch' : ''}${asMin(b.i) < 840 ? ' x-cur' : ''}" data-b="${B.indexOf(b)}" style="${pos(b.i, asMin(b.i) + 45)}"><b><i>${asHh(b.i)}</i> ${esc(asDn(b.disc))}</b><span>${esc([b.tp, b.as].filter(Boolean).join(': '))}</span></button>${v <= 10 ? `<div class="as-pa mini" style="top:${Yt(asMin(b.i) + 45) - 3}px;height:${Yt(asMin(px.i)) - Yt(asMin(b.i) + 45) + 6}px"><span>pausa de ${v} min</span></div>` : ''}`; }).join('')}${asLivres(d, BD).map(h => `<button class="as-x x-liv" data-n="${k}|${h}" style="${pos(h, asMin(h) + 45)}" aria-label="Incluir estudo ${AS_DN[k].toLowerCase()} às ${asHh(h)}">${asHh(h)} <b>+</b></button>`).join('')}</div></div>`; };
    w.innerHTML = sel + `<div class="as-cab"><div class="as-qm"><b>${esc(a.n)}</b><span>${a.s} ${a.u}${AS.eu.gestor && a.ass ? ', com ' + esc(asNomeAss(a.ass)) : ''}</span></div>${anel(g && g.eng, '#51a8b1', 'Engajamento', g ? `${g.fez} de ${g.atr} atividades` : 'sem dados da semana')}${anel(g && g.ac, '#a53692', 'Desempenho geral', g && g.ac != null ? 'acerto nas questões' : 'sem dados da semana')}<div class="as-hs"><b>${rdF(tot * 45 / 60)} h</b><span>de estudo em ${tot} bloco(s)${semAs ? `, <strong>${semAs} sem assunto</strong>` : ''}</span></div></div>
      <p class="as-dic">${tot ? Object.entries(porD).sort((x, y) => y[1] - x[1]).map(([d, n]) => esc(asDn(d)) + ' ' + n).join(', ') + '.' : 'Toque em um horário livre para incluir um estudo de 45 minutos.'} <b>Precisa de reforço:</b> ${Object.keys(AT_).filter(fr).map(d => esc(asDn(d))).join(', ') || 'nenhuma disciplina em alerta'}.</p>
      <div class="cg-tools">${ult && ult.semana < sem && !tot ? `<button class="cg-btn" id="asCop">Copiar os blocos da semana de ${rdBr(ult.semana)}</button>` : ''}<button class="cg-btn" id="asSalvar"${asState.sujo || (!C && tot) ? '' : ' disabled'}>Salvar</button><button class="cg-btn rd-pri" id="asPdf"${tot ? '' : ' disabled'}>Salvar e gerar PDF</button>${C && C.drive_status !== 'nao_enviado' ? `<span class="badge ${{salvo: 'ok', pendente: 'warn', erro: 'bad'}[C.drive_status]}">${{salvo: 'No Drive', pendente: 'Drive pendente', erro: 'Drive com erro'}[C.drive_status]}</span>` : ''}${asState.sujo ? '<span class="badge warn">mudanças não salvas</span>' : ''}</div>
      <div class="as-sc"><div class="as-cal"><div class="as-hr">${Array.from({length: 15}, (_, i) => `<span style="top:${Yt(480 + i * 60)}px">${8 + i}h</span>`).join('')}</div>${FX.map(dia).join('')}</div></div>
      ${B.some(b => asChoque(FX[b.d], b)) ? '<div class="notice"><b>Há bloco em choque</b> com um horário fixo (contorno vermelho). Abra e mude de lugar.</div>' : ''}
      ${a.u === 'Bessa' && !D.lab && FX.some(d => d.itens.some(z => z.tp === 'lab')) ? '<p class="cg-nota">O laboratório dura 10 minutos. O horário exato aparece quando a turma for dividida nos grupos do rodízio, no app Laboratório de Redação.</p>' : ''}
      <h3 class="cg-h3">Assuntos da semana, do plano de aulas</h3><div class="as-ass">${Object.entries(AT_).sort((x, y) => (fr(y[0]) ? 1 : 0) - (fr(x[0]) ? 1 : 0) || x[0].localeCompare(y[0], 'pt')).map(([d, l]) => `<div><b>${esc(asDn(d))}</b>${fr(d) ? ' <span class="badge bad">reforço</span>' : ''}<br>${l.length ? l.map(z => `<span>${rdBr(z.d)}: ${esc(z.t) || '<i class="muted">conteúdo ainda não preenchido pelo professor</i>'}</span>`).join('<br>') : '<span>texto e reescrita da semana</span>'}</div>`).join('')}</div>`;
    const troca = f => { if (!asLargar()) return render(); f(); asState.val = null; render(); };
    w.querySelector('#asSel').onchange = e => { const v = e.target.value; troca(() => { asState.al = v; asState.sem = null; }); };
    w.querySelectorAll('[data-ds]').forEach(b => b.onclick = () => troca(() => { asState.sem = rdAdd(sem, +b.dataset.ds); }));
    const cop = w.querySelector('#asCop'); if (cop) cop.onclick = () => { asState.B = ult.blocos.map(b => ({...b, as: ''})).filter(b => !asChoque(FX[b.d], b)); asState.sujo = true; asMsg(`${asState.B.length} de ${ult.blocos.length} blocos copiados. Atualize os assuntos.`); render(); };
    w.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { const [k, h] = b.dataset.n.split('|'); asBloco(a, D, sem, {d: +k, i: h, disc: '', tp: 'Teoria', as: ''}, -1, AT_, fr, FX); });
    w.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { const i = +b.dataset.b; asBloco(a, D, sem, {...B[i]}, i, AT_, fr, FX); });
    w.querySelector('#asSalvar').onclick = () => asSalvar(a, D, sem).then(() => { asMsg('Cronograma salvo ✓'); render(); }).catch(e => asMsg('', e.message));
    w.querySelector('#asPdf').onclick = async e => { const b = e.currentTarget; b.disabled = true; b.textContent = 'Gerando…'; try { await asExportar(a, D, sem, FX); } catch (x) { asMsg('', x.message); } render(); };
  });
}
function asBloco(a, D, sem, b, idx, AT_, fr, FX) {
  const bg = el('div', {class: 'modal-bg'}), ds = Object.keys(AT_).sort((x, y) => (fr(y) ? 1 : 0) - (fr(x) ? 1 : 0) || x.localeCompare(y, 'pt')); if (b.disc && !ds.includes(b.disc)) ds.push(b.disc);
  const desenha = () => {
    const liv = [...new Set(asLivres(FX[b.d], asState.B.filter((x, i) => x.d === b.d && i !== idx)).concat(idx >= 0 || true ? [b.i] : []))].sort(), sug = (AT_[b.disc] || []).filter(x => x.t);
    bg.innerHTML = `<div class="modal as-md" style="width:min(520px,94vw)" role="dialog" aria-label="Bloco de estudo"><h3>${idx < 0 ? 'Novo estudo' : 'Editar estudo'}: ${AS_DN[b.d].toLowerCase()}, ${rdBr(FX[b.d].data)}${FX[b.d].semAula ? ', em casa' : ''}</h3><div class="at-form"><label>Dia<select id="mD">${AS_DN.map((n, i) => `<option value="${i}"${i === b.d ? ' selected' : ''}>${n}</option>`).join('')}</select></label><label>Início<select id="mI">${liv.map(h => `<option value="${h}"${h === b.i ? ' selected' : ''}>${asHh(h)} às ${asHh(asH(asMin(h) + 45))}</option>`).join('')}</select></label><label class="g2">Disciplina<select id="mS"><option value="">Escolha</option>${ds.map(d => `<option value="${esc(d)}"${d === b.disc ? ' selected' : ''}>${esc(asDn(d))}${fr(d) ? ' (reforço)' : ''}</option>`).join('')}</select></label></div>
      <h4>Tipo de estudo</h4><div class="as-tp">${AS_TP.map(t => `<button class="cg-btn${t === b.tp ? ' on' : ''}" data-tp="${t}">${t}</button>`).join('')}</div>
      <h4>Assunto</h4>${sug.length ? `<div class="as-tp">${sug.map(x => `<button class="cg-btn" data-su="${esc(x.t)}">${rdBr(x.d)}: ${esc(x.t)}</button>`).join('')}</div>` : b.disc && b.disc !== 'Redação' ? '<p class="cg-nota">O professor ainda não preencheu o conteúdo desta semana. Escreva o assunto.</p>' : ''}<input type="text" id="mA" maxlength="120" placeholder="Assunto do bloco" value="${esc(b.as || '')}">
      <div class="at-bt"><button class="cg-btn rd-pri" id="mOk">${idx < 0 ? 'Incluir' : 'Guardar'}</button>${idx >= 0 ? '<button class="cg-btn" id="mRm">Remover</button>' : ''}<button class="cg-btn" id="mX">Fechar</button></div><p class="cg-nota" id="mE"></p></div>`;
    const q = s => bg.querySelector(s);
    q('#mD').onchange = e => { b.d = +e.target.value; const l = asLivres(FX[b.d], asState.B.filter((x, i) => x.d === b.d && i !== idx)); b.i = l.includes(b.i) ? b.i : l[0] || b.i; desenha(); };
    q('#mI').onchange = e => { b.i = e.target.value; }; q('#mA').oninput = e => { b.as = e.target.value; };
    q('#mS').onchange = e => { b.disc = e.target.value; const s = (AT_[b.disc] || []).filter(x => x.t); b.as = s.length ? s[s.length - 1].t.slice(0, 120) : ''; if (b.disc === 'Redação') b.tp = 'Redação'; desenha(); };
    bg.querySelectorAll('[data-tp]').forEach(x => x.onclick = () => { b.tp = x.dataset.tp; desenha(); }); bg.querySelectorAll('[data-su]').forEach(x => x.onclick = () => { b.as = x.dataset.su.slice(0, 120); desenha(); });
    q('#mX').onclick = () => bg.remove(); const rm = q('#mRm'); if (rm) rm.onclick = () => { asState.B.splice(idx, 1); asState.sujo = true; bg.remove(); render(); };
    q('#mOk').onclick = () => { if (!b.disc) { q('#mE').textContent = 'Escolha a disciplina.'; return; } if (asChoque(FX[b.d], b) || asState.B.some((x, i) => i !== idx && x.d === b.d && Math.abs(asMin(x.i) - asMin(b.i)) < 50)) { q('#mE').textContent = 'Esse horário já está ocupado. Escolha outro início.'; return; } const y = scrollY, sc = document.querySelector('.as-sc'), sx = sc ? sc.scrollLeft : 0; if (idx < 0) asState.B.push(b); else asState.B[idx] = b; asState.B.sort((x, z) => x.d - z.d || x.i.localeCompare(z.i)); asState.sujo = true; bg.remove(); render(); scrollTo(0, y); const s2 = document.querySelector('.as-sc'); if (s2) s2.scrollLeft = sx; };
  };
  desenha(); bg.onclick = e => { if (e.target === bg) bg.remove(); }; bg.onkeydown = e => { if (e.key === 'Escape') bg.remove(); }; document.body.appendChild(bg); bg.querySelector('#mS').focus();
}
const asFrase = (id, sem) => { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h + Math.round((new Date(sem) - new Date('2027-01-04')) / 6048e5) + 400) % AS_J.frases.length; };
async function asSalvar(a, D, sem) {
  const r = await rpc('as_acao', {p: {acao: 'crono_salvar', aluno: a.id, semana: sem, blocos: asState.B, frase: asFrase(a.id, sem), geekie: asGeekie(D, sem)}});
  D.cronos = [r].concat(D.cronos.filter(c => c.semana !== sem)).sort((x, y) => y.semana.localeCompare(x.semana)); asState.sujo = false; asState.B = null; asSinc(a.id, D); return r;
}
function asSinc(id, D) { const c = D.cronos[0]; AS.cronos = AS.cronos.filter(x => x.a !== id).concat(c ? [{id: c.id, a: id, sem: c.semana, val: c.validado, exp: c.exportado_em, drv: c.drive_status, url: c.drive_url}] : []); }
async function asExportar(a, D, sem, FX) {
  let C = D.cronos.find(c => c.semana === sem); if (asState.sujo || !C) C = await asSalvar(a, D, sem);
  const doc = await cronogramaPdf({nome: a.n, turma: `${a.s}, Habilis ${a.u}`, assessor: C.assessor_nome, semana: sem, frase: AS_J.frases[C.frase % AS_J.frases.length], geekie: C.geekie, criadoPor: AS.eu.nome, criadoEm: new Date(), dias: FX.map((d, k) => ({...d, aviso: d.banner, blocos: C.blocos.filter(b => b.d === k).map(b => ({...b, disc: asDn(b.disc), f: asH(asMin(b.i) + 45)}))}))});
  const arq = `${a.n} - Semana de ${sem}.pdf`; doc.save(arq);
  const r = await rpc('as_acao', {p: {acao: 'crono_exportado', aluno: a.id, semana: sem}}); Object.assign(C, r); asState.B = null; asSinc(a.id, D);
  asMsg('PDF gerado. Enviando ao Drive…');
  try { const v = await asEnviarDrive(C.id, doc); C.drive_status = 'salvo'; C.drive_url = v.url; asMsg('PDF gerado e guardado no Drive ✓'); } catch (e) { C.drive_status = e.pendente ? 'pendente' : 'erro'; asMsg('PDF gerado ✓ ' + (e.pendente ? 'A cópia no Drive ficou pendente.' : ''), e.pendente ? '' : 'PDF gerado, mas a cópia no Drive falhou: ' + e.message); }
  asSinc(a.id, D);
}
async function asEnviarDrive(id, doc) {
  const r = await fetch(SB_URL + '/functions/v1/cronograma-drive', {method: 'POST', headers: authHeaders(SESSION && SESSION.access_token), body: JSON.stringify({id, pdf: doc.output('datauristring').split(',')[1]})}), j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) { const e = new Error(j.erro || 'sem resposta do Drive'); e.pendente = !!j.pendente; throw e; } return j;
}
/* validação da semana anterior: obrigatória antes de montar a próxima */
function asValidar(w, sel, a, D, C, sem) {
  if (!asState.val || asState.val.id !== C.id) asState.val = {id: C.id, b: C.blocos.map(() => null), obs: ''};
  const V = asState.val, R = [['2', 'Fez', 'ok'], ['1', 'Em parte', 'meio'], ['0', 'Não fez', 'nao']], ok = V.b.filter(x => x != null).length, pct = ok ? Math.round(V.b.reduce((s, x) => s + (x || 0), 0) / (ok * 2) * 100) : null;
  w.innerHTML = sel + `<div class="panel"><h3 style="margin-top:0">Antes de montar a nova semana, valide a de ${rdBr(C.semana)}</h3><p class="cg-nota">Pergunte bloco a bloco o que saiu do papel. O resultado mostra o que manter e o que mudar de lugar.</p>
    ${C.blocos.length ? `<div class="as-val">${C.blocos.map((b, i) => `<div><span><b>${esc(asDn(b.disc))}</b>${AS_DN[b.d]}, ${asHh(b.i)}${b.as ? ' · ' + esc(b.as) : ''}</span><div class="cg-seg">${R.map(([v, n]) => `<button data-i="${i}" data-r="${v}" class="${String(V.b[i]) === v ? 'on' : ''}">${n}</button>`).join('')}</div></div>`).join('')}</div>` : '<p>O cronograma estava sem blocos.</p>'}
    <label class="as-ob">O que atrapalhou ou ajudou<textarea id="vO" rows="2" maxlength="500">${esc(V.obs)}</textarea></label><div class="at-bt"><button class="cg-btn rd-pri" id="vS"${ok === C.blocos.length ? '' : ' disabled'}>Validar e montar a semana de ${rdBr(sem)}</button><span class="muted">${ok} de ${C.blocos.length} blocos${pct == null ? '' : `, ${pct}% cumprido`}</span></div></div>`;
  w.querySelector('#asSel').onchange = e => { asState.al = e.target.value; asState.sem = null; asState.B = null; asState.val = null; render(); };
  w.querySelectorAll('[data-ds]').forEach(b => b.onclick = () => { asState.sem = rdAdd(sem, +b.dataset.ds); asState.B = null; render(); });
  w.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { V.obs = w.querySelector('#vO').value; V.b[+b.dataset.i] = +b.dataset.r; const y = scrollY; render(); scrollTo(0, y); }); w.querySelector('#vO').oninput = e => { V.obs = e.target.value; };
  w.querySelector('#vS').onclick = async () => { try { const r = await rpc('as_acao', {p: {acao: 'crono_validar', aluno: a.id, semana: C.semana, validacao: {b: V.b, obs: V.obs, pct}}}); Object.assign(C, r); asState.val = null; asState.B = null; asSinc(a.id, D); asMsg('Semana validada ✓'); render(); } catch (e) { asMsg('', e.message); } };
}

/* ---------- VISÃO GERAL ---------- */
function asGeral(w) {
  const L = asLista().filter(a => a.ctx && a.res), K = L.map(a => asComp(a)), md = f => { const v = f.filter(x => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
  if (!L.length) { w.innerHTML = '<p class="ac-nada">Ainda não há dados desses alunos na Active nem na Geekie.</p>'; return; }
  const meus = {}, comp = ['Turma dos alunos', 'Mesma série na outra unidade', 'Unidade', 'Escola (Bessa + Sul)'].map(n => [n, {}]); AS_MET.forEach(([k]) => { meus[k] = md(L.map(a => a.res[k])); comp.forEach((c, i) => { c[1][k] = md(K.map(z => z[i][1][k])); }); });
  const ord = asState.ord || 'media', dl = (v, r, k) => { if (v == null || r == null) return '<td class="n">—</td>'; const d = v - r, t = k === 'media' ? rdF(Math.abs(d)) : Math.round(Math.abs(d) * 100) + ' p.p.', z = k === 'media' ? .05 : .005; return `<td class="n">${k === 'media' ? rdF(v) : asPct(v)}<br><small class="${d < -z ? 'bad' : 'muted'}">${Math.abs(d) <= z ? 'igual à turma' : (d > 0 ? '▲ ' : '▼ ') + t}</small></td>`; };
  w.innerHTML = `<h3 class="cg-h3">${AS.eu.gestor && !asState.ass ? 'Todos os alunos' : 'Os meus alunos'} em comparação <small class="muted">${L.length} com dados</small></h3>${asQuadro(AS.eu.gestor ? 'Alunos selecionados' : 'Meus alunos', meus, comp)}
    <p class="cg-nota">Cada barra é a média do grupo. Os dados são do último ano letivo de cada aluno na Active (${[...new Set(L.map(a => a.ctx.ano))].join(', ')}), extraídos em ${rdBr(AS.extraido)}.</p>
    <h3 class="cg-h3">Aluno por aluno, contra a própria turma</h3><div class="cg-tools">${rdSeg('asOrd', AS_MET.map(([k, t]) => [k, t.split(' ')[0]]), ord)}<span class="muted">ordena do menor para o maior</span></div><div class="cg-scroll"><table class="cg-tab"><thead><tr><th>Aluno</th>${AS_MET.map(m => `<th class="n">${m[1]}</th>`).join('')}<th class="n">Disciplinas abaixo de 7</th></tr></thead><tbody>${L.map((a, i) => [a, K[i][0][1]]).sort((x, y) => (x[0].res[ord] == null ? 99 : x[0].res[ord]) - (y[0].res[ord] == null ? 99 : y[0].res[ord])).map(([a, t]) => `<tr><td class="b"><a href="#" data-ab="${a.id}">${esc(a.n)}</a><br><small class="muted">${a.s} · ${a.u}</small></td>${AS_MET.map(([k]) => dl(a.res[k], t[k], k)).join('')}<td class="n${a.res.baixas ? ' bad' : ''}">${a.res.baixas}</td></tr>`).join('')}</tbody></table></div>`;
  rdOn(w, 'asOrd', v => { asState.ord = v; render(); }); w.querySelectorAll('[data-ab]').forEach(b => b.onclick = e => { e.preventDefault(); asState.al = b.dataset.ab; asState.aba = 'mapa'; asState.sub = 'comp'; render(); scrollTo(0, 0); });
}

/* ---------- EQUIPE E CARTEIRAS (Arthur e Emilly) ---------- */
function asEquipe(w) {
  const S = ['Todas'].concat(RD_SER), L = AS.alunos.filter(a => asState.serie === 'Todas' || a.s === asState.serie).filter(a => !asState.uniE || a.u === asState.uniE), sem = AS.alunos.filter(a => a.u === 'Bessa' && !a.ass).length, cnt = (q, s) => AS.alunos.filter(a => a.ass === q.id && (!s || a.s === s)).length;
  w.innerHTML = `<h3 class="cg-h3">Equipe</h3><div class="cg-scroll"><table class="cg-tab"><thead><tr><th>Código</th><th>Nome</th><th>Unidade</th><th>Séries (alunos / vagas)</th><th>Acesso ao Painel</th></tr></thead><tbody>${AS.equipe.map(q => { const V = asVagas(q); return `<tr><td class="b">${q.cod}</td><td><input type="text" data-nm="${q.id}" maxlength="60" value="${esc(q.nome)}" class="as-in"></td><td>${q.u}</td><td>${q.series.map(s => `${s}: <b>${cnt(q, s)}</b> / ${V.filter(v => v.s === s).length}`).join('<br>')}</td><td>${q.login ? `<b>${esc(q.login)}</b>${AS.eu.admin ? ` <button class="cg-btn" data-ac="${q.id}">Nova senha</button> <button class="cg-btn" data-off="${q.id}">Desativar</button>` : ''}` : AS.eu.admin ? `<button class="cg-btn" data-ac="${q.id}">Criar acesso</button>` : '<span class="muted">Arthur cria</span>'}</td></tr>`; }).join('')}</tbody></table></div>
    ${asState.senha ? `<div class="notice"><b>Acesso de ${esc(asState.senha.nome)}</b>: usuário <code>${esc(asState.senha.login)}</code>, senha provisória <code>${esc(asState.senha.senha)}</code>. Anote e envie agora: ela não aparece de novo. No primeiro acesso, a pessoa cria a própria senha.</div>` : ''}
    <h3 class="cg-h3">Carteiras</h3><div class="cg-tools">${rdSeg('asSr', S.map(x => [x, x === 'Todas' ? x : rdCurta(x)]), asState.serie)}${rdSeg('asUn', [['', 'Bessa e Sul'], ['Bessa', 'Bessa'], ['Sul', 'Sul']], asState.uniE || '')}${sem ? `<button class="cg-btn rd-pri" id="asAuto">Preencher ${sem} sem assessor no Bessa</button>` : ''}</div>
    <p class="cg-nota">O botão completa as vagas da escala em ordem alfabética e já dá o horário. Depois, troque quem precisar. No Sul, inclua só os alunos do integral.</p>
    <div class="cg-scroll"><table class="cg-tab"><thead><tr><th>Aluno</th><th>Turma</th><th>Assessor</th><th>Geekie</th></tr></thead><tbody>${L.map(a => `<tr><td class="b">${esc(a.n)}</td><td>${a.s} · ${a.u}</td><td><select data-ca="${a.id}"><option value="">Sem assessor</option>${AS.equipe.filter(q => q.u === a.u).map(q => `<option value="${q.id}"${q.id === a.ass ? ' selected' : ''}>${q.cod} · ${esc(q.nome)}</option>`).join('')}</select></td><td>${a.gk ? '<span class="badge ok">ligado</span>' : `<select data-gk="${a.id}"><option value="">não encontrado</option>${(AS.gk_livres || []).filter(g => normName(g.n)[0] === normName(a.n)[0]).map(g => `<option value="${g.gid}">${esc(toTitle(g.n))} (${rdCurta(g.s)} ${g.u})</option>`).join('')}</select>`}</td></tr>`).join('')}</tbody></table></div>`;
  if (AS.eu.admin) { const b = el('button', {class: 'cg-btn', style: 'margin-top:18px;opacity:.55;font-size:.75rem'}, 'Configuração do Drive'); b.onclick = () => { asState.aba = 'drive'; render(); }; w.appendChild(b); }
  const ac = async (p, m) => { asMsg('Salvando…'); try { const r = await rpc('as_acao', {p}); await asCarregar(true); asMsg(m || 'Salvo ✓'); render(); return r; } catch (e) { asMsg('', e.message); } };
  rdOn(w, 'asSr', v => { asState.serie = v; render(); }); rdOn(w, 'asUn', v => { asState.uniE = v; render(); });
  w.querySelectorAll('[data-nm]').forEach(i => i.onchange = () => { const q = AS.equipe.find(x => x.id === +i.dataset.nm); if (i.value.trim()) ac({acao: 'equipe_salvar', id: q.id, nome: i.value, series: q.series, turnos: q.turnos}); });
  w.querySelectorAll('[data-ca]').forEach(s => s.onchange = () => ac({acao: 'carteira', itens: [{a: s.dataset.ca, ass: s.value ? +s.value : null, dia: null, hora: null}]}));
  w.querySelectorAll('[data-gk]').forEach(s => s.onchange = () => s.value && ac({acao: 'geekie_vincular', aluno: s.dataset.gk, gid: s.value}));
  const au = w.querySelector('#asAuto'); if (au) au.onclick = () => { const I = []; RD_SER.forEach(s => { const Q = AS.alunos.filter(a => a.u === 'Bessa' && a.s === s && !a.ass); AS.equipe.filter(q => q.u === 'Bessa').forEach(q => { const us = AS.alunos.filter(a => a.ass === q.id); asVagas(q).filter(v => v.s === s && !us.some(a => a.dia === v.dia && a.hora === v.hora)).slice(0, Math.max(0, asVagas(q).filter(v => v.s === s).length - cnt(q, s))).forEach(v => { const a = Q.shift(); if (a) I.push({a: a.id, ass: q.id, dia: v.dia, hora: v.hora}); }); }); }); if (I.length) ac({acao: 'carteira', itens: I}, `${I.length} alunos distribuídos ✓`); else asMsg('', 'A escala não tem mais vagas nessas séries.'); };
  w.querySelectorAll('[data-ac]').forEach(b => b.onclick = async () => { const q = AS.equipe.find(x => x.id === +b.dataset.ac), l = q.login || prompt('Usuário de ' + q.nome + ' (letras minúsculas, sem espaço):', normName(q.nome).split(' ')[0]); if (!l || (q.login && !confirm('Gerar uma senha nova para ' + q.nome + '?'))) return; try { const r = await rpc('as_acesso', {p_equipe: q.id, p_login: l}); await asCarregar(true); asState.senha = {...r, nome: q.nome}; asMsg('Acesso pronto ✓'); render(); } catch (e) { asMsg('', e.message); } });
  w.querySelectorAll('[data-off]').forEach(b => b.onclick = async () => { const q = AS.equipe.find(x => x.id === +b.dataset.off); if (!confirm('Desativar o acesso de ' + q.nome + '?')) return; try { await rpc('as_acesso', {p_equipe: q.id, p_login: q.login, p_ativo: false}); asMsg('Acesso desativado ✓'); } catch (e) { asMsg('', e.message); } });
}

/* ---------- GOOGLE DRIVE (Arthur) ---------- */
const asScript = t => `// Guarda no Drive os cronogramas da Assessoria e os atestados, em pastas por turma e por aluno
const CODIGO = '${t}';
const NOMES = {cronograma: 'Cronogramas de Estudo 2027 - Assessoria Habilis', atestado: 'Atestados 2027 - Habilis (restrito)'};
// cria as duas pastas na primeira vez e guarda qual é cada uma
function pasta(tipo) {
  const mem = PropertiesService.getScriptProperties(), id = mem.getProperty(tipo);
  if (id) try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {}
  const nova = DriveApp.createFolder(NOMES[tipo]);
  mem.setProperty(tipo, nova.getId());
  return nova;
}
// só mexe em arquivo que está dentro da pasta de atestados
function atestado(id) {
  const f = DriveApp.getFileById(id), raiz = pasta('atestado').getId();
  let d = f, dentro = false;
  for (let n = 0; n < 4 && !dentro; n++) { const q = d.getParents(); if (!q.hasNext()) break; d = q.next(); dentro = d.getId() === raiz; }
  return dentro && !f.isTrashed() ? f : null;
}
function doPost(e) {
  const p = JSON.parse(e.postData.contents), r = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
  if (p.codigo !== CODIGO) return r({ok: false, erro: 'código inválido'});
  const at = p.tipo === 'atestado';
  if (at && p.ler) {
    const f = atestado(p.ler);
    return r(f ? {ok: true, pdf: Utilities.base64Encode(f.getBlob().getBytes())} : {ok: false, erro: 'o arquivo não está mais na pasta de atestados'});
  }
  const trava = LockService.getScriptLock(); trava.waitLock(25000);
  try {
    if (p.teste) {
      const c = pasta('cronograma'), a = pasta('atestado'), dono = c.getOwner();
      return r({ok: true, conta: dono ? dono.getEmail() : '', cronogramas: c.getUrl(), atestados: a.getUrl()});
    }
    const sub = (f, n) => { const i = f.getFoldersByName(n); return i.hasNext() ? i.next() : f.createFolder(n); };
    const a = sub(sub(pasta(at ? 'atestado' : 'cronograma'), p.turma), p.aluno);
    if (!at) { const velho = a.getFilesByName(p.arquivo); while (velho.hasNext()) velho.next().setTrashed(true); }
    const f = a.createFile(Utilities.newBlob(Utilities.base64Decode(p.pdf), 'application/pdf', p.arquivo));
    if (at && p.antigo) { const v = atestado(p.antigo); if (v) v.setTrashed(true); }
    return r({ok: true, id: f.getId(), url: f.getUrl()});
  } finally { trava.releaseLock(); }
}`;
function asDrive(w) {
  if (!asState.drive) { w.innerHTML = '<div class="notice">Carregando…</div>'; rpc('as_drive_config', {p_url: ''}).then(r => { asState.drive = r; render(); }).catch(e => { w.innerHTML = `<div class="notice">${esc(e.message)}</div>`; }); return; }
  const d = asState.drive, I = d.info || {}, pd = AS.cronos.filter(c => ['pendente', 'erro'].includes(c.drv)), p = (n, t, x) => `<div class="as-passo" style="--c:#a53692"><b>${n}</b><div><strong>${t}</strong><span>${x}</span></div></div>`;
  const pasta = (u, n) => /^https:\/\/drive\.google\.com\//.test(u || '') ? `<a class="cg-btn" href="${esc(u)}" target="_blank" rel="noopener">${n}</a>` : '';
  w.innerHTML = `<div class="cg-cards"><div class="cg-card"><span>Drive</span><b>${d.ligado ? (I.conta ? 'Ligado' : 'Falta testar') : 'Desligado'}</b><small>${d.ligado ? (I.conta ? esc(I.conta) : 'toque em Testar') : 'faça os 5 passos uma única vez, no computador'}</small></div><div class="cg-card"><span>Cópias pendentes</span><b>${pd.length}</b><small>última semana de cada aluno</small></div></div>
    ${I.conta && I.conta !== DV_CONTA ? `<div class="notice">A ligação está na conta <b>${esc(I.conta)}</b>, e não em <b>${DV_CONTA}</b>. Refaça os passos com a conta certa.</div>` : ''}
    <div class="at-bt">${pasta(I.cronogramas, 'Abrir a pasta dos cronogramas')}${pasta(I.atestados, 'Abrir a pasta dos atestados')}${d.ligado ? '<button class="cg-btn" id="dvT">Testar</button>' : ''}${d.ligado && pd.length ? '<button class="cg-btn rd-pri" id="dvP">Enviar pendentes</button>' : ''}</div>
    <h3 class="cg-h3">${d.ligado ? 'Refazer a ligação' : 'Ligar o Drive'}</h3><p class="cg-nota" style="margin:0 0 12px">A mesma ligação serve para os cronogramas da Assessoria e para os atestados em PDF, das duas unidades. As duas pastas são criadas sozinhas e só você tem acesso a elas: a coordenação e a supervisão abrem os atestados pelo Painel.</p><div class="as-passos">${p(1, 'Abra o Google Apps Script', `<a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">script.google.com</a>, com a conta ${DV_CONTA}. Confira a foto no canto direito: se for outra conta, troque antes de continuar.`)}${p(2, 'Cole o código', 'Apague o que estiver lá e cole o código abaixo. <button class="cg-btn" id="dvC">Copiar código</button>')}${p(3, 'Implante', 'Botão Implantar, Nova implantação, tipo App da Web. Executar como: Eu. Quem tem acesso: Qualquer pessoa. O código secreto barra quem não for o Painel. Se “Qualquer pessoa” não aparecer, o administrador do Google da escola precisa liberar essa opção.')}${p(4, 'Autorize', 'O Google pede acesso ao seu Drive para o seu próprio código. Se aparecer um aviso, toque em Avançado, Acessar, Permitir.')}${p(5, 'Cole o endereço aqui', '<input type="url" id="dvU" class="as-in" placeholder="Termina em /exec"> <button class="cg-btn rd-pri" id="dvS">Ligar</button>')}</div><pre class="as-pre">${esc(asScript('••••••'))}</pre>`;
  const q = s => w.querySelector(s), on = (s, f) => { const e = q(s); if (e) e.onclick = f; };
  on('#dvC', async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText(asScript(d.token)); b.textContent = 'Copiado ✓'; } catch (_) { prompt('Copie o código:', asScript(d.token)); } });
  const testar = async () => { asMsg('Testando…'); try { const r = await fetch(SB_URL + '/functions/v1/cronograma-drive', {method: 'POST', headers: authHeaders(SESSION && SESSION.access_token), body: JSON.stringify({teste: true})}), j = await r.json(); if (!j.ok) throw new Error(j.erro || 'sem resposta'); asState.drive = {...asState.drive, info: j}; asMsg(j.conta === DV_CONTA ? 'Drive ligado e pastas prontas ✓' : 'O Drive respondeu, mas em outra conta.'); render(); } catch (e) { asMsg('', 'O teste falhou: ' + e.message); } };
  on('#dvT', testar); on('#dvS', async () => { try { asState.drive = await rpc('as_drive_config', {p_url: q('#dvU').value.trim()}); render(); if (asState.drive.ligado) testar(); } catch (e) { asMsg('', e.message); } });
  on('#dvP', async () => { let n = 0; for (const c of pd) { const a = AS.by[c.a]; asMsg(`Enviando ${++n} de ${pd.length}…`); try { const D = await asAluno(a.id, true), C = D.cronos.find(x => x.id === c.id), FX = asFixos(a, D, C.semana); const doc = await cronogramaPdf({nome: a.n, turma: `${a.s}, Habilis ${a.u}`, assessor: C.assessor_nome, semana: C.semana, frase: AS_J.frases[C.frase % AS_J.frases.length], geekie: C.geekie, criadoPor: C.assessor_nome, criadoEm: new Date(C.atualizado_em), dias: FX.map((d2, k) => ({...d2, aviso: d2.banner, blocos: C.blocos.filter(b => b.d === k).map(b => ({...b, disc: asDn(b.disc), f: asH(asMin(b.i) + 45)}))}))}); await asEnviarDrive(C.id, doc); } catch (e) { asMsg('', a.n + ': ' + e.message); return; } } await asCarregar(true); asMsg('Tudo no Drive ✓'); render(); });
}
(function asCss() {
  const s = document.createElement('style'); s.textContent = `
  .as-grade{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:12px}.as-grade .panel,.as-fl .panel{margin:0;overflow:visible}.as-al{border-left:5px solid #8a8a92}.as-al.p-bad{border-left-color:#d93838}.as-al.p-warn{border-left-color:#fbb030}.as-al.p-ok{border-left-color:#2e9e5b}
  .as-mot{font-size:.84rem;color:var(--ink-2);margin:6px 0}.as-al dl{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:8px 0}.as-al dl div{background:var(--surface);border-radius:8px;padding:6px 8px}.as-al dt{font-size:.7rem;color:var(--ink-2)}.as-al dd{margin:0;font-weight:700;font-variant-numeric:tabular-nums}
  .as-h{margin:0;font-size:1.15rem}.as-h small{font-weight:400;font-size:.86rem}.as-2{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px}.as-n .as-t{background:var(--surface-2)}#asF{margin-top:12px}
  .as-b{flex:1;display:block;height:10px;background:var(--surface-2);border-radius:4px;overflow:hidden;min-width:60px}.as-b u{display:block;height:100%;background:#9a93a0;border-radius:0 4px 4px 0}.as-b.d u{background:#a53692}
  .as-comp{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:12px}.as-comp section{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px}.as-comp h4{margin:0 0 8px;color:var(--ink)}.as-l{display:flex;gap:8px;align-items:center;font-size:.84rem;margin:6px 0}.as-l span{flex:0 0 118px;color:var(--ink-2)}.as-l b{flex:0 0 44px;text-align:right;font-variant-numeric:tabular-nums}.as-l.eu span{color:var(--ink);font-weight:700}
  .as-cp{display:grid;grid-template-columns:2fr 1fr 1fr 1fr auto;gap:8px;margin:8px 0}.as input[type=text],.as input[type=url],.as input[type=time],.as textarea,.as .panel select,.as-cp select{padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--ink);font:inherit;font-size:.9rem;width:100%;min-width:0}.as-in{max-width:340px}
  .as-dias{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px}.as-dias .panel{margin:0}.as-vg{display:grid;grid-template-columns:54px 28px 1fr;gap:8px;align-items:center;margin:6px 0}
  .as-min{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-bottom:12px}.as-min div{background:var(--card);border:1px solid var(--line);border-top:4px solid var(--c);border-radius:10px;padding:8px 10px;display:flex;flex-direction:column}.as-min span,.as-min small{font-size:.8rem;color:var(--ink-2)}
  .as-fl{display:grid;gap:10px;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));align-items:start}.as-fl article:has(.as-reg){grid-column:1/-1}.as-cks{display:flex;flex-wrap:wrap;gap:6px 12px;margin:8px 0;font-size:.84rem}.as-ck{color:var(--ink-2)}.as-ck.on{color:var(--ok);font-weight:700}.as-reg{border-top:1px solid var(--line);margin-top:8px;padding-top:8px}
  @font-face{font-family:'Saira Cond';src:url(fontes/SairaCondensed-Regular.ttf);font-weight:400;font-display:swap}@font-face{font-family:'Saira Cond';src:url(fontes/SairaCondensed-SemiBold.ttf);font-weight:600;font-display:swap}@font-face{font-family:'Saira Cond';src:url(fontes/SairaCondensed-Bold.ttf);font-weight:700;font-display:swap}
  .as-cab{display:flex;flex-wrap:wrap;gap:14px 30px;align-items:center;padding:4px 0 8px;font-family:'Saira Cond',sans-serif}.as-qm b{display:block;font-size:1.9rem;line-height:1.05;font-weight:700}.as-qm span,.as-an span,.as-hs span{font-size:1rem;color:var(--ink-2)}.as-qm{flex:1 1 280px}
  .as-an{display:flex;gap:10px;align-items:center}.as-an i{width:58px;height:58px;border-radius:50%;display:grid;place-items:center;position:relative;font-style:normal}.as-an i:before{content:'';position:absolute;inset:7px;border-radius:50%;background:var(--surface)}.as-an i b{position:relative;font-size:1.12rem;font-weight:700;color:var(--ink)}.as-an span b{display:block;color:var(--ink);font-weight:600}
  .as-hs{display:flex;flex-direction:column}.as-hs>b{font-size:1.7rem;line-height:1.05;font-weight:700}.as-dic{font-size:.88rem;margin:0 0 10px;color:var(--ink-2)}
  .as-sc{overflow-x:auto;background:var(--card);border-top:3px solid #a53692}.as-cal{display:grid;grid-template-columns:40px repeat(7,minmax(140px,1fr));min-width:1040px;font-family:'Saira Cond',sans-serif;--h:1013px}.as-hr{position:sticky;left:0;z-index:5;background:var(--card);margin-top:54px;height:calc(var(--h) + 16px)}.as-hr span{position:absolute;right:7px;transform:translateY(-50%);font-size:.86rem;color:var(--ink-2);font-variant-numeric:tabular-nums}
  .as-dia{padding:0 4px}.as-dia header{height:54px;display:flex;flex-flow:column nowrap;gap:0;padding:0;margin:0;align-items:center;justify-content:center;text-align:center;font-size:1.12rem;line-height:1.15}.as-dia header span{flex:none;line-height:1.1}.as-dia header b{font-size:1.5rem;font-weight:700}.as-dia header small{max-width:100%;flex:none;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.8rem;font-weight:600;color:#a53692}.as-dia.fs header{color:#2f7f88}
  .as-dia.semaula header{background:#fbb030;color:#232323;border-radius:0 22px 0 0}.as-dia.semaula header small{color:#232323;padding:0 6px}.as-dia.semaula .as-col{background-color:rgba(251,176,48,.2)}
  .as-col{position:relative;height:calc(var(--h) + 16px)}.as-col:before{content:'';position:absolute;left:50%;top:0;height:var(--h);width:2px;margin-left:-1px;background:var(--ink-3);opacity:.45}.semaula .as-col:before{background:#fbb030;opacity:1}
  .as-x{position:absolute;left:0;right:0;border:0;border-radius:0 18px 0 0;padding:2px 8px;font:400 .84rem/1.18 'Saira Cond',sans-serif;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:#232323}.as-x>*{max-width:100%;overflow:hidden;text-overflow:ellipsis}.as-x b{font-weight:700;font-size:1.02rem;line-height:1.12;white-space:nowrap}.as-x small{font-size:.8rem;opacity:.75}.as-x span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;flex-shrink:0}
  .as-x em{font-style:normal;font-weight:600;font-size:.8rem;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;flex-shrink:0}.as-x em.vz{font-weight:400;opacity:.6}
  .x-aula{background:#e9e9e9}.x-prod{background:var(--card);box-shadow:inset 0 0 0 2px #a53692;color:var(--ink)}.x-prova{background:#fbb030}.x-comp{background:var(--card);box-shadow:inset 0 0 0 1.5px var(--ink-3);color:var(--ink)}.x-cap{border-radius:99px;padding:0 6px}.x-cap b{font-size:.84rem;font-weight:600;line-height:1}.x-lab{background:#a53692;color:#fff}.x-ass{background:#232323;color:#fff;box-shadow:0 0 0 1px var(--line)}
  .as-pa{position:absolute;left:0;right:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:2}.as-pa span{background:var(--card);padding:0 6px;font-size:.82rem;line-height:1.2;color:var(--ink-2)}.as-pa.mini span{font-size:.7rem;line-height:1.05}.semaula .as-pa span{background:#fdeacb;color:#232323}[data-theme=dark] .semaula .as-pa span{background:#3d3220;color:#fff}
  .x-est{background:#51a8b1;color:#0c2023;cursor:pointer}.x-est b i{font-style:normal;font-weight:400}.x-cur span{-webkit-line-clamp:1}.x-est.x-ch{box-shadow:inset 0 0 0 3px #d93838}.x-liv{background:var(--card);color:var(--ink-2);cursor:pointer;box-shadow:inset 0 0 0 1px var(--line);flex-direction:row;gap:5px}.x-liv b{color:#a53692;font-size:1.15rem}.x-liv:hover,.x-liv:focus-visible{background:#51a8b1;color:#0c2023}.x-liv:hover b,.x-liv:focus-visible b{color:#0c2023}
  .as-ass{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:8px}.as-ass>div{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px 11px;font-size:.84rem;line-height:1.45}
  .as-md{max-height:92vh;overflow:auto}.as-tp{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}.as-tp .on{background:#a53692;color:#fff;border-color:#a53692}.as-md input[type=text]{width:100%;padding:9px 11px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--ink);font-size:.95rem}.as-md .cg-btn{text-align:left}
  .modal-bg .rd-pri{background:#a53692;border-color:#a53692;color:#fff;font-weight:700}.as-val>div{display:flex;justify-content:space-between;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line);flex-wrap:wrap}.as-val span{font-size:.86rem}.as-val span b{display:block}.as-ob{display:flex;flex-direction:column;gap:4px;font-size:.82rem;font-weight:600;color:var(--ink-2);margin-top:12px}
  .as-pre{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px;font-size:.76rem;overflow:auto;max-height:300px}.as code{background:var(--card);padding:2px 6px;border-radius:5px;font-size:.95rem;user-select:all}
  @media(max-width:640px){.as-cp{grid-template-columns:1fr 1fr}.as-cp [data-t]{grid-column:1/-1}.as-l span{flex-basis:96px}}`;
  document.head.appendChild(s);
})();
