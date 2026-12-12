import { $, root, all, bySlug, metricKeys, state, t, name, metric, unit, value, format, esc, face, portrait, focusStyle, metrics, sync, pick, animate } from './shared.js';

let squad=[],chartOpen=false;
function finish(){
  const starters=['kafka','miyabi','evelyn','remielle'].map(slug=>bySlug.get(slug));
  if(!squad.length)squad=starters;
  if(!squad.includes(state.agent))squad=[state.agent,...squad.slice(0,3)];
  root.innerHTML=`<section class="finish">
    <div class="finish-top"><h1>${t('Photo finish','順位レース','排位赛','排位賽')}</h1>
      ${metrics()}<button class="quiet" id="toggleChart"></button>
    </div>
    <p class="rank-guide"></p>
    <div id="folds"></div>
    <div id="tracks" hidden><div id="trackLegend"></div><div class="chart-area"><canvas id="race"></canvas><div id="plotKeys"></div></div></div>
    <div id="focusLine"></div>
    <div class="finish-actions"><button class="quiet" id="swap"></button><button class="quiet" id="near"></button><a class="action" id="compare"></a></div>
    </section>`;
  const folds=$('#folds'),tracks=$('#tracks'),chart=$('#race');
  const order=(key=state.metric)=>squad.slice().sort((a,b)=>{
    const left=value(a,key),right=value(b,key);
    if(left==null)return right==null?0:1;
    return right==null?-1:right-left;
  });
  function rank(d,key){
    const n=value(d,key);
    return n==null?null:1+squad.filter(p=>value(p,key)!=null&&value(p,key)>n).length;
  }
  function mount(){
    folds.innerHTML=squad.map(d=>`<button data-id="${d.slug}" class="fold" aria-label="${esc(name(d))}">
      <div class="fold-crop"><img src="${portrait(d)}" alt="" style="${focusStyle(d.focus,.185,.36)}"></div>
      <div class="place"></div><div class="score"><strong>${esc(name(d))}</strong><b></b></div></button>`).join('');
    $('#trackLegend').innerHTML=squad.map(d=>`<button data-id="${d.slug}"><img alt="" src="${face(d)}">${esc(name(d))}</button>`).join('');
  }
  function update(){
    const active=state.agent,sorted=order();
    const cards=[...folds.querySelectorAll('button')];
    const start=cards.map(card=>card.getBoundingClientRect());
    for(const card of cards){
      card.getAnimations().forEach(a=>a.cancel());
      const d=bySlug.get(card.dataset.id),n=value(d),r=rank(d,state.metric);
      card.style.order=sorted.indexOf(d);
      card.setAttribute('aria-pressed',String(d===active));
      card.querySelector('.place').textContent=r==null?'—':'#'+r;
      const number=n==null?'—':format(n)+' '+unit();
      card.querySelector('.score b').textContent=number;
      card.setAttribute('aria-label',[name(d),metric(state.metric),number,r?'#'+r:''].join(' '));
    }
    const end=cards.map(card=>card.getBoundingClientRect());
    const shear=new DOMMatrix(getComputedStyle(folds).transform).c;
    cards.forEach((card,i)=>{
      const dx=start[i].x-end[i].x,dy=start[i].y-end[i].y;
      if(dx||dy)animate(card,[{translate:`${dx-shear*dy}px ${dy}px`},{translate:'0 0'}],195);
    });
    for(const button of root.querySelectorAll('[data-metric]'))button.setAttribute('aria-pressed',String(button.dataset.metric===state.metric));
    for(const b of $('#trackLegend').children)b.setAttribute('aria-pressed',String(b.dataset.id===active.slug));
    $('#focusLine').innerHTML=`<h2>${esc(name(active))}</h2>`+metricKeys.map(key=>
      `<div><span>${metric(key)}</span><b>${format(value(active,key))}</b></div>`).join('')+`<span>${unit()}</span>`;
    $('#swap').textContent=t('Replace','入れ替え','换人','換人')+' · '+name(active);
    $('#near').textContent=t('Find closest 3','近い3人を選ぶ','找最接近的三人','找最接近的三人');
    $('#near').disabled=value(active)==null;
    const link=$('#compare');
    link.href='index.html#'+new URLSearchParams({lang:state.language,c:sorted.map(d=>d.slug).join(','),agent:active.slug});
    link.textContent=t('Send to comparison','比較に送る','加入对比','加入比較')+' ↗';
    $('#toggleChart').textContent=chartOpen?t('Portraits','立ち絵','立绘','立繪'):t('Trace ranks','順位の推移','查看名次走势','查看名次走勢');
    $('.rank-guide').textContent=chartOpen
      ? t('Choose a name to trace its rank across all five measurements.','名前を選ぶと、5項目それぞれの順位を線で追えます。','点选姓名，查看该代理人在五个项目中的名次。','點選姓名，查看該代理人在五個項目中的名次。')
      : t('Pick a measurement to rank these four agents from highest to lowest.','項目を選ぶと、この4人が数値の大きい順に並びます。','选择测量项目，按数值从大到小排列这四位代理人。','選擇測量項目，按數值從大到小排列這四位代理人。');
    tracks.hidden=!chartOpen;folds.hidden=chartOpen;
    if(chartOpen)drawChart();
    sync();
  }
  function drawChart(){
    if(tracks.hidden)return;
    const width=chart.clientWidth,height=chart.clientHeight;
    if(!width||!height)return;
    chart.width=Math.round(width*devicePixelRatio);chart.height=Math.round(height*devicePixelRatio);
    const ctx=chart.getContext('2d');
    ctx.scale(devicePixelRatio,devicePixelRatio);
    const x=i=>width*(i+.5)/metricKeys.length;
    const y=r=>26+(height-50)*(r-1)/3;
    ctx.lineCap='round';ctx.lineJoin='round';
    ctx.font='13px '+getComputedStyle(document.body).fontFamily;ctx.textBaseline='middle';
    for(let r=1;r<=4;r++){
      ctx.fillStyle='#f5f4e9';ctx.fillText('#'+r,2,y(r));
      ctx.strokeStyle='#ffffff2e';ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(32,y(r));ctx.lineTo(width,y(r));ctx.stroke();
    }
    const paths=[...squad.filter(d=>d!==state.agent),state.agent];
    paths.forEach(d=>{
      const active=d===state.agent;
      const points=metricKeys.map((k,i)=>({r:rank(d,k),x:x(i)}));
      ctx.lineWidth=active?5:2;ctx.strokeStyle=active?'#ffda25':'#73747a';ctx.beginPath();
      let joined=false;
      for(const pt of points){
        if(pt.r==null){joined=false;continue;}
        if(joined)ctx.lineTo(pt.x,y(pt.r));else ctx.moveTo(pt.x,y(pt.r));joined=true;
      }
      ctx.stroke();
      for(const pt of points){
        if(pt.r==null)continue;
        ctx.fillStyle=active?'#ffda25':'#73747a';ctx.beginPath();ctx.arc(pt.x,y(pt.r),active?14:5,0,Math.PI*2);ctx.fill();
        if(active){ctx.textAlign='center';ctx.fillStyle='#0c0c0e';ctx.fillText(pt.r,pt.x,y(pt.r));}
      }
    });
    chart.setAttribute('aria-label',name(state.agent)+' · '+metricKeys.map(k=>metric(k)+' '+(rank(state.agent,k)??'—')).join(', '));
    $('#plotKeys').innerHTML=metricKeys.map(k=>`<button data-metric="${k}" aria-pressed="${state.metric===k}">${metric(k)}</button>`).join('');
  }
  function select(e){
    const b=e.target.closest('[data-id]');if(!b)return;
    state.agent=bySlug.get(b.dataset.id);update();
    if(chartOpen)animate(chart,[{clipPath:'inset(0 86% 0 0)'},{clipPath:'inset(0)'}],185);
    animate($('#focusLine'),[{translate:'0 6px'},{translate:'0 0'}]);
  }
  folds.onclick=select;$('#trackLegend').onclick=select;
  $('.metrics').onclick=$('#plotKeys').onclick=e=>{
    if(!e.target.dataset.metric)return;
    state.metric=e.target.dataset.metric;update();
    if(chartOpen&&e.currentTarget.id==='plotKeys')$('#plotKeys [aria-pressed=true]').focus({preventScroll:true});
    if(chartOpen)animate(chart,[{clipPath:'inset(0 80% 0 0)'},{clipPath:'inset(0)'}]);
  };
  $('#toggleChart').onclick=()=>{chartOpen=!chartOpen;update();animate(chartOpen?chart:folds,[{translate:'0 9px'},{translate:'0 0'}]);};
  $('#near').onclick=()=>{
    const anchor=value(state.agent);
    const gap=d=>Math.abs(value(d)-anchor);
    const near=all.filter(d=>d!==state.agent&&value(d)!=null).sort((a,b)=>gap(a)-gap(b)).slice(0,3);
    squad=[state.agent,...near];mount();update();
  };
  $('#swap').onclick=()=>pick(all.filter(d=>!squad.includes(d)),next=>{
    squad[squad.indexOf(state.agent)]=next;state.agent=next;mount();update();
  });
  const observer=new ResizeObserver(drawChart);observer.observe(chart);
  document.fonts.ready.then(()=>{if(chart.isConnected)drawChart();});
  mount();update();
  return ()=>observer.disconnect();
}
export {finish};
