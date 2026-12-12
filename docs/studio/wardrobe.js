import { $, root, all, bySlug, state, t, name, lookTitle, lookIndex, esc, focusStyle, sync, pick, animate } from './shared.js';

let mode='wipe',crop='eyes',split=50;
function wardrobe(){
  const pool=all.filter(d=>d.looks.length>1);
  if(!pool.includes(state.agent))state.agent=bySlug.get('belle');
  const d=state.agent;
  const base=d.looks[0];
  root.innerHTML=`<section class="wardrobe">
    <div class="proof" data-crop="${crop}" data-mode="${mode}">
      <div class="photo left-photo"><img decoding="async" style="${focusStyle(base.focus,.163,.34)}" src="${base.file}" alt=""><span class="photo-label"></span></div>
      <div class="photo right-photo"><div class="outfit-layer"></div><span class="photo-label"></span></div>
      <div id="seam"><span>‹ ›</span></div>
      <input type="range" id="wipe" min="0" max="100" value="${split}" aria-label="${t('Reveal outfit','衣装の表示幅','服装对比滑块','服裝比較滑塊')}">
    </div>
    <aside class="press">
      <div class="kicker">${t('Outfit lab','衣装ラボ','试衣间','試衣間')}</div>
      <h1><button class="change" id="model">${esc(name(d))}</button></h1>
      <div class="looks">${d.looks.slice(1).map((look,i)=>`<button data-look="${i+1}"><span class="contact"><img alt="" src="${look.preview}"></span>${esc(lookTitle(look))}</button>`).join('')}</div>
      <div class="modes">
        <button id="twin"></button>
        <button id="align"></button>
        <button id="hold">${t('Hold for original','長押しで通常衣装','按住看原装','按住看原始造型')}</button>
      </div>
      <a class="pass-link" data-scene="pass"><span class="zzz-logo" aria-hidden="true"></span>${t('Make agent pass','パスを発行','制作代理人证','制作代理人證')}<span aria-hidden="true">↗</span></a>
      <a class="gallery-link" data-gallery="looks" href="stage.html#looks">${t('Lookbook','ルックブック','造型册','造型冊')} ↗</a>
    </aside></section>`;
  const proof=$('.proof'),input=$('#wipe');
  const layer=$('.outfit-layer');
  let pending;
  async function showLook(index){
    const look=d.looks[index],alt=new Image();
    state.look=look;
    const replacing=!!layer.firstChild;
    pending=alt;
    alt.alt='';
    alt.style.cssText=focusStyle(look.focus,.163,.34);
    alt.src=look.file;
    if(!replacing)layer.append(alt);
    for(const button of root.querySelectorAll('[data-look]'))button.setAttribute('aria-pressed',String(+button.dataset.look===index));
    $('.left-photo .photo-label').textContent=lookTitle(base);
    layer.setAttribute('aria-busy','true');
    try{await alt.decode();}
    catch(error){
      if(pending!==alt||!layer.isConnected)return;
      layer.removeAttribute('aria-busy');
      $('.right-photo .photo-label').textContent=t('Tap to retry','タップで再試行','点击重试','點選重試');
      return;
    }
    if(pending!==alt||!layer.isConnected)return;
    if(replacing)layer.replaceChildren(alt);
    layer.removeAttribute('aria-busy');
    $('.right-photo .photo-label').textContent=lookTitle(look);
    if(replacing)animate(layer,[{clipPath:'inset(0 '+(mode==='wipe'?100-split:100)+'% 0 0)'},{clipPath:'inset(0)'}],145);
  }
  function controls(){
    proof.dataset.mode=mode;
    proof.dataset.crop=crop;
    proof.style.setProperty('--split',split+'%');
    input.hidden=mode==='twin';
    $('#twin').textContent=mode==='wipe'?t('Side by side','並べる','并排','並排'):t('Wipe','スライド','滑动对比','滑動比較');
    $('#align').textContent=crop==='eyes'?t('Full art','全身','全身','全身'):t('Align eyes','目線を揃える','对齐眼睛','對齊眼睛');
    $('#hold').disabled=mode==='twin';
  }
  $('#model').onclick=()=>pick(pool,next=>{
    state.agent=next;state.look=next.looks[1];split=50;wardrobe();sync();$('#model').focus();
  });
  $('.looks').onclick=e=>{
    const button=e.target.closest('[data-look]');if(!button)return;
    showLook(Number(button.dataset.look));sync();
  };
  function centre(){
    proof.classList.add('snapping');
    input.value=split=50;controls();
  }
  input.oninput=()=>{
    proof.classList.remove('snapping');
    split=input.valueAsNumber;controls();
  };
  input.onpointerup=()=>{if(Math.abs(split-50)<=3)centre();};
  input.ondblclick=centre;
  $('#twin').onclick=()=>{
    const a=$('.left-photo'),b=$('.right-photo');
    const from=mode;
    mode=mode==='wipe'?'twin':'wipe';controls();
    const cut='inset(0 0 0 '+split+'%)';
    animate(a,[{right:from==='wipe'?'0%':'50%'},{right:mode==='wipe'?'0%':'50%'}],180);
    animate(b,[
      {left:from==='wipe'?'0%':'50%',clipPath:from==='wipe'?cut:'inset(0)'},
      {left:mode==='wipe'?'0%':'50%',clipPath:mode==='wipe'?cut:'inset(0)'}
    ],180);
  };
  $('#align').onclick=()=>{
    crop=crop==='eyes'?'full':'eyes';controls();
    animate(proof,[{clipPath:'inset(5% 0)'},{clipPath:'inset(0)'}],145);
  };
  const hold=$('#hold');
  hold.onpointerdown=e=>{hold.setPointerCapture(e.pointerId);proof.classList.add('peek');};
  hold.onkeydown=e=>{if([' ','Enter'].includes(e.key)){e.preventDefault();proof.classList.add('peek');}};
  const release=()=>proof.classList.remove('peek');
  hold.onlostpointercapture=release;hold.onpointerup=release;hold.onpointercancel=release;hold.onkeyup=release;hold.onblur=release;
  showLook(lookIndex('wardrobe'));controls();
}
export {wardrobe};
