(function(){'use strict';
var SB='https://lnwkkomjfidfqqsxtznd.supabase.co',K='__ANON__',T='';
if(!/medalhei\.com$/i.test(location.hostname)){alert('Este favorito funciona dentro do Medalhei Escolas (escolas.medalhei.com). Abra o Medalhei Escolas logado e clique de novo.');return;}
if(window.__habMedRodando){alert('A atualização já está rodando nesta aba.');return;}
T=(prompt('Cole o código gerado no Painel (botão Atualizar):')||'').trim();if(!T)return;
window.__habMedRodando=true;
var box=document.createElement('div');
box.setAttribute('style','position:fixed;right:16px;bottom:16px;z-index:2147483647;width:330px;background:#11161d;color:#e7edf5;font:13px/1.45 system-ui,sans-serif;border-radius:12px;box-shadow:0 10px 40px rgba(0,0,0,.45);overflow:hidden');
box.innerHTML='<div style="padding:10px 14px;background:#1b2430;font-weight:700;display:flex;align-items:center;gap:8px"><span style="width:9px;height:9px;border-radius:50%;background:#f9b233;display:inline-block"></span>Atualizando o Time Olímpico (Medalhei)</div><div id="hmF" style="padding:10px 14px 4px;font-weight:600"></div><div style="padding:0 14px 8px"><div style="height:6px;background:#263041;border-radius:99px;overflow:hidden"><div id="hmB" style="height:100%;width:0%;background:#52a8b0;transition:width .3s"></div></div></div><div id="hmL" style="padding:0 14px 12px;max-height:190px;overflow:auto;color:#9fb0c4;font-size:12px"></div>';
document.documentElement.appendChild(box);
var F=box.querySelector('#hmF'),B=box.querySelector('#hmB'),L=box.querySelector('#hmL');
function fase(t){F.textContent=t;}function bar(p){B.style.width=Math.max(0,Math.min(100,p))+'%';}
function log(t){var d=document.createElement('div');d.textContent=t;L.appendChild(d);L.scrollTop=L.scrollHeight;}
function fim(ok,t){fase(t);B.style.background=ok?'#3fa96b':'#d64545';bar(100);window.__habMedRodando=false;if(ok){log('Pode voltar para o painel — ele recarrega sozinho.');setTimeout(function(){box.remove();},30000);}}
function sleep(ms){return new Promise(function(r){setTimeout(r,ms);});}
function hoje(){return new Date(Date.now()-108e5).toISOString().slice(0,10);}
async function api(p){var last=null;for(var i=0;i<3;i++){try{var r=await fetch('https://api.medalhei.com/schools/'+p,{credentials:'include'});if(r.ok)return await r.json();last='HTTP '+r.status;if(r.status===401||r.status===403)break;}catch(e){last=String(e).slice(0,80);}await sleep(700*(i+1));}throw new Error(last||'falha');}
function hdr(x){var h={apikey:K,Authorization:'Bearer '+K,'Content-Type':'application/json'};for(var k in x||{})h[k]=x[k];return h;}
async function rpcSB(fn,args){var r=await fetch(SB+'/rest/v1/rpc/'+fn,{method:'POST',headers:hdr(),body:JSON.stringify(args)});var t=await r.text();if(!r.ok)throw new Error(fn+': '+t.slice(0,160));try{return JSON.parse(t);}catch(e){return t;}}
async function up(row){for(var i=0;i<3;i++){try{await rpcSB('atualizacao_enviar',{p_source:'medalhei',p_codigo:T,p_key:row.chunk_key,p_payload:row.payload});return;}catch(e){if(/Código/.test(e.message))throw e;}await sleep(1000);}throw new Error('falha ao enviar '+row.chunk_key);}
function porMes(data){var out={};Object.keys(data||{}).forEach(function(area){var m={};Object.keys(data[area]||{}).forEach(function(d){var k=d.slice(0,7);m[k]=(m[k]||0)+(+data[area][d]||0);});out[area]=m;});return out;}
async function pool(items,n,fn){var i=0;await Promise.all(Array.from({length:n},async function(){while(i<items.length){var idx=i++;try{await fn(items[idx]);}catch(e){erros.push(String(e&&e.message||e).slice(0,100));}}}));}
var erros=[];
(async function(){
  await rpcSB('atualizacao_conferir',{p_source:'medalhei',p_codigo:T});
  fase('Conferindo a sessão do Medalhei Escolas…');bar(3);
  var ESC=163;
  var lista=[],pag=1,tot=1;
  do{var j=await api('users/overview/'+ESC+'/0/?page='+pag+'&period=year&sort=name&order=asc');lista=lista.concat(j.items||[]);tot=j.num_pages||1;pag++;}while(pag<=tot&&pag<60);
  log(lista.length+' alunos cadastrados no Medalhei Escolas.');
  if(!lista.length)throw new Error('Nenhum aluno cadastrado no Medalhei Escolas — nada foi gravado.');
  fase('Lendo questões, aulas e medalhas de cada aluno…');
  var alunos=[],feito=0;
  await pool(lista,3,async function(a){
    var q=await api('users/'+a.id+'/completed-questions/?period=year').catch(function(){return null;});
    var w=await api('users/'+a.id+'/watched/?period=year').catch(function(){return null;});
    var m=await api('users/'+a.id+'/medals/?page=1').catch(function(){return null;});
    alunos.push({id:a.id,n:a.name,med:a.medals||0,q:a.questions||0,v:a.videos||0,i:a.interactions||0,rank:a.rank||null,last:a.last_access||null,
      qs:porMes(q&&q.data),vs:porMes(w&&w.data),medalhas:((m&&m.items)||[]).slice(0,40)});
    feito++;bar(5+80*feito/lista.length);if(feito%5===0)fase('Lendo alunos… '+feito+'/'+lista.length);
  });
  var acertos=await api('users/correct-questions/?period=year&school='+ESC).catch(function(){return null;});
  fase('Enviando para o painel…');bar(88);
  await rpcSB('atualizacao_preparar',{p_source:'medalhei',p_codigo:T});
  var partes=[],cur=[],len=2;alunos.forEach(function(a){var s=JSON.stringify(a).length+1;if(len+s>170000&&cur.length){partes.push(cur);cur=[];len=2;}cur.push(a);len+=s;});if(cur.length)partes.push(cur);
  for(var i=0;i<partes.length;i++){await up({source:'medalhei',chunk_key:i?('m_v1_'+i):'m_v1',payload:i?{alunos:partes[i]}:{extraido_em:hoje(),escola:ESC,acertos_escola:acertos&&acertos.data||null,alunos:partes[i]}});}
  fase('Publicando…');bar(95);
  var res=await rpcSB('atualizacao_publicar',{p_source:'medalhei',p_codigo:T,p_data:hoje()});
  log('Retrato de '+(res.extraido_em||hoje())+' gravado ('+res.chunks+' bloco(s)).');
  if(erros.length)log('Avisos: '+erros.length+' consultas falharam.');
  fim(true,'Medalhei atualizado: '+alunos.length+' alunos.');
})().catch(function(e){fim(false,'Não deu certo.');log(String(e&&e.message||e).slice(0,300));log('Se a sessão caiu, entre de novo no Medalhei Escolas e clique no favorito.');});
})();
