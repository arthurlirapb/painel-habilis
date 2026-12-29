/* Comercial: CRM Bessa e CRM Sul dentro do Painel. A página é crm.html, com o desenho e os comandos de sempre;
   o banco confere quem tem cada app (pn_crm). */
function tabCrm(root) {
  const un = state.tab === 'crm_bessa' ? 'bessa' : 'sul';
  root.appendChild(el('iframe', {src:'crm.html?v=1&un=' + un, title:'CRM de Matrículas ' + (un === 'bessa' ? 'Bessa' : 'Sul'), allow:'clipboard-write', style:'width:100%;height:calc(100vh - 110px);min-height:620px;border:1px solid var(--line);border-radius:12px;background:#fff;display:block'}));
}
async function trocarSenhaCrm(nova) {
  if (SESSION.via === 'google') throw new Error('você entrou com o Google. Saia e entre com usuário e senha para trocar.');
  await trocarSenha(nova);
}
