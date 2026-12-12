import { $, root, all, bySlug, state, t, name, metric, unit, value, format, delta, esc, faction, face, portrait, profile, focusStyle, metrics, sync, pick, animate } from './shared.js';

let pin=null;
function tuner(){
  if(value(state.agent)==null)state.metric='height';
  root.innerHTML=`<section class="radio">
    <div class="radio-copy">
      <div id="radioArt"></div>
      <div class="kicker" id="radioFaction"></div>
      <h1><button id="radioName"></button></h1>
      ${metrics()}
      <div class="frequency"><output id="frequency" for="needle"></output><span>${unit()}</span><img id="tuneFace" hidden alt=""></div>
      <div class="radio-actions"><button class="action" id="pin"></button><a class="quiet" id="profile">${t('Profile','プロフィール','资料','資料')} ↗</a></div>
      <div id="reference" aria-live="polite"></div>
    </div>
    <div class="receiver">
      <div class="ruler-head">
        <span>${t('Drag to tune','ドラッグして調整','拖动调节','拖曳調節')}</span>
        <span id="matches"></span>
      </div>
      <div class="station">
        <button id="prev" aria-label="${t('Previous stop','前の目盛り','上一档','上一檔')}">‹</button>
        <div class="tape"><div id="ticks"></div><div id="dots"></div><div id="pinMark"></div>
          <input type="range" id="needle" step="any"></div>
        <button id="next" aria-label="${t('Next stop','次の目盛り','下一档','下一檔')}">›</button>
      </div>
      <div id="film"></div>
    </div></section>`;
  const input=$('#needle'),art=$('#radioArt'),film=$('#film');
  const tiles=Array.from({length:7},()=>{
    const button=document.createElement('button');
    button.innerHTML='<span class="contact"><img alt=""></span><span></span><b></b>';
    film.append(button);
    return button;
  });
  let stops,scale,groups,keys;
  function calibrate(){
    groups=new Map();
    for(const d of all){
      const n=value(d);if(n==null)continue;
      if(!groups.has(n))groups.set(n,[]);
      groups.get(n).push(d);
    }
    stops=[...groups.keys()].sort((a,b)=>a-b);
    keys=stops.flatMap(n=>groups.get(n));
    const low=Math.floor(stops[0]),high=Math.ceil(stops.at(-1));
    scale=n=>100*(n-low)/(high-low);
    input.min=low;input.max=high;input.setAttribute('aria-label',metric(state.metric));
    const step=high-low>30?10:5;
    const ticks=[];
    for(let n=low;n<=high;n++){
      const major=n%step===0 && n-low>=step*.65 && high-n>=step*.65;
      const label=major||n===low||n===high;
      ticks.push(`<i style="left:${scale(n)}%" class="${label?'major':''}">${label?`<b>${n}</b>`:''}</i>`);
    }
    $('#ticks').innerHTML=ticks.join('');
    $('#dots').innerHTML=stops.map(n=>`<i style="left:${scale(n)}%;height:${4+groups.get(n).length*3}px"></i>`).join('');
    for(const b of root.querySelectorAll('[data-metric]')){
      b.setAttribute('aria-pressed',String(b.dataset.metric===state.metric));
    }
  }
  function paint(d){
    const src=portrait(d);
    if(art.dataset.src===src)return;
    art.dataset.src=src;
    const image=new Image();
    image.alt='';image.fetchPriority='high';
    image.style.cssText=focusStyle(d.focus,.188,.385);
    image.onload=()=>{
      if(art.dataset.src!==src)return;
      image.style.setProperty("--source-height",image.naturalHeight);
      art.replaceChildren(image);
      animate(art,[{clipPath:'inset(0 96% 0 0)'},{clipPath:'inset(0 0 0 0)'}]);
    };
    image.src=src;
  }
  function filmstrip(d,dragging){
    const at=keys.indexOf(d),left=Math.max(0,Math.min(at-3,keys.length-7));
    const shown=keys.slice(left,left+7);
    const key=state.metric+'-'+d.slug;
    if(film.dataset.show===key)return;
    film.dataset.show=key;
    const old=dragging?null:new Map(tiles.map(b=>[b.dataset.id,b.offsetLeft]));
    shown.forEach((item,i)=>{
      const b=tiles[i];
      b.getAnimations().forEach(a=>a.cancel());
      if(b.dataset.id!==item.slug){
        b.dataset.id=item.slug;b.title=name(item);
        b.querySelector('img').src=face(item);
        b.children[1].textContent=name(item);
      }
      b.lastElementChild.textContent=format(value(item));
      b.classList.toggle('peer',value(item)===value(d));
      b.setAttribute('aria-pressed',String(item===d));
    });
    const selected=tiles[at-left];
    film.scrollLeft=selected.offsetLeft-(film.clientWidth-selected.offsetWidth)/2;
    if(old)for(const button of tiles){
      const start=old.get(button.dataset.id);
      if(start!=null&&start!==button.offsetLeft)
        animate(button,[{translate:(start-button.offsetLeft)+'px 0'},{translate:'0 0'}],150);
    }
  }
  function display(d,dragging=false){
    const n=value(d),index=stops.indexOf(n);
    art.classList.toggle("seeking",dragging);
    const label=$('#radioName');
    label.textContent=name(d);
    label.classList.toggle('long',name(d).length>12);
    label.title=t('Change agent','エージェントを変更','更换代理人','更換代理人');
    $('#radioFaction').textContent=faction(d);
    $('#frequency').textContent=format(n);
    $('#profile').href=profile(d);
    const count=groups.get(n).length;
    $('#matches').textContent=t(`${count} at ${format(n)} cm`,`同じ値のエージェント ${count}名`,`${format(n)} 厘米 · ${count} 人`,`${format(n)} 釐米 · ${count} 人`);
    $('#prev').disabled=index===0;$('#next').disabled=index===stops.length-1;
    $('#pin').textContent=pin?t('Unpin','固定を解除','取消固定','取消固定'):t('Pin as reference','基準に固定','设为基准','設為基准');
    $('#pin').setAttribute('aria-pressed',String(!!pin));
    $('#reference').textContent=pin?name(pin)+'   /   '+(value(pin)==null?'—':delta(n-value(pin))+' '+unit()):'';
    $('#pinMark').hidden=!pin||value(pin)==null;
    if(pin&&value(pin)!=null)$('#pinMark').style.left=scale(value(pin))+'%';
    input.setAttribute('aria-valuetext',name(d)+' '+format(n)+' '+unit());
    filmstrip(d,dragging);
    const preview=$('#tuneFace');
    preview.hidden=!dragging;
    if(dragging&&preview.getAttribute('src')!==face(d))preview.src=face(d);
    if(dragging)return;
    input.value=n;state.agent=d;
    for(const button of root.querySelectorAll('[data-metric]')){
      button.disabled=value(d,button.dataset.metric)==null;
    }
    paint(d);sync();
    animate($('#frequency'),[{translate:'0 5px'},{translate:'0 0'}],120);
  }
  function changeMetric(k){
    const old=input.getBoundingClientRect().width*scale(value(state.agent))/100;
    state.metric=k;calibrate();display(state.agent);
    const shift=old-input.getBoundingClientRect().width*scale(value(state.agent))/100;
    animate($('#dots'),[{translate:`${shift}px 0`},{translate:'0 0'}],190);
  }
  function choose(d){
    if(value(d)==null){state.metric='height';calibrate();}
    display(d);
  }
  const nearest=n=>stops.reduce((best,v)=>Math.abs(n-v)<Math.abs(n-best)?v:best);
  function tune(n,dragging){
    const hit=nearest(n);
    display(hit===value(state.agent)?state.agent:groups.get(hit)[0],dragging);
  }
  function step(dir){
    const next=stops[stops.indexOf(value(state.agent))+dir];
    if(next!=null)tune(next);
  }
  $('#radioName').onclick=()=>pick(all,choose);
  let scheduled=0;
  function cancelScrub(){
    cancelAnimationFrame(scheduled);scheduled=0;
  }
  input.oninput=()=>{
    if(!scheduled)scheduled=requestAnimationFrame(()=>{
      scheduled=0;
      tune(input.valueAsNumber,true);
    });
  };
  function commit(){
    if(!scheduled&&!art.classList.contains('seeking'))return;
    cancelScrub();tune(input.valueAsNumber,false);
  }
  input.onpointerup=input.onchange=commit;
  input.onpointercancel=()=>{cancelScrub();display(state.agent);};
  input.onkeydown=e=>{
    if(['ArrowLeft','ArrowDown','ArrowRight','ArrowUp'].includes(e.key)){
      e.preventDefault();step(['ArrowLeft','ArrowDown'].includes(e.key)?-1:1);
    }
  };
  $('#prev').onclick=()=>step(-1);$('#next').onclick=()=>step(1);
  $('#pin').onclick=()=>{pin=pin?null:state.agent;display(state.agent);};
  $('.metrics').onclick=e=>{if(e.target.dataset.metric)changeMetric(e.target.dataset.metric);};
  film.onclick=e=>{
    const b=e.target.closest('[data-id]');if(!b)return;
    choose(bySlug.get(b.dataset.id));film.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  };
  calibrate();display(state.agent);
  return cancelScrub;
}
export {tuner};
