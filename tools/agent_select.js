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
  return `<span class="face-crop" style="${faceStyle(d)}"><img${defer?'':' loading="lazy"'} width="${d.face_pixels}" height="${d.face_pixels}" decoding="async" alt="" ${prefix}src="${faceSrc(d)}"></span>`;
}
function renderAgentSelect(list){
  const ordered=[...list].sort(rosterComparator(CARD_SORTS[state.sort],state.lang));
  const selected=ordered.find(d=>d.slug===state.agent)||ordered[0];
  state.agent=selected.slug;
  const bank=$('#faceBank'),sig=state.lang+'|'+ordered.map(d=>d.slug).join(',');
  if(bank.dataset.order!==sig){
    bank.innerHTML=ordered.map(d=>`<button type="button" class="face-key" aria-keyshortcuts="Enter ArrowLeft ArrowRight ArrowUp ArrowDown" data-face="${d.slug}" aria-label="${esc(nameOf(d))}" title="${esc(nameOf(d))}">${faceCrop(d,true)}<span class="face-label"><span>${esc(nameOf(d))}</span></span></button>`).join('');
    bank.dataset.order=sig;loadFaceBank(bank);
  }
  renderSelectedAgent(selected);
  const active=bank.querySelector('[aria-pressed="true"]'),tile=active.getBoundingClientRect(),box=bank.getBoundingClientRect();
  const y=Math.min(0,tile.top-box.top)+Math.max(0,tile.bottom-box.bottom);
  if(y)bank.scrollBy({top:y,behavior:'instant'});
}
// Trigger the motion only once the new file can paint, including on a cold load.
function animatePortrait(image, target){
  const enter=()=>target.classList.add('entering');
  if(image.complete && image.naturalWidth)enter();
  else image.addEventListener('load',enter,{once:true});
}
function renderSelectedAgent(d){
  const fact=REFERENCE.agents[d.slug], stat=sortedStat(d);
  const identity=fact.faction||fact.specialty;
  const traits=[fact.attribute,fact.faction?fact.specialty:null].filter(Boolean).map(refLabel);
  const showCup=CARD_SORTS[state.sort].k!=='uk'||state.cupSystem!=='uk';
  const metrics=['height','bust','waist','hip','thigh'].filter(k=>k!==CARD_SORTS[state.sort].k);
  const {focus,faceShare,eyeLine,file,height}=d.stage;
  const [dx,eye,face]=focus;
  const sheet=state.art==='sheet'&&d.sheet_available!==false;
  const selected=$('#selectedAgent');
  const changed=selected.dataset.agent!==d.slug;
  selected.dataset.agent=d.slug;
  selected.innerHTML=`<div class="agent-poster${sheet?' sheet-art':''}" style="--art-factor:${320*faceShare/face};--native-height:${height};--eye-x:${dx/320};--eye-y:${eye/320};--eye-line:${eyeLine}">
    <img fetchpriority="high" decoding="async" src="${sheet?imgSrc(d):file}" alt="">
    <h2 class="poster-name">${esc(nameOf(d))}</h2>
    <div class="agent-actions"><button id="inspectAgent" class="btn primary">${esc(t('agentProfile'))} ↗</button><button id="pickAgent" class="btn"></button></div></div>
    <section class="agent-readout" aria-label="${esc(nameOf(d))}"><p class="agent-faction">${identity?`<small>${esc(t(fact.faction?'faction':'specialty'))}</small>${esc(refLabel(identity))}`:''}</p>
    <p class="agent-class">${esc(traits.join(' / '))}</p>
    <div class="active-metric"><span>${esc(stat.label)}</span><strong>${esc(stat.value)}</strong></div>
    <dl>${metrics.map(k=>`<div><dt>${esc(t(k))}</dt><dd>${esc(valueText(d,k,'raw'))}</dd></div>`).join('')}${showCup?`<div><dt>${esc(cupSystemName())}</dt><dd>${esc(displayCup(d))}</dd></div>`:''}</dl>
    </section>`;
  if(changed)animatePortrait(selected.querySelector('img'),selected.querySelector('.agent-poster'));
  $('#inspectAgent').onclick=()=>openModal(d.slug);
  $('#pickAgent').onclick=()=>toggleCompare(d.slug);
  syncAgentSelection();
}
function syncAgentSelection(){
  const action=$('#pickAgent');
  if(!action)return;
  const picked=state.compare.includes(state.agent);
  action.setAttribute('aria-pressed',String(picked));
  action.textContent=(picked?'✓ ':'+ ')+t(picked?'added':'compare');
  for(const key of $$('#faceBank [data-face]')){
    const current=key.dataset.face===state.agent;
    key.setAttribute('aria-pressed',String(current));
    key.tabIndex=current?0:-1;
    key.classList.toggle('in-squad',state.compare.includes(key.dataset.face));
  }
}
function selectFace(button){
  if(state.agent===button.dataset.face)return;
  state.agent=button.dataset.face;
  renderSelectedAgent(bySlug.get(state.agent));writeHash(true);
}
$('#faceBank').onclick=e=>{const b=e.target.closest('[data-face]');if(b)selectFace(b);};
function moveInGrid(e,buttons,select){
  const index=buttons.indexOf(e.target);if(index<0)return;
  const rect=buttons[0].getBoundingClientRect();
  const columns=e.currentTarget.id==='faceBank'?3:buttons.filter(b=>Math.abs(b.getBoundingClientRect().top-rect.top)<8).length;
  const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns}[e.key];
  if(delta===undefined)return;
  e.preventDefault();
  const next=buttons[Math.max(0,Math.min(index+delta,buttons.length-1))];
  select?.(next);next.focus();
}
$('#faceBank').onkeydown=e=>{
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
      if(state.compare.length<2)closeModal();else openCompare();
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
    const rows=pool.filter(d=>[nameOf(d),d.display,d.slug,d.name_ja,d.name_zh].some(n=>n?.toLocaleLowerCase().includes(query)));
    choices.innerHTML=rows.map(d=>`<button data-choice="${d.slug}">${smallPortrait(d,'loading="lazy" width="32" height="40"')}<span>${esc(nameOf(d))}</span></button>`).join('')||`<p>${esc(t('noValues'))}</p>`;
  }
  choices.onclick=e=>{const b=e.target.closest('[data-choice]');if(b)finish(b.dataset.choice);};
  search.oninput=filterChoices;filterChoices();$('#slotClose').onclick=()=>dialog.close();
  if(current){$('#removeSlot').onclick=()=>finish(null);$('#refSlot').onclick=()=>finish(old,true);}
  dialog.showModal();search.focus();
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
  if(!TOOLS_PAGE){menu.append($('#artToggle'),$('#settingsBtn'));}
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
