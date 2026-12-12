import { $, root, state, t, dataCredit, closeLabel, route, sync, animate, readRoute, usesMeasurements, loadReadings } from './shared.js';
import { tuner } from './tuner.js';
import { wardrobe } from './wardrobe.js';
import { finish } from './finish.js';
import { pass } from './pass.js';
import { ideas } from './ideas.js';
function syncDensity(){
  document.documentElement.style.setProperty('--pixel',1/devicePixelRatio+'px');
}
syncDensity();
window.addEventListener('resize',syncDensity);
$('.skip').onclick=e=>{e.preventDefault();root.focus();};
const scenes={tuner,wardrobe,finish,pass};
const titles=()=>({
  tuner:t('Stat tuner','チューナー','调频台','調頻台'),wardrobe:t('Outfit lab','衣装ラボ','试衣间','試衣間'),
  finish:t('Photo finish','順位レース','排位赛','排位賽'),pass:t('Agent pass','パス発行','代理人证','代理人證')
});
const ideaLabel=()=>t('Guide','使い方','指南','指南');
const catalog=$('#catalog');
$('#ideas').onclick=()=>{
  catalog.innerHTML=`<div class="dialog-head"><h2 id="catalogTitle">${ideaLabel()}</h2><button class="close" aria-label="${closeLabel()}">×</button></div>`+
    Object.keys(scenes).map((key,i)=>`<section><button class="study-link" data-jump="${key}">${titles()[key]} ↗</button>
    <ol start="${i*5+1}">${ideas()[key].map(s=>`<li>${s}</li>`).join('')}</ol></section>`).join('');
  catalog.querySelector('.close').onclick=()=>catalog.close();
  for(const jump of catalog.querySelectorAll('[data-jump]'))jump.onclick=()=>{catalog.close();go(jump.dataset.jump);};
  catalog.showModal();catalog.scrollTop=0;
};
let cleanup;
async function render(){
  const hash=location.hash,id=hash.slice(1);
  const scene=Object.hasOwn(scenes,id)?id:'tuner';
  const measured=usesMeasurements(scene);
  if(measured)await loadReadings();
  if(hash!==location.hash)return;
  cleanup?.();
  root.dataset.scene=scene;
  document.documentElement.lang=state.language;
  document.documentElement.dataset.scene=scene;
  document.title=titles()[scene]+' · ZZZ Studio';
  $('#lang').value=state.language;
  $('#lang').setAttribute('aria-label',t('Language','言語','语言','語言'));
  $('#backLabel').textContent=t('Agents','一覧','代理人','代理人');
  $('.skip').textContent=t('Skip to Studio','スタジオへ移動','跳转到工作室','跳轉到工作室');
  $('#ideas').textContent=ideaLabel();
  $('nav').innerHTML=Object.entries(titles()).map(([key,label])=>`<a href="${route(key)}" data-scene="${key}" ${scene===key?'aria-current="page"':''}>${label}</a>`).join('');
  const prefix=state.language==='en'?'':state.language+'/';
  $('footer').innerHTML=measured?`<span>ZZZ Measurements　/　Art © HoYoverse</span>
    <a id="method" href="${prefix}methodology.html">${t('Methodology','測定方法','测量方法','測量方法')}</a>
    <a id="source" href="https://modelmetrics.net/" target="_blank" rel="noopener">${dataCredit()} ↗</a>`:
    '<span>Art © HoYoverse</span>';
  cleanup=scenes[scene]();
  sync();
  animate(root,[{transform:'translateY(5px)'},{transform:'none'}]);
}
async function go(scene){
  if(root.dataset.scene!==scene)history.pushState(null,'',route(scene));
  await render();root.focus({preventScroll:true});scrollTo(0,0);
}
document.addEventListener('click',e=>{
  const a=e.target.closest('a[data-scene]');
  if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();go(a.dataset.scene);
});
$('#lang').onchange=e=>{
  state.language=e.target.value;
  try{localStorage.setItem('zzz-lang',state.language);}catch{}
  render();
};
window.onpopstate=()=>{readRoute();render();};
render();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
