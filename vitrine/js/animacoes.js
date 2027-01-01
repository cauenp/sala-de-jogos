// Vai dentro da página, antes de tudo: as folhas de estilo e os outros programas já encontram a escolha feita
(() => {
// O aparelho pode pedir menos movimento. O site avisa e deixa a pessoa ligar as animações só aqui, para todos os jogos
const real=window.matchMedia.bind(window),Q=/prefers-reduced-motion/;let p=null;try{p=localStorage.getItem('animacoes')}catch{}p??=(/^animacoes=(sim|nao)$/.exec(window.name)||[])[1]??null;
const pediu=real('(prefers-reduced-motion:reduce)').matches,parado=p==='sim'?false:p==='nao'?true:pediu;
window.matchMedia=q=>{if(!Q.test(q))return real(q);const m=/no-preference/.test(q)?!parado:parado;return{matches:m,media:q,onchange:null,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){},dispatchEvent:()=>false}};
const grava=v=>{try{localStorage.setItem('animacoes',v)}catch{window.name='animacoes='+v}},muda=v=>{grava(v?'sim':'nao');location.reload()};window.ANIMACOES={ligadas:!parado,muda};document.documentElement.toggleAttribute('data-parado',parado);
const acerta=()=>{for(const s of document.styleSheets){let r;try{r=s.cssRules}catch{continue}for(const x of r||[])if(x.media&&Q.test(x.media.mediaText))x.media.mediaText=parado?'all':'not all'}};
document.addEventListener('DOMContentLoaded',()=>{acerta();if(!pediu||p||window.top!==window)return;
  const d=document.createElement('div'),s=d.attachShadow({mode:'open'});s.innerHTML='<style>:host{position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147482000;width:min(430px,calc(100vw - 24px))}div{box-sizing:border-box;font:600 16px/1.4 system-ui,sans-serif;background:#f3f1ff;color:#141a38;border-radius:14px;padding:14px 16px;box-shadow:0 0 0 2px #141a38,0 14px 30px #0007}p{margin:0 0 10px}button{font:inherit;font-weight:700;border:0;border-radius:10px;padding:10px 15px;cursor:pointer;background:#ffd45c;color:#141a38;margin-right:8px}#n{background:none}button:focus-visible{outline:3px solid #6a4fe0}</style><div role="status"><p>Seu aparelho está com as animações desligadas, então o site aparece parado.</p><button id="s">Ligar no site</button><button id="n">Deixar parado</button></div>';
  s.getElementById('s').onclick=()=>muda(true);s.getElementById('n').onclick=()=>{grava('nao');d.remove()};document.body.append(d)})
})()
