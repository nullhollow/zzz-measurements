'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const bySlug=new Map(DATA.map(d=>[d.slug,d]));
const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const categories=['faction','attribute','specialty'];
const fields=['height',...categories,'rank','release','version'];
const state={};
const t=k=>I18N[state.lang][k], nameOf=d=>d['name_'+state.lang]||d.display;
const isCm=()=>state.unit==='cm', USUF=()=>isCm()?(state.lang.startsWith('zh')?' 厘米':' cm'):({en:' in',ja:' インチ',zh:' 英寸','zh-Hant':' 英吋'})[state.lang];
const fmt=(n,digits)=>Number(n.toFixed(digits)).toString();
const height=d=>fmt(d.stature_cm/(isCm()?1:2.54),isCm()?d.precision_cm||1:1)+USUF();
const fact=(d,k)=>refLabel(REFERENCE.agents[d.slug][k]);
const charHref=d=>(state.lang==='en'?'':state.lang+'/')+'characters/'+d.slug+'.html';
const smallPortrait=(d,attrs)=>`<img ${attrs} alt="" decoding="async" src="${d.stage.looks[0].file}">`;
const comparisonRecord=slug=>bySlug.get(slug);
const columns=['name',...fields];
for(const key of fields.slice(1))ROSTER_FIELDS[key]=d=>fact(d,key);
let tblSort,lastFocus,mctx,toastTimer,previous=[];
function toast(message){
  $('#toast').textContent=message;$('#toast').classList.add('show');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),1700);
}
function stored(key){
  try{return localStorage.getItem('zzz-agents-'+key);}catch{return null;}
}
function store(key,value){
  try{localStorage.setItem('zzz-agents-'+key,value);}catch{toast(t('favStorageError'));}
}
const unique=(values,valid,limit)=>[...new Set(values.filter(v=>valid.includes(v)))].slice(0,limit);
function parse(){
  const p=new URLSearchParams(location.hash.slice(1));
  const list=k=>(p.get(k)||'').split(',');
  const choice=(k,values,fallback)=>values.includes(p.get(k))?p.get(k):fallback;
  const slugs=DATA.map(d=>d.slug);
  state.lang=choice('lang',Object.keys(I18N),Object.hasOwn(I18N,stored('lang'))?stored('lang'):'en');
  state.unit=choice('unit',['cm','in'],stored('unit')==='in'?'in':'cm');
  state.agent=choice('agent',slugs,'evelyn');
  state.agentLook=+p.get('look')||0;
  if(!Number.isInteger(state.agentLook)||!bySlug.get(state.agent).stage.looks[state.agentLook])state.agentLook=0;
  state.sort=choice('sort',Object.keys(CARD_SORTS),'name');
  state.view=choice('view',['agents','cards','table'],'agents');
  state.compare=unique(list('c'),slugs,4);
  state.compareBase=choice('ref',state.compare,'');
  state.query=p.get('q')||'';
  for(const k of categories)state[k]=choice(k,DATA.map(d=>REFERENCE.agents[d.slug][k]).filter(Boolean),'');
  for(const k of ['min','max'])state[k]=p.has(k)&&Number.isFinite(+p.get(k))?+p.get(k):null;
  state.cols=p.has('cols')?unique(list('cols'),fields,fields.length):fields;
  const [k,dir]=(p.get('ts')||'').split(':');
  tblSort=columns.includes(k)?{k,dir:dir==='desc'?-1:1}:{...CARD_SORTS[state.sort]};
  state.lineupSlugs=p.has('lineup')?unique(list('lineup'),slugs,8):defaultLineup();
  state.lineupOrder=choice('order',['custom','short','tall','faction'],'custom');
  state.lineupReference=choice('reference',['none','door','ruler','user'],'ruler');
  const cm=Number(p.get('personal'));
  state.lineupReferenceCm=cm>=1&&cm<=300?cm:170;
  return choice('profile',slugs,'');
}
function writeHash(){
  const p=new URLSearchParams({lang:state.lang,unit:state.unit,agent:state.agent});
  if(siteTheme.preference!=='system')p.set('th',siteTheme.preference);
  if(state.agentLook)p.set('look',state.agentLook);
  if(state.view!=='agents')p.set('view',state.view);
  if(state.sort!=='name')p.set('sort',state.sort);
  if(state.query)p.set('q',state.query);
  for(const k of [...categories,'min','max'])if(state[k]!==''&&state[k]!=null)p.set(k,state[k]);
  if(state.compare.length)p.set('c',state.compare.join(','));
  if(state.compareBase)p.set('ref',state.compareBase);
  if(state.view==='table'){
    p.set('ts',tblSort.k+':'+(tblSort.dir===1?'asc':'desc'));
    p.set('cols',state.cols.join(','));
  }
  if(TOOLS_PAGE){
    p.set('lineup',state.lineupSlugs.join(','));p.set('order',state.lineupOrder);p.set('reference',state.lineupReference);
    if(state.lineupReference==='user')p.set('personal',state.lineupReferenceCm);
  }
  if(mctx){
    p.set('profile',mctx.slug);
    if(mctx.look)p.set('outfit',mctx.look);
    if(mctx.section==='art')p.set('tab','art');
  }
  history.replaceState(null,'','#'+p);
  for(const key of ['profile','outfit','tab'])p.delete(key);
  $('#agentsLink').href='index.html#'+p;$('#toolsLink').href='tools.html#'+p;
  $('#favouritesLink').href='favourites.html#lang='+state.lang+'&th='+siteTheme.preference;
  const route=new URLSearchParams({lang:state.lang,agent:state.agent,look:state.agentLook});
  $('#stageLink').href='stage.html?'+route+'#stage';$('#studioLink').href='studio.html?'+route+'#pass';
  $('#methodologyLink').href=(state.lang==='en'?'':state.lang+'/')+'methodology.html';
}
function filtered(){
  const q=state.query.trim().toLowerCase();
  return DATA.filter(d=>categories.every(k=>!state[k]||REFERENCE.agents[d.slug][k]===state[k])
    &&(state.min==null||d.stature_cm>=state.min)&&(state.max==null||d.stature_cm<=state.max)
    &&(!q||[d.display,d.name_ja,d.name_zh,d['name_zh-Hant'],d.slug,...d.aliases,...d.stage.looks.flatMap(l=>[l.label,outfitName(l.label)]),...categories.map(k=>fact(d,k))]
      .some(s=>s?.toLowerCase().includes(q))));
}
function localize(){
  document.documentElement.lang=state.lang;
  for(const el of $$('[data-i18n]'))el.textContent=t(el.dataset.i18n);
  $('#lang').value=state.lang;$('#theme').value=siteTheme.preference;
  $('#q').placeholder=t('searchShort');$('#q').value=state.query;
  $('#q').setAttribute('aria-label',t('searchShort'));
  $('#compareBtn').title=t('compare');$('#compareBtn').setAttribute('aria-label',t('compare'));
  $('#settingsClose').setAttribute('aria-label',t('close'));
  for(const [key,label] of [['min','minimum'],['max','maximum']]){
    const input=$('#'+key);
    input.value=state[key]==null?'':fmt(state[key]/(isCm()?1:2.54),2);
    input.placeholder=t(label)+USUF();input.setAttribute('aria-label',input.placeholder);
  }
  $('#uCm').setAttribute('aria-pressed',isCm());$('#uIn').setAttribute('aria-pressed',!isCm());
  $('#fSort').replaceChildren(...Object.entries(CARD_SORTS).map(([k,r])=>new Option(t(r.label),k)));
  $('#fSort').value=state.sort;
  $('#categories').replaceChildren();
  for(const k of categories){
    const label=document.createElement('label'),select=document.createElement('select');
    label.textContent=t(k);select.id=k;select.add(new Option(t('all'),''));
    const options=new Set(DATA.map(d=>REFERENCE.agents[d.slug][k]).filter(Boolean));
    for(const value of options)select.add(new Option(refLabel(value),value));
    select.value=state[k];select.onchange=()=>{state[k]=select.value;render();};
    label.append(select);$('#categories').append(label);
  }
}
function card(d){
  return `<article class="card" data-name="${d.slug}"><div class="imgbox">
    <a class="img-link" data-slug="${d.slug}" href="${charHref(d)}" aria-hidden="true" tabindex="-1"></a>
    ${smallPortrait(d,'loading="lazy" style="--dx:'+(d.dx||0)+'%"')}
    <button class="cmp" data-cmp="${d.slug}" aria-label="${t('compare')} · ${esc(nameOf(d))}"><span class="cmp-ico"></span><span class="cmp-lbl">${t('compare')}</span></button></div>
    <a class="card-main" data-slug="${d.slug}" href="${charHref(d)}"><div class="body">
    <strong class="art-name">${esc(nameOf(d))}</strong>
    <small>${esc(fact(d,'faction'))}</small>
    <div class="chips">${['attribute','specialty'].map(k=>`<span class="chip">${esc(fact(d,k))}</span>`).join('')}</div>
    <small class="card-height">${t('height')} <span>${height(d)}</span></small></div></a></article>`;
}
function renderTable(list){
  const visible=columns.filter(k=>k==='name'||state.cols.includes(k));
  $('#columnOptions').innerHTML=fields.map(k=>`<label><input type="checkbox" value="${k}" ${visible.includes(k)?'checked':''}>${t(k)}</label>`).join('');
  $('#tbl thead').innerHTML='<tr>'+visible.map(k=>`<th data-k="${k}" aria-sort="${tblSort.k===k?tblSort.dir===1?'ascending':'descending':'none'}"><button>${t(k)} ${tblSort.k===k?tblSort.dir===1?'↑':'↓':''}</button></th>`).join('')+'</tr>';
  $('#tbl tbody').innerHTML=list.map(d=>`<tr><th><a data-slug="${d.slug}" href="${charHref(d)}">${esc(nameOf(d))}</a> <button data-cmp="${d.slug}" class="btn" aria-label="${t('compare')} · ${esc(nameOf(d))}"><span class="cmp-ico"></span></button></th>${visible.slice(1).map(k=>`<td>${k==='height'?height(d):esc(fact(d,k))}</td>`).join('')}</tr>`).join('');
}
function leaders(list){
  $('#podstrip').innerHTML=['tallest','shortest'].map((key,i)=>{
    const ranked=[...list].sort((a,b)=>(a.stature_cm-b.stature_cm)*(i?1:-1));
    return `<div class="pod"><div class="phead"><b>${t(key)}</b></div><div class="stage">${[1,0,2].map(j=>{
      const d=ranked[j];if(!d)return '';
      const place=ranked.findIndex(r=>r.stature_cm===d.stature_cm)+1;
      return `<a class="slot p${place}" style="--g:.52" href="${charHref(d)}" data-slug="${d.slug}"><div class="pimg">${smallPortrait(d,'loading="lazy"')}</div><div class="step">${place}</div><div class="plate"><b>${esc(nameOf(d))}</b><i>${height(d)}</i></div></a>`;
    }).join('')}</div></div>`;
  }).join('');
}
function render(){
  const list=sortedAgents(),empty=!list.length;
  $('#count').textContent=list.length+' / '+DATA.length;
  const active=[...categories,'min','max'].filter(k=>state[k]!==''&&state[k]!=null);
  $('#fBadge').textContent=active.length||'';
  $('#activeFilters').innerHTML=active.map(k=>`<button class="btn" data-clear="${k}">${categories.includes(k)?esc(refLabel(state[k])):(k==='min'?'≥ ':'≤ ')+height({stature_cm:state[k]})} ×</button>`).join('');
  for(const [id,view] of [['vAgents','agents'],['vCards','cards'],['vTable','table']]){
    $('#'+id).setAttribute('aria-pressed',view===state.view);
    $('#'+id).onclick=()=>{state.view=view;render();};
  }
  $('#agentSelect').hidden=TOOLS_PAGE||empty||state.view!=='agents';
  if($('#agentSelect').hidden&&incomingPortrait){
    incomingPortrait.removeAttribute('src');incomingPortrait=null;
  }
  $('#cardsView').hidden=TOOLS_PAGE||empty||state.view!=='cards';
  $('#tableView').hidden=TOOLS_PAGE||empty||state.view!=='table';
  $('#leaders').hidden=TOOLS_PAGE||empty;
  $('#empty').hidden=TOOLS_PAGE||!empty;
  if(TOOLS_PAGE)renderTool();
  else if(!empty){
    if(state.view==='agents')renderAgentSelect(list);
    if(state.view==='cards'){
      const before=reduceMotion.matches?null:tilePositions($('#grid'));
      $('#grid').innerHTML=list.map(card).join('');settleTiles($('#grid'),before);
    }
    if(state.view==='table')renderTable(list);
    if($('#leaders').open)leaders(list);
  }
  renderCompare();syncCardCompare();writeHash();
}
function figurePicker(id,pool,chosen,label){
  return `<label>${esc(label)}<select id="${id}"><option value="">+</option>${pool.map(d=>`<option value="${d.slug}">${esc(nameOf(d))}</option>`).join('')}</select></label>`;
}
function bindFigurePicker(id,pool,change){$('#'+id).onchange=e=>change(e.target.value);}
function renderTool(){
  $('#toolView').hidden=false;
  $('#toolView').innerHTML=`<h2>${t('lineup')}</h2>${lineupHTML()}`;
  bindLineup();
}
function syncCardCompare(){
  for(const button of $$('[data-cmp]')){
    const picked=state.compare.includes(button.dataset.cmp);
    button.setAttribute('aria-pressed',picked);button.querySelector('.cmp-ico').textContent=picked?'✓':'+';
  }
  syncAgentSelection();
}
function renderCompare(){
  const n=state.compare.length;
  $('#cmpCount').textContent=n;$('#compareBar').hidden=!n;
  $('#compareBtn').setAttribute('aria-pressed',!!n);
  $('#cmpOpen').disabled=n<2;$('#cmpHint').textContent=n<2?t('pickTwo'):'';
  $('#cmpChips').innerHTML=squadSlots(previous);previous=[...state.compare];
  document.body.style.paddingBottom=n?$('#compareBar').offsetHeight+'px':'';
}
function toggleCompare(slug){
  const i=state.compare.indexOf(slug);
  if(i>=0){
    state.compare.splice(i,1);
    if(state.compareBase===slug)state.compareBase='';
  }else if(state.compare.length<4)state.compare.push(slug);
  else return toast(t('pickTwo'));
  renderCompare();syncCardCompare();writeHash();
}


function closeButton(){
  return `<button class="x" id="closeModal" aria-label="${t('close')}">✕</button>`;
}
function dialogHeading(title){
  return `<div class="mhead"><h2 id="mTitle">${esc(title)}</h2><button class="btn" id="modalSettings">${t('settingsButton')}</button></div>`;
}
function showDialog(body){
  const modal=$('#modal'),overlay=$('#overlay');
  if(!overlay.classList.contains('open'))lastFocus=document.activeElement;
  modal.innerHTML=body;
  overlay.classList.add('open');overlay.setAttribute('aria-hidden','false');
  document.body.classList.add('modal-open');modal.scrollTop=0;
  $('#closeModal').onclick=closeModal;$('#modalSettings').onclick=openSettings;
  $('#closeModal').focus({preventScroll:true});
  writeHash();
}
function closeModal(){
  if(mctx&&!reduceMotion.matches)revealProfile(true);
  mctx=null;
  $('#overlay').classList.remove('open');$('#overlay').setAttribute('aria-hidden','true');
  document.body.classList.remove('modal-open');
  lastFocus?.focus({preventScroll:true});writeHash();
}
function openModal(slug,{section='stats',look}={}){
  const d=bySlug.get(slug),looks=d.stage.looks;
  const index=look??(slug===state.agent?state.agentLook:0);
  const current=looks[index],first=!mctx;
  mctx={slug,section,look:index};
  const params=new URLSearchParams({lang:state.lang,agent:slug,look:index});
  const studio='studio.html?'+params;
  const actions=`<div class="art-links">
    <a class="btn" href="stage.html?${params}#stage">${t('artStage')} ↗</a>
    <a class="btn" href="${studio}#pass">${t('agentPass')} ↗</a>
    ${looks.length>1?`<a class="btn" href="${studio}#wardrobe">${t('outfitLab')} ↗</a>`:''}</div>`;
  showDialog(`<nav class="profile-nav">
    <button class="btn" data-step="-1" aria-label="${t('previousAgent')}">←</button>
    <div class="seg"><button data-section="stats">${t('statTab')}</button><button data-section="art">${t('artTab')}</button></div>
    <button class="btn" data-step="1" aria-label="${t('nextAgent')}">→</button>${closeButton()}</nav>
    <div class="profile-content">
      <div class="mimg">
      ${looks.length>1?`<div class="ochips">${looks.map((l,i)=>`<button class="ochip${i===index?' on':''}" data-look="${i}" aria-pressed="${i===index}"><img alt="" src="${l.preview}">${esc(outfitName(l.label)||t('originalSkin'))}</button>`).join('')}</div>`:''}
      <div class="art-links"><button class="btn" id="viewOriginal">${t('viewOriginal')}</button>${actions}</div>
      </div>
      <button class="profile-portrait" style="--portrait-ink:${current.ink??d.stage.ink}">
        <img id="mimg" width="${current.width}" height="${current.height}" src="${current.file}" alt="${esc(nameOf(d))}">
      </button>
      ${dialogHeading(nameOf(d))}
      <div class="mdata"><div class="active-metric"><span>${t('height')}</span><strong>${height(d)}</strong>
        ${d.stature_basis==='head'?`<small> · ${d.cm} cm ${t('charted')}</small>`:''}</div>
        ${agentInfoHTML(d)}${actions}<div class="art-links"><a class="btn" href="${charHref(d)}">${t('agentProfile')} ↗</a>
        <button class="btn" id="modalCompare"></button></div></div></div>`);
  $('#modal .agent-details').open=true;
  const portrait=$('#modal .profile-portrait');
  function showSection(next){
    setProfileSection(next);
    portrait.setAttribute('aria-label',t(next==='art'?'viewOriginal':'artTab')+' · '+nameOf(d));
    $('#modal').scrollTop=0;
    writeHash();
  }
  showSection(section);
  for(const b of $$('#modal [data-section]'))b.onclick=()=>showSection(b.dataset.section);
  for(const b of $$('#modal [data-step]'))b.onclick=()=>moveProfile(Number(b.dataset.step));
  for(const b of $$('#modal [data-look]'))b.onclick=()=>{
    openModal(slug,{section:'art',look:+b.dataset.look});$('#modal .ochip.on').focus();
  };
  $('#viewOriginal').onclick=()=>ArtworkViewer.open(looks.map(l=>({
    ...REFERENCE.art[l.preview.slice('character_images/faces/'.length)],label:nameOf(d)+' · '+(outfitName(l.label)||t('originalSkin'))
  })),I18N[state.lang],index);
  portrait.onclick=()=>{
    if(mctx.section==='art')$('#viewOriginal').click();
    else showSection('art');
  };
  const picked=()=>$('#modalCompare').textContent=state.compare.includes(slug)?'✓ '+t('added'):'+ '+t('compare');
  picked();$('#modalCompare').onclick=()=>{toggleCompare(slug);picked();};
  if(first&&!reduceMotion.matches)revealProfile();
  animatePortrait($('#mimg'),$('#mimg'));
}
function openCompare(){
  if(state.compare.length<2)return openSlot(state.compare.length);
  mctx=null;delete $('#modal').dataset.section;
  const list=state.compare.map(comparisonRecord),base=comparisonRecord(state.compareBase);
  const high=Math.max(...list.map(d=>d.stature_cm));
  showDialog(`${closeButton()}${dialogHeading(t('compare'))}<div class="cmpwrap"><table class="cmptable" style="--table-width:${78+list.length*94}px">
    <thead><tr><th>${t('name')}</th>${list.map((d,i)=>`<th><button id="column-${i}" class="column-agent" data-slot="${i}">${faceCrop(d)}${esc(nameOf(d))} ▾</button></th>`).join('')}</tr></thead>
    <tbody>${fields.map(k=>`<tr><th>${t(k)}</th>${list.map(d=>{
      if(k!=='height')return `<td>${esc(fact(d,k))}</td>`;
      const diff=base?(d.stature_cm-base.stature_cm)/(isCm()?1:2.54):0;
      return `<td class="${d.stature_cm===high?'win':''}">${height(d)}${base?`<small>${d===base?'◆':(diff>0?'+':'')+fmt(diff,1)+USUF()}</small>`:''}</td>`;
    }).join('')}</tr>`).join('')}</tbody></table></div>
    <div class="art-links"><button class="btn" id="saveSet">${t('save')}</button>
    <button class="btn" id="shareSet">${t('share')}</button></div>`);
  $('#saveSet').onclick=()=>saved(true);$('#shareSet').onclick=share;
}
function saved(create=false){
  const dialog=$('#savedDialog');
  let sets;
  try{sets=JSON.parse(stored('groups'));}catch{sets=[];}
  const valid=Array.isArray(sets)?sets.filter(s=>s&&typeof s.name==='string'&&Array.isArray(s.ids)
    &&s.ids.length>=2&&s.ids.length<=4&&s.ids.every(id=>bySlug.has(id))&&new Set(s.ids).size===s.ids.length):[];
  dialog.innerHTML=`<button class="settings-close btn" aria-label="${t('close')}">✕</button>
    <h2 id="savedTitle">${t('savedComparisons')}</h2>${create?`<form><input required maxlength="64" aria-label="${t('name')}" value="${esc(state.compare.map(s=>nameOf(bySlug.get(s))).join(' / '))}"><button class="btn">${t('save')}</button></form>`:''}
    ${valid.map((s,i)=>`<button class="btn" data-load="${i}">${esc(s.name)}</button>`).join('')||(!create?t('noValues'):'')}`;
  if(create)dialog.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    store('groups',JSON.stringify([{name:dialog.querySelector('input').value,ids:state.compare},...valid].slice(0,20)));
    dialog.close();
  };
  dialog.querySelector('.settings-close').onclick=()=>dialog.close();
  for(const b of dialog.querySelectorAll('[data-load]'))b.onclick=()=>{
    dialog.close();state.compare=valid[b.dataset.load].ids;state.compareBase='';render();openCompare();
  };
  dialog.showModal();
}
function openSettings(){
  $('#moreActions').open=false;
  $('#settingsDialog').showModal();
}
function changeSettings(){
  localize();render();
  if(mctx)openModal(mctx.slug,mctx);
  else if($('#overlay').classList.contains('open'))openCompare();
}
async function share(){
  writeHash();
  try{await navigator.clipboard.writeText(location.href);toast(t('copied'));}
  catch{prompt(t('share'),location.href);}
}
function panel(open){
  $('#fDrop').classList.toggle('open',open);$('#fBtn').setAttribute('aria-expanded',open);
}
function restore(){
  const p=new URLSearchParams(location.hash.slice(1)),slug=parse();
  if($('#overlay').classList.contains('open'))closeModal();
  localize();render();
  if(slug){
    const look=Number(p.get('outfit'));
    const selected=p.has('outfit')&&Number.isInteger(look)&&bySlug.get(slug).stage.looks[look];
    openModal(slug,{section:p.get('tab')==='art'?'art':'stats',look:selected?look:undefined});
  }
}
function start(){
  if(TOOLS_PAGE){
    for(const id of ['q','fDrop','sortGroup','rosterViews','count'])$('#'+id).hidden=true;
    $('.search').hidden=true;$('#chooseAgents').hidden=false;
    $('#chooseAgents').onclick=e=>{e.preventDefault();location.href=$('#agentsLink').href;};
  }
  $('#q').oninput=e=>{state.query=e.target.value;render();};
  $('#fBtn').onclick=()=>panel(!$('#fDrop').classList.contains('open'));
  $('#fApply').onclick=()=>{panel(false);$('#fBtn').focus();};
  $('#fReset').onclick=()=>{state.min=state.max=null;for(const k of categories)state[k]='';localize();render();};
  $('#fSort').onchange=e=>{state.sort=e.target.value;tblSort={...CARD_SORTS[state.sort]};render();};
  for(const k of ['min','max'])$('#'+k).oninput=e=>{
    state[k]=e.target.value===''?null:e.target.valueAsNumber*(isCm()?1:2.54);render();
  };
  $('#leaders').ontoggle=()=>{if($('#leaders').open)leaders(sortedAgents());};
  $('#tbl thead').onclick=e=>{
    const th=e.target.closest('th');if(!th)return;
    const k=th.dataset.k;tblSort={k,dir:tblSort.k===k?-tblSort.dir:1};render();$('#tbl [data-k="'+k+'"] button').focus();
  };
  $('#columnOptions').onchange=e=>{
    state.cols=$$('#columnOptions :checked').map(b=>b.value);render();
    $('#columnOptions [value="'+e.target.value+'"]').focus();
  };
  $('#cmpOpen').onclick=$('#compareBtn').onclick=openCompare;
  $('#cmpClear').onclick=()=>{state.compare=[];state.compareBase='';render();};
  $('#lang').onchange=e=>{state.lang=e.target.value;store('lang',state.lang);changeSettings();};
  $('#theme').onchange=e=>{siteTheme.set(e.target.value);writeHash();};
  for(const [id,unit] of [['uCm','cm'],['uIn','in']])$('#'+id).onclick=()=>{
    state.unit=unit;store('unit',unit);changeSettings();
  };
  $('#settingsBtn').onclick=openSettings;
  $('#settingsClose').onclick=$('#settingsDone').onclick=()=>$('#settingsDialog').close();
  $('#savedCompareBtn').onclick=()=>{$('#moreActions').open=false;saved();};
  $('#shareBtn').onclick=share;
  $('#reset').onclick=()=>{history.replaceState(null,'',location.pathname);restore();};
  $('#overlay').onclick=e=>{if(e.target===$('#overlay'))closeModal();};
  document.addEventListener('click',e=>{
    if(!e.target.closest('#fDrop'))panel(false);
    if(!e.target.closest('#moreActions'))$('#moreActions').open=false;
    const a=e.target.closest('[data-slug]'),b=e.target.closest('[data-cmp]'),slot=e.target.closest('[data-slot]'),clear=e.target.closest('[data-clear]');
    if(b)toggleCompare(b.dataset.cmp);
    if(slot)openSlot(+slot.dataset.slot);
    if(clear){const k=clear.dataset.clear;state[k]=categories.includes(k)?'':null;localize();render();}
    if(a&&!e.metaKey&&!e.ctrlKey){e.preventDefault();openModal(a.dataset.slug);}
  });
  document.addEventListener('keydown',e=>{
    if($('dialog[open]'))return;
    if(e.key==='Escape'){
      if($('#overlay').classList.contains('open'))closeModal();
      else panel(false);
    }
    if(e.key==='Tab'&&$('#overlay').classList.contains('open')){
      const buttons=$$('#modal button,#modal a,#modal summary').filter(el=>el.offsetWidth);
      if(e.shiftKey&&e.target===buttons[0]){e.preventDefault();buttons.at(-1).focus();}
      else if(!e.shiftKey&&e.target===buttons.at(-1)){e.preventDefault();buttons[0].focus();}
    }
  });
  window.addEventListener('hashchange',restore);
  restore();
  if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
}
