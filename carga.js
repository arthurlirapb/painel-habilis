/* =====================================================================
   App "Folha de Professores" do Painel de Desempenho Habilis (v2 · 29/12/2026)
   Carga semanal de cada professor por unidade, calculada dos Horários 2027
   (gerada por gen_carga.py a partir da mesma grade do PDF e do app Horários).
   Carga mensal = semanal × 4. O valor da hora-aula é digitado pelo Arthur e
   fica no Supabase (tabela carga_valores, RPCs carga_dados e carga_salvar),
   visível só para quem tem o app "carga" liberado.
   Regras de contagem: bloco da grade = 2 horas-aula; Ed. Física da tarde = 2
   (contada uma vez); Inglês/Espanhol da 3ª = 1; aulas em alternância são
   divididas entre os professores que alternam; Auxiliar e Simulado não entram.
   ===================================================================== */
const CG_DATA = {"versao": "16/12/2026", "professores": [{"nome": "Albineia", "disc": ["História"], "turmas": {"Bessa": [], "Sul": ["6º ano", "7º ano", "8º ano", "9º ano", "1ª série", "2ª série"]}, "sem": {"Bessa": 0.0, "Sul": 12.0}, "jan": {}}, {"nome": "Alessa", "disc": ["Arte e Literatura"], "turmas": {"Bessa": [], "Sul": ["6º ano", "7º ano", "8º ano"]}, "sem": {"Bessa": 0.0, "Sul": 6.0}, "jan": {}}, {"nome": "Alicia D'Araujo", "disc": ["Redação"], "turmas": {"Bessa": ["9º ano", "1ª série", "2ª série"], "Sul": []}, "sem": {"Bessa": 6.0, "Sul": 0.0}, "jan": {}}, {"nome": "Ana Paula", "disc": ["Matemática"], "turmas": {"Bessa": [], "Sul": ["6º ano", "7º ano", "8º ano"]}, "sem": {"Bessa": 0.0, "Sul": 18.0}, "jan": {}}, {"nome": "Arthur Gomes", "disc": ["Educação Física"], "turmas": {"Bessa": [], "Sul": ["6º ano", "7º ano", "8º ano", "9º ano", "1ª série", "2ª série"]}, "sem": {"Bessa": 0.0, "Sul": 8.0}, "jan": {}}, {"nome": "Arthur Lira", "disc": ["Empreendedorismo"], "turmas": {"Bessa": ["1ª série", "2ª série"], "Sul": ["1ª série", "2ª série"]}, "sem": {"Bessa": 4.0, "Sul": 4.0}, "jan": {}}, {"nome": "Ayza Lins", "disc": ["Escola da Inteligência"], "turmas": {"Bessa": ["9º ano", "1ª série", "2ª série"], "Sul": []}, "sem": {"Bessa": 3.0, "Sul": 0.0}, "jan": {}}, {"nome": "Caio Lucas", "disc": ["Matemática"], "turmas": {"Bessa": [], "Sul": ["9º ano", "1ª série", "2ª série"]}, "sem": {"Bessa": 0.0, "Sul": 6.0}, "jan": {}}, {"nome": "Carol Patrício", "disc": ["Redação"], "turmas": {"Bessa": ["3ª série"], "Sul": []}, "sem": {"Bessa": 2.0, "Sul": 0.0}, "jan": {}}, {"nome": "Clécio Ferreira", "disc": ["Gramática"], "turmas": {"Bessa": ["9º ano"], "Sul": ["9º ano"]}, "sem": {"Bessa": 2.0, "Sul": 2.0}, "jan": {}}, {"nome": "Daniel Taveira", "disc": ["Física"], "turmas": {"Bessa": ["9º ano", "1ª série", "2ª série", "3ª série"], "Sul": ["3ª série"]}, "sem": {"Bessa": 8.0, "Sul": 2.0}, "jan": {}}, {"nome": "Danillo Guimarães", "disc": ["Espanhol"], "turmas": {"Bessa": ["3ª série"], "Sul": ["3ª série"]}, "sem": {"Bessa": 0.5, "Sul": 0.5}, "jan": {}}, {"nome": "Diego Rangel", "disc": ["Redação"], "turmas": {"Bessa": [], "Sul": ["3ª série"]}, "sem": {"Bessa": 0.0, "Sul": 2.0}, "jan": {}}, {"nome": "Dinho Zâmbia", "disc": ["Filosofia e Sociologia"], "turmas": {"Bessa": ["3ª série"], "Sul": ["3ª série"]}, "sem": {"Bessa": 2.0, "Sul": 2.0}, "jan": {}}, {"nome": "Diogo Gomes", "disc": ["Matemática"], "turmas": {"Bessa": ["9º ano", "1ª série", "2ª série", "3ª série"], "Sul": ["3ª série"]}, "sem": {"Bessa": 8.0, "Sul": 2.0}, "jan": {}}, {"nome": "Diogo Santos", "disc": ["Química"], "turmas": {"Bessa": ["3ª série"], "Sul": ["3ª série"]}, "sem": {"Bessa": 2.0, "Sul": 2.0}, "jan": {}}, {"nome": "Erazer Amorim", "disc": ["Química"], "turmas": {"Bessa": ["3ª série"], "Sul": ["3ª série"]}, "sem": {"Bessa": 2.0, "Sul": 2.0}, "jan": {}}, {"nome": "Fernando Costa", "disc": ["Geografia"], "turmas": {"Bessa": ["9º ano", "1ª série", "2ª série"], "Sul": ["6º ano", "7º ano", "8º ano", "9º ano", "1ª série", "2ª série"]}, "sem": {"Bessa": 6.0, "Sul": 12.0}, "jan": {}}, {"nome": "Francine", "disc": ["Linguagens"], "turmas": {"Bessa": [], "Sul": ["9º ano", "1ª série", "2ª série"]}, "sem": {"Bessa": 0.0, "Sul": 6.0}, "jan": {}}, {"nome": "Hyuri Bezerra", "disc": ["Empreendedorismo e Escola da Inteligência", "Escola da Inteligência"], "turmas": {"Bessa": [], "Sul": ["6º ano", "7º ano", "8º ano", "9º ano", "1ª série", "2ª série"]}, "sem": {"Bessa": 0.0, "Sul": 9.0}, "jan": {}}, {"nome": "Ingrid Oliveira", "disc": ["Inglês"], "turmas": {"Bessa": [], "Sul": ["6º ano", "7º ano", "8º ano"]}, "sem": {"Bessa": 0.0, "Sul": 6.0}, "jan": {}}, {"nome": "Isaac Queiroz", "disc": ["Matemática"], "turmas": {"Bessa": [], "Sul": ["9º ano", "1ª série", "2ª série"]}, "sem": {"Bessa": 0.0, "Sul": 6.0}, "jan": {}}, {"nome": "João Marcelo", "disc": ["História", "História do Brasil"], "turmas": {"Bessa": ["9º ano", "1ª série", "2ª série", "3ª série"], "Sul": ["3ª série"]}, "sem": {"Bessa": 10.0, "Sul": 2.0}, "jan": {"Bessa": 2}}, {"nome": "Kelfrin", "disc": ["Ciências"], "turmas": {"Bessa": [], "Sul": ["6º ano", "7º ano", "8º ano"]}, "sem": {"Bessa": 0.0, "Sul": 6.0}, "jan": {}}, {"nome": "Marcos Lima", "disc": ["Física"], "turmas": {"Bessa": [], "Sul": ["9º ano", "1ª série", "2ª série"]}, "sem": {"Bessa": 0.0, "Sul": 6.0}, "jan": {}}, {"nome": "Maria Eduarda", "disc": ["Gramática"], "turmas": {"Bessa": [], "Sul": ["6º ano", "7º ano", "8º ano"]}, "sem": {"Bessa": 0.0, "Sul": 6.0}, "jan": {}}, {"nome": "Max Galvão", "disc": ["Biologia"], "turmas": {"Bessa": ["1ª série", "2ª série", "3ª série"], "Sul": []}, "sem": {"Bessa": 6.0, "Sul": 2.0}, "jan": {"Sul": 2}}, {"nome": "Michael Douglas", "disc": ["Filosofia e Sociologia"], "turmas": {"Bessa": [], "Sul": ["9º ano", "1ª série", "2ª série"]}, "sem": {"Bessa": 0.0, "Sul": 6.0}, "jan": {}}, {"nome": "Michael Martins", "disc": ["Biologia"], "turmas": {"Bessa": [], "Sul": ["1ª série", "2ª série", "3ª série"]}, "sem": {"Bessa": 0.0, "Sul": 6.0}, "jan": {}}, {"nome": "Mônica Travassos", "disc": ["Biologia"], "turmas": {"Bessa": ["9º ano", "1ª série", "2ª série"], "Sul": []}, "sem": {"Bessa": 6.0, "Sul": 0.0}, "jan": {}}, {"nome": "Oberdhan Fernandes", "disc": ["Química"], "turmas": {"Bessa": ["9º ano", "1ª série", "2ª série"], "Sul": ["9º ano", "1ª série", "2ª série"]}, "sem": {"Bessa": 10.0, "Sul": 6.0}, "jan": {}}, {"nome": "Paulo Rafael", "disc": ["Física", "Revisão de Física"], "turmas": {"Bessa": ["9º ano", "1ª série", "2ª série", "3ª série"], "Sul": ["9º ano", "1ª série", "2ª série", "3ª série"]}, "sem": {"Bessa": 8.0, "Sul": 8.0}, "jan": {}}, {"nome": "Plácido Passos", "disc": ["Inglês"], "turmas": {"Bessa": ["9º ano", "1ª série", "2ª série", "3ª série"], "Sul": ["9º ano", "1ª série", "2ª série", "3ª série"]}, "sem": {"Bessa": 3.5, "Sul": 3.5}, "jan": {}}, {"nome": "Rafaela Vasconcelos", "disc": ["Matemática"], "turmas": {"Bessa": ["9º ano", "1ª série", "2ª série", "3ª série"], "Sul": ["3ª série"]}, "sem": {"Bessa": 8.0, "Sul": 2.0}, "jan": {}}, {"nome": "Renato Elias", "disc": ["História Geral"], "turmas": {"Bessa": ["3ª série"], "Sul": ["3ª série"]}, "sem": {"Bessa": 2.0, "Sul": 2.0}, "jan": {}}, {"nome": "Rhuan Mendes", "disc": ["Ciências", "Química"], "turmas": {"Bessa": [], "Sul": ["6º ano", "7º ano", "8º ano", "1ª série", "2ª série"]}, "sem": {"Bessa": 0.0, "Sul": 10.0}, "jan": {}}, {"nome": "Rodolfo Hiroshi", "disc": ["Filosofia e Sociologia"], "turmas": {"Bessa": ["9º ano", "1ª série", "2ª série"], "Sul": []}, "sem": {"Bessa": 6.0, "Sul": 0.0}, "jan": {}}, {"nome": "Thiago Araújo", "disc": ["Geografia"], "turmas": {"Bessa": ["3ª série"], "Sul": ["3ª série"]}, "sem": {"Bessa": 2.0, "Sul": 2.0}, "jan": {}}, {"nome": "Thiago Calixto", "disc": ["Redação"], "turmas": {"Bessa": [], "Sul": ["6º ano", "7º ano", "8º ano", "9º ano", "1ª série", "2ª série"]}, "sem": {"Bessa": 0.0, "Sul": 12.0}, "jan": {}}, {"nome": "Thiago Travassos", "disc": ["Biologia", "Empreendedorismo"], "turmas": {"Bessa": ["9º ano", "3ª série"], "Sul": ["9º ano", "1ª série", "2ª série", "3ª série"]}, "sem": {"Bessa": 6.0, "Sul": 10.0}, "jan": {"Bessa": 2}}, {"nome": "Venâncio da Silva", "disc": ["Filosofia e Educação Digital"], "turmas": {"Bessa": [], "Sul": ["6º ano", "7º ano", "8º ano"]}, "sem": {"Bessa": 0.0, "Sul": 6.0}, "jan": {}}, {"nome": "Victor Medeiros", "disc": ["Linguagens"], "turmas": {"Bessa": ["9º ano", "1ª série", "2ª série", "3ª série"], "Sul": ["3ª série"]}, "sem": {"Bessa": 8.0, "Sul": 2.0}, "jan": {}}], "ajuda": {"valor_dia": 150, "professores": ["Renato Elias", "João Marcelo", "Diogo Gomes"], "onde": {"Renato Elias": {"Segunda": ["Bessa (3ª série)", "Sul (3ª série)"]}, "João Marcelo": {"Quinta": ["Bessa (3ª série)", "Sul (3ª série)"], "Sexta": ["Bessa (9º–2ª)"]}, "Diogo Gomes": {"Sexta": ["Bessa (3ª série)", "Sul (3ª série)"], "Quinta": ["Bessa (9º–2ª)"]}}, "meses": {"Renato Elias": {"2027-01": {"dias": 2, "Bessa": 150.0, "Sul": 150.0, "datas": [["18", "Bessa+Sul"], ["25", "Bessa+Sul"]]}, "2027-02": {"dias": 3, "Bessa": 225.0, "Sul": 225.0, "datas": [["01", "Bessa+Sul"], ["15", "Bessa+Sul"], ["22", "Bessa+Sul"]]}, "2027-03": {"dias": 5, "Bessa": 375.0, "Sul": 375.0, "datas": [["01", "Bessa+Sul"], ["08", "Bessa+Sul"], ["15", "Bessa+Sul"], ["22", "Bessa+Sul"], ["29", "Bessa+Sul"]]}, "2027-04": {"dias": 2, "Bessa": 150.0, "Sul": 150.0, "datas": [["05", "Bessa+Sul"], ["19", "Bessa+Sul"]]}, "2027-05": {"dias": 4, "Bessa": 300.0, "Sul": 300.0, "datas": [["10", "Bessa+Sul"], ["17", "Bessa+Sul"], ["24", "Bessa+Sul"], ["31", "Bessa+Sul"]]}, "2027-06": {"dias": 2, "Bessa": 150.0, "Sul": 150.0, "datas": [["07", "Bessa+Sul"], ["14", "Bessa+Sul"]]}, "2027-08": {"dias": 4, "Bessa": 300.0, "Sul": 300.0, "datas": [["09", "Bessa+Sul"], ["16", "Bessa+Sul"], ["23", "Bessa+Sul"], ["30", "Bessa+Sul"]]}, "2027-09": {"dias": 4, "Bessa": 300.0, "Sul": 300.0, "datas": [["06", "Bessa+Sul"], ["13", "Bessa+Sul"], ["20", "Bessa+Sul"], ["27", "Bessa+Sul"]]}, "2027-10": {"dias": 3, "Bessa": 225.0, "Sul": 225.0, "datas": [["04", "Bessa+Sul"], ["11", "Bessa+Sul"], ["25", "Bessa+Sul"]]}, "2027-11": {"dias": 3, "Bessa": 225.0, "Sul": 225.0, "datas": [["01", "Bessa+Sul"], ["08", "Bessa+Sul"], ["29", "Bessa+Sul"]]}, "2027-12": {"dias": 1, "Bessa": 75.0, "Sul": 75.0, "datas": [["06", "Bessa+Sul"]]}}, "João Marcelo": {"2027-01": {"dias": 3, "Bessa": 300.0, "Sul": 150.0, "datas": [["21", "Bessa+Sul"], ["28", "Bessa+Sul"], ["29", "Bessa"]]}, "2027-02": {"dias": 8, "Bessa": 900.0, "Sul": 300.0, "datas": [["04", "Bessa+Sul"], ["05", "Bessa"], ["11", "Bessa+Sul"], ["12", "Bessa"], ["18", "Bessa+Sul"], ["19", "Bessa"], ["25", "Bessa+Sul"], ["26", "Bessa"]]}, "2027-03": {"dias": 6, "Bessa": 675.0, "Sul": 225.0, "datas": [["04", "Bessa+Sul"], ["05", "Bessa"], ["11", "Bessa+Sul"], ["12", "Bessa"], ["18", "Bessa+Sul"], ["19", "Bessa"]]}, "2027-04": {"dias": 5, "Bessa": 525.0, "Sul": 225.0, "datas": [["01", "Bessa+Sul"], ["02", "Bessa"], ["08", "Bessa+Sul"], ["09", "Bessa"], ["22", "Bessa+Sul"]]}, "2027-05": {"dias": 5, "Bessa": 600.0, "Sul": 150.0, "datas": [["13", "Bessa+Sul"], ["14", "Bessa"], ["20", "Bessa+Sul"], ["21", "Bessa"], ["28", "Bessa"]]}, "2027-06": {"dias": 6, "Bessa": 675.0, "Sul": 225.0, "datas": [["03", "Bessa+Sul"], ["04", "Bessa"], ["10", "Bessa+Sul"], ["11", "Bessa"], ["17", "Bessa+Sul"], ["18", "Bessa"]]}, "2027-08": {"dias": 5, "Bessa": 525.0, "Sul": 225.0, "datas": [["06", "Bessa"], ["12", "Bessa+Sul"], ["13", "Bessa"], ["19", "Bessa+Sul"], ["26", "Bessa+Sul"]]}, "2027-09": {"dias": 7, "Bessa": 750.0, "Sul": 300.0, "datas": [["02", "Bessa+Sul"], ["09", "Bessa+Sul"], ["10", "Bessa"], ["16", "Bessa+Sul"], ["17", "Bessa"], ["24", "Bessa"], ["30", "Bessa+Sul"]]}, "2027-10": {"dias": 8, "Bessa": 975.0, "Sul": 225.0, "datas": [["01", "Bessa"], ["07", "Bessa+Sul"], ["08", "Bessa"], ["14", "Bessa+Sul"], ["15", "Bessa"], ["22", "Bessa"], ["28", "Bessa+Sul"], ["29", "Bessa"]]}, "2027-11": {"dias": 6, "Bessa": 675.0, "Sul": 225.0, "datas": [["04", "Bessa+Sul"], ["05", "Bessa"], ["11", "Bessa+Sul"], ["12", "Bessa"], ["18", "Bessa+Sul"], ["19", "Bessa"]]}, "2027-12": {"dias": 3, "Bessa": 300.0, "Sul": 150.0, "datas": [["02", "Bessa+Sul"], ["09", "Bessa+Sul"], ["17", "Bessa"]]}}, "Diogo Gomes": {"2027-01": {"dias": 3, "Bessa": 300.0, "Sul": 150.0, "datas": [["22", "Bessa+Sul"], ["28", "Bessa"], ["29", "Bessa+Sul"]]}, "2027-02": {"dias": 8, "Bessa": 900.0, "Sul": 300.0, "datas": [["04", "Bessa"], ["05", "Bessa+Sul"], ["11", "Bessa"], ["12", "Bessa+Sul"], ["18", "Bessa"], ["19", "Bessa+Sul"], ["25", "Bessa"], ["26", "Bessa+Sul"]]}, "2027-03": {"dias": 6, "Bessa": 675.0, "Sul": 225.0, "datas": [["04", "Bessa"], ["05", "Bessa+Sul"], ["11", "Bessa"], ["12", "Bessa+Sul"], ["18", "Bessa"], ["19", "Bessa+Sul"]]}, "2027-04": {"dias": 8, "Bessa": 900.0, "Sul": 300.0, "datas": [["01", "Bessa"], ["02", "Bessa+Sul"], ["08", "Bessa"], ["09", "Bessa+Sul"], ["15", "Bessa"], ["16", "Bessa+Sul"], ["22", "Bessa"], ["23", "Bessa+Sul"]]}, "2027-05": {"dias": 5, "Bessa": 450.0, "Sul": 300.0, "datas": [["07", "Bessa+Sul"], ["13", "Bessa"], ["14", "Bessa+Sul"], ["21", "Bessa+Sul"], ["28", "Bessa+Sul"]]}, "2027-06": {"dias": 6, "Bessa": 675.0, "Sul": 225.0, "datas": [["03", "Bessa"], ["04", "Bessa+Sul"], ["10", "Bessa"], ["11", "Bessa+Sul"], ["17", "Bessa"], ["18", "Bessa+Sul"]]}, "2027-08": {"dias": 6, "Bessa": 675.0, "Sul": 225.0, "datas": [["12", "Bessa"], ["13", "Bessa+Sul"], ["19", "Bessa"], ["20", "Bessa+Sul"], ["26", "Bessa"], ["27", "Bessa+Sul"]]}, "2027-09": {"dias": 6, "Bessa": 600.0, "Sul": 300.0, "datas": [["03", "Bessa+Sul"], ["09", "Bessa"], ["10", "Bessa+Sul"], ["17", "Bessa+Sul"], ["24", "Bessa+Sul"], ["30", "Bessa"]]}, "2027-10": {"dias": 8, "Bessa": 900.0, "Sul": 300.0, "datas": [["01", "Bessa+Sul"], ["07", "Bessa"], ["08", "Bessa+Sul"], ["14", "Bessa"], ["15", "Bessa+Sul"], ["21", "Bessa"], ["28", "Bessa"], ["29", "Bessa+Sul"]]}, "2027-11": {"dias": 7, "Bessa": 825.0, "Sul": 225.0, "datas": [["04", "Bessa"], ["05", "Bessa+Sul"], ["11", "Bessa"], ["12", "Bessa+Sul"], ["18", "Bessa"], ["19", "Bessa+Sul"], ["25", "Bessa"]]}, "2027-12": {"dias": 4, "Bessa": 525.0, "Sul": 75.0, "datas": [["02", "Bessa"], ["10", "Bessa+Sul"], ["16", "Bessa"], ["30", "Bessa"]]}}}}};
let CG_VAL = null, CG_ERR = '', CG_PROMISE = null;
const cgState = {aba:'total', dmes:null, dfal:false, q:'', uni:'Ambas', ord:'nome', mes:null};
const CG_MESES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const cgBRL = v => (v == null || isNaN(v)) ? '—' : v.toLocaleString('pt-BR', {style:'currency', currency:'BRL'});
const cgNum = v => (+v).toLocaleString('pt-BR', {maximumFractionDigits:1});
const cgPodeEditar = () => USER && USER.login === 'arthur';
function cgUnis() { return UNITS.length === 1 ? UNITS : (cgState.uni === 'Ambas' ? ['Bessa','Sul'] : [cgState.uni]); }
function cgReceber(r) { CG_VAL = (r && r.valores) || {}; CG_DIV = (r && r.divisao) || []; CG_EDIV = (r && r.edita_divisao) || []; CG_OC = (r && r.ocorr) || []; }
async function cgCarregar(force) {
  if (CG_VAL && !force) return;
  if (!CG_PROMISE) CG_PROMISE = rpc('carga_dados').then(r => { cgReceber(r); CG_ERR = ''; }).catch(e => { CG_ERR = e.message; CG_VAL = {}; }).finally(() => { CG_PROMISE = null; });
  return CG_PROMISE;
}
function cgLinhas() {
  const us = cgUnis(), q = cgState.q.trim().toLowerCase();
  let L = CG_DATA.professores.filter(p => us.some(u => p.sem[u] > 0));
  if (q) L = L.filter(p => (p.nome + ' ' + p.disc.join(' ')).toLowerCase().includes(q));
  L = L.map(p => {
    const v = CG_VAL && CG_VAL[p.nome] != null ? +CG_VAL[p.nome] : null;
    const m = {}; us.forEach(u => m[u] = p.sem[u] * 4);
    const mt = us.reduce((a, u) => a + m[u], 0);
    const s = {}; us.forEach(u => s[u] = v == null ? null : m[u] * v);
    return {p, v, m, mt, s, st: v == null ? null : mt * v};
  });
  const o = cgState.ord;
  L.sort((a, b) => o === 'carga' ? b.mt - a.mt : o === 'salario' ? (b.st || -1) - (a.st || -1) : a.p.nome.localeCompare(b.p.nome, 'pt'));
  return L;
}
function tabCarga(root) {
  if (!CG_VAL) { root.appendChild(el('div', {class:'notice'}, 'Carregando os valores da hora-aula…')); cgCarregar().then(() => state.tab === 'carga' && render()); return; }
  const us = cgUnis(), dupla = us.length === 2, edit = cgPodeEditar();
  const abas = el('div', {}, fiAbas('cgAba', [['total', 'Pagamento total'], ['divisao', 'Salário, FGTS e premiação']], cgState.aba)); root.appendChild(abas);
  abas.onclick = e => { const b = e.target.closest('button'); if (b) { cgState.aba = b.dataset.k; render(); } };
  if (cgState.aba === 'divisao') { const w = el('div', {class:'cg'}); root.appendChild(w); if (CG_ERR) { w.innerHTML = `<div class="notice">Não foi possível carregar os valores: ${esc(CG_ERR)}</div>`; return; } fiTelaDivisao(w); return; }
  const L = cgLinhas();
  const tot = {m:{}, s:{}}; us.forEach(u => { tot.m[u] = L.reduce((a, r) => a + r.m[u], 0); tot.s[u] = L.reduce((a, r) => a + (r.s[u] || 0), 0); });
  const totM = us.reduce((a, u) => a + tot.m[u], 0), totS = us.reduce((a, u) => a + tot.s[u], 0);
  const semValor = L.filter(r => r.v == null).length;
  const wrap = el('div', {class:'cg'});
  const card = (t, v, s) => `<div class="cg-card"><span>${t}</span><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`;
  let cards = card('Professores', L.length, dupla ? `${L.filter(r => r.p.sem.Bessa > 0 && r.p.sem.Sul > 0).length} nas duas unidades` : 'Habilis ' + us[0]);
  us.forEach(u => cards += card('Carga mensal · ' + u, cgNum(tot.m[u]) + ' h/a', cgNum(tot.m[u] / 4) + ' h/a por semana'));
  us.forEach(u => cards += card('Pagamento total · ' + u, cgBRL(tot.s[u]), ''));
  if (dupla) cards += card('Pagamento total · Unidades', cgBRL(totS), '');
  const aviso = semValor ? `<div class="cg-aviso">${semValor} professor${semValor > 1 ? 'es' : ''} sem valor da hora-aula${edit ? ': digite o valor na coluna amarela' : ''}. A folha só soma quem tem valor.</div>` : '';
  const filtroU = UNITS.length === 2 ? `<div class="cg-seg" id="cgUni">${['Ambas','Bessa','Sul'].map(u => `<button data-u="${u}" class="${cgState.uni === u ? 'on' : ''}">${u}</button>`).join('')}</div>` : '';
  const ords = [['nome','Nome'],['carga','Maior carga'],['salario','Maior pagamento']];
  const tools = `<div class="cg-tools">${filtroU}<input id="cgQ" type="search" placeholder="Buscar professor ou disciplina" value="${esc(cgState.q)}">
    <select id="cgOrd">${ords.map(([k, n]) => `<option value="${k}"${cgState.ord === k ? ' selected' : ''}>Ordenar: ${n}</option>`).join('')}</select>
    <button class="cg-btn" id="cgCsv">Baixar planilha (CSV)</button><span class="cg-ver">Horário de ${CG_DATA.versao}</span></div>`;
  const hU = us.map(u => `<th class="n u-${u.toLowerCase()}">Aulas/semana<br>${u}</th>`).join('') + us.map(u => `<th class="n u-${u.toLowerCase()}">Carga mensal<br>${u}</th>`).join('') + (dupla ? '<th class="n">Carga mensal<br>total</th>' : '');
  const hS = us.map(u => `<th class="n u-${u.toLowerCase()}">Pagamento<br>${u}</th>`).join('') + (dupla ? '<th class="n">Pagamento<br>total</th>' : '');
  const rows = L.map(r => {
    const ambas = r.p.sem.Bessa > 0 && r.p.sem.Sul > 0;
    const val = edit ? `<input class="cg-in" type="text" inputmode="decimal" data-p="${esc(r.p.nome)}" value="${r.v == null ? '' : r.v.toLocaleString('pt-BR', {minimumFractionDigits:2, maximumFractionDigits:2})}" placeholder="R$ 0,00">` : cgBRL(r.v);
    const tr = us.map(u => (r.p.turmas[u].length || (r.p.jan || {})[u]) ? `<span class="cg-t u-${u.toLowerCase()}">${u}: ${r.p.turmas[u].join(', ')}${(r.p.jan || {})[u] ? `${r.p.turmas[u].length ? ' · ' : ''}+${(r.p.jan || {})[u]} h janela remunerada` : ''}</span>` : '').filter(x => x).join(' ');
    return `<tr><td class="cg-nome"><b>${esc(r.p.nome)}</b>${ambas && dupla ? '<span class="cg-amb">2 unidades</span>' : ''}<small>${esc(r.p.disc.join(' · '))}</small><small class="cg-tt">${tr}</small></td>`
      + us.map(u => `<td class="n">${r.p.sem[u] ? cgNum(r.p.sem[u]) : '—'}</td>`).join('')
      + us.map(u => `<td class="n">${r.m[u] ? cgNum(r.m[u]) : '—'}</td>`).join('')
      + (dupla ? `<td class="n b">${cgNum(r.mt)}</td>` : '')
      + `<td class="n cg-v">${val}</td>`
      + us.map(u => `<td class="n">${r.m[u] ? cgBRL(r.s[u]) : '—'}</td>`).join('')
      + (dupla ? `<td class="n b">${cgBRL(r.st)}</td>` : '') + '</tr>';
  }).join('');
  const foot = `<tr class="cg-tot"><td>Total (${L.length} professores)</td>` + us.map(u => `<td class="n">${cgNum(tot.m[u] / 4)}</td>`).join('') + us.map(u => `<td class="n">${cgNum(tot.m[u])}</td>`).join('')
    + (dupla ? `<td class="n">${cgNum(totM)}</td>` : '') + '<td></td>' + us.map(u => `<td class="n">${cgBRL(tot.s[u])}</td>`).join('') + (dupla ? `<td class="n">${cgBRL(totS)}</td>` : '') + '</tr>';
  wrap.innerHTML = `<div class="cg-cards">${cards}</div>${aviso}${CG_ERR ? `<div class="notice">Não foi possível carregar os valores: ${esc(CG_ERR)}</div>` : ''}${cgConsolidado(us, dupla)}<h3 class="cg-h3">Folha por professor <small class="muted">pelo horário, sem faltas nem aulas extras</small></h3>${tools}
    <div class="cg-scroll"><table class="cg-tab"><thead><tr><th>Professor</th>${hU}<th class="n cg-v">Valor da<br>hora-aula</th>${hS}</tr></thead><tbody>${rows}</tbody><tfoot>${foot}</tfoot></table></div>
    ${cgAjuda(us, dupla)}
    <details class="cg-como"><summary>Como a carga foi contada</summary><ul>
      <li>Vem direto dos Horários 2027 (a mesma grade do PDF e do app Horários). Quando o horário muda, esta tabela muda junto.</li>
      <li>Cada aula da grade (bloco de 1h40, ou de 2h na sexta da 3ª série) conta 2 horas-aula. A 2ª aula do 6º ao 8º, dividida pelo intervalo, também conta 2.</li>
      <li>Educação Física da tarde (9º, 1ª e 2ª juntos) conta 2 horas-aula, uma vez só. Inglês/Espanhol da 3ª série (15h–16h) conta 1.</li>
      <li>Aulas que alternam entre dois professores (Inglês ↔ Escola da Inteligência; Inglês ↔ Espanhol entre as unidades) são divididas entre eles, porque cada um dá metade das semanas.</li>
      <li>Produção Textual Assistida (Auxiliar de Coordenação) e o Simulado da 3ª série não entram.</li>
      <li>Carga mensal = carga semanal × 4. Pagamento total = carga mensal × valor da hora-aula (o mesmo valor nas duas unidades). Janelas de aula remuneradas (2 h semanais: Thiago Travassos e João Marcelo no Bessa, Max Galvão na Sul) entram na carga semanal, mas não aparecem nos Horários. Outros acordos individuais (projetos, compensações) não estão incluídos.</li>
    </ul></details>`;
  root.appendChild(wrap);
  const q = wrap.querySelector('#cgQ'); q.oninput = () => { cgState.q = q.value; const pos = q.selectionStart; render(); const n = $('#cgQ'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } };
  wrap.querySelector('#cgOrd').onchange = e => { cgState.ord = e.target.value; render(); };
  const su = wrap.querySelector('#cgUni'); if (su) su.onclick = e => { const b = e.target.closest('button'); if (b) { cgState.uni = b.dataset.u; render(); } };
  wrap.querySelector('#cgCsv').onclick = () => cgCsv(L, us, dupla);
  const sm = wrap.querySelector('#cgMes'); if (sm) sm.onchange = e => { cgState.mes = e.target.value; render(); };
  wrap.querySelectorAll('.cg-in').forEach(inp => {
    const salvar = async () => {
      const txt = inp.value.trim().replace(/[R$\s]/g, '').replace(/\./g, '').replace(',', '.');
      const v = txt === '' ? null : Number(txt);
      if (txt !== '' && (!isFinite(v) || v < 0)) { inp.classList.add('err'); return; }
      const nome = inp.dataset.p, ant = CG_VAL[nome] == null ? null : +CG_VAL[nome];
      if (v === ant) return;
      const p = CG_DATA.professores.find(x => x.nome === nome);
      inp.disabled = true;
      try { const r = await rpc('carga_salvar', {p_professor: nome, p_valor: v, p_unidades: ['Bessa','Sul'].filter(u => p.sem[u] > 0)}); cgReceber(r); render(); }
      catch (e) { inp.disabled = false; inp.classList.add('err'); alertMsg('Não foi possível salvar: ' + e.message); }
    };
    inp.addEventListener('change', salvar);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); });
  });
}


function cgConsolidado(us, dupla) {
  const A = CG_DATA.ajuda || {professores:[], meses:{}};
  const MES = ['01','02','03','04','05','06','07','08','09','10','11','12'].map(m => '2027-' + m);
  const sal = (m, u) => CG_DATA.professores.reduce((a, p) => a + (fiPag(p, u, m).total || 0), 0);
  const aj = (m, u) => A.professores.reduce((a, n) => a + (((A.meses[n] || {})[m] || {})[u] || 0), 0);
  const semValor = CG_DATA.professores.filter(p => us.some(u => p.sem[u] > 0) && (!CG_VAL || CG_VAL[p.nome] == null)).length;
  const T = {}; us.forEach(u => T[u] = {s:0, a:0});
  const rows = MES.map(m => {
    let tot = 0;
    const cel = us.map(u => { const a = aj(m, u), sl = sal(m, u), t = sl + a; T[u].s += sl; T[u].a += a; tot += t;
      return `<td class="n">${cgBRL(sl)}</td><td class="n">${a ? cgBRL(a) : '—'}</td><td class="n b">${cgBRL(t)}</td>`; }).join('');
    return `<tr><td><b>${CG_MESES[+m.slice(5) - 1]}</b></td>${cel}${dupla ? `<td class="n b">${cgBRL(tot)}</td>` : ''}</tr>`;
  }).join('');
  const totG = us.reduce((a, u) => a + T[u].s + T[u].a, 0);
  const foot = `<tr class="cg-tot"><td>Ano 2027</td>${us.map(u => `<td class="n">${cgBRL(T[u].s)}</td><td class="n">${cgBRL(T[u].a)}</td><td class="n">${cgBRL(T[u].s + T[u].a)}</td>`).join('')}${dupla ? `<td class="n">${cgBRL(totG)}</td>` : ''}</tr>`;
  const h1 = us.map(u => `<th colspan="3" class="cg-grp u-${u.toLowerCase()}">Habilis ${u}</th>`).join('') + (dupla ? '<th></th>' : '');
  const h2 = us.map(u => `<th class="n">Pagamento total</th><th class="n">Ajuda de custo</th><th class="n">Folha do mês</th>`).join('') + (dupla ? '<th class="n">Total<br>das unidades</th>' : '');
  return `<section class="cg-aj"><div class="cg-aj-h"><h3>Folha consolidada por unidade, mês a mês</h3><span>Pagamento total dos professores + ajuda de custo de Campina Grande</span></div>
    ${semValor ? `<div class="cg-aviso">O Pagamento total só soma os professores com valor da hora-aula preenchido (faltam ${semValor}).</div>` : ''}
    <div class="cg-scroll"><table class="cg-tab cg-cons"><thead><tr><th></th>${h1}</tr><tr><th>Mês</th>${h2}</tr></thead><tbody>${rows}</tbody><tfoot>${foot}</tfoot></table></div>
    <p class="cg-nota">Pagamento total = carga mensal (semanal × 4) × valor da hora-aula, igual em todos os meses, inclusive janeiro e julho, menos as faltas sem atestado e mais as aulas extras do mês. A ajuda de custo varia com os dias de aula de cada mês (em julho não há aulas). O Pagamento total já inclui salário, FGTS e premiação (veja a divisão na outra aba). 13º, férias e INSS não estão incluídos.</p>
  </section>`;
}
function cgSalario(nome, us, mes) {
  const p = CG_DATA.professores.find(x => x.nome === nome), v = CG_VAL && CG_VAL[nome] != null ? +CG_VAL[nome] : null;
  const s = {}; us.forEach(u => s[u] = (p && v != null) ? fiPag(p, u, mes).total : null); return s;
}
function cgAjuda(us, dupla) {
  const A = CG_DATA.ajuda; if (!A) return '';
  const meses = Object.keys(Object.assign({}, ...A.professores.map(n => A.meses[n] || {}))).sort();
  if (!cgState.mes || !meses.includes(cgState.mes)) { const hoje = new Date().toISOString().slice(0, 7); cgState.mes = meses.includes(hoje) ? hoje : meses[0]; }
  const M = cgState.mes, nomeMes = m => CG_MESES[+m.slice(5) - 1] + ' ' + m.slice(0, 4);
  const profs = A.professores.filter(n => us.some(u => Object.values(A.meses[n] || {}).some(r => r[u] > 0)));
  if (!profs.length) return '';
  const val = (n, m, u) => { const r = (A.meses[n] || {})[m]; return r ? r[u] : 0; };
  const sum = (arr) => arr.reduce((a, b) => a + (b || 0), 0);
  const sel = `<select id="cgMes">${meses.map(m => `<option value="${m}"${m === M ? ' selected' : ''}>${nomeMes(m)}</option>`).join('')}</select>`;
  const hA = us.map(u => `<th class="n u-${u.toLowerCase()}">Ajuda<br>${u}</th>`).join('') + (dupla ? '<th class="n">Ajuda<br>total</th>' : '');
  const hP = us.map(u => `<th class="n u-${u.toLowerCase()}">A pagar<br>${u}</th>`).join('') + (dupla ? '<th class="n">A pagar<br>total</th>' : '');
  const T = {a:{}, s:{}}; us.forEach(u => { T.a[u] = 0; T.s[u] = 0; }); let semSal = false, diasTot = 0;
  const rows = profs.map(n => {
    const r = (A.meses[n] || {})[M] || {dias:0, datas:[]}, sal = cgSalario(n, us, M);
    const a = {}; us.forEach(u => { a[u] = r[u] || 0; T.a[u] += a[u]; if (sal[u] == null) semSal = true; else T.s[u] += sal[u]; });
    const dias = r.datas.filter(([d, w]) => us.some(u => w.includes(u)));
    diasTot += dias.length;
    const datas = dias.map(([d, w]) => `${d}${w.includes('+') ? '<sup>B+S</sup>' : (dupla ? `<sup>${w[0]}</sup>` : '')}`).join(', ');
    const pagar = u => sal[u] == null ? null : sal[u] + a[u];
    const ondeTxt = Object.entries(A.onde[n]).map(([d, l]) => `${d}: ${l.join(' e ')}`).join(' · ');
    return `<tr><td class="cg-nome"><b>${esc(n)}</b><small>${esc(ondeTxt)}</small><small class="cg-tt">${dias.length} dia${dias.length === 1 ? '' : 's'} em ${CG_MESES[+M.slice(5) - 1].toLowerCase()}${datas ? ': ' + datas : ''}</small></td>`
      + `<td class="n">${dias.length}</td>`
      + us.map(u => `<td class="n">${cgBRL(a[u])}</td>`).join('') + (dupla ? `<td class="n b">${cgBRL(sum(us.map(u => a[u])))}</td>` : '')
      + us.map(u => `<td class="n">${cgBRL(sal[u])}</td>`).join('')
      + us.map(u => `<td class="n">${cgBRL(pagar(u))}</td>`).join('') + (dupla ? `<td class="n b">${us.some(u => sal[u] == null) ? '—' : cgBRL(sum(us.map(pagar)))}</td>` : '') + '</tr>';
  }).join('');
  const foot = `<tr class="cg-tot"><td>Total no mês</td><td class="n">${diasTot}</td>` + us.map(u => `<td class="n">${cgBRL(T.a[u])}</td>`).join('') + (dupla ? `<td class="n">${cgBRL(sum(us.map(u => T.a[u])))}</td>` : '')
    + us.map(u => `<td class="n">${semSal ? '—' : cgBRL(T.s[u])}</td>`).join('') + us.map(u => `<td class="n">${semSal ? '—' : cgBRL(T.s[u] + T.a[u])}</td>`).join('') + (dupla ? `<td class="n">${semSal ? '—' : cgBRL(sum(us.map(u => T.s[u] + T.a[u])))}</td>` : '') + '</tr>';
  const hS = us.map(u => `<th class="n u-${u.toLowerCase()}">Pagamento<br>${u}</th>`).join('');
  /* resumo do ano: ajuda por mês */
  const anoRows = profs.map(n => `<tr><td><b>${esc(n)}</b></td>${meses.map(m => `<td class="n">${cgBRL(sum(us.map(u => val(n, m, u))))}</td>`).join('')}<td class="n b">${cgBRL(sum(meses.map(m => sum(us.map(u => val(n, m, u))))))}</td></tr>`).join('');
  const anoU = us.map(u => `<tr class="cg-sub"><td>Paga a unidade ${u}</td>${meses.map(m => `<td class="n">${cgBRL(sum(profs.map(n => val(n, m, u))))}</td>`).join('')}<td class="n b">${cgBRL(sum(meses.map(m => sum(profs.map(n => val(n, m, u))))))}</td></tr>`).join('');
  const anoT = dupla ? `<tr class="cg-tot"><td>Total</td>${meses.map(m => `<td class="n">${cgBRL(sum(profs.map(n => sum(us.map(u => val(n, m, u))))))}</td>`).join('')}<td class="n">${cgBRL(sum(meses.map(m => sum(profs.map(n => sum(us.map(u => val(n, m, u))))))))}</td></tr>` : '';
  return `<section class="cg-aj"><div class="cg-aj-h"><h3>Ajuda de custo · professores de Campina Grande</h3><span>R$ ${A.valor_dia} por dia em que vêm dar aula</span>${sel}</div>
    ${semSal ? '<div class="cg-aviso">O total a pagar soma o Pagamento total do mês (carga mensal × valor da hora-aula). Enquanto a hora-aula não for preenchida, aparece "—".</div>' : ''}
    <div class="cg-scroll"><table class="cg-tab"><thead><tr><th>Professor</th><th class="n">Dias</th>${hA}${hS}${hP}</tr></thead><tbody>${rows}</tbody><tfoot>${foot}</tfoot></table></div>
    <h4 class="cg-h4">Ajuda de custo no ano, mês a mês</h4>
    <div class="cg-scroll"><table class="cg-tab cg-ano"><thead><tr><th>Professor</th>${meses.map(m => `<th class="n">${CG_MESES[+m.slice(5) - 1].slice(0, 3)}</th>`).join('')}<th class="n">Ano</th></tr></thead><tbody>${anoRows}${anoU}</tbody><tfoot>${anoT}</tfoot></table></div>
    <p class="cg-nota">Paga a unidade onde o professor dá aula naquele dia; se dá aula nas duas no mesmo dia, o valor é dividido igualmente (B+S). Dias contados do Calendário 2027: dias de aula, sextas de simulado da 3ª série (de manhã há aula) e a semana de AE1 do 9º à 2ª. Não contam feriados, recessos, férias, eventos (Jogos Internos, Geekie Games, Habilis Tank), reposição, recuperação, provas finais e as sextas de AE2 do 9º à 2ª (só prova). Julho não tem aulas.</p>
  </section>`;
}
function alertMsg(m) { const n = el('div', {class:'notice'}, esc(m)); const main = $('#main'); main.prepend(n); setTimeout(() => n.remove(), 5000); }
function cgCsv(L, us, dupla) {
  const f = v => v == null ? '' : String(Math.round(v * 100) / 100).replace('.', ',');
  const H = ['Professor', 'Disciplinas'].concat(us.map(u => 'Aulas/semana ' + u), us.map(u => 'Carga mensal ' + u), dupla ? ['Carga mensal total'] : [], ['Valor hora-aula'], us.map(u => 'Pagamento total ' + u), dupla ? ['Pagamento total das unidades'] : []);
  const R = L.map(r => [r.p.nome, r.p.disc.join(' / ')].concat(us.map(u => f(r.p.sem[u])), us.map(u => f(r.m[u])), dupla ? [f(r.mt)] : [], [f(r.v)], us.map(u => f(r.s[u])), dupla ? [f(r.st)] : []));
  const csv = '﻿' + [H].concat(R).map(l => l.map(c => /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c).join(';')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], {type:'text/csv;charset=utf-8'})); a.download = 'Carga_Horaria_2027_Habilis.csv'; a.click();
}
(function cgCss() {
  const s = document.createElement('style');
  s.textContent = `
  .cg-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px;margin-bottom:12px}
  .cg-card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:2px}
  .cg-card span{font-size:.74rem;color:var(--ink-2);text-transform:uppercase;letter-spacing:.04em}.cg-card b{font-size:1.25rem}.cg-card small{color:var(--ink-2);font-size:.76rem}
  .cg-aviso{background:color-mix(in srgb,#fbb030 18%,var(--card));border:1px solid color-mix(in srgb,#fbb030 50%,var(--line));border-radius:10px;padding:8px 12px;font-size:.86rem;margin-bottom:10px}
  .cg-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px}
  .cg-tools input[type=search],.cg-tools select{padding:7px 10px;border:1px solid var(--line);border-radius:9px;background:var(--surface);color:var(--ink);font-size:.88rem}
  .cg-tools input[type=search]{min-width:240px}
  .cg-seg{display:inline-flex;border:1px solid var(--line);border-radius:9px;overflow:hidden}.cg-seg button{border:0;background:var(--surface);color:var(--ink-2);padding:7px 12px;font-size:.86rem;cursor:pointer}.cg-seg button.on{background:var(--ink);color:var(--card)}
  .cg-btn{border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:9px;padding:7px 12px;font-size:.86rem;cursor:pointer}
  .cg-ver{margin-left:auto;font-size:.76rem;color:var(--ink-2)}
  .cg-scroll{overflow:auto;border:1px solid var(--line);border-radius:12px;background:var(--card)}
  .cg-tab{width:100%;border-collapse:collapse;font-size:.86rem}
  .cg-tab th{position:sticky;top:0;background:var(--card);text-align:left;font-size:.72rem;text-transform:uppercase;letter-spacing:.03em;color:var(--ink-2);padding:9px 10px;border-bottom:2px solid var(--line);white-space:nowrap}
  .cg-tab th.u-bessa{box-shadow:inset 0 3px 0 #51a8b1}.cg-tab th.u-sul{box-shadow:inset 0 3px 0 #a53692}
  .cg-tab td{padding:8px 10px;border-bottom:1px solid var(--line);vertical-align:top}
  .cg-tab .n{text-align:right;white-space:nowrap}.cg-tab .b{font-weight:700}
  .cg-nome b{display:block}.cg-nome small{display:block;color:var(--ink-2);font-size:.76rem;margin-top:1px}
  .cg-tt .cg-t{display:inline-block;margin-right:6px}.cg-t.u-bessa{color:#2f8a93}.cg-t.u-sul{color:#a53692}
  .cg-amb{display:inline-block;font-size:.66rem;font-weight:700;background:color-mix(in srgb,#fbb030 30%,var(--card));border-radius:20px;padding:1px 7px;margin-left:6px;vertical-align:1px}
  .cg-nome b{display:inline}
  td.cg-v,th.cg-v{background:color-mix(in srgb,#fbb030 12%,var(--card))}
  .cg-in{width:104px;text-align:right;padding:5px 8px;border:1px solid var(--line);border-radius:7px;background:var(--surface);color:var(--ink);font-size:.86rem}
  .cg-in.err{border-color:#d93838;outline:1px solid #d93838}
  .cg-tot td{font-weight:700;border-top:2px solid var(--line);background:var(--surface)}
  .cg-aj{margin-top:22px}.cg-aj:first-of-type{margin-top:4px}.cg-h3{margin:22px 0 10px;font-size:1.05rem}
  .cg-cons th.cg-grp{text-align:center;color:var(--ink)}.cg-cons th.u-bessa{box-shadow:inset 0 3px 0 #51a8b1}.cg-cons th.u-sul{box-shadow:inset 0 3px 0 #a53692}.cg-aj-h{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-bottom:10px}.cg-aj-h h3{margin:0;font-size:1.05rem}.cg-aj-h span{color:var(--ink-2);font-size:.84rem}
  .cg-aj-h select{margin-left:auto;padding:7px 10px;border:1px solid var(--line);border-radius:9px;background:var(--surface);color:var(--ink);font-size:.88rem}
  .cg-h4{margin:16px 0 8px;font-size:.92rem}.cg-ano td,.cg-ano th{font-size:.8rem;padding:7px 8px}.cg-sub td{color:var(--ink-2);background:var(--surface)}
  .cg-nota{font-size:.8rem;color:var(--ink-2);margin:8px 0 0}.cg-tt sup{font-size:.62rem;color:var(--ink-2)}
  .cg-como{margin-top:12px;font-size:.84rem;color:var(--ink-2)}.cg-como summary{cursor:pointer;font-weight:600;color:var(--ink)}.cg-como li{margin:4px 0}`;
  document.head.appendChild(s);
})();
