function sortedAgents(){
  const rule=state.view==='table'?tblSort:CARD_SORTS[state.sort];
  return filtered().sort(rosterComparator(rule,state.lang));
}
function sortedStat(d){
  const key=CARD_SORTS[state.sort].k;
  if(key==='uk')return {label:'UK',value:d.uk};
  if(key==='name')return {label:'',value:''};
  if(key==='whr')return {label:t('waistHip'),value:fmt(d.whr,3)};
  return {label:t(key),value:valueText(d,key,'raw')};
}
const loadFaceBank=pickerImageLoader('[data-face]');
function faceCrop(d,defer=false){
  const prefix=defer?'data-':'';
  const crop=defer?{face_pixels:d.stage.side,face_window:d.stage.window}:d;
  const src=defer?d.stage.looks[0].preview:faceSrc(d);
  return `<span class="face-crop" style="${faceStyle(crop)}"><img${defer?'':' loading="lazy"'} width="${crop.face_pixels}" height="${crop.face_pixels}" decoding="async" alt="" ${prefix}src="${src}"></span>`;
}
const bank=$('#faceBank');
const compactPicker=matchMedia('(max-width:700px)');
const expandAgents=$('#expandAgents');
function setPickerExpanded(open){
  expandAgents.setAttribute('aria-expanded',String(open));
  const count=bank.childElementCount;
  expandAgents.querySelector('span').textContent=open?t('agentsView')+' · '+count:count;
  expandAgents.setAttribute('aria-label',open?t('close'):t('chooseAgents')+' · '+count);
  $('#selectedAgent').inert=open;
}
function positionPicker(open){
  setPickerExpanded(open);
  const tile=bank.querySelector('[aria-pressed="true"]');
  if(tile&&bank.clientHeight)revealFace(tile);
}
expandAgents.onclick=()=>positionPicker(expandAgents.getAttribute('aria-expanded')!=='true');
compactPicker.addEventListener('change',()=>positionPicker(false));
bank.parentElement.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&expandAgents.getAttribute('aria-expanded')==='true'){
    positionPicker(false);expandAgents.focus({preventScroll:true});
  }
});
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
function tilePositions(container){
  const box=container.getBoundingClientRect(),positions=new Map();
  for(const el of container.children){
    const rect=el.getBoundingClientRect();
    if(rect.bottom>=Math.max(0,box.top)&&rect.top<=Math.min(innerHeight,box.bottom))
      positions.set(el.dataset.face||el.dataset.name,rect);
  }
  return positions;
}
function settleTiles(container,before){
  if(!before?.size)return;
  const shear=container.id==='faceBank'?new DOMMatrix(getComputedStyle(container).transform).c:0;
  const after=tilePositions(container);
  for(const el of container.children){
    const key=el.dataset.face||el.dataset.name,a=before.get(key),b=after.get(key);
    if(!a||!b)continue;
    const dy=a.top-b.top,dx=a.left-b.left-dy*shear;
    if(dx||dy)el.animate([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'none'}],{duration:140,easing:'ease-out'});
  }
}
function renderAgentSelect(list){
  const ordered=[...list].sort(rosterComparator(CARD_SORTS[state.sort],state.lang));
  const selected=ordered.find(d=>d.slug===state.agent)||ordered[0];
  if(state.agent!==selected.slug)state.agentLook=0;
  state.agent=selected.slug;
  const sig=state.lang+'|'+ordered.map(d=>d.slug).join(',');
  const reorder=bank.dataset.order!==sig;
  const before=reorder&&!reduceMotion.matches?tilePositions(bank):null;
  if(reorder){
    bank.innerHTML=ordered.map(d=>`<button type="button" class="face-key" aria-keyshortcuts="Enter ArrowLeft ArrowRight ArrowUp ArrowDown" data-face="${d.slug}" aria-label="${esc(nameOf(d))}" title="${esc(nameOf(d))}">${faceCrop(d,true)}<span class="face-label"><span class="${nameOf(d).length>=12?'long':''}">${esc(nameOf(d))}</span></span></button>`).join('');
    bank.dataset.order=sig;loadFaceBank(bank);
  }
  setPickerExpanded(false);
  renderSelectedAgent(selected);
  revealFace(bank.querySelector('[aria-pressed="true"]'));
  settleTiles(bank,before);
}
function revealFace(tile){
  const rect=tile.getBoundingClientRect(),box=bank.getBoundingClientRect();
  if(compactPicker.matches){
    bank.scrollBy({top:rect.top+rect.height/2-box.top-box.height/2,behavior:'instant'});
    return;
  }
  const y=Math.min(0,rect.top-box.top-4)+Math.max(0,rect.bottom-box.bottom+4);
  if(y)bank.scrollBy({top:y,behavior:'instant'});
}
// Trigger the motion only once the new file can paint, including on a cold load.
function animatePortrait(image, target){
  const enter=()=>target.classList.add('entering');
  if(image.complete && image.naturalWidth)enter();
  else image.addEventListener('load',enter,{once:true});
}
let incomingPortrait;
function reading(d,key){
  const value=shownValue(d,key,'raw');
  if(value==null)return '—';
  return value.toFixed(isCm()?(d.precision_cm||1):1)+'<small>'+esc(USUF())+'</small>';
}
async function renderSelectedAgent(d,dx=-12,dy=0){
  const selected=$('#selectedAgent'),sheet=state.art==='sheet'&&d.sheet_available!==false;
  const index=sheet?0:state.agentLook;
  const look=d.stage.looks[index],art=index?look:d.stage;
  const src=sheet?imgSrc(d):art.file;
  const current=selected.querySelector('img');
  if(incomingPortrait)incomingPortrait.removeAttribute('src');
  incomingPortrait=null;
  selected.removeAttribute('aria-busy');
  let image=current;
  if(current?.getAttribute('src')!==src){
    image=new Image();
    image.alt='';image.fetchPriority='high';image.decoding='async';
    image.src=src;
    if(current){
      incomingPortrait=image;
      selected.setAttribute('aria-busy','true');
      syncAgentSelection();
      try{await image.decode();}
      catch(error){
        if(incomingPortrait!==image)return;
        incomingPortrait=null;
        selected.removeAttribute('aria-busy');
        const previous=bank.querySelector('[data-face="'+selected.dataset.agent+'"]');
        if(previous){
          state.agent=previous.dataset.face;
          state.agentLook=Number(selected.dataset.look);
          syncAgentSelection();writeHash(true);
        }else selected.replaceChildren();
        toast(t('failedArt'));
        return;
      }
      if(incomingPortrait!==image)return;
      incomingPortrait=null;
      selected.removeAttribute('aria-busy');
    }
  }
  const fact=REFERENCE.agents[d.slug], stat=sortedStat(d);
  const identity=fact.faction||fact.specialty;
  const traits=[fact.attribute,fact.faction?fact.specialty:null].filter(Boolean).map(refLabel);
  const showCup=CARD_SORTS[state.sort].k!=='uk'||state.cupSystem!=='uk';
  const metrics=['height','bust','waist','hip','thigh'].filter(k=>k!==CARD_SORTS[state.sort].k);
  const {faceShare,eyeLine}=d.stage;
  const [offset,eye,face]=art.focus;
  const changed=current!==image;
  const lettering=d.display.split(' ')[0].toUpperCase();
  const basis=!sheet && (look.label||null)!==(d.outfit||null) ? t('stageStats').replace('{look}',outfitName(d.outfit)||t('standard')) : '';
  $('#agentSelect').style.setProperty('--selection',sheet?'#ffdc00':art.ink);
  selected.dataset.agent=d.slug;
  selected.dataset.look=index;
  selected.innerHTML=`<div class="agent-poster${sheet?' sheet-art':''}" style="--art-factor:${320*faceShare/face};--native-height:${art.height};--eye-x:${offset/320};--eye-y:${eye/320};--eye-line:${eyeLine}">
    ${sheet?'':`<span class="poster-type" aria-hidden="true" style="--letters:${lettering.length}">${esc(lettering)}</span>`}
    <h2 class="poster-name">${esc(nameOf(d))}</h2>
    <div class="agent-actions">${!sheet&&d.stage.looks.length>1?`<button class="btn" id="agentSkins" aria-haspopup="dialog" aria-label="${esc(t('stageSkins')+' · '+(outfitName(look.label)||t('originalSkin')))}">${esc(t('stageSkins'))}</button>`:''}
    <button id="inspectAgent" class="btn primary">${esc(t('agentProfile'))} ↗</button><button id="pickAgent" class="btn"></button></div></div>
    <section class="agent-readout" aria-label="${esc(nameOf(d))}"><p class="agent-faction${identity&&refLabel(identity).length>26?' long':''}">${identity?`<small>${esc(t(fact.faction?'faction':'specialty'))}</small>${esc(refLabel(identity))}`:''}</p>
    <p class="agent-class">${esc(traits.join(' / '))}${basis?`<span>${esc(basis)}</span>`:''}</p>
    <div class="active-metric"><span>${esc(stat.label)}</span><strong>${esc(stat.value)}</strong></div>
    <dl>${metrics.map(k=>`<div><dt>${esc(t(k))}</dt><dd>${reading(d,k)}</dd></div>`).join('')}${showCup?`<div><dt>${esc(cupSystemName())}</dt><dd>${esc(displayCup(d))}</dd></div>`:''}</dl>
    </section>`;
  const poster=selected.querySelector('.agent-poster');
  poster.prepend(image);
  const skins=$('#agentSkins');
  if(skins)skins.onclick=()=>openSkinPicker(d.stage,index,{
    title:t('stageSkins'),original:t('originalSkin'),close:t('close')
  },next=>{
    state.agentLook=next;
    renderSelectedAgent(d).then(()=>$('#agentSkins')?.focus({preventScroll:true}));
    writeHash(true);
  });
  if(changed){
    poster.style.setProperty('--arrival-x',dx+'px');
    poster.style.setProperty('--arrival-y',dy+'px');
    animatePortrait(image,poster);
  }
  $('#inspectAgent').onclick=()=>openModal(d.slug);
  $('#pickAgent').onclick=()=>toggleCompare(d.slug);
  syncAgentSelection();
}
function syncAgentSelection(){
  const action=$('#pickAgent');
  if(action){
    const shown=$('#selectedAgent').dataset.agent;
    const picked=state.compare.includes(shown);
    action.setAttribute('aria-pressed',String(picked));
    action.textContent=(picked?'✓ ':'+ ')+t(picked?'added':'compare');
    action.disabled=$('#inspectAgent').disabled=shown!==state.agent;
    if($('#agentSkins'))$('#agentSkins').disabled=shown!==state.agent;
  }
  for(const key of $$('#faceBank [data-face]')){
    const current=key.dataset.face===state.agent;
    key.setAttribute('aria-pressed',String(current));
    key.tabIndex=current?0:-1;
    key.classList.toggle('in-squad',state.compare.includes(key.dataset.face));
  }
}
function selectFace(button){
  revealFace(button);
  const shown=$('#selectedAgent').dataset.agent;
  if(state.agent===button.dataset.face&&(incomingPortrait||shown===state.agent))return;
  const old=$('#faceBank [aria-pressed="true"]');
  const a=button.getBoundingClientRect(),b=old.getBoundingClientRect();
  const x=a.left-b.left,y=a.top-b.top;
  const factor=12/Math.max(1,Math.hypot(x,y));
  state.agent=button.dataset.face;
  state.agentLook=0;
  renderSelectedAgent(bySlug.get(state.agent),x*factor,y*factor);writeHash(true);
}
let touchedTile;
function cancelTilePress(){
  touchedTile?.classList.remove('touching');
  touchedTile=null;
}
bank.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse')return;
  touchedTile=e.target.closest('[data-face]');
  touchedTile?.classList.add('touching');
},{passive:true});
for(const event of ['pointercancel','pointerup','scroll','lostpointercapture'])bank.addEventListener(event,cancelTilePress,{passive:true});
bank.onclick=e=>{
  const b=e.target.closest('[data-face]');if(!b)return;
  if(compactPicker.matches)setPickerExpanded(false);
  selectFace(b);
};
bindRosterSwipe($('#agentSelect'),compactPicker,step=>{
  const current=bank.querySelector('[aria-pressed="true"]');
  const next=step>0?current.nextElementSibling:current.previousElementSibling;
  if(next)selectFace(next);
});
function moveInGrid(e,buttons,select){
  const index=buttons.indexOf(e.target);if(index<0)return;
  const rect=buttons[0].getBoundingClientRect();
  const columns=e.currentTarget===bank?getComputedStyle(bank).gridTemplateColumns.split(' ').length:
    buttons.filter(b=>Math.abs(b.getBoundingClientRect().top-rect.top)<8).length;
  const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns}[e.key];
  if(delta===undefined)return;
  e.preventDefault();
  const next=buttons[Math.max(0,Math.min(index+delta,buttons.length-1))];
  select?.(next);next.focus({preventScroll:!!select});
}
bank.onkeydown=e=>{
  if(e.key==='Enter'&&expandAgents.getAttribute('aria-expanded')==='true')return;
  if(e.key==='Enter' && e.target.dataset.face){e.preventDefault();openModal(e.target.dataset.face);return;}
  moveInGrid(e,$$('#faceBank [data-face]'),selectFace);
};
$('#grid').onkeydown=e=>moveInGrid(e,$$('#grid .card-main'));
function squadSlots(previous){
  return Array.from({length:4},(_,i)=>{
    const d=comparisonRecord(state.compare[i]);
    const label=d?nameOf(d):t('emptySlot');
    return `<button class="squad-slot${d&&previous[i]!==d.slug?' just-added':''}" data-slot="${i}"${i>state.compare.length?' disabled':''} aria-label="${esc(t('slotEdit')+' '+(i+1)+' · '+label)}">${d&&!d.temporary?faceCrop(d):`<b>${d?'◇':'+'}</b>`}<span>${esc(d?label:String(i+1).padStart(2,'0'))}</span></button>`;
  }).join('');
}
function openSlot(index){
  const old=state.compare[index],current=comparisonRecord(old),dialog=$('#slotDialog');
  const pool=DATA.filter(d=>d.slug===old||!state.compare.includes(d.slug));
  function finish(slug,reference=false){
    dialog.close();
    if(reference)state.compareBase=state.compareBase===old?'':old;
    else if(slug){state.compare[index]=slug;if(state.compareBase===old)state.compareBase=slug;}
    else{state.compare.splice(index,1);if(state.compareBase===old)state.compareBase='';}
    renderCompare();syncCardCompare();
    if($('#overlay').classList.contains('open') && $('#modal .cmptable')){
      if(state.compare.length<2)closeModal();
      else{
        const left=$('#modal .cmpwrap').scrollLeft,top=$('#modal').scrollTop;
        openCompare();
        $('#modal .cmpwrap').scrollLeft=left;$('#modal').scrollTop=top;
        if(old&&slug&&old!==slug&&!reduceMotion.matches){
          for(const cell of $$('.cmptable tr > :nth-child('+(index+2)+')'))
            cell.animate([{backgroundColor:'var(--line2)'},{}],{duration:120,easing:'ease-out'});
        }
      }
    }
    if(TOOLS_PAGE)renderTool(filtered());
    writeHash(true);
    const trigger=$('#overlay').classList.contains('open')?$('#column-'+index):$(`[data-slot="${Math.min(index,state.compare.length)}"]`);
    (trigger||$('#compareBtn')).focus({preventScroll:true});
  }
  dialog.innerHTML=`<div class="slot-head"><h2 id="slotHeading">${esc(current?nameOf(current):t('emptySlot'))}</h2><button class="btn" id="slotClose">${esc(t('close'))}</button></div>
    ${current?`<div class="slot-actions"><button class="btn" id="removeSlot">${esc(t('removePick'))}</button><button class="btn" aria-pressed="${state.compareBase===old}" id="refSlot">${esc(t('setReference'))}</button></div>`:''}
    <label class="slot-label">${esc(t(current?'replaceAgent':'emptySlot'))}<input type="search" id="slotSearch" autocomplete="off" placeholder="${esc(t('searchFigure'))}"></label><div id="slotChoices"></div>`;
  const choices=$('#slotChoices'), search=$('#slotSearch');
  function filterChoices(){
    const query=search.value.toLocaleLowerCase().trim();
    const rows=pool.filter(d=>[nameOf(d),d.display,d.slug,d.name_ja,d.name_zh,d['name_zh-Hant']].some(n=>n?.toLocaleLowerCase().includes(query)));
    choices.innerHTML=rows.map(d=>`<button data-choice="${d.slug}">${smallPortrait(d,'loading="lazy" width="32" height="40"')}<span>${esc(nameOf(d))}</span></button>`).join('')||`<p>${esc(t('noValues'))}</p>`;
  }
  choices.onclick=e=>{const b=e.target.closest('[data-choice]');if(b)finish(b.dataset.choice);};
  search.oninput=filterChoices;filterChoices();$('#slotClose').onclick=()=>dialog.close();
  if(current){$('#removeSlot').onclick=()=>finish(null);$('#refSlot').onclick=()=>finish(old,true);}
  dialog.showModal();search.focus();
}
// The reveal follows the portrait (or the invoking card) even on the stacked layout.
function profileOrigin(){
  const source=lastFocus?.closest('.card,.agent-poster,[data-face]')||lastFocus;
  const box=source?.getBoundingClientRect();
  if(!box?.width||source===document.body)return [innerWidth/2,innerHeight/2];
  const x=box.left+box.width*(source.classList.contains('agent-poster') ? .26 : .5);
  return [x,box.top+box.height*.4];
}
function revealProfile(closing=false){
  const modal=$('#modal'),box=modal.getBoundingClientRect(),[x,y]=profileOrigin();
  const cx=Math.min(box.width,Math.max(0,x-box.left)),cy=Math.min(box.height,Math.max(0,y-box.top));
  const d=box.height*Math.tan(14*Math.PI/180);
  const start='polygon('+(cx-35)+'px '+(cy-20)+'px, '+(cx+25)+'px '+(cy-20)+'px, '+(cx+35)+'px '+(cy+20)+'px, '+(cx-25)+'px '+(cy+20)+'px)';
  const end='polygon(-'+d+'px 0,100% 0,calc(100% + '+d+'px) 100%,0 100%)';
  const frames=[{clipPath:start},{clipPath:end}];
  if(!closing){
    modal.animate(frames,{duration:150,easing:'cubic-bezier(.2,.72,.28,1)'});
    return;
  }
  const overlay=$('#overlay');
  overlay.classList.add('dismiss-profile');
  const exit=modal.animate(frames.reverse(),{duration:120,easing:'ease-in'});
  exit.onfinish=exit.oncancel=()=>{
    overlay.classList.remove('dismiss-profile');
    if(!overlay.classList.contains('open'))delete modal.dataset.section;
  };
}
function setProfileSection(section){
  mctx.section=section;
  $('#modal').dataset.section=section;
  if(section==='art'){
    const strip=$('#modal .ochips'),chosen=strip?.querySelector('[aria-pressed="true"]');
    if(chosen){
      const item=chosen.getBoundingClientRect(),box=strip.getBoundingClientRect();
      strip.scrollLeft+=Math.min(0,item.left-box.left)+Math.max(0,item.right-box.right);
    }
  }
  for(const b of $$('#modal [data-section]'))b.setAttribute('aria-pressed',String(b.dataset.section===section));
}
function moveProfile(delta){
  const list=sortedAgents(),index=list.findIndex(d=>d.slug===mctx.slug);
  if(list.length<2||index<0)return;
  const d=list[(index+delta+list.length)%list.length];
  openModal(d.slug,{section:mctx.section});
  $(`#modal [data-step="${delta}"]`).focus({preventScroll:true});
}
function initActions(){
  const menu=$('#moreActions > div');
  if(!TOOLS_PAGE){
    menu.append($('#artToggle'),$('#settingsBtn'));
    const phone=matchMedia('(max-width:700px)');
    function placeSort(){
      const sort=$('#sortGroup');
      if(phone.matches)$('#fPanel').prepend(sort);
      else $('#fDrop').after(sort);
    }
    phone.addEventListener('change',placeSort);placeSort();
  }
  for(const id of ['savedCompareBtn','shareBtn','reset'])menu.append($('#'+id));
  menu.append(document.querySelector('.controls [data-help]'));
  const disclosure=$('#moreActions');
  menu.addEventListener('click',e=>{
    if(e.target.closest('[data-open-settings],[data-help],#savedCompareBtn'))return;
    if(e.target.closest('button')){disclosure.open=false;disclosure.querySelector('summary').focus();}
  });
  disclosure.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&disclosure.open){disclosure.open=false;disclosure.querySelector('summary').focus();}
  });
}
initActions();
