"use strict";
// Toda mudança de estado vem do servidor; este arquivo só envia comandos e renderiza.
let session=null, snapshot=null, busy=false, polling=false, stopped=false, online=false, diaryCount=0, lastDecisionAge=null, lastDeath=false, lastVersion=-1, retryDelay=1000;
const byId=id=>document.getElementById(id);
const sessionKey="vida-sociedade-session-v2";
const base=new URL(".",location.href);
const url=route=>new URL(route,base).href;
function stored(code=""){try{
  const last=JSON.parse(localStorage.getItem(sessionKey)||"null");
  if(!code||last?.codigo===code)return last;
  return JSON.parse(localStorage.getItem(sessionKey+":"+code)||"null");
}catch{return null;}}
function remember(){if(!session)return;try{const value=JSON.stringify(session);localStorage.setItem(sessionKey,value);localStorage.setItem(sessionKey+":"+session.codigo,value);}catch{}}
function forget(old){if(!old)return;try{
  if(stored()?.token===old.token)localStorage.removeItem(sessionKey);
  const key=sessionKey+":"+old.codigo;
  if(JSON.parse(localStorage.getItem(key)||"null")?.token===old.token)localStorage.removeItem(key);
}catch{}}
function updateAddress(code=""){try{const u=new URL(".",location.href);if(code)u.searchParams.set("sala",code);history.replaceState(null,"",u);}catch{}}
let lobbyLimit=40;
function renderLobbyList(){
  const all=(snapshot?.jogadores||[]).filter(p=>!p.retirado);
  const q=byId("busca-espera").value.trim().toLocaleLowerCase("pt-BR");
  const list=all.filter(p=>p.nome.toLocaleLowerCase("pt-BR").includes(q));
  byId("lista-espera").innerHTML=list.slice(0,lobbyLimit).map(p=>`<li><span>${p.avatar}</span><strong>${escapar(p.nome)}${p.id===snapshot.host?" · anfitrião":""}</strong><span class="${p.pronto?"pronto":"aguardando"}">${p.pronto?"Pronto ✓":"Aguardando"}</span></li>`).join("")||"<li>Nenhum participante encontrado.</li>";
  byId("btn-mais-espera").hidden=list.length<=lobbyLimit;
  byId("btn-mais-espera").textContent=`Mostrar mais (${Math.max(0,list.length-lobbyLimit)})`;
}
function setConnection(ok){online=ok;byId("status-online").textContent=ok?"● Sociedade conectada":"○ Reconectando…";byId("status-online").classList.toggle("offline",!ok);}
async function api(route,method="GET",data=null,auth=true){
  const headers={};if(data)headers["Content-Type"]="application/json";if(auth&&session)headers.Authorization="Bearer "+session.token;
  const res=await fetch(url(route),{method,headers,body:data?JSON.stringify(data):undefined,cache:"no-store",signal:AbortSignal.timeout(12000)});
  if(res.status===204)return null;
  const result=await res.json();if(!res.ok){const e=new Error(result.erro||"Erro no servidor.");e.status=res.status;throw e;}return result;
}
function roomRoute(endpoint){return "api/rooms/"+session.codigo+"/"+endpoint;}
function renderDiary(){
  const entries=estado.eu.diario||[], node=byId("diario");
  if(entries.length===diaryCount&&entries.length!==1500)return;
  if(entries.length===1500&&diaryCount===1500){node.textContent="";diaryCount=1320;}
  // Append only fresh entries. Keep last 180 in the DOM on mobile.
  if(diaryCount>entries.length||!diaryCount||entries.length-diaryCount>180){node.textContent="";diaryCount=Math.max(0,entries.length-180);}
  const scroller=byId("tela-vida");
  const shouldScroll=scroller.scrollHeight-scroller.scrollTop-scroller.clientHeight<160||!node.childElementCount;
  const fragment=document.createDocumentFragment();
  let ultima=node.lastElementChild;
  for(const entry of entries.slice(diaryCount)){
    // Tudo o que acontece no mesmo ano fica no mesmo cartão.
    if(ultima?.dataset.idade===String(entry.idade)){for(const line of entry.linhas){const p=document.createElement("p");p.textContent=line;ultima.append(p);}continue;}
    const el=document.createElement("article");el.className="entrada";el.dataset.idade=entry.idade;ultima=el;
    const h=document.createElement("h3");h.textContent=`Idade: ${entry.idade} ${entry.idade===1?"ano":"anos"}`;el.append(h);
    for(const line of entry.linhas){const p=document.createElement("p");p.textContent=line;el.append(p);}
    fragment.append(el);
  }
  node.append(fragment);while(node.childElementCount>180)node.firstElementChild.remove();
  diaryCount=entries.length;
  if(shouldScroll&&node.lastElementChild&&byId("tela-vida").classList.contains("escondida")===false)node.lastElementChild.scrollIntoView({block:"nearest",behavior:"instant"});
}
function renderLobby(){
  byId("entrada-sala").classList.toggle("escondida",!!session);
  byId("espera-sala").classList.toggle("escondida",!session);
  byId("overlay-sala").classList.toggle("escondida",!!snapshot?.comecou);
  if(!snapshot)return;
  byId("codigo-sala").textContent=snapshot.codigo;
  const list=snapshot.jogadores.filter(p=>!p.retirado);
  const people=list.filter(p=>p.humano), ready=people.filter(p=>p.pronto).length;
  byId("contagem-sala").textContent=`(${people.length} ${people.length===1?"pessoa":"pessoas"} · ${list.length-people.length} robôs)`;
  renderLobbyList();
  const host=snapshot.host===estado.eu.id;
  byId("espera-status").textContent=`${ready}/${people.length} ${people.length===1?"pessoa pronta":"pessoas prontas"}. ${host?"Inicie quando todos estiverem prontos.":"Aguardando o anfitrião."}`;
  byId("btn-comecar").textContent=estado.eu.pronto?"Cancelar pronto":"Estou pronto";
  byId("btn-iniciar").classList.toggle("escondida",!host);
  byId("btn-iniciar").disabled=ready!==people.length;
  byId("btn-200").classList.toggle("escondida",!host);
}
function renderSnapshot(s){
  if(!s||s.versao<lastVersion)return;
  if(s.versao===lastVersion&&snapshot)return;
  lastVersion=s.versao;snapshot=s;byId("erro-sala").textContent="";
  Object.assign(estado,{comecou:s.comecou,codigoSala:s.codigo,eu:s.eu,jogadores:s.jogadores,feed:s.feed,recargas:s.eu.recargas||{},atividadesFeitasNoAno:new Set(s.eu.feitas||[]),morto:s.eu.morto});
  renderLobby();
  if(!s.comecou)return;
  const focused=document.activeElement;
  const searching=focused?.classList?.contains("busca-jogador");
  const selection=searching?[focused.selectionStart,focused.selectionEnd]:null;
  const activePanel=searching?focused.closest("#painel-lateral")?"#painel-lateral":"#tela-sociedade":null;
  const panelOffsets=[byId("painel-lateral").scrollTop,byId("tela-sociedade").scrollTop];
  atualizarTudo();renderDiary();
  byId("painel-lateral").scrollTop=panelOffsets[0];byId("tela-sociedade").scrollTop=panelOffsets[1];
  if(searching){const next=document.querySelector(activePanel+" .busca-jogador");if(next){next.focus({preventScroll:true});try{next.setSelectionRange(...selection);}catch{}}}
  const me=s.eu;
  byId("status-ano").textContent=me.morto?"Sua história terminou. Você pode acompanhar a sociedade.":`Ano ${s.idade} · ${s.prontos}/${s.vivos} jogadores prontos${me.anoPronto?" · aguardando os demais":""}`;
  byId("btn-idade").disabled=me.morto||me.decisao||me.retirado;
  byId("rotulo-idade").textContent=me.anoPronto?"Cancelar":"Idade";byId("btn-idade").querySelector(".mais").textContent=me.anoPronto?"✓":"+";
  byId("contagem-pedidos").textContent=s.pedidos.length;
  if(s.decisao&&lastDecisionAge!==s.decisao.id){lastDecisionAge=s.decisao.id;mostrarEscolha(s.decisao);}
  else if(!s.decisao){if(estado.escolhaPendente)fecharFolha();estado.escolhaPendente=null;lastDecisionAge=null;}
  if(me.morto&&!lastDeath){lastDeath=true;mostrarFolha(`<div class="resultado"><div class="medalha">${me.fim?.emoji||"🕊️"}</div><h2>${me.fim?.titulo||"Sua história terminou"}</h2><p>${(me.fim?.linhas||[`Viveu ${me.idade} anos`,`Deixou ${moeda(me.dinheiro)}`]).map(escapar).join("<br>")}</p></div><button class="btn-principal" data-fechar>Acompanhar sociedade</button><button class="btn-secundario" data-sair>Voltar para o início</button>`);}
}
async function poll(){
  if(polling||!session||stopped)return;
  polling=true;const current=session;
  try{const r=await api(roomRoute("state")+"?since="+lastVersion);if(session!==current)return;setConnection(true);retryDelay=1000;if(r)renderSnapshot(r.estado);}
  catch(e){if(session!==current)return;setConnection(false);if(e.status===401||e.status===404){reset();showError("A sessão não está mais disponível. Entre novamente.");}retryDelay=Math.min(6000,retryDelay*1.5);}
  finally{polling=false;if(session&&!stopped)setTimeout(poll,snapshot?.comecou?retryDelay+Math.random()*250:1200);}
}
function showError(msg){byId("erro-sala").textContent=msg;mostrarToast(msg);}
function reset(){
  const old=session;forget(old);session=null;snapshot=null;lastVersion=-1;diaryCount=0;lastDecisionAge=null;lastDeath=false;updateAddress();lobbyLimit=40;byId("busca-espera").value="";
  estado.eu=null;estado.jogadores=[];byId("meu-nome").textContent="Você";byId("meu-saldo").textContent="R$ 0";byId("minha-profissao").textContent="Aguardando entrar na sala…";estado.comecou=false;estado.escolhaPendente=null;estado.busca="";estado.mostrarQuantos=40;byId("diario").textContent="";fecharFolha();renderLobby();
}
async function enter(create){
  if(busy)return;busy=true;byId("erro-sala").textContent="";
  try{
    const nome=byId("input-nome").value.trim(), avatar=estado.avatarEscolhido;
    const codigo=byId("input-codigo").value.trim().toUpperCase();
    if(!nome)throw new Error("Digite seu nome.");
    if(!create&&!/^[A-Z0-9]{6}$/.test(codigo))throw new Error("Digite um código válido.");
    const r=await api(create?"api/rooms":"api/rooms/"+codigo+"/join","POST",{nome,avatar},false);
    session={codigo:r.estado.codigo,token:r.token};remember();updateAddress(session.codigo);setConnection(true);renderSnapshot(r.estado);poll();
  }catch(e){showError(e.message==="Failed to fetch"?"Não foi possível alcançar o servidor. Abra o jogo pelo link online.":e.message);}
  finally{busy=false;}
}
async function command(type,extra={}){
  if(busy||!session)return;
  busy=true;const current=session;
  try{
    const cmd={type,...extra,commandId:globalThis.crypto?.randomUUID?.()||String(Date.now())+Math.random()};
    const r=await api(roomRoute("action"),"POST",cmd);
    if(current!==session)return;
    if(type==="leave"){reset();return;}
    setConnection(true);renderSnapshot(r.estado);
    if(["interact","respond"].includes(type)){fecharFolha();mostrarToast("Ação registrada na sociedade.");}
    const fez=r.estado.eu.ultimo;
    if(["buy","sell","activity","family","job","pet","decision"].includes(type)&&fez){
      const volta=type==="family"&&!r.estado.decisao&&r.estado.eu.familia.some(x=>x.id===cmd.target)?cmd.target:null;
      mostrarResultado(fez,volta);
    }
  }catch(e){showError(e.message);if(e.status===409){const r=await api(roomRoute("state")).catch(()=>null);if(r)renderSnapshot(r.estado);}}
  finally{busy=false;}
}
function openRequests(){
  if(!snapshot)return;
  const pending=snapshot.pedidos;
  mostrarFolha(`<h2>Propostas recebidas (${pending.length})</h2><p class="descricao">Você decide aceitar ou recusar. Propostas expiram na virada do ano.</p>`+
    (pending.length?pending.map(q=>{const p=estado.jogadores.find(j=>j.id===q.de),a=ACOES.find(a=>a.id===q.acao);return `<div class="pedido"><strong>${escapar(p?.nome||"Participante")}</strong><p>${escapar(a.nome)} · ${escapar(a.desc)}</p><div class="pedido-opcoes"><button class="btn-principal" data-resposta="${q.id}" data-aceitar="1">Aceitar</button><button class="btn-secundario" data-resposta="${q.id}" data-aceitar="0">Recusar</button></div></div>`;}).join(""):"<p>Nenhuma proposta nova.</p>")+
    '<button class="btn-secundario" data-fechar>Fechar</button>');
}
function openMenu(){
  if(!snapshot)return;
  const host=snapshot.host===estado.eu.id;
  mostrarFolha(`<h2>🌆 Sociedade ${snapshot.codigo}</h2><p class="descricao">${snapshot.humanos} pessoas reais · ${snapshot.jogadores.length} participantes ao todo · ano ${snapshot.idade}</p><button class="btn-principal" data-convite>Copiar convite</button><button class="btn-secundario" data-propostas>Propostas recebidas</button>${host&&snapshot.comecou?'<button class="btn-secundario" data-inativos>Liberar jogadores inativos (2 min)</button><p class="nota">Avança somente quando os restantes estiverem prontos. Uma decisão pendente de pessoa inativa usa a primeira opção.</p>':""}<a class="btn-secundario" style="display:block;text-align:center;text-decoration:none" href="/">Voltar à Sala de Jogos</a><button class="btn-secundario" data-sair>Sair definitivamente da sociedade</button><button class="btn-secundario" data-fechar>Voltar</button>`);
}
function confirmLeave(){mostrarFolha('<h2>Sair da sociedade?</h2><p class="descricao">Seu personagem deixará de bloquear o progresso dos demais. Você não poderá retomar essa sessão.</p><button class="btn-principal" data-sair-confirmar>Confirmar saída</button><button class="btn-secundario" data-fechar>Cancelar</button>');}
async function copyInvite(){
  if(!session)return;
  const invite=new URL(".",location.href);invite.searchParams.set("sala",session.codigo);
  const text=invite.href;
  try{await navigator.clipboard.writeText(text);mostrarToast("Convite copiado!");}
  catch{mostrarFolha(`<h2>Convite</h2><p class="descricao">Copie o código <strong>${session.codigo}</strong> ou este endereço:</p><input class="link-convite" readonly value="${escapar(text)}" onclick="this.select()"><button class="btn-principal" data-fechar>Fechar</button>`);}
}
document.addEventListener("click",ev=>{
  const target=ev.target.closest("button");if(!target||target.disabled)return;
  const d=target.dataset;
  if(d.avatar){estado.avatarEscolhido=d.avatar;document.querySelectorAll(".opcao-avatar").forEach(b=>b.classList.toggle("selecionado",b.dataset.avatar===d.avatar));}
  if(d.tela){document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("ativo",b===target));["vida","sociedade","familia","atividades"].forEach(t=>byId("tela-"+t).classList.toggle("escondida",t!==d.tela));}
  if(d.jogador)abrirJogador(Number(d.jogador));
  if(d.aba){estado.abaPainel=d.aba;desenharPaineis();}
  if(d.acao==="mostrar-mais"){estado.mostrarQuantos+=40;atualizarListas();}
  if(d.acaoJogador)confirmarAcao(d.acaoJogador,Number(d.alvo));
  if(d.confirmar)command("interact",{id:d.confirmar,target:Number(d.alvo)});
  if(d.voltarJogador)abrirJogador(Number(d.voltarJogador));
  if(target.hasAttribute("data-fechar")){if(snapshot?.decisao)mostrarEscolha(snapshot.decisao);else fecharFolha();}
  if(d.escolha!==undefined)command("decision",{index:Number(d.escolha)});
  if(d.comprar)command("buy",{id:d.comprar});
  if(d.vender)command("sell",{id:d.vender});
  if(d.pessoa)abrirPessoa(Number(d.pessoa));
  if(d.familia)command("family",{id:d.familia,target:Number(d.alvo)});
  if(d.renomear)abrirRenomear(Number(d.renomear));
  if(d.salvarNome)command("family",{id:"nome",target:Number(d.salvarNome),nome:byId("novo-nome").value});
  if(d.adotar)command("pet",{id:d.adotar,nome:byId("nome-pet").value});
  if(d.vaga)command("job",{id:d.vaga});
  if(d.pets!==undefined)abrirPets();
  if(d.vagas!==undefined)abrirVagas();
  if(d.categoria){estado.categoria=d.categoria;desenharAtividades();}
  if(d.atividade)command("activity",{id:d.atividade});
  if(d.resposta)command("respond",{id:Number(d.resposta),accept:d.aceitar==="1"});
  if(target.hasAttribute("data-convite"))copyInvite();
  if(target.hasAttribute("data-propostas"))openRequests();
  if(target.hasAttribute("data-sair"))confirmLeave();
  if(target.hasAttribute("data-sair-confirmar"))command("leave");
  if(target.hasAttribute("data-inativos"))command("skip");
});
document.addEventListener("input",ev=>{if(ev.target.classList.contains("busca-jogador")){estado.busca=ev.target.value;estado.mostrarQuantos=40;atualizarListas();document.querySelectorAll(".busca-jogador").forEach(i=>{if(i!==ev.target)i.value=estado.busca;});}});
document.addEventListener("change",ev=>{if(ev.target.classList.contains("ordenar-jogador")){estado.ordenacao=ev.target.value;desenharPaineis();}if(ev.target.classList.contains("filtrar-jogador")){estado.filtro=ev.target.value;estado.mostrarQuantos=40;desenharPaineis();}});
byId("busca-espera").oninput=()=>{lobbyLimit=40;renderLobbyList();};byId("btn-mais-espera").onclick=()=>{lobbyLimit+=40;renderLobbyList();};
byId("btn-criar").onclick=()=>enter(true);byId("btn-entrar").onclick=()=>enter(false);
byId("btn-comecar").onclick=()=>command("ready",{ready:!estado.eu.pronto});
byId("btn-iniciar").onclick=()=>command("start");byId("btn-200").onclick=()=>command("bots");
byId("btn-sair-espera").onclick=confirmLeave;byId("btn-copiar").onclick=copyInvite;
byId("btn-idade").onclick=()=>{if(snapshot)command("age",{age:snapshot.idade,ready:!estado.eu.anoPronto});};
byId("btn-menu").onclick=openMenu;byId("btn-sala").onclick=openMenu;byId("btn-pedidos").onclick=openRequests;
byId("btn-saldo").onclick=()=>{if(!estado.eu)return;estado.categoria="bens";desenharAtividades();document.querySelector('[data-tela="atividades"]').click();};
byId("btn-trofeu").onclick=()=>{estado.abaPainel="participantes";estado.ordenacao="riqueza";desenharPaineis();document.querySelector('[data-tela="sociedade"]').click();};
byId("overlay-folha").addEventListener("click",e=>{if(e.target===byId("overlay-folha")&&!snapshot?.decisao)fecharFolha();});
byId("grade-avatares").innerHTML=AVATARES.map(a=>`<button class="opcao-avatar ${a===estado.avatarEscolhido?"selecionado":""}" data-avatar="${a}" aria-label="Personagem ${a}">${a}</button>`).join("");
const invitation=new URLSearchParams(location.search).get("sala");if(invitation)byId("input-codigo").value=invitation.toUpperCase();
session=stored(invitation?.toUpperCase()||"");
if(session&&typeof session.codigo==="string"&&typeof session.token==="string"){byId("entrada-sala").classList.add("escondida");byId("erro-sala").textContent="Restaurando sua sessão…";poll();}
else {session=null;setConnection(false);api("health","GET",null,false).then(()=>setConnection(true)).catch(()=>setConnection(false));}
