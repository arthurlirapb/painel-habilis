(function(){'use strict';
var SB='https://lnwkkomjfidfqqsxtznd.supabase.co',K='__ANON__',T='';
if(!/lizeedu\.com\.br$/i.test(location.hostname)){alert('Este favorito funciona dentro da Lize (app.lizeedu.com.br). Abra a Lize logado e clique de novo.');return;}
if(window.__habLizeRodando){alert('A atualização já está rodando nesta aba.');return;}
T=(prompt('Cole o código gerado no Painel (botão Atualizar):')||'').trim();if(!T)return;
window.__habLizeRodando=true;
var box=document.createElement('div');
box.setAttribute('style','position:fixed;right:16px;bottom:16px;z-index:2147483647;width:330px;background:#11161d;color:#e7edf5;font:13px/1.45 system-ui,sans-serif;border-radius:12px;box-shadow:0 10px 40px rgba(0,0,0,.45);overflow:hidden');
box.innerHTML='<div style="padding:10px 14px;background:#1b2430;font-weight:700;display:flex;align-items:center;gap:8px"><span style="width:9px;height:9px;border-radius:50%;background:#51a8b1;display:inline-block"></span>Atualizando as Avaliações (Lize)</div><div id="hlF" style="padding:10px 14px 4px;font-weight:600"></div><div style="padding:0 14px 8px"><div style="height:6px;background:#263041;border-radius:99px;overflow:hidden"><div id="hlB" style="height:100%;width:0%;background:#52a8b0;transition:width .3s"></div></div></div><div id="hlL" style="padding:0 14px 12px;max-height:190px;overflow:auto;color:#9fb0c4;font-size:12px"></div>';
document.documentElement.appendChild(box);
var F=box.querySelector('#hlF'),B=box.querySelector('#hlB'),L=box.querySelector('#hlL');
function fase(t){F.textContent=t;}
function bar(p){B.style.width=Math.max(0,Math.min(100,p))+'%';}
function log(t){var d=document.createElement('div');d.textContent=t;L.appendChild(d);L.scrollTop=L.scrollHeight;}
function fim(ok,t){fase(t);B.style.background=ok?'#3fa96b':'#d64545';bar(100);window.__habLizeRodando=false;if(ok){log('Pode voltar para o painel — ele recarrega sozinho.');setTimeout(function(){box.remove();},30000);}}
function sleep(ms){return new Promise(function(r){setTimeout(r,ms);});}
function hoje(){return new Date(Date.now()-108e5).toISOString().slice(0,10);}
function hdr(x){var h={apikey:K,Authorization:'Bearer '+K,'Content-Type':'application/json'};for(var k in x||{})h[k]=x[k];return h;}
async function rpcSB(fn,args){var r=await fetch(SB+'/rest/v1/rpc/'+fn,{method:'POST',headers:hdr(),body:JSON.stringify(args)});var t=await r.text();if(!r.ok)throw new Error(fn+': '+t.slice(0,160));try{return JSON.parse(t);}catch(e){return t;}}
async function up(row){for(var i=0;i<3;i++){try{await rpcSB('atualizacao_enviar',{p_source:'lize',p_codigo:T,p_key:row.chunk_key,p_payload:row.payload});return;}catch(e){if(/Código/.test(e.message))throw e;}await sleep(1000);}throw new Error('falha ao enviar '+row.chunk_key);}
async function txt(u){var last=null;for(var i=0;i<3;i++){try{var r=await fetch(u,{credentials:'include'});if(r.ok)return await r.text();last='HTTP '+r.status;if(r.status===401||r.status===403)break;}catch(e){last=String(e).slice(0,80);}await sleep(800*(i+1));}throw new Error(last||'falha');}
var erros=[];
async function pool(items,n,fn){var i=0;await Promise.all(Array.from({length:n},async function(){while(i<items.length){var idx=i++;try{await fn(items[idx]);}catch(e){erros.push(String(e&&e.message||e).slice(0,100));}}}));}
/* a lista de cadernos traz, para cada um: pk, nome, situação (0 Elaborando, 1 Em análise, 2 Fechada,
   3 Revisão gráfica, 4 Revisão de texto, 5 Pronto para impressão, 6 Revisão de PDF, 7 Acessibilidade) e se já tem aplicação */
var RX=/pk:\s*"([0-9a-f-]{36})",\s*name:\s*"((?:[^"\\]|\\.)*)",\s*status:\s*(\d+),\s*hasActiveApplications:\s*(true|false)/g;
function lerPagina(h){var out=[],m;RX.lastIndex=0;while((m=RX.exec(h))){var n;try{n=JSON.parse('"'+m[2]+'"');}catch(e){n=m[2];}out.push({pk:m[1],n:n.normalize('NFC').replace(/\s+/g,' ').trim(),st:+m[3],app:m[4]==='true'?1:0});}return out;}
(async function(){
  await rpcSB('atualizacao_conferir',{p_source:'lize',p_codigo:T});
  fase('Conferindo a sessão da Lize…');bar(2);
  var h1=await txt('/provas/?q_name=2027&page=1');
  if(!/exams\s*:\s*\[/.test(h1))throw new Error('Não consegui ler a lista de cadernos. A sessão da Lize pode ter caído.');
  var cad=lerPagina(h1).filter(function(c){return /2027/.test(c.n);});
  fase('Lendo a lista de cadernos de 2027…');
  for(var p=2;p<200;p+=4){
    var lote=[p,p+1,p+2,p+3],vazio=false;
    var res=await Promise.all(lote.map(function(q){return txt('/provas/?q_name=2027&page='+q).then(lerPagina).catch(function(){return[];});}));
    res.forEach(function(r){if(!r.length)vazio=true;r.forEach(function(c){if(/2027/.test(c.n))cad.push(c);});});
    bar(2+Math.min(28,p/3));fase('Lendo a lista de cadernos… '+cad.length);
    if(vazio)break;
  }
  var vistos={};cad=cad.filter(function(c){if(vistos[c.pk])return false;vistos[c.pk]=1;return true;});
  log(cad.length+' cadernos de 2027 na Lize.');
  if(!cad.length)throw new Error('Nenhum caderno de 2027 encontrado — nada foi gravado.');
  fase('Lendo as questões entregues e aprovadas…');
  var feito=0;
  await pool(cad,6,async function(c){
    var j=JSON.parse(await txt('/provas/api/'+c.pk+'/question-status/'));var s=j.status||{};
    c.req=+s.requested||0;c.qc=+j.question_count||0;c.ap=+s.approved_and_use_later_questions||0;
    feito++;if(feito%20===0){bar(30+60*feito/cad.length);fase('Lendo as questões… '+feito+'/'+cad.length);}
  });
  var linhas=cad.map(function(c){return[c.pk,c.n,c.st,c.app,c.req==null?-1:c.req,c.qc==null?-1:c.qc,c.ap==null?-1:c.ap];});
  fase('Enviando para o painel…');bar(92);
  await rpcSB('atualizacao_preparar',{p_source:'lize',p_codigo:T});
  var partes=[],cur=[],len=2;linhas.forEach(function(a){var s=JSON.stringify(a).length+1;if(len+s>150000&&cur.length){partes.push(cur);cur=[];len=2;}cur.push(a);len+=s;});if(cur.length)partes.push(cur);
  for(var i=0;i<partes.length;i++){await up({source:'lize',chunk_key:i?('lz_v1_'+i):'lz_v1',payload:i?{cad:partes[i]}:{extraido_em:hoje(),gerado_em:new Date().toISOString(),campos:['pk','nome','situacao','aplicacao','pedidas','inseridas','aprovadas'],cad:partes[i]}});}
  fase('Publicando…');bar(96);
  var res2=await rpcSB('atualizacao_publicar',{p_source:'lize',p_codigo:T,p_data:hoje()});
  log('Retrato de '+(res2.extraido_em||hoje())+' gravado ('+res2.chunks+' bloco(s)).');
  if(erros.length)log('Avisos: '+erros.length+' consultas falharam.');
  fim(true,'Lize atualizada: '+cad.length+' cadernos.');
})().catch(function(e){fim(false,'Não deu certo.');log(String(e&&e.message||e).slice(0,300));log('Se a sessão caiu, entre de novo na Lize e clique no favorito.');});
})();
