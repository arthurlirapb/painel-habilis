/* Favorito "⚡ Atualizar Habilis 2027" (fonte legível). Gera o BOOKMARKLET do index.html com dev/build_bmk.py.
   Roda dentro do GeekieOne ou do ActiveSoft, na sessão de quem está logado; só lê os dois sistemas.
   Ano letivo em ANO. Turmas, alunos, fases e disciplinas são descobertos no ActiveSoft (nada fixo por ano). */
(function () {
  'use strict';
  var ANO = 2027, TRI = {default: ['2027-04-25', '2027-08-29'], '3ª série': ['2027-04-11', '2027-06-20']}, INICIO = '2027-01-18', SB = 'https://lnwkkomjfidfqqsxtznd.supabase.co', K = '__ANON__', TK = '';
  if (window.__habilisRodando) { alert('A atualizacao ja esta rodando nesta aba.'); return; }
  TK = (prompt('Cole o código gerado no Painel (botão Atualizar):') || '').trim();
  if (!TK) return;
  window.__habilisRodando = true;
  var box = document.createElement('div');
  box.setAttribute('style', 'position:fixed;right:16px;bottom:16px;z-index:2147483647;width:330px;max-width:calc(100vw - 32px);background:#11161d;color:#e7edf5;font:13px/1.45 system-ui,sans-serif;border-radius:12px;box-shadow:0 10px 40px rgba(0,0,0,.45);overflow:hidden');
  box.innerHTML = '<div style="padding:10px 14px;background:#1b2430;font-weight:700">Atualizando o Painel Habilis ' + ANO + '</div><div id="hbF" style="padding:10px 14px 4px;font-weight:600"></div><div style="padding:0 14px 8px"><div style="height:6px;background:#263041;border-radius:99px;overflow:hidden"><div id="hbB" style="height:100%;width:0;background:#52a8b0;transition:width .3s"></div></div></div><div id="hbL" style="padding:0 14px 12px;max-height:190px;overflow:auto;color:#9fb0c4;font-size:12px"></div>';
  document.documentElement.appendChild(box);
  var F = box.querySelector('#hbF'), B = box.querySelector('#hbB'), LG = box.querySelector('#hbL'), falhas = [];
  function fase(t) { F.textContent = t; window.__habilisFase = t; }
  function bar(p) { B.style.width = Math.max(0, Math.min(100, p)) + '%'; }
  function log(t) { var e = document.createElement('div'); e.textContent = t; LG.appendChild(e); LG.scrollTop = LG.scrollHeight; }
  function fim(ok, t) { fase(t); B.style.background = ok ? '#3fa96b' : '#d64545'; bar(100); window.__habilisRodando = false; if (ok) { log('Pode voltar para o painel: ele recarrega sozinho.'); setTimeout(function () { box.remove(); }, 30000); } }
  function espera(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function hoje() { return new Date(Date.now() - 108e5).toISOString().slice(0, 10); }
  async function pool(l, n, f) { var i = 0; await Promise.all(Array.from({length: n}, async function () { while (i < l.length) { var x = l[i++]; try { await f(x); } catch (e) { falhas.push(String(e && e.message || e).slice(0, 100)); } } })); }
  function fatias(l) { var o = [], c = [], n = 2; l.forEach(function (x) { var k = JSON.stringify(x).length + 1; if (n + k > 185000 && c.length) { o.push(c); c = []; n = 2; } c.push(x); n += k; }); if (c.length) o.push(c); return o; }
  function cab(x) { return Object.assign({apikey: K, Authorization: 'Bearer ' + K, 'Content-Type': 'application/json'}, x || {}); }
  async function rpc(fn, a) { var r = await fetch(SB + '/rest/v1/rpc/' + fn, {method: 'POST', headers: cab(), body: JSON.stringify(a)}), t = await r.text(), j = null; try { j = JSON.parse(t); } catch (e) {} if (!r.ok) throw new Error((j && j.message) || fn + ': ' + t.slice(0, 160)); return j; }
  async function envia(src, linhas, de, larg) {
    await rpc('atualizacao_preparar', {p_source: src, p_codigo: TK});
    for (var i = 0; i < linhas.length; i++) {
      var ok = false;
      for (var t = 0; t < 3 && !ok; t++) { try { await rpc('atualizacao_enviar', {p_source: src, p_codigo: TK, p_key: linhas[i][0], p_payload: linhas[i][1]}); ok = true; } catch (e) { if (/Código/.test(e.message)) throw e; } if (!ok) await espera(1000); }
      if (!ok) throw new Error('falha ao enviar ' + linhas[i][0]);
      bar(de + larg * (i + 1) / linhas.length);
    }
    fase('Publicando…');
    var r = await rpc('atualizacao_publicar', {p_source: src, p_codigo: TK, p_data: hoje()});
    log('Retrato de ' + (r.extraido_em || hoje()) + ' gravado (' + r.chunks + ' blocos).');
    if (falhas.length) log('Avisos: ' + falhas.length + ' consultas falharam.');
  }

  /* ---------- GeekieOne ---------- */
  async function geekie() {
    fase('Capturando a sessão do Geekie…');
    var api = 'https://platform.api.geekielab.com.br', tok = null, f0 = window.fetch;
    window.fetch = function (u, o) { try { var a = null; if (u && u.headers && u.headers.get) a = u.headers.get('Authorization'); if (!a && o && o.headers) { var h = o.headers; a = h.get ? h.get('Authorization') : (h.Authorization || h.authorization); } if (a) tok = a; } catch (e) {} return f0.apply(this, arguments); };
    var s0 = XMLHttpRequest.prototype.setRequestHeader;
    XMLHttpRequest.prototype.setRequestHeader = function (n, v) { if (/^authorization$/i.test(n)) tok = v; return s0.apply(this, arguments); };
    var menu = ['Turmas', 'Início', 'Conteúdos', 'Atividades', 'Relatórios'];
    for (var i = 0; i < 24 && !tok; i++) {
      var alvo = [].slice.call(document.querySelectorAll('button,div,span,li,a')).filter(function (e) { return !e.children.length && e.textContent.trim() === menu[i % menu.length]; })[0];
      if (alvo) alvo.click();
      await espera(1000);
      if (i === 11) log('Se nada acontecer, clique em "Turmas" no menu do Geekie.');
    }
    if (!tok) throw new Error('Não consegui ler a sessão do Geekie. Recarregue a página (F5), espere carregar e clique de novo no favorito.');
    async function g(u) { var ult = null; for (var t = 0; t < 4; t++) { try { var r = await f0(api + u, {headers: {Authorization: tok}}); if (r.ok) return await r.json(); ult = 'http ' + r.status; } catch (e) { ult = String(e).slice(0, 60); } await espera(800 * (t + 1)); } throw new Error(ult); }
    log('Sessão do Geekie reconhecida.'); fase('Lendo turmas e disciplinas…'); bar(4);
    var grupos = (await g('/student_groups')).filter(function (x) { return !x.deleted && x.calendar_year === ANO && !x.is_special_group; });
    if (!grupos.length) throw new Error('A Geekie ainda não tem turmas de ' + ANO + '. Nada foi gravado.');
    var ids = new Set(grupos.map(function (x) { return x.id; }));
    var syl = (await g('/syllabi')).filter(function (s) { return (s.student_group_ids || []).some(function (i) { return ids.has(i); }); });
    log(syl.length + ' disciplinas em ' + grupos.length + ' turmas.');
    var alunos = {}, acts = [], n = 0;
    fase('Baixando atividades (leva alguns minutos)…');
    await pool(syl, 3, async function (s) {
      var j = await g('/syllabi/' + s.id + '/activities?include=assigned_students_by_delivery_info'), aut = {};
      ((j._embedded || {}).authors || []).forEach(function (a) { aut[a.member_id] = a.full_name; });
      await pool((j.results || []).filter(function (a) { return !a.is_draft && ids.has(a.student_group_id); }), 2, async function (a) {
        var rep = null; try { rep = await g('/activities/' + a.id + '/report'); } catch (e) { falhas.push('rep ' + a.id); }
        var est = (rep && rep.statistics && rep.statistics.statistics_by_student) || {}, part = (rep && rep.participation_status_by_membership_id) || {};
        (((rep || {})._embedded || {}).students || []).forEach(function (x) { alunos[x.member_id] = x.full_name; });
        acts.push({id: a.id, tq: (a.exercise_ids || []).length, end: a.end_date, grp: a.student_group_id, syl: s.id, disc: s.display_name, prof: aut[a.author_id] || null, type: a.type, start: a.start_date, title: a.title, created: a.created_at,
          students: (a.assigned_students || []).map(function (m) { var e = est[m] || {}, k = Object.entries(e).find(function (z) { return /grade_sum/.test(z[0]); }); return {a: e.graded_question_count || 0, d: /^delivered/.test(part[m] || '') ? 1 : 0, k: (k && k[1]) || 0, m: m}; })});
      });
      bar(4 + 76 * ++n / syl.length); fase('Baixando atividades… ' + n + '/' + syl.length);
    });
    if (!acts.length) throw new Error('Nenhuma atividade de ' + ANO + ' encontrada. Nada foi gravado.');
    log(acts.length + ' atividades, ' + Object.keys(alunos).length + ' alunos.');
    fase('Enviando para o painel…');
    var L = [['ano_v1', {ano: ANO}], ['meta_v2', {groups: grupos.map(function (x) { return {n: x.name, u: x.school_unit, id: x.id}; }), students: alunos}]];
    fatias(acts).forEach(function (c, i) { L.push(['acts_v2_' + String(i).padStart(2, '0'), {acts: c}]); });
    await envia('geekieone_all', L, 80, 15);
    fim(true, 'Geekie atualizado: ' + acts.length + ' atividades.');
  }

  /* ---------- ActiveSoft ---------- */
  async function active() {
    async function J(u, n) { var ult = ''; for (var t = 0; t < (n || 3); t++) { try { var r = await fetch(u, {credentials: 'include', headers: {Accept: 'application/json'}}), b = await r.text(); if (r.ok && !b) return null; if (r.ok && /json/.test(r.headers.get('content-type') || '')) return JSON.parse(b); ult = 'http ' + r.status; if (r.status === 404 || r.status === 400) break; } catch (e) { ult = String(e).slice(0, 60); } await espera(900 * (t + 1)); } throw new Error(ult + ' ' + u.split('?')[0]); }
    async function P(u) { var o = [], x = u; for (var i = 0; x && i < 60; i++) { var j = await J(x); if (Array.isArray(j)) return o.concat(j); o = o.concat((j && j.results) || []); x = j && j.next ? j.next.replace(/^https?:..[^/]+/, '') : null; } return o; }
    fase('Conferindo a sessão do ActiveSoft…');
    try { await J('/api/v1/fase_nota/?limit=1', 1); } catch (e) { throw new Error('Sessão do ActiveSoft expirada. Faça login e clique no favorito de novo.'); }
    var per = (await J('/api/v1/fields/select/periodo/')).find(function (x) { return String(x.label).trim() === String(ANO); });
    if (!per) throw new Error('O ActiveSoft não tem o ano ' + ANO + '. Nada foi gravado.');
    var pid = per.value, SER = {11: ['6º ano', '6º'], 12: ['7º ano', '7º'], 13: ['8º ano', '8º'], 30: ['9º ano', '9º'], 31: ['1ª série', '1ª'], 32: ['2ª série', '2ª'], 26: ['3ª série', '3ª']};
    /* disciplina-mãe das frentes (é só a média delas) e as que saíram de uso: não entram */
    var MAE = {11: [6, 99, 134], 12: [6, 99, 134], 13: [6, 99, 134], 30: [4, 9, 10, 11], 31: [4, 9, 10, 11], 32: [4, 9, 10, 11], 26: [4, 7, 9, 10, 11]};
    fase('Lendo turmas de ' + ANO + '…'); bar(2);
    var tur = (await P('/api/v1/turmas/?limit=700')).filter(function (t) { return t.periodo === pid && SER[t.serie] && /^ENSINO/i.test(t.curso_nome || '') && /BESSA|SUL/i.test(t.nome); }).sort(function (a, b) { return a.id - b.id; });
    if (!tur.length) throw new Error('Nenhuma turma de ' + ANO + ' no ActiveSoft. Nada foi gravado.');
    /* alunos por turma: cursando, aprovado ou reprovado (fora: pré-matrícula, cancelado, transferido, desistente) */
    var AL = {}, vale = function (x) { return String(x.periodo) === String(pid) && /cursando|aprovad|reprovad/i.test(x.situacao_aluno_turma_nome || ''); }, dela = new Set(tur.map(function (t) { return t.id; })), porTurma = true;
    function poe(x) { if (vale(x) && dela.has(x.turma)) AL[x.aluno] = {m: String(x.aluno_matricula || ''), n: x.aluno_nome || '', t: x.turma}; }
    for (var i = 0; i < tur.length && porTurma; i++) {
      var l = await P('/api/v1/alunoturma/?turma=' + tur[i].id + '&limit=700');
      if (l.some(function (x) { return x.turma !== tur[i].id; })) porTurma = false; else l.forEach(poe);
      bar(2 + 8 * (i + 1) / tur.length);
    }
    if (!porTurma) {
      AL = {}; var todos = (await P('/api/v1/alunos/?limit=700')).map(function (a) { return a.id; }).sort(function (a, b) { return b - a; }), q = 0;
      await pool(todos, 8, async function (id) { var j = await J('/api/v1/alunoturma/?aluno=' + id); (Array.isArray(j) ? j : (j && j.results) || []).forEach(poe); if (!(++q - 20 * Math.floor(q / 20))) { fase('Lendo as turmas dos alunos… ' + q + '/' + todos.length); bar(2 + 14 * q / todos.length); } });
    }
    var ID = Object.keys(AL);
    if (ID.length < 50) throw new Error('Só ' + ID.length + ' alunos encontrados em ' + ANO + '. Nada foi gravado.');
    tur = tur.filter(function (t) { return ID.some(function (a) { return AL[a].t === t.id; }); });
    var T = {}, conta = {}; tur.forEach(function (t) { var u = /BESSA/i.test(t.nome) ? 'Bessa' : 'Sul', k = t.serie + u; conta[k] = (conta[k] || 0) + 1; T[t.id] = [SER[t.serie][0], SER[t.serie][1] + 'ABCDEF'[conta[k] - 1], u]; });
    log(tur.length + ' turmas, ' + ID.length + ' alunos em ' + ANO + '.');

    /* fases: cada série usa um bloco de 13 fases seguidas que começa em "1º TRIMESTRE" */
    fase('Lendo o sistema de avaliação…'); bar(17);
    var nomes = {}; (await P('/api/v1/disciplina/?limit=700')).forEach(function (d) { nomes[d.id] = String(d.nome || '').trim(); });
    var fases = await P('/api/v1/fase_nota/?limit=700'), FN = {}; fases.forEach(function (f) { FN[f.id] = String(f.nome || '').trim(); });
    var ini = fases.filter(function (f) { return f.numero_fase === 1 && /^1º TRIMESTRE$/i.test(FN[f.id]) && /^3º TRIMESTRE$/i.test(FN[f.id + 6] || ''); }).map(function (f) { return f.id; }).sort(function (a, b) { return b - a; }).slice(0, 14);
    var base = {}, nota = '/api/v1/fasenotaaluno/?periodo=' + pid;
    for (i = 0; i < tur.length; i++) { var s = tur[i].serie; if (base[s]) continue; for (var z = 0; z < ini.length && !base[s]; z++) { try { if ((await P(nota + '&turma=' + tur[i].id + '&fase_nota=' + ini[z] + '&limit=3000')).length) base[s] = ini[z]; } catch (e) {} } }
    var v = function (x) { if (x == null) return null; var n = parseFloat(x); return isNaN(n) || n < 0 ? null : n; }, notas = [], rec = [], discs = {}, FS = {}, pares = [];
    tur.forEach(function (t) { discs[t.id] = []; var b = base[t.serie]; if (!b) { FS[t.id] = []; return; } FS[t.id] = [0, 3, 6].map(function (o, k) { return {id: b + o, label: (k + 1) + 'º TRIMESTRE'}; }); [0, 1, 2].forEach(function (k) { pares.push([t, b + 3 * k, k + 1, 0]); pares.push([t, b + 3 * k + 1, k + 1, 1]); }); });
    var feitos = 0;
    if (!pares.length) log('As pautas de notas de ' + ANO + ' ainda não existem no ActiveSoft.');
    await pool(pares, 5, async function (p) {
      var t = p[0], ds = {};
      (await P(nota + '&turma=' + t.id + '&fase_nota=' + p[1] + '&limit=3000')).forEach(function (r) {
        var a = r.aluno && r.aluno.id || r.aluno, d = r.disciplina; if (!AL[a] || MAE[t.serie].indexOf(d) >= 0) return;
        if (p[3]) rec.push({a: a, t: t.id, d: d, tri: p[2], n: v(r.nota01)});
        else { ds[d] = 1; notas.push({a: a, d: d, f: p[1], t: t.id, fl: p[2] + 'º TRIMESTRE', n1: v(r.nota01), n2: v(r.nota02), n3: v(r.nota03), nf: v(r.nota_fase), fal: r.faltas || 0}); }
      });
      Object.keys(ds).forEach(function (d) { if (!discs[t.id].some(function (x) { return x.id === +d; })) discs[t.id].push({id: +d, label: nomes[d] || 'Disciplina ' + d}); });
      fase('Baixando notas… ' + (++feitos) + '/' + pares.length); bar(20 + 25 * feitos / pares.length);
    });
    log(notas.length + ' notas, ' + rec.length + ' registros de recuperação.');

    fase('Baixando responsáveis…'); bar(45);
    var R = {alunos: {}, resp: {}, tipos: {}, extraido_em: hoje()}, quer = new Set(), c = 0;
    await pool(ID, 6, async function (id) { var a = ((await J('/api/v1/alunos/crud/' + id + '/')) || {}).aluno || {}; R.alunos[id] = {p: a.pai || null, m: a.mae || null, r: a.responsavel || null, tr: a.tipo_responsavel || null, trp: a.tipo_responsavel_pai || null, trm: a.tipo_responsavel_mae || null, sx: a.sexo || null}; [a.pai, a.mae, a.responsavel].forEach(function (x) { if (x) quer.add(x); }); if (!(++c - 20 * Math.floor(c / 20))) { fase('Baixando responsáveis… ' + c + '/' + ID.length); bar(45 + 12 * c / ID.length); } });
    (await P('/api/v1/responsavel/?limit=700')).forEach(function (x) { if (quer.has(x.id)) R.resp[x.id] = {n: x.nome || ''}; });
    try { (await J('/api/v1/fields/select/tipo_responsavel/')).forEach(function (x) { R.tipos[x.value] = x.label; }); } catch (e) {}

    fase('Baixando frequência…'); bar(58);
    var dia = (await P('/api/v1/diario/diario/lista/?limit=200&periodo=' + pid)).filter(function (d) { return T[d.turma] && d.qtd_aula_registradas; }), fr = []; c = 0;
    await pool(dia, 4, async function (d) {
      var j = await J('/api/v1/diario/diario_frequencia/montar/?diario=' + d.id); if (!j) return;
      var M = {}, al = {}; Object.keys(j).forEach(function (k) { j[k].forEach(function (r) { M[r.id_diario_aula] = {i: r.id_diario_aula, n: r.numero_aula, dt: String(r.data_aula || '').slice(0, 10)}; }); });
      var au = Object.keys(M).map(function (k) { return M[k]; }).sort(function (a, b) { return a.dt.localeCompare(b.dt) || a.n - b.n; }), ix = {}; au.forEach(function (a, n) { ix[a.i] = n; });
      Object.keys(j).forEach(function (k) { var l = j[k]; if (!l.length || !AL[l[0].id_aluno]) return; var s = new Array(au.length).fill('.'); l.forEach(function (r) { var p = r.st_presenca_falta; s[ix[r.id_diario_aula]] = p == null ? '.' : String(p)[0]; }); al[l[0].id_aluno] = s.join(''); });
      fr.push({id: d.id, t: d.turma, d: d.disciplina, dn: d.disciplina_nome, f: d.fase_nota, fl: d.fase_nota_nome, fi: String(d.data_inicial_fase_nota || '').slice(0, 10), ff: String(d.data_final_fase_nota || '').slice(0, 10), aulas: au.map(function (a) { return a.dt; }), al: al});
      if (!(++c - 40 * Math.floor(c / 40))) { fase('Baixando frequência… ' + c + '/' + dia.length); bar(58 + 14 * c / dia.length); }
    });
    log(fr.length + ' diários com aulas.');
    fase('Baixando ocorrências…'); bar(72);
    var oc = (await P('/api/v1/aluno_observacao/?limit=200&data_inicial_ocorrencia=' + ANO + '-01-01')).filter(function (o) { return AL[o.aluno]; }).map(function (o) { return {id: o.id, a: o.aluno, an: o.aluno_nome, tipo: o.tipo_ocorrencia, tn: o.tipo_ocorrencia_nome, cat: o.tipo_ocorrencia_novo, turma: o.nome_turma_completo, obs: o.nome, dt: String(o.data_ocorrencia || '').slice(0, 10), inc: String(o.data_inclusao || '').slice(0, 10), reg: o.usuario_registro_nome || o.professor_registro_nome || null, imp: !!o.impedimento, lib: String(o.data_liberacao || '').slice(0, 10) || null}; });
    log(oc.length + ' ocorrências em ' + ANO + '.');

    fase('Enviando para o painel…'); bar(74);
    var L = [['ano_v1', {ano: ANO, tri: TRI, inicio: INICIO, asf: T, fases: FS, discs: discs, alunos: AL, catalog: tur.map(function (t) { return {serie: t.serie, turma: t.id, sl: t.serie_nome, tl: t.nome}; })}], ['resp_v1', R], ['ocorr_v1', {ocorrencias: oc}]];
    fatias(notas).forEach(function (x, i) { L.push(['notas_v2_' + i, {notas: x}]); });
    fatias(rec).forEach(function (x, i) { L.push(['rec_v1_' + i, {rec: x, extraido_em: hoje()}]); });
    fatias(fr).forEach(function (x, i) { L.push(['freq_v1_' + i, {diarios: x}]); });
    await envia('activesoft_all', L, 74, 20);
    fim(true, 'ActiveSoft atualizado: ' + ID.length + ' alunos, ' + notas.length + ' notas.');
  }

  var h = location.hostname, f = /geekie/i.test(h) ? geekie : /activesoft/i.test(h) ? active : null;
  if (!f) { fim(false, 'Abra o GeekieOne ou o ActiveSoft primeiro.'); log('Este favorito só funciona dentro de one.geekie.com.br ou siga02.activesoft.com.br.'); return; }
  /* antes da troca de ano o Painel ainda guarda o ano anterior: não lê nem grava nada até a troca ser liberada (habilis_ano_liberado) */
  fase('Conferindo o Painel…');
  rpc('habilis_ano_liberado', {}).then(function (n) { if (!(n >= ANO)) throw new Error('O Painel ainda está em ' + n + '. Este favorito é de ' + ANO + ' e só funciona depois da troca de ano. Nada foi lido nem gravado.'); return rpc('atualizacao_conferir', {p_source: f === geekie ? 'geekieone_all' : 'activesoft_all', p_codigo: TK}); }).then(function () { return f(); }).catch(function (e) { fim(false, 'Não deu certo.'); log(String(e && e.message ? e.message : e).slice(0, 300)); });
})();
