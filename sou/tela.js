// Papéis coloridos caindo devagar no fundo
const PAP=Array.from({length:16},(_,i)=>({x:(i*.618)%1,y:(i*.37)%1,s:26+i%5*11,v:.012+i%4*.005,c:CORES[i%8]}));
fundo((c,W,H,t)=>{c.globalAlpha=.16;for(const p of PAP){const y=((p.y+t*p.v)%1.2-.1)*H;c.save();c.translate(p.x*W,y);c.rotate(Math.sin(t*.4+p.x*9)*.35);c.fillStyle=p.c;c.fillRect(-p.s/2,-p.s/2,p.s,p.s);c.restore()}});
// A tela só mostra o personagem depois de um contador. Quem recarrega a página ou esconde o papel passa pelo contador de novo
let aberto=0,vira=null,erro=0,errosV=0,trava=null,ultimo=0;
const id=e=>e.rodada+'/'+(e.meu?e.meu.quem:'');
async function acesa(liga){try{if(liga&&!trava&&navigator.wakeLock){trava=await navigator.wakeLock.request('screen');trava.addEventListener('release',()=>trava=null)}else if(!liga&&trava){trava.release();trava=null}}catch{}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&e&&e.fase==='joga'&&aberto)acesa(true)});
const treme2=x=>{try{navigator.vibrate&&navigator.vibrate(x)}catch{}};
const cor=e=>CORES[(e.eu?e.eu.cor:0)%12];
const contador=(n,tema)=>`<div class="meio"><span class="temaS">${esc(tema)}</span><div class="ordem">Vire a tela para os colegas!</div><div class="num" id="num">${n}</div><p><b>Não olhe!</b> Seu personagem aparece quando o contador acabar.</p></div>`;
const papel=e=>{const m=e.meu;return`<div class="papel" id="papel" style="--c:${cor(e)}"><header><span>${esc(e.eu.nome)} · ${esc(e.tema)}</span><span id="rel"></span><button data-l="esconde">Esconder</button></header><div class="nomeP"><b id="nomeP">${esc(m.quem).split(' ').map(x=>`<span>${x}</span>`).join(' ')}</b>${m.dica&&m.dica!==m.quem?`<small>${esc(m.dica)}</small>`:''}</div><div class="bot"><p class="err">${m.erros?PLURAL(m.erros,'palpite errado','palpites errados'):'Faça perguntas de sim ou não'}</p><button class="certo" data-l="acertou">VOCÊ ACERTOU</button><button class="errou" data-l="errou">ERROU</button></div></div>`};
const situacao=e=>`<div class="lis">${e.lista.map(([i,pos,fora,er])=>{const p=mostraQuem(e,i);return p?`<div>${av(p)}<span><b>${esc(p.nome)}</b></span><em>${pos?pos+'º a descobrir':fora?'Desistiu':'Ainda tentando'}</em></div>`:''}).join('')}</div>`;
function jogando(e){const m=e.meu,dono=e.dono?'<button class="fraco" data-o="fecha">Encerrar a rodada</button>':'';
  if(!m)return`<div class="meio"><div class="ordem">Você está assistindo</div>${situacao(e)}${dono}</div>`;
  if(m.pos||m.fora)return`<div class="meio"><div class="ordem">${m.pos?'Você descobriu!':'Você desistiu'}</div><p>Você era</p><div class="num" style="font-size:clamp(40px,13vw,90px)">${esc(m.quem)}</div><p>${m.pos?`${m.pos}º a descobrir${m.erros?', com '+PLURAL(m.erros,'palpite errado','palpites errados'):', sem errar nenhum palpite'}. Agora ajude os outros a responder.`:'Agora ajude os outros a responder.'}</p>${situacao(e)}<div class="acoes"><button class="leve" data-l="desfaz">Foi sem querer, voltar</button>${dono}</div></div>`;
  if(vira)return contador(Math.max(1,Math.ceil((vira-performance.now())/1000)),e.tema);
  if(aberto!==id(e))return`<div class="meio"><span class="temaS">${esc(e.tema)}</span><div class="ordem">Seu personagem está escondido</div><p>Toque no botão e vire a tela para os colegas antes de o contador acabar.</p><div class="acoes"><button data-l="mostra">Mostrar para os colegas</button><button class="leve" data-l="desisto">Desistir e ver quem eu sou</button>${dono}</div></div>`;
  return papel(e)+(erro>performance.now()?`<div class="papel" style="z-index:61;background:none"><div class="xis"><b>ERROU!</b><span>Não olhe! Continue perguntando.</span></div></div>`:'')}
function resultado(e){return`<div class="meio"><span class="temaS">Rodada ${e.rodada} · ${esc(e.tema)}</span><div class="ordem">Quem era quem</div><div class="lis">${e.res.map(([i,q,pos,er,g])=>{const p=mostraQuem(e,i);return p?`<div>${av(p)}<span><b>${esc(q)}</b><small>${esc(p.nome)}${er?' · '+PLURAL(er,'palpite errado','palpites errados'):''}</small></span><em>${pos?pos+'º':'Não descobriu'}<br>${g?'+'+g:''}</em></div>`:''}).join('')}</div>${e.dono?`<div class="acoes"><label>Tema da próxima rodada<select id="temaN">${e.temas.map(([k,n])=>`<option value="${k}"${k===e.qual?' selected':''}>${esc(n)}</option>`).join('')}</select></label><button data-o="outra">Jogar outra rodada</button><button class="leve" data-o="placar">Ver o placar final</button></div>`:'<p>Espere quem criou a sala começar a próxima rodada.</p>'}</div>`}
// O nome ocupa o maior tamanho que couber na tela
function cabe(){const b=$('nomeP');if(!b)return;const c=b.parentNode;let a=26,z=Math.min(260,innerHeight*.4);const ok=s=>{b.style.fontSize=s+'px';return b.scrollWidth<=c.clientWidth&&b.offsetHeight<=c.clientHeight-54};for(let i=0;i<9;i++){const m=(a+z)/2;ok(m)?a=m:z=m}b.style.fontSize=a+'px'}
addEventListener('resize',cabe);
function pinta(){if(e&&e.fase==='joga'){blocos(JOGO.desenha(e));cabe()}}
function mostraJa(){vira=null;aberto=id(e);acesa(true);treme2([120,60,120]);toca(523,784,1047);pinta()}
document.addEventListener('click',async v=>{const b=v.target.closest('[data-l],[data-o]');if(!b||b.disabled||!e)return;
  if(b.dataset.o){const d={acao:b.dataset.o};if(d.acao==='outra')d.tema=$('temaN').value;toca(520);return age(d,'host')}
  const a=b.dataset.l;if(a==='mostra'){vira=performance.now()+e.virar*1000;ultimo=0;return pinta()}if(a==='desisteO'){if(confirm('Desistir desta rodada? Você vai ver quem é, mas não ganha pontos.'))age({tipo:'desisto'});return}if(a==='esconde'){aberto=0;acesa(false);return pinta()}
  if(performance.now()-errosV<700)return;errosV=performance.now();
  if(a==='errou'){erro=performance.now()+1800;treme2(250);toca(330,247);pinta();setTimeout(pinta,1850)}
  if(a==='acertou'){toca(523,659,784,1047);treme2([80,40,80,40,200])}
  if(a==='desfaz')aberto=0;
  const r=await age({tipo:a});if(a==='acertou'&&r)canhoes(2)});

// ---------- De longe: cada um na sua casa, por turnos ----------
// Cada modo tem as suas opções: a tela de quem cria a sala só mostra as que valem
const SO={virar:'junto',pensar:'online'};
function acertaOpcoes(){const m=document.querySelector('#ops [name=modo]');if(m)for(const k in SO)document.querySelector(`#ops [name=${k}]`).parentNode.hidden=SO[k]!==m.value}
new MutationObserver(acertaOpcoes).observe($('ops'),{childList:true});$('ops').addEventListener('change',acertaOpcoes);
const DIZ={sim:'Sim',nao:'Não',depende:'Depende',naosei:'Não sei',certo:'Acertou',errado:'Errou'},PARA={sim:'SIM!',nao:'NÃO',depende:'DEPENDE',naosei:'NINGUÉM SABE',certo:'ACERTOU!',errado:'AINDA NÃO'};
const dito=(t,tipo)=>tipo==='palpite'?`Eu sou ${esc(t)}?`:t?esc(t):'Pergunta feita por voz';
const caderno=(h,titulo)=>h.length?`<h3>${titulo}</h3><ol class="cad">${[...h].reverse().map(([tipo,t,r])=>`<li><span>${dito(t,tipo)}</span><b class="r ${r}">${DIZ[r]}</b></li>`).join('')}</ol>`:'';
const RESPOSTA={pergunta:['sim','nao','depende','naosei'],palpite:['certo','errado']};
function vezDe(e){
  const de=mostraQuem(e,e.vez),m=e.mesa.find(x=>x[0]===e.vez),meu=e.eu&&e.eu.id===e.vez,p=e.perg;
  if(!de)return'<div class="ordem">Esperando a turma voltar</div><p>Ninguém que ainda está tentando está com o jogo aberto agora.</p>';
  const ele=m[1]?`<p class="eleE">${esc(de.nome)} é</p><div class="nomeO">${esc(m[1])}</div>${m[2]&&m[2]!==m[1]?`<p class="dicaO">${esc(m[2])}</p>`:''}`:`<p class="eleE">Vez de</p><div class="nomeO">${esc(de.nome)}</div>`;
  if(e.fase==='vez'){
    if(!meu)return`${ele}<p>${esc(de.nome)} está pensando na pergunta. Não conte nada!</p>`;
    return`<div class="ordem">Sua vez!</div><form class="fo" data-tipo="pergunta"><label for="fPerg">Faça uma pergunta de sim ou não</label><div><input id="fPerg" maxlength="90" autocomplete="off" enterkeyhint="send" placeholder="Eu sou de desenho animado?"><button>Perguntar</button></div></form>
      <form class="fo pal" data-tipo="palpite"><label for="fPalp">Já sabe quem você é?</label><div><input id="fPalp" maxlength="32" autocomplete="off" enterkeyhint="send" placeholder="Eu sou…"><button class="leve">Dar o palpite</button></div></form>
      <div class="linhaO"><button class="fraco" ${A({tipo:'voz'})}>Já perguntei por voz</button><button class="fraco" ${A({tipo:'passa'})}>Passar a vez</button></div>`}
  const fala=`<blockquote>${dito(p.t,p.tipo)}</blockquote>`;
  if(e.fase==='responde'){
    const falta=e.gente.filter(x=>x.id!==e.vez&&!x.feito&&e.mesa.find(y=>y[0]===x.id)?.[5]);
    const quem=`<p class="quemF">${falta.length?(falta.length>1?'Faltam ':'Falta ')+falta.map(x=>esc(x.nome)).join(', '):'Todo mundo respondeu'}</p>`;
    if(meu||!e.eu)return`${fala}<p>${meu?'Esperando as respostas.':'A turma está respondendo.'}</p>${quem}`;
    return`${ele}${fala}<div class="respO ${p.tipo}">${RESPOSTA[p.tipo].map(r=>`<button class="r ${r}" aria-pressed="${e.resp===r}" ${A({tipo:'responde',v:r})}>${DIZ[r]}</button>`).join('')}</div>${quem}`}
  const certo=p.r==='certo';
  return`${fala}<div class="saiu r ${p.r}">${p.tipo==='pergunta'&&!p.votos.length?'SEM RESPOSTA':PARA[p.r]}</div>${certo?`<p>${meu?'Você era':esc(de.nome)+' era'} <b>${esc(m[1]||'')}</b>, ${m[3]}º a descobrir.</p>`:p.r==='sim'&&e.seguidas<2?`<p>${meu?'Você pergunta':esc(de.nome)+' pergunta'} de novo.</p>`:''}
    <div class="votosO">${p.votos.map(([i,r])=>{const x=mostraQuem(e,i);return x?`<span>${av(x)}${esc(x.nome)}<b class="r ${r}">${DIZ[r]}</b></span>`:''}).join('')}</div>`}
function mesa(e){return`<ul class="mesaO">${e.mesa.map(([i,q,d,pos,fora,aqui])=>{const x=mostraQuem(e,i),eu=e.eu&&e.eu.id===i;if(!x)return'';
  return`<li class="${i===e.vez?'davez':''}${pos||fora?' ja':''}${aqui?'':' longe'}" style="--c:${CORES[x.cor%12]}"><small>${esc(x.nome)}${eu?' (você)':''}</small><b>${q?esc(q):'?'}</b><em>${pos?pos+'º a descobrir':fora?'Desistiu':!aqui?'Saiu da tela':i===e.vez?'Na vez':eu?'Só você não vê':'Tentando'}</em></li>`}).join('')}</ul>`}
function online(e){
  const m=e.eu&&e.mesa.find(x=>x[0]===e.eu.id),livre=m&&!m[3]&&!m[4],de=mostraQuem(e,e.vez),outro=de&&(!e.eu||e.vez!==e.eu.id);
  return[['temaO',`<span class="temaS">Rodada ${e.rodada} · ${esc(e.tema)}</span><span id="relO"></span>`],
    ['cena',vezDe(e),e.eu&&e.vez===e.eu.id?'minha':''],
    ...(m&&(m[3]||m[4])?[['soube',m[3]?`Você descobriu em ${m[3]}º. Continue respondendo para a turma.`:`Você desistiu. Você era <b>${esc(m[1])}</b>. Continue respondendo para a turma.`]]:[]),
    ['mesa',mesa(e)],
    ['cadernos',(livre?caderno(e.hist,'O que você já sabe'):'')+(outro?caderno(e.deles,`Últimas de ${esc(de.nome)}`):'')],
    ['pe',`<div class="linhaO">${livre?'<button class="fraco" data-l="desisteO">Desistir e ver quem eu sou</button>':''}${e.dono?'<button class="fraco" data-o="fecha">Encerrar a rodada</button>':''}</div>`]]}
document.addEventListener('submit',async v=>{const f=v.target.closest('.fo');if(!f)return;v.preventDefault();const c=f.querySelector('input');if(!c.value.trim())return c.focus();toca(520);age({tipo:f.dataset.tipo,v:c.value})});
const TITULO=document.title;
function efeitoOnline(e,a,mudou){
  const meu=e.eu&&e.vez===e.eu.id,novaVez=e.fase==='vez'&&(!a||a.fase!=='vez'||a.vez!==e.vez);
  document.title=meu&&e.fase==='vez'?'Sua vez! '+TITULO:e.fase==='responde'&&!meu&&e.eu&&!e.eu.feito?'Responda! '+TITULO:TITULO;
  if(novaVez&&meu){toca(523,784);treme2([90,50,90]);if(matchMedia('(hover:hover)').matches)$('fPerg')?.focus({preventScroll:true})}
  if(!mudou||!a||a.fase===e.fase)return;
  if(e.fase==='responde'&&!meu){toca(660);treme2(40)}
  if(e.fase==='mostra'){const s=document.querySelector('.saiu');surge(s);if(e.perg.r==='certo'){toca(523,659,784,1047);meu?canhoes(2):estoura(s)}else if(e.perg.r==='sim')toca(523,659);else toca(330,262)}}

return{ritmo:500,abre:`<div class="capa"><svg viewBox="0 0 300 200" aria-hidden="true"><circle cx="92" cy="128" r="50" fill="#f0bd92"/><path d="M42 124q-4-58 50-58t50 58q-16-30-50-30t-50 30z" fill="#4a2f1f"/><path d="M78 134h.1M108 134h.1" stroke="#142433" stroke-width="9" stroke-linecap="round"/><path d="M82 154q11 9 22 0" fill="none" stroke="#142433" stroke-width="5" stroke-linecap="round"/><g transform="rotate(-6 92 84)"><rect x="54" y="52" width="76" height="52" rx="5" fill="#ffd23f"/><text x="92" y="92" font-family="Lilita One,Impact" font-size="42" text-anchor="middle" fill="#142433">?</text></g><g transform="rotate(7 220 104)"><rect x="176" y="26" width="88" height="156" rx="13" fill="#0b1d2b"/><rect x="183" y="36" width="74" height="136" rx="6" fill="#7fe3b0"/><text x="220" y="92" font-family="Lilita One,Impact" font-size="21" text-anchor="middle" fill="#142433">PIRATA</text><rect x="191" y="122" width="58" height="17" rx="5" fill="#0d7a55"/><rect x="191" y="145" width="58" height="17" rx="5" fill="#142433"/></g></svg><div><h1>Quem Sou Eu?</h1><p>Todo mundo sabe quem você é, menos você. Descubra com perguntas de sim ou não, cada um na sua casa ou com a turma reunida.</p></div></div>`,
desenha(e){if(['vez','responde','mostra'].includes(e.fase))return online(e);if(e.fase==='vira'){aberto=0;vira=null;return[['tudo',e.eu?contador(Math.max(1,Math.ceil(restam())),e.tema):'<div class="meio"><div class="ordem">Todo mundo virando a tela…</div></div>']]}
  if(e.fase==='escreve')return[['tudo',`<div class="meio">${!e.para?'<div class="ordem">A turma está escrevendo os personagens…</div>':e.eu.feito?'<div class="ordem">Enviado!</div><p>Esperando os outros escreverem.</p>':`<p>Escolha um personagem para</p><div class="ordem">${esc(e.para)}</div><form id="fe"><input id="per" maxlength="32" autocomplete="off" placeholder="Nome do personagem" aria-label="Nome do personagem"><button>Enviar</button></form><p>Não deixe ${esc(e.para)} ver. Escolha alguém que todos conheçam.</p>`}</div>`]];
  return[['tudo',e.fase==='resultado'?resultado(e):jogando(e)]]},
efeito(e,a,mudou){const f=$('fe');if(f&&!f.onsubmit)f.onsubmit=v=>{v.preventDefault();age({tipo:'escreve',v:$('per').value})};
  if(e.online){efeitoOnline(e,a,mudou)}else if(e.fase==='joga'){if(a&&a.fase==='vira'&&e.meu&&aberto!==id(e))mostraJa();cabe()}else if(e.fase!=='vira')acesa(false);
  if(mudou&&e.fase==='vira'){ultimo=0;acesa(true)}if(mudou&&e.fase==='resultado'&&(!a||a.fase!=='resultado')){sobe(document.querySelectorAll('.lis div'),110);toca(440,554,659)}},
tique(e,r){const o=$('relO');if(o&&e.falta!=null){const s=Math.max(0,e.falta-(performance.now()-chega)/1000);o.textContent='Rodada acaba em '+Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')}if(e.fase==='vira'||vira&&e.fase==='joga'){const s=e.fase==='vira'?r:(vira-performance.now())/1000;if(vira&&s<=0)return mostraJa();const n=Math.max(1,Math.ceil(s)),x=$('num');if(x&&n!==ultimo){ultimo=n;x.textContent=n;mexe(x,[{transform:'scale(1.35)'},{transform:'none'}],350);toca(n<=3?660:440);treme2(40)}}
  const q=$('rel');if(q)q.textContent=e.limite||e.acabando?Math.floor(r/60)+':'+String(Math.floor(r%60)).padStart(2,'0'):''}}
