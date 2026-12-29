/* Favorito "⚡ Atualizar Inadimplência" (fonte legível). Gera IN_BMK em inadimplencia.js com dev/build_bmk.py.
   Roda dentro do ActiveSoft, na sessão de quem está logado; só lê. Alunos = todos os que têm turma em 2026 ou 2027,
   em qualquer situação. Título em aberto = situação diferente de LIQ (pago) e CAN (cancelado), vencido até ontem.
   valor_a_receber já vem do Active com juros e multa. Se um aluno não puder ser lido, nada é gravado. */
(function () {
  'use strict';
  var ANOS = ['2026', '2027'], SB = 'https://lnwkkomjfidfqqsxtznd.supabase.co', K = '__ANON__', TK = '';
  if (!/activesoft/i.test(location.hostname)) { alert('Abra o ActiveSoft, já logado, e clique neste favorito lá dentro.'); return; }
  if (window.__habilisRodando) { alert('A atualizacao ja esta rodando nesta aba.'); return; }
  TK = (prompt('Cole o código gerado no Painel (botão Atualizar inadimplência):') || '').trim();
  if (!TK) return;
  window.__habilisRodando = true;
  var box = document.createElement('div');
  box.setAttribute('style', 'position:fixed;right:16px;bottom:16px;z-index:2147483647;width:330px;max-width:calc(100vw - 32px);background:#11161d;color:#e7edf5;font:13px/1.45 system-ui,sans-serif;border-radius:12px;box-shadow:0 10px 40px rgba(0,0,0,.45);overflow:hidden');
  box.innerHTML = '<div style="padding:10px 14px;background:#1b2430;font-weight:700">Atualizando a Inadimplência</div><div id="hiF" style="padding:10px 14px 4px;font-weight:600"></div><div style="padding:0 14px 8px"><div style="height:6px;background:#263041;border-radius:99px;overflow:hidden"><div id="hiB" style="height:100%;width:0;background:#52a8b0;transition:width .3s"></div></div></div><div id="hiL" style="padding:0 14px 12px;max-height:190px;overflow:auto;color:#9fb0c4;font-size:12px"></div>';
  document.documentElement.appendChild(box);
  var F = box.querySelector('#hiF'), B = box.querySelector('#hiB'), LG = box.querySelector('#hiL');
  function fase(t) { if (window.__habilisRodando) F.textContent = t; }
  function bar(p) { B.style.width = Math.max(0, Math.min(100, p)) + '%'; }
  function log(t) { var e = document.createElement('div'); e.textContent = t; LG.appendChild(e); LG.scrollTop = LG.scrollHeight; }
  function fim(ok, t) { window.__habilisRodando = true; fase(t); B.style.background = ok ? '#3fa96b' : '#d64545'; bar(100); window.__habilisRodando = false; if (ok) setTimeout(function () { box.remove(); }, 60000); }
  function espera(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function num(v) { var n = typeof v === 'number' ? v : parseFloat(String(v == null ? '' : v).replace(/^(\d{1,3}(\.\d{3})*),(\d+)$/, function (a) { return a.replace(/\./g, '').replace(',', '.'); })); return isFinite(n) ? n : null; }
  function serv(x) { return (x.servicos || []).map(function (z) { return ((z.nome_servico || '') + ' ' + String(z.parcela || '').trim()).trim(); }).join(' + '); }
  function reais(v) { return v.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'}); }
  async function rpc(fn, a) { var r = await fetch(SB + '/rest/v1/rpc/' + fn, {method: 'POST', headers: {apikey: K, Authorization: 'Bearer ' + K, 'Content-Type': 'application/json'}, body: JSON.stringify(a)}), t = await r.text(), j = null; try { j = JSON.parse(t); } catch (e) {} if (!r.ok) throw new Error((j && j.message) || fn + ': ' + t.slice(0, 160)); return j; }
  async function J(u) { var ult = ''; for (var t = 0; t < 4; t++) { try { var r = await fetch(u, {credentials: 'include', headers: {Accept: 'application/json'}}); if (r.status === 401 || r.status === 403) throw new Error('SESSAO'); if (r.ok && /json/.test(r.headers.get('content-type') || '')) return await r.json(); ult = 'http ' + r.status; } catch (e) { if (e.message === 'SESSAO') throw new Error('O ActiveSoft não aceitou a consulta. Entre de novo e confira se o seu usuário vê o financeiro.'); ult = String(e).slice(0, 60); } await espera(900 * (t + 1)); } throw new Error('O ActiveSoft não respondeu (' + ult + ') em ' + u.split('?')[0]); }
  async function P(u) { var o = [], x = u; for (var i = 0; x && i < 60; i++) { var j = await J(x); if (Array.isArray(j)) return o.concat(j); o = o.concat((j && j.results) || []); x = j && j.next ? j.next.replace(/^https?:..[^/]+/, '') : null; } return o; }
  async function pool(l, n, f) { var i = 0, parou = false; await Promise.all(Array.from({length: n}, async function () { while (!parou && i < l.length) { try { await f(l[i++]); } catch (e) { parou = true; throw e; } } })); }
  (async function () {
    fase('Conferindo o código e a sessão…'); await rpc('in_conferir', {p_codigo: TK});
    var hoje = new Date(Date.now() - 108e5).toISOString().slice(0, 10), per = {};
    (await J('/api/v1/fields/select/periodo/')).forEach(function (p) { var a = String(p.label).trim(); if (ANOS.indexOf(a) >= 0) per[p.value] = a; });
    if (Object.keys(per).length < ANOS.length) throw new Error('Não encontrei os anos ' + ANOS.join(' e ') + ' no ActiveSoft.');
    fase('Lendo as turmas…'); bar(3);
    var tur = (await P('/api/v1/turmas/?limit=700')).filter(function (t) { return per[t.periodo]; }), AL = {}, k = 0;
    if (!tur.length) throw new Error('Nenhuma turma encontrada.');
    await pool(tur, 4, async function (t) {
      var un = /bessa/i.test(t.nome) ? 'Bessa' : /\bsul\b/i.test(t.nome) ? 'Sul' : null, l = await P('/api/v1/alunoturma/?turma=' + t.id + '&limit=700');
      l.forEach(function (x) { if (x.turma !== t.id) throw new Error('O ActiveSoft mudou o filtro de turmas. Nada foi gravado.'); var a = AL[x.aluno] = AL[x.aluno] || {id: x.aluno, m: x.aluno_matricula, n: x.aluno_nome, t: {}}, ano = per[t.periodo], v = a.t[ano], esc = /^ensino/i.test(t.curso_nome || '');
        if (!v || (!v.u && un) || (un && esc && !v.e)) a.t[ano] = {u: un, s: t.serie_nome || t.nome, st: x.situacao_aluno_turma_nome || '', e: esc}; });
      bar(3 + 17 * ++k / tur.length);
    });
    var ids = Object.keys(AL), T = [], G = [], VK = {}, campos = null, n = 0, semValor = 0, pagoZero = 0, antes = 0;
    log(ids.length + ' alunos em ' + tur.length + ' turmas.');
    if (ids.length < 200) throw new Error('Só ' + ids.length + ' alunos encontrados. Nada foi gravado.');
    await pool(ids, 6, async function (id) {
      var l = await P('/api/v1/titulos/?id_aluno=' + id + '&limit=300'), a = AL[id];
      l.forEach(function (x) {
        if (x.id_aluno != null && String(x.id_aluno) !== String(id)) throw new Error('O ActiveSoft mudou o filtro dos títulos. Nada foi gravado.');
        if (!('situacao_titulo_cobranca' in x) || !('valor_a_receber' in x) || !('data_vencimento' in x)) throw new Error('O ActiveSoft mudou os campos dos títulos. Nada foi gravado.');
        var s = String(x.situacao_titulo_cobranca || '').toUpperCase(), pg = String(x.data_pagamento || '').slice(0, 10); if (s === 'LIQ' && pg >= '2026-12-01') { if (!campos) campos = Object.keys(x); var w = num(x.valor_recebido); if (w > 0) { var z0 = a.t[pg.slice(0, 4)] || a.t['2027'] || a.t['2026'] || {}, kk = x.id != null ? 't' + x.id : [id, x.data_vencimento, x.valor_servico, pg].join('|'); VK[kk] = (VK[kk] || 0) + 1; G.push({k: kk + (VK[kk] > 1 ? '#' + VK[kk] : ''), a: +id, n: a.n || x.nome_aluno || 'Sem nome', r: x.responsavel || '', u: z0.u || (a.t['2026'] || {}).u || (a.t['2027'] || {}).u || null, d: pg, v: w, sv: serv(x)}); } else pagoZero++; } var v = String(x.data_vencimento || '').slice(0, 10); if (s === 'LIQ' || s === 'CAN' || !/^\d{4}-\d\d-\d\d$/.test(v) || v >= hoje) return;
        var j = num(x.valor_a_receber), o = num(x.valor_servico); if (!(j > 0)) { semValor++; return; } if (v < ANOS[0]) antes++;
        var y = a.t[v.slice(0, 4)] || a.t['2026'] || a.t['2027'] || {};
        T.push({a: +id, m: a.m == null ? '' : String(a.m), n: a.n || x.nome_aluno || 'Sem nome', r: x.responsavel || '', u: y.u || (a.t['2027'] || {}).u || (a.t['2026'] || {}).u || null, s: y.s || '', st: y.st || '', v: v, sv: serv(x), o: o == null ? j : o, j: j});
      });
      n++; bar(20 + 72 * n / ids.length); if (n % 10 === 0 || n === ids.length) fase('Lendo os títulos… ' + n + '/' + ids.length);
    });
    fase('Gravando no Painel…'); var r = await rpc('in_enviar', {p_codigo: TK, p: {alunos: ids.length, titulos: T, pagos: G, campos: campos}});
    var tot = {}; T.forEach(function (x) { var a = x.v.slice(0, 4); tot[a] = (tot[a] || 0) + x.j; }); Object.keys(tot).sort().forEach(function (a) { log(a + ': ' + reais(tot[a])); });
    if (semValor) log('Títulos em aberto sem valor a receber, deixados de fora: ' + semValor);
    log('Pagamentos recebidos desde dezembro: ' + G.length + ' (' + reais(G.reduce(function (s, x) { return s + x.v; }, 0)) + ')'); if (pagoZero) log('Pagos com valor zero, deixados de fora: ' + pagoZero);
    log('Pode voltar para o Painel.'); fim(true, 'Pronto: ' + r.parcelas + ' parcelas em atraso.');
  })().catch(function (e) { fim(false, 'Não deu certo. Nada foi gravado.'); log(String(e && e.message ? e.message : e).slice(0, 300)); });
})();
