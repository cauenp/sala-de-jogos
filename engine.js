"use strict";
const crypto = require("node:crypto");
const R = require("./rules"), V = require("./vida"), LOJA=V.D.LOJA;
const {aleatorio,chance,limitar,escolher,moeda,AVATARES,NOMES,SOBRENOMES,atividadeAleatoria,definirEmprego,EVENTOS,ACOES,resumo}=R;
function fail(message,status=400){const e=new Error(message);e.status=status;throw e;}
function ensure(condition,message,status){if(!condition)fail(message,status);}
function code(){return Array.from({length:6},()=>escolher("ABCDEFGHJKLMNPQRSTUVWXYZ23456789".split(""))).join("");}
function token(){return crypto.randomBytes(32).toString("hex");}
function player(room,name,avatar,human=true){
  const p=R.novoJogador(name,avatar,human);
  return {...p,id:room.nextId++,token:human?token():null,pronto:!human,anoPronto:false,morto:false,diario:[],recargas:{},feitas:[],decisao:false,ultimaAtividade:Date.now(),dividas:[],relacoes:{},namoro:null,faculdadeInicio:null};
}
function register(p,lines){p.diario.push({idade:p.idade,linhas:lines.map(String)});if(p.diario.length>1500)p.diario.splice(0,p.diario.length-1500);}
function feed(room,text,actor,other){room.feed.unshift({texto:text,ano:room.idade,atores:[actor,other].filter(Boolean)});room.feed.length=Math.min(room.feed.length,300);}
function createRoom(rooms,name,avatar){
  let c;do{c=code();}while(rooms[c]);
  const room={codigo:c,idade:0,comecou:false,host:1,nextId:1,versao:0,jogadores:[],feed:[],pedidos:[],nextRequest:1,created:Date.now()};
  const p=joinRoom(room,name,avatar);rooms[c]=room;return {room,p};
}
function joinRoom(room,name,avatar){
  ensure(!room.comecou,"A sociedade já nasceu. Entre em outra sala ou aguarde uma nova partida.");
  name=String(name??"").trim().slice(0,24);
  ensure(name.length>0,"Digite seu nome.");
  ensure(AVATARES.includes(avatar),"Escolha um avatar válido.");
  ensure(!room.jogadores.some(p=>p.nome.toLowerCase()===name.toLowerCase()),"Já existe alguém com esse nome na sala.");
  const p=player(room,name,avatar);room.jogadores.push(p);return p;
}
function getPlayer(room,t){const p=room.jogadores.find(p=>p.humano&&p.token===t&&typeof t==="string"&&t.length===64);ensure(p,"Sessão inválida. Entre na sala novamente.",401);return p;}
function humans(room){return room.jogadores.filter(p=>p.humano);}
function living(room){return humans(room).filter(p=>!p.morto&&!p.retirado);}
function start(room,p){
  ensure(!room.comecou,"A sociedade já começou.");
  ensure(p.id===room.host,"Somente o anfitrião inicia.");
  ensure(humans(room).filter(j=>!j.retirado).every(j=>j.pronto),"Todos precisam estar prontos.");
  room.comecou=true;
  const total=room.jogadores.length;
  for(const j of room.jogadores){register(j,[`Nasci em São Paulo, Brasil. Meu nome é ${j.nome}.`,`Meu pai é ${j.pai}. Minha mãe é ${j.mae}.`,...(j.humano?V.apresentar(V.garantir(j)):[]),total===1?"Entrei numa sociedade. Minha história começou!":`Entrei numa sociedade com ${total} pessoas. Nascemos juntos!`]);}
  feed(room,`👶 Nasceu uma sociedade com ${total} ${total===1?"pessoa":"pessoas"}!`);
}
function bots(room,p){
  ensure(!room.comecou,"Só na sala de espera.");ensure(p.id===room.host,"Só o anfitrião pode adicionar robôs.");
  let total=room.jogadores.filter(j=>!j.humano).length;
  while(total<200){const j=player(room,`${escolher(NOMES)} ${escolher(SOBRENOMES)} #${room.nextId}`,escolher(AVATARES),false);room.jogadores.push(j);total++;}
}
const phaseKey=a=>a<2?"bebe":a<6?"crianca":a<12?"escola":a<18?"adolescente":a<60?"adulto":"idoso";
const EXTRA={
 bebe:["Você reconheceu a voz da sua família.","Você descobriu seu brinquedo favorito.","Você fez uma bagunça na hora do almoço."],
 crianca:["Você inventou uma brincadeira com os vizinhos.","Você fez uma amizade no parque.","Você aprendeu a dividir seus brinquedos."],
 escola:["Você entrou em uma competição escolar.","Você recebeu elogios por uma apresentação.","Você ajudou um colega com a lição."],
 adolescente:["Você descobriu um novo hobby.","Você pensou sobre seu futuro profissional.","Você viveu um dia divertido com os amigos."],
 adulto:["Você reencontrou um amigo de infância.","Você planejou suas próximas metas.","Você teve um gasto inesperado, mas encontrou uma solução."],
 idoso:["Você visitou um lugar cheio de lembranças.","Você ensinou algo importante a um jovem.","Você celebrou suas amizades de longa data."]
};
function grow(room,j){
  if(j.morto)return;
  j.idade=room.idade;j.anoPronto=false;j.feitas=[];
  const a=j.idade, lines=[];let perda=null,formou=false;
  if(j.humano)perda=V.ano(j,lines);
  if(a===6){j.profissao="Estudante";lines.push("🎒 Você entrou na escola!");}
  else if(a===12)lines.push("Começou a adolescência.");
  else if(a===18){if(!j.caminho)j.profissao="Jovem adulto";lines.push("🎂 Você fez 18 anos. Agora é hora de decidir seu futuro!");}
  else if(!j.caminho&&a<6)j.profissao=R.faseDaVida(a);
  if(!j.humano&&a===18&&!j.caminho){j.caminho=escolher(["trabalho","trabalho","faculdade","empresa","crime"]);if(j.caminho==="trabalho")lines.push(definirEmprego(j,"trabalho"));else {j.profissao={faculdade:"Universitário",empresa:"Empresário",crime:"Fora da lei"}[j.caminho];j.estudando=j.caminho==="faculdade";j.faculdadeInicio=a;}}
  if(j.humano)formou=V.formar(j,lines);
  if(!j.curso&&j.caminho==="faculdade"&&j.estudando&&a>=(j.faculdadeInicio??18)+4){j.estudando=false;lines.push("🎓 Você se formou na faculdade!",definirEmprego(j,"trabalho"));}
  if(j.presoAte>a){j.felicidade=limitar(j.felicidade-12);lines.push(j.presoAte===a+1?"🚔 Último ano na prisão.":"🚔 Mais um ano na prisão.");}
  else if(j.caminho==="empresa"){
    const resultado=Math.round((Math.random()-.32)*900000);
    j.dinheiro+=resultado;lines.push(resultado>=0?`🚀 Sua empresa lucrou ${moeda(resultado)}!`:`📉 Sua empresa perdeu ${moeda(-resultado)}.`);
    if(j.dinheiro>=1000000&&j.dinheiro-resultado<1000000)feed(room,`💰 ${j.nome} virou milionário!`,j.id);
  }else if(j.caminho==="crime"){
    if(chance(22)){j.presoAte=a+aleatorio(1,3);const multa=Math.min(Math.max(j.dinheiro,0),aleatorio(5000,60000));j.dinheiro-=multa;lines.push(`🚔 Você foi preso e perdeu ${moeda(multa)}.`);feed(room,`🚔 ${j.nome} foi preso.`,j.id);}
    else{const g=aleatorio(15000,160000);j.dinheiro+=g;lines.push(`🥷 Você ganhou ${moeda(g)} com atividades ilegais no jogo.`);}
  }else if(j.salario>0){j.dinheiro+=j.salario;lines.push(`💼 Você recebeu ${moeda(j.salario)} como ${j.profissao}.`);}
  else if(a>=6&&a<18&&chance(50)){const m=aleatorio(100,900);j.dinheiro+=m;lines.push(`Você juntou ${moeda(m)} de mesada e presentes.`);}
  if(j.moraFora&&a>=18&&!V.D.temCasa(j)){j.dinheiro-=18000;lines.push("🏠 Você pagou aluguel e contas de R$ 18.000.");}
  for(const d of j.dividas){const b=room.jogadores.find(x=>x.id===d.credor);const pg=Math.min(d.valor,Math.max(j.dinheiro,0));if(b&&pg){j.dinheiro-=pg;b.dinheiro+=pg;d.valor-=pg;lines.push(`Você pagou ${moeda(pg)} de uma dívida.`);register(b,[`${j.nome} pagou ${moeda(pg)} do empréstimo.`]);}}
  j.dividas=j.dividas.filter(x=>x.valor>0);
  lines.push(escolher([...EVENTOS[phaseKey(a)],...EXTRA[phaseKey(a)]]));
  j.felicidade=limitar(j.felicidade+aleatorio(-4,4));j.saude=limitar(j.saude+(a>50?aleatorio(-5,1):aleatorio(-2,3)));j.aparencia=limitar(j.aparencia+aleatorio(-3,3));if(a>=6&&a<=22)j.inteligencia=limitar(j.inteligencia+aleatorio(0,3));
  j.atividade=atividadeAleatoria(j);
  register(j,lines);
  if(j.saude<=0||(a>85&&chance((a-85)*8))){j.morto=true;j.decisao=false;if(j.namoro){const partner=room.jogadores.find(p=>p.id===j.namoro);if(partner){partner.namoro=null;partner.casadoCom=null;}j.namoro=null;}j.casadoCom=null;j.evento=null;if(j.humano)V.fim(j);j.atividade="descansando em paz";register(j,[`🕊️ Sua vida terminou aos ${a} anos.`]);feed(room,`🕊️ ${j.nome} faleceu aos ${a} anos.`,j.id);}
  else j.decisao=!!(j.humano&&!j.retirado&&V.escolhaDoAno(j,perda,formou));
}
function advance(room){
  const alive=living(room);
  if(!alive.length||!alive.every(p=>p.anoPronto&&!p.decisao))return false;
  room.idade++;
  // Os pedidos não ficam indefinidamente abertos: expiram na virada do ano.
  for(const q of room.pedidos.filter(q=>q.status==="pendente"))q.status="expirado";
  for(const j of room.jogadores)grow(room,j);
  const active=room.jogadores.filter(j=>!j.humano&&!j.morto&&j.idade>=18);
  for(let i=0;i<Math.min(3,active.length);i++){const bot=escolher(active);if(chance(60))feed(room,`${bot.avatar} ${bot.nome} está ${bot.atividade}.`,bot.id);}
  return true;
}
function active(p){ensure(!p.retirado,"Você deixou a sociedade.");ensure(!p.morto,"Sua vida terminou.");ensure(!p.anoPronto,"Você já está pronto para o próximo ano. Aguarde os demais ou cancele.");}
function decision(room,p,idx){register(p,[V.decidir(p,idx,t=>feed(room,t,p.id))]);}
function buy(p,id){active(p);const item=LOJA.find(i=>i.id===id);ensure(item,"Item indisponível.");const m=V.D.motivoCompra(p,item);ensure(!m,m);const antes=V.foto(p);p.dinheiro-=item.preco;p.bens.push(item.nome);p.felicidade=limitar(p.felicidade+item.felicidade);if(item.inteligencia)p.inteligencia=limitar(p.inteligencia+item.inteligencia);const msg=`${item.emoji} Você comprou ${item.nome} por ${moeda(item.preco)}.`;V.resultado(p,antes,"🛍️ É seu!",msg);register(p,[msg]);}
function pessoal(room,p,b){active(p);const f=t=>feed(room,t,p.id);const msg=b.type==="activity"?V.atividade(p,b.id,f):b.type==="family"?V.comPessoa(p,b.target,b.id,b.nome,f):b.type==="job"?V.vaga(p,b.id,f):b.type==="pet"?V.adotarPet(p,b.id,b.nome):V.vender(p,b.id);register(p,[msg]);}
function related(p,t,delta){p.relacoes[t.id]=limitar((p.relacoes[t.id]??50)+delta);}
function announce(room,p,t,msg){register(p,[msg]);register(t,[msg]);feed(room,msg,p.id,t.id);}
function transfer(a,b,value){ensure(a.dinheiro>=value,"Saldo insuficiente.");a.dinheiro-=value;b.dinheiro+=value;}
function applyInteraction(room,p,t,id){
  let msg="";
  if(id==="amizade"){related(p,t,12);related(t,p,12);p.felicidade=limitar(p.felicidade+3);t.felicidade=limitar(t.felicidade+3);msg=`🫶 ${p.nome} e ${t.nome} fortaleceram a amizade.`;}
  else if(id==="namorar"){ensure(livre(p)&&livre(t),"Uma das pessoas já está com alguém.");p.namoro=t.id;t.namoro=p.id;p.felicidade=limitar(p.felicidade+8);t.felicidade=limitar(t.felicidade+8);related(p,t,15);related(t,p,15);msg=`💌 ${p.nome} e ${t.nome} começaram a namorar.`;}
  else if(id==="casar"){ensure(p.namoro===t.id&&!p.casadoCom,"Vocês precisam estar namorando.");p.casadoCom=t.id;t.casadoCom=p.id;p.felicidade=limitar(p.felicidade+15);t.felicidade=limitar(t.felicidade+15);related(p,t,15);related(t,p,15);msg=`💒 ${p.nome} e ${t.nome} se casaram!`;}
  else if(id==="filho"){ensure(p.namoro===t.id,"Vocês precisam estar juntos.");const nome=escolher(NOMES),genero=R.NOMES_MAE.includes(nome)?"f":"m";for(const j of [p,t])if(j.humano)V.pessoa(V.garantir(j),"filho",{nome,genero,idade:0,vinculo:85});p.felicidade=limitar(p.felicidade+12);t.felicidade=limitar(t.felicidade+12);msg=`👶 ${p.nome} e ${t.nome} agora cuidam de ${nome}!`;}
  else if(id==="pegadinha"){const riu=chance(30+(p.relacoes[t.id]??50)*.6);related(t,p,riu?6:-10);related(p,t,riu?6:-4);p.felicidade=limitar(p.felicidade+5);t.felicidade=limitar(t.felicidade+(riu?5:-5));msg=riu?`🤡 ${p.nome} pregou uma peça em ${t.nome}. Os dois riram muito.`:`🤡 ${p.nome} pregou uma peça em ${t.nome}, que não achou graça.`;}
  else if(id==="terminar"){ensure(p.namoro===t.id&&t.namoro===p.id,"Vocês não estão namorando.");p.namoro=null;t.namoro=null;p.casadoCom=null;t.casadoCom=null;p.felicidade=limitar(p.felicidade-4);t.felicidade=limitar(t.felicidade-8);msg=`💬 ${p.nome} e ${t.nome} terminaram o namoro.`;}
  else if(id==="presentear"){transfer(p,t,500);p.felicidade=limitar(p.felicidade+4);t.felicidade=limitar(t.felicidade+8);related(p,t,8);related(t,p,8);msg=`🎁 ${p.nome} presenteou ${t.nome} com R$ 500.`;}
  else if(id==="desafiar"){const win=resumo(p)+aleatorio(-25,25)>resumo(t)?p:t;const lose=win===p?t:p;const amt=Math.min(1000,Math.max(0,lose.dinheiro));if(amt)transfer(lose,win,amt);win.felicidade=limitar(win.felicidade+7);lose.felicidade=limitar(lose.felicidade-6);msg=`⚔️ ${win.nome} venceu ${lose.nome} e ganhou ${moeda(amt)}.`;}
  else if(id==="denunciar"){if(t.caminho==="crime"&&chance(70)){t.presoAte=t.idade+aleatorio(1,3);msg=`📣 A denúncia de ${p.nome} levou ${t.nome} à prisão.`;}else msg=`📣 ${p.nome} denunciou ${t.nome}, mas ninguém foi preso.`;}
  else if(id==="emprestar"){transfer(t,p,5000);p.dividas.push({credor:t.id,valor:5000});related(p,t,5);msg=`🤝 ${t.nome} emprestou R$ 5.000 a ${p.nome}, com pagamento automático nos próximos anos.`;}
  else if(id==="investir"){ensure(p.dinheiro>=10000&&t.dinheiro>=10000,"Os dois precisam ter R$ 10.000 para investir.");const r=chance(58)?aleatorio(4000,30000):-10000;p.dinheiro+=r;t.dinheiro+=r;msg=`📈 ${p.nome} e ${t.nome} investiram juntos: ${r>=0?"lucro":"prejuízo"} de ${moeda(Math.abs(r))} para cada um.`;}
  else if(id==="contratar"){ensure(p.caminho==="empresa","Você precisa de uma empresa.");transfer(p,t,8000);t.caminho="trabalho";t.profissao=`Funcionário de ${p.nome}`;t.atividadeFixa=`trabalhando na empresa de ${p.nome}`;t.atividade=t.atividadeFixa;t.salario=48000;t.cargo=t.profissao;t.nivel=0;t.desempenho=50;t.estudando=false;msg=`🧑‍💼 ${p.nome} contratou ${t.nome} por R$ 48.000 anuais e pagou R$ 8.000 de bônus.`;}
  else if(id==="roubar"){if(chance(p.caminho==="crime"?68:45)&&t.dinheiro>0){const amt=Math.min(t.dinheiro,aleatorio(1000,60000));transfer(t,p,amt);related(t,p,-20);msg=`🥷 ${p.nome} roubou ${moeda(amt)} de ${t.nome}!`;}else if(chance(45)){p.presoAte=p.idade+aleatorio(1,3);msg=`🚔 ${p.nome} foi preso tentando roubar ${t.nome}.`;}else msg=`🥷 ${p.nome} tentou roubar ${t.nome}, sem sucesso.`;}
  announce(room,p,t,msg);
}
const livre=j=>!j.namoro&&!(j.familia&&V.D.parceiro(j));
function interact(room,p,id,target){
  active(p);const a=ACOES.find(a=>a.id===id);const t=room.jogadores.find(j=>j.id===target);
  ensure(a&&t&&t.id!==p.id&&!t.morto&&!t.retirado,"Ação ou participante inválido.");ensure(p.idade>=a.idadeMin&&t.idade>=a.idadeMin,"Idade insuficiente.");ensure(p.presoAte<=p.idade,"Você está preso.");const key=`${id}:${t.id}`;ensure((p.recargas[key]||0)<=p.idade,"Essa ação está em recarga.");
  const consent=["emprestar","investir","contratar","desafiar","namorar","casar","filho"].includes(id);
  if(id==="namorar")ensure(livre(p)&&livre(t),"Uma das pessoas já está com alguém.");
  if(id==="namorar")ensure((p.idade<18)===(t.idade<18),"Idades incompatíveis.");
  if(id==="casar")ensure(p.namoro===t.id&&!p.casadoCom,"Vocês precisam estar namorando.");
  if(id==="filho")ensure(p.namoro===t.id,"Vocês precisam estar juntos.");
  if(id==="emprestar")ensure(t.dinheiro>=5000,"A pessoa não tem R$ 5.000.");
  if(id==="investir")ensure(p.dinheiro>=10000&&t.dinheiro>=10000,"Ambos devem ter R$ 10.000.");
  if(id==="contratar")ensure(p.caminho==="empresa"&&p.dinheiro>=8000,"Você precisa ter empresa e R$ 8.000.");
  if(consent&&t.humano){ensure(!room.pedidos.some(q=>q.status==="pendente"&&q.de===p.id&&q.para===t.id&&q.acao===id),"Já existe um pedido pendente.");room.pedidos.push({id:room.nextRequest++,de:p.id,para:t.id,acao:id,status:"pendente",ano:room.idade});register(p,[`Você enviou uma proposta de ${a.nome.toLowerCase()} a ${t.nome}.`]);}
  else applyInteraction(room,p,t,id);
  p.recargas[key]=p.idade+2;
}
function respond(room,p,id,accept){active(p);const q=room.pedidos.find(q=>q.id===id&&q.para===p.id&&q.status==="pendente");ensure(q,"Pedido não encontrado.");const a=room.jogadores.find(x=>x.id===q.de);ensure(a&&!a.morto&&!a.retirado,"O remetente não está disponível.");if(accept){applyInteraction(room,a,p,q.acao);q.status="aceito";}else{q.status="recusado";announce(room,a,p,`${p.nome} recusou a proposta de ${a.nome}.`);}}
function act(room,p,body){
  const {type,id,target,index,accept}=body;
  ensure(!p.retirado,"Você deixou a sociedade.");
  if(type==="ready"){ensure(!room.comecou,"Partida iniciada.");p.pronto=body.ready===true;}
  else if(type==="start")start(room,p);
  else if(type==="bots")bots(room,p);
  else if(type==="leave"){
    p.retirado=true;if(p.namoro){const partner=room.jogadores.find(j=>j.id===p.namoro);if(partner){partner.namoro=null;partner.casadoCom=null;}p.namoro=null;}p.pronto=true;p.anoPronto=true;p.decisao=false;
    if(p.id===room.host){const next=humans(room).find(j=>!j.retirado);if(next)room.host=next.id;}
    if(!room.comecou)room.jogadores=room.jogadores.filter(j=>j.id!==p.id);
    else {feed(room,`${p.nome} deixou a sociedade.`,p.id);advance(room);}
  }
  else if(type==="skip"){
    ensure(p.id===room.host&&room.comecou,"Somente o anfitrião pode liberar inativos.");
    const stale=living(room).filter(j=>!j.anoPronto&&j.id!==p.id&&Date.now()-j.ultimaAtividade>120000);
    ensure(stale.length,"Não há participantes inativos há mais de 2 minutos.");
    for(const j of stale){for(let i=0;j.decisao&&i<5;i++)decision(room,j,0);j.anoPronto=true;}
    advance(room);
  }
  else {
    ensure(room.comecou,"A sociedade ainda não nasceu.");
    if(type==="age"){ensure(!p.morto,"Sua vida terminou.");ensure(!p.decisao,"Resolva sua decisão antes de avançar.");ensure(!p.retirado,"Você deixou a sociedade.");p.anoPronto=body.ready===true;advance(room);}
    else if(type==="decision"){active(p);decision(room,p,index);}
    else if(type==="buy")buy(p,id);
    else if(["activity","family","job","pet","sell"].includes(type))pessoal(room,p,body);
    else if(type==="interact")interact(room,p,id,target);
    else if(type==="respond")respond(room,p,id,accept===true);
    else fail("Comando inválido.");
  }
  // Limita apenas histórico de propostas resolvidas, não quantidade de jogadores.
  if(room.pedidos.length>1000)room.pedidos=room.pedidos.filter(q=>q.status==="pendente"||q.ano>=room.idade-5);
}
function view(room,p){
  const publicPlayers=room.jogadores.map(j=>({id:j.id,nome:j.nome,avatar:j.avatar,humano:j.humano,idade:j.idade,dinheiro:j.dinheiro,felicidade:j.felicidade,saude:j.saude,inteligencia:j.inteligencia,aparencia:j.aparencia,profissao:j.profissao,caminho:j.caminho,presoAte:j.presoAte,atividade:j.atividade,pronto:j.pronto,anoPronto:j.anoPronto,morto:j.morto,retirado:!!j.retirado}));
  const {token,lastCommand,evento,vistos,...me}=p;
  const choice=p.decisao?V.decisaoAtual(p):null;
  return {codigo:room.codigo,idade:room.idade,comecou:room.comecou,host:room.host,versao:room.versao,eu:me,jogadores:publicPlayers,feed:room.feed.map(f=>({...f,comigo:f.atores.includes(p.id)})),decisao:choice,pedidos:room.pedidos.filter(q=>(q.para===p.id&&q.status==="pendente")),humanos:humans(room).filter(j=>!j.retirado).length,prontos:living(room).filter(j=>j.anoPronto).length,vivos:living(room).length,inativos:living(room).filter(j=>!j.anoPronto&&j.id!==p.id&&Date.now()-j.ultimaAtividade>120000).length};
}
module.exports={createRoom,joinRoom,getPlayer,act,view,advance,fail,ensure};
