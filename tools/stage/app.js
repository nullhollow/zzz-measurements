const $ = s => document.querySelector(s);
const root = $('#scene'), html = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const bySlug = new Map(roster.map(d => [d.slug, d]));
const wardrobe = roster.filter(d => d.looks.length > 1);
const query = new URLSearchParams(location.search);
const scenes = ['stage', 'looks', 'detail', 'pass'];
const choose = slug => bySlug.get(slug);
const pad = n => String(n).padStart(2,'0');
const escapeText = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const lang = ['en','ja','zh','zh-Hant'].includes(query.get('lang')) ? query.get('lang') : 'en';
const t = (en, ja, zh, hant) => ({en,ja,zh,'zh-Hant':hant})[lang];
const name = d => d['name_'+lang]||d.display;
const faction = d => d.faction?.[lang] || d.specialty?.[lang] || '';
const lookName = look => outfitName(look.label) || t('Standard','通常衣装','默认服装','初始服裝');
const titles = {
  stage: t('Stage','ステージ','舞台','舞台'), looks: t('Lookbook','ルックブック','造型册','造型冊'),
  detail: t('Detail','拡大鏡','细节','細節'), pass: t('Agent Pass','パス','代理人证','代理人證')
};
const selected = {stage:choose('kafka'), looks:choose('belle'), detail:choose('miyabi'), pass:choose('remielle')};
const defaultLook = {stage:0, looks:0, detail:0, pass:1};
const route = () => scenes.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'stage';
const options = scene => scene === 'looks' || scene === 'pass' ? wardrobe : roster;
function readLocation() {
  const params = new URLSearchParams(location.search), scene = route();
  const agent = choose(params.get('agent'));
  if (options(scene).includes(agent)) {
    selected[scene] = agent;
    const look = params.has('art') ? agent.looks.findIndex(o=>o.file===params.get('art')) : Number(params.get('look'));
    defaultLook[scene] = Number.isInteger(look) && agent.looks[look] && (scene !== 'pass' || look > 0)
      ? look : +(scene === 'pass');
  }
  if(['ink','press','plain'].includes(params.get('stock'))) print = params.get('stock');
  if(['crop','fit','strip'].includes(params.get('view'))) lens = params.get('view');
}
let current, cleanup, replay, keys, visiblePrint;
let print = 'ink', lens = 'crop', solo = false, paper = 'ivory';
const button = (value,label,on) => `<button data-mode="${value}" aria-pressed="${on}">${escapeText(label)}</button>`;
const mark = (group, val) => group.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === String(val)));
function roll(el, frames, ms = 170) {
  if (reduced.matches) return;
  el.getAnimations().forEach(a => a.cancel());
  return el.animate(frames, {duration:ms, easing:'cubic-bezier(.19,.77,.26,1)'});
}
function selector() {
  return `<select id="agent" aria-label="${t('Agent','エージェント','代理人','代理人')}">${[...options(current)].sort((a,b) => name(a).localeCompare(name(b),lang)).map(d =>
    `<option value="${d.slug}" ${selected[current] === d ? 'selected':''}>${escapeText(name(d))}</option>`).join('')}</select>`;
}
function setLookControls(group, d, set) {
  group.onchange = e => set(+e.target.value);
  group.innerHTML = d.looks.map((o,i) => `<option value="${i}">${escapeText(lookName(o))}</option>`).join('');
  group.value = defaultLook[current];
  group.hidden = d.looks.length === 1;
}
function address(scene) {
  const keep = options(scene).includes(selected[current]);
  const agent = keep ? selected[current] : selected[scene];
  const index = keep ? (current==='pass' && scene!=='pass' ? visiblePrint : defaultLook[current]) : defaultLook[scene];
  const params = new URLSearchParams({agent:agent.slug,lang});
  if(scene==='stage') params.set('stock',print);
  if(index || scene==='pass') params.set('look',index || 1);
  if(scene==='looks') params.set('view',lens);
  return '?'+params+'#'+scene;
}
function syncLinks() {
  const params = new URLSearchParams({agent:selected[current].slug,lang});
  const index = current==='pass' ? visiblePrint : defaultLook[current];
  if(index) params.set('look',index);
  $('.brand').href = 'index.html#'+params;
  for(const link of document.querySelectorAll('nav a')) link.href = address(link.hash.slice(1));
}
function updateAddress() {
  history.replaceState(null,'',address(current));
  syncLinks();
}
function setNav() {
  const nav = $('nav');
  for (const a of nav.querySelectorAll('a')) {
    if (a.hash === '#'+current) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  const item = $('nav [aria-current]');
  nav.style.setProperty('--x',item.offsetLeft+'px');
  nav.style.setProperty('--w',item.offsetWidth+'px');
}
function density() {
  html.style.setProperty('--px', 1/devicePixelRatio+'px');
  setNav();
}
function caption(d, look) {
  $('#status').textContent = [name(d),look && lookName(look)].filter(Boolean).join('  /  ');
}
function show() {
  cleanup?.();
  keys = cleanup = replay = null;
  current = route();
  root.dataset.scene = html.dataset.scene = current;
  document.title = titles[current]+' · ZZZ';
  setNav();
  $('#status').textContent = '';
  $('#hint').textContent = {
    stage:t('Choose a portrait or use the arrow keys','顔写真か矢印キーで選択','点选头像或用方向键切换','點選頭像或用方向鍵切換'),
    looks:t('Open any panel','見たい衣装を選択','点选任意造型','點選任意造型'),
    detail:t('Drag the frame or use the arrow keys','枠をドラッグ、または矢印キーで移動','拖动取景框或使用方向键','拖曳取景框或使用方向鍵'),
    pass:t('Drag across the pass','パスを左右にドラッグ','左右拖动卡片','左右拖曳卡片')
  }[current];
  $('#replay').hidden = reduced.matches;
  ({stage,looks,detail,pass})[current](selected[current]);
  if(current !== 'pass') $('#agent').onchange = e => {
    if(current === 'stage') {
      changeStage(choose(e.target.value));
      return;
    }
    selected[current] = choose(e.target.value);
    defaultLook[current] = 0;
    show();
    $('#agent').focus({preventScroll:true});
  };
  updateAddress();
}
function openCatalog() {
  const panel = $('#catalog');
  panel.innerHTML = `<div class="catalog-head"><h1 id="ideasTitle">${$('#ideas').textContent}</h1><button>${t('Close','閉じる','关闭','關閉')}</button></div>` +
    scenes.map((scene,i) => `<section><a href="${address(scene)}">${titles[scene]} ↗</a><ol>${ideas[scene].map((idea,k) =>
      `<li><b>${pad(i*4+k+1)}</b><span>${t(...idea)}</span></li>`).join('')}</ol></section>`).join('');
  panel.onclick = e => { if (e.target.closest('button,a') || e.target === panel) panel.close(); };
  panel.showModal();
  panel.scrollTop = 0;
}
function start() {
  html.lang = lang;
  $('.brand span').textContent = t('Agents','一覧','代理人','代理人');
  $('nav').innerHTML = scenes.map(id => `<a href="#${id}">${titles[id]}</a>`).join('');
  $('#language').value = lang;
  $('#language').ariaLabel = t('Language','言語','语言','語言');
  $('#language').onchange = e => {
    const url = new URL(location.href);
    url.searchParams.set('lang',e.target.value);
    location.assign(url);
  };
  $('#ideas').textContent = t('Guide','使い方','指南','指南');
  $('#colours').textContent = t('Colours','配色','配色','配色');
  $('#colours').href = 'colours.html?lang='+lang;
  $('#skip').textContent = t('Skip to artwork','立ち絵へ移動','跳转到立绘','跳轉到立繪');
  $('#skip').onclick = e => {e.preventDefault();root.focus();};
  $('#ideas').onclick = openCatalog;
  $('#replay').textContent = t('Replay motion','動きを再生','重播动效','重播動效');
  $('#replay').onclick = () => replay?.();
  document.addEventListener('click',e=>{
    const link = e.target.closest('nav a,#catalog a');
    if(!link || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if(link.hash !== location.hash) {
      history.pushState(null,'',link.href);
      readLocation();
      show();
    }
    root.focus({preventScroll:true});
  });
  window.addEventListener('popstate',()=>{readLocation();show();});
  window.addEventListener('keydown',e => {
    if(e.target.matches('input, select') || $('dialog[open]') || e.metaKey || e.altKey || e.ctrlKey) return;
    keys?.(e);
  });
  reduced.addEventListener('change',show);
  readLocation();
  show();
  if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
  density();
  document.fonts.ready.then(setNav);
  window.addEventListener('resize',density);
}
function artStyle(focus, height, share, eyes) {
  const [dx,eye,face] = focus;
  return `--factor:${share*320/face};--native:${height};--dx:${dx/320};--dy:${eye/320};--eyes:${eyes}`;
}
function shiftByKey(e, n, index, select, row = 1) {
  const step = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-row,ArrowDown:row}[e.key];
  if (!step) return;
  e.preventDefault();
  select((index + step + n) % n);
}
function bindDrag(el, move, finish) {
  function track(e) {
    const rect = el.getBoundingClientRect();
    const fit = n => Math.max(0, Math.min(1,n));
    move(fit((e.clientX-rect.left)/rect.width),fit((e.clientY-rect.top)/rect.height));
  }
  el.onpointerdown = e => {
    if(!e.isPrimary || e.button !== 0) return;
    el.setPointerCapture(e.pointerId);
    track(e);
  };
  el.onpointermove = e => { if(el.hasPointerCapture(e.pointerId)) track(e); };
  el.onlostpointercapture = () => finish?.();
}

// Keep the scroll container intact while a new portrait decodes.
let changeStage;
function stage(d) {
  html.style.setProperty('--stage-ink',d.looks[defaultLook.stage].ink ?? d.ink);
  const skinsLabel = t('Skins','衣装','皮肤','造型');
  const saveLabel = t('Save as image','画像を保存','保存为图片','儲存為圖片');
  const skinName = (a,i) => i ? lookName(a.looks[i]) : t('Original skin','初期衣装','原装','原始造型');
  const first = ['evelyn','grace','cecilia','yanagi','kafka','caesar','miyabi','remielle','promeia','nicole','eldreda_sunbringer','belle'];
  const order = [...first.map(choose),...roster.filter(a => !first.includes(a.slug))];
  root.innerHTML = `<section class="stage artwork" data-stock="${print}">
    <div class="sheet"></div>
    <div class="rack"><button id="expandStage" aria-controls="stageBank" aria-expanded="false" aria-label="${t('Agents','エージェント','代理人','代理人')}"><svg viewBox="0 0 20 20" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M1 1h8v8H1zm10 0h8v8h-8zM1 11h8v8H1zm10 0h8v8h-8z"/></svg>${order.length}</button><div class="bank" id="stageBank">${order.map(a =>
      `<button class="tile" data-slug="${a.slug}" aria-label="${escapeText(name(a))}" tabindex="-1">
        <span><img alt="" decoding="async" data-src="${a.looks[0].preview}" style="--side:${a.side};--zoom:${a.side/a.window}"></span>
        <b><span>${escapeText(name(a))}</span></b>
      </button>`).join('')}<div class="frame"></div></div></div>
    </section><div class="controls">${selector()}
    <button id="skins" aria-haspopup="dialog" hidden><img alt="">${skinsLabel}</button>
    <div class="switch stocks">${button('ink',t('Ink','インク','油墨','油墨'),print==='ink')}${button('press',t('Paper','紙','纸张','紙張'),print==='press')}${button('plain',t('Classic','元の背景','经典','經典'),print==='plain')}</div>
    <button id="solo" aria-pressed="${solo}">${t('Art only','立ち絵のみ','仅立绘','僅立繪')}</button>
    <button id="saveStage" disabled aria-label="${saveLabel}" title="${saveLabel}">
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M12 2v13m-5-5 5 5 5-5M3 15v6h18v-6"/></svg><span>${saveLabel}</span>
    </button></div>`;
  const zone = $('.stage'), bank = $('.bank'), frame = $('.frame'), tiles = [...bank.querySelectorAll('.tile')];
  const compact=matchMedia('(max-width:800px)'), expand=$('#expandStage');
  const expanded=()=>expand.getAttribute('aria-expanded')==='true';
  function showGrid(open){
    expand.setAttribute('aria-expanded',String(open));
    if(visible)follow(visible,false);
  }
  const collapse=()=>showGrid(false);
  compact.addEventListener('change',collapse);
  expand.onclick=()=>showGrid(!expanded());
  bindRosterSwipe(zone,compact,step=>{
    const next=order[order.indexOf(selected.stage)+step];
    if(next)switchTo(next);
  });
  const inbox = new IntersectionObserver(entries => {
    for (const item of entries) if(item.isIntersecting) {
      const image = item.target.querySelector('img');
      image.src = image.dataset.src;
      inbox.unobserve(item.target);
    }
  }, {root:bank,rootMargin:'180px 0px'});
  tiles.forEach(tile => inbox.observe(tile));
  const skins = $('#skins');
  const save = $('#saveStage');
  save.onclick = async () => {
    save.disabled = true;
    try {
      await saveStage(zone,`zzz-${displayed.agent.slug}-${displayed.index}-${print}.png`);
    } catch (error) {
      $('#hint').textContent=t('Could not save image','画像を保存できませんでした','无法保存图片','無法儲存圖片');
      console.error(error);
    } finally {
      save.disabled = !!pending;
    }
  };
  const hint = $('#hint').textContent;
  let visible, pending, displayed;
  skins.onclick = () => {
    const a = selected.stage;
    openSkinPicker(a,defaultLook.stage,{
      title:skinsLabel, original:skinName(a,0), close:t('Close','閉じる','关闭','關閉')
    }, index=>switchTo(a,index));
  };
  function follow(tile, animate) {
    const x = tile.offsetLeft;
    const prior = frame.getBoundingClientRect();
    frame.style.cssText = `left:${x}px;top:${tile.offsetTop}px;width:${tile.offsetWidth}px;height:${tile.offsetHeight}px`;
    const end = frame.getBoundingClientRect();
    if(animate && prior.width && Math.abs(end.top-prior.top)<bank.clientHeight) {
      const dy = prior.top-end.top, dx = prior.left-end.left-dy*new DOMMatrix(getComputedStyle(bank).transform).c;
      roll(frame,[{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],145);
    }
    if(compact.matches){
      bank.scrollTop = tile.offsetTop + (tile.offsetHeight-bank.clientHeight)/2;
      return;
    }
    if(tile.offsetTop < bank.scrollTop+6) bank.scrollTop = tile.offsetTop-6;
    else if(tile.offsetTop+tile.offsetHeight+6 > bank.scrollTop+bank.clientHeight)
      bank.scrollTop = tile.offsetTop+tile.offsetHeight+6-bank.clientHeight;
  }
  function aim(a,animate) {
    for(const tile of tiles) {
      const hit = tile.dataset.slug === a.slug;
      tile.setAttribute('aria-pressed',hit);
      tile.tabIndex = hit ? 0 : -1;
      if(hit) visible = tile;
    }
    follow(visible,animate);
    $('#agent').value = a.slug;
  }
  function entry() {
    const item = $('.sheet');
    roll(item.querySelector('.cut'),[{transform:'translateX(13px)'},{transform:'none'}],165);
    roll(item.querySelector('.underprint'),[{translate:'-23px 6px'},{translate:'0 0'}],195);
    roll(item.querySelector('.type'),[{translate:'-3% 0'},{translate:'0 0'}],190);
    roll(item.querySelector('.name'),[{clipPath:'polygon(0 0,0 0,0 100%,0 100%)'},{clipPath:'polygon(0 0,110% 0,100% 100%,0 100%)'}],168);
  }
  function selectStage(a,index) {
    const look = a.looks[index];
    if(!displayed || visible.dataset.slug !== a.slug) aim(a,!!displayed);
    selected.stage = a;
    defaultLook.stage = index;
    skins.hidden = a.looks.length === 1;
    if(!skins.hidden) {
      skins.querySelector('img').src = look.preview;
      skins.title = skinName(a,index);
      skins.setAttribute('aria-label',skinsLabel+' · '+skins.title);
    }
    updateAddress();
  }
  async function switchTo(a,index=0) {
    selectStage(a,index);
    const look = a.looks[index];
    $('#hint').textContent = hint;
    if (pending) pending.removeAttribute('src');
    const img = pending = new Image();
    save.disabled = true;
    img.alt = index ? name(a)+' · '+skinName(a,index) : name(a);
    img.src = (index ? look.file : a.stage);
    zone.setAttribute('aria-busy','true');
    try { await img.decode(); }
    catch (error) {
      if (img !== pending) return;
      pending = null;
      $('#status').textContent = $('#hint').textContent = t('Could not open image','画像を開けません','无法打开图片','無法打開圖片');
      zone.removeAttribute('aria-busy');
      if(displayed){selectStage(displayed.agent,displayed.index);save.disabled=false;}
      return;
    }
    if(img !== pending) return;
    pending = null;
    displayed = {agent:a,index};
    save.disabled = false;
    html.style.setProperty('--stage-ink',look.ink ?? a.ink);
    const sheet = $('.sheet');
    const printName = a.display.split(' ')[0].toUpperCase();
    sheet.style.cssText = artStyle(index ? look.focus : a.focus,img.naturalHeight,a.share,a.line);
    sheet.innerHTML = `<div aria-hidden="true" class="type" style="--letters:${printName.length}">${escapeText(printName)}</div>
      <div class="cut"><div class="underprint" style="--source:url('${img.src}')"></div></div>
      <div class="name"><span>${escapeText(faction(a))}</span><h1 class="${name(a).length>12?'long':''}">${escapeText(name(a))}</h1></div>`;
    $('.underprint').style.aspectRatio = img.naturalWidth+'/'+img.naturalHeight;
    $('.cut').append(img);
    zone.removeAttribute('aria-busy');
    caption(a,index ? look : null);
    replay = entry;
    entry();
  }
  function toggleSolo() {
    if(expanded())collapse();
    zone.classList.toggle('solo',solo);
    $('.rack').inert = solo;
    $('#solo').setAttribute('aria-pressed',solo);
  }
  changeStage = switchTo;
  bank.onclick = e => {
    const tile = e.target.closest('.tile');
    if(tile&&expanded())collapse();
    if(tile && tile !== visible) switchTo(choose(tile.dataset.slug));
  };
  $('.stocks').onclick = e => {
    const stock = e.target.dataset.mode;
    if(!stock || stock === print) return;
    zone.dataset.stock = print = stock;
    mark($('.stocks'),stock);
    updateAddress();
    replay?.();
  };
  $('#solo').onclick = () => { solo = !solo; toggleSolo(); };
  keys = e => {
    if(e.key==='Escape'&&expanded()){collapse();expand.focus();return;}
    if (e.key === 'Escape' && solo) {solo = false; toggleSolo(); return;}
    shiftByKey(e,order.length,order.indexOf(selected.stage),i=>{
      switchTo(order[i]);
      if(!solo && bank.contains(document.activeElement)) visible.focus({preventScroll:true});
    },compact.matches&&!expanded()?1:3);
  };
  const observer = new ResizeObserver(() => follow(visible,false));
  observer.observe(bank);
  cleanup = () => { compact.removeEventListener('change',collapse); observer.disconnect(); inbox.disconnect(); pending = null; };
  toggleSolo();
  switchTo(d,defaultLook.stage);
}

function looks(d) {
  const count = d.looks.length;
  root.innerHTML = `<section class="artwork book">
    <div class="spread">${d.looks.map((look,i) =>
      `<button class="fold">
        <span class="inside" style="${artStyle(look.focus,look.height,.19,.34)};--width:${look.width};--face:${look.focus[2]}">
          <img decoding="async" alt="" src="${look.file}">
        </span>
        <b>${pad(i+1)}</b><span class="ribbon">${escapeText(lookName(look))}</span>
      </button>`).join('')}
    </div></section>
    <div class="controls">${selector()}
    <div class="switch lens">${button('crop',t('Portrait','アップ','肖像','肖像'),lens==='crop')}${button('fit',t('Full length','全身','全身','全身'),lens==='fit')}${button('strip',t('Eye lines','目元','眼神','眼神'),lens==='strip')}</div></div>`;
  const book = $('.book'), folds = [...book.querySelectorAll('.fold')];
  // Use the smallest native face as the ceiling so the eye strips share a scale.
  book.style.setProperty('--shared-face',Math.min(...d.looks.map(o => o.height*o.focus[2]/320)));
  function select(i) {
    defaultLook.looks = i;
    for (const [k,fold] of folds.entries()) {
      fold.setAttribute('aria-pressed',i===k);
      fold.ariaLabel = lookName(d.looks[k]);
    }
    caption(d,d.looks[i]);
    updateAddress();
    roll(folds[i].querySelector('b'),[{translate:'0 -15px'},{translate:'0 0'}],145);
    roll(folds[i].querySelector('.ribbon'),[{translate:'0 105%'},{translate:'0 0'}],175);
  }
  function setLens(mode) {
    lens = book.dataset.lens = mode;
    mark($('.lens'),mode);
    folds.forEach((fold,k) => roll(fold.querySelector('.inside'),
      [{translate:(k%2 ? -1 : 1)*16+'px 0'},{translate:'0 0'}],175));
    updateAddress();
  }
  setLens(lens);
  $('.lens').onclick = e => {
    if(e.target.dataset.mode) setLens(e.target.dataset.mode);
  };
  for (const [i,f] of folds.entries()) f.onclick = () => {
    if (lens==='strip') setLens('crop');
    select(i);
  };
  replay = () => select((defaultLook.looks+1)%count);
  keys = e => shiftByKey(e,count,defaultLook.looks,i => {select(i); folds[i].focus({preventScroll:true});});
  select(defaultLook.looks);
}

function detail(d) {
  root.innerHTML = `<section class="artwork viewer">
    <div class="proof"><div class="finder" tabindex="0" role="group" aria-label="${t('Move the frame with the arrow keys','矢印キーで枠を移動','用方向键移动取景框','用方向鍵移動取景框')}">
      <img alt="${escapeText(name(d))}"><span class="reticle"></span></div></div>
    <div class="detail-window">
      <div class="enlargement"><img alt=""></div>
      <div class="detail-label"><span id="dimensions"></span><button id="ratio" aria-label="${t('Toggle 50% or 100%','50%と100%の切り替え','切换 50% 和 100%','切換 50% 和 100%')}"></button></div>
    </div></section>
    <div class="controls">${selector()}
      <select id="look" aria-label="${t('Outfit','衣装','服装','服裝')}"></select>
      <div class="switch paper">${button('ivory',t('Ivory','生成り','米白','米白'),paper==='ivory')}${button('dark',t('Black','黒','黑','黑'),paper==='dark')}</div>
      <button id="center">${t('Find face','顔に戻す','回到面部','回到面部')}</button></div>`;
  const view = $('.viewer'), source = $('.finder'), frame = $('.reticle'), windowEl = $('.enlargement');
  let look, x, y, w, h, request, zoom = 1;
  function update() {
    const width = windowEl.clientWidth, height = windowEl.clientHeight;
    const scale = zoom/devicePixelRatio;
    // Never magnify a source pixel. Show the entire axis when it fits the window.
    w = Math.min(1,width/(look.width*scale));
    h = Math.min(1,height/(look.height*scale));
    x = Math.max(w/2, Math.min(1-w/2,x));
    y = Math.max(h/2, Math.min(1-h/2,y));
    frame.style.cssText = `width:${100*w}%;height:${100*h}%;left:${100*(x-w/2)}%;top:${100*(y-h/2)}%`;
    const img = windowEl.querySelector('img');
    img.style.width = scale*look.width+'px';
    img.style.transform = `translate(${Math.round((width/2-x*scale*look.width)*devicePixelRatio)/devicePixelRatio}px,${Math.round((height/2-y*scale*look.height)*devicePixelRatio)/devicePixelRatio}px)`;
    $('#ratio').textContent = (zoom*100)+'%';
    $('#ratio').setAttribute('aria-pressed',zoom===1);
  }
  function move(left,top) {
    x = left; y = top;
    if(!request) request = requestAnimationFrame(() => {request = 0; update();});
  }
  function focus() {
    const before = frame.getBoundingClientRect();
    x = .5+look.focus[0]/320*look.height/look.width;
    y = look.focus[1]/320;
    update();
    const after = frame.getBoundingClientRect();
    roll(frame,[{translate:`${before.x-after.x}px ${before.y-after.y}px`},{translate:'0 0'}],150);
  }
  function set(i) {
    look = d.looks[defaultLook.detail = i];
    source.style.aspectRatio = look.width+'/'+look.height;
    source.style.setProperty('--ratio',look.width/look.height);
    source.querySelector('img').src = windowEl.querySelector('img').src = look.file;
    $('#dimensions').textContent = look.width+' × '+look.height;
    caption(d,look);
    updateAddress();
    focus();
  }
  function switchPaper(key) {
    view.dataset.paper = paper = key;
    mark($('.paper'),key);
  }
  switchPaper(paper);
  $('.paper').onclick = e => {if(e.target.dataset.mode) switchPaper(e.target.dataset.mode);};
  $('#center').onclick = focus;
  $('#ratio').onclick = () => {
    zoom = zoom === 1 ? .5 : 1;
    update();
    replay();
  };
  bindDrag(source,move);
  keys = e => {
    if(!e.key.startsWith('Arrow'))return;
    e.preventDefault();
    const step = e.shiftKey ? .08 : .015;
    move(x+({ArrowLeft:-step,ArrowRight:step}[e.key]||0),y+({ArrowDown:step,ArrowUp:-step}[e.key]||0));
  };
  setLookControls($('#look'),d,set);
  set(defaultLook.detail);
  const observer = new ResizeObserver(update);
  observer.observe(windowEl);
  cleanup = () => {observer.disconnect();cancelAnimationFrame(request);};
  replay = () => {
    roll(frame,[{scale:1.12},{scale:1}],160);
    roll(windowEl,[{clipPath:'inset(0 28% 0 0)'},{clipPath:'inset(0 0 0 0)'}],175);
  };
  replay();
}

function pass(d) {
  const labels = [t('First look','最初の衣装','造型一','造型一'),t('Second look','別の衣装','造型二','造型二')];
  const gyroLabel = t('Phone tilt','端末の傾き','体感倾斜','體感傾斜');
  const touch = navigator.maxTouchPoints > 0 || matchMedia('(any-pointer: coarse)').matches;
  const tiltLabel = touch ? t('Swap looks','衣装を切り替え','切换造型','切換造型') : t('Tilt pass','傾ける','翻动卡片','翻動卡片');
  root.innerHTML = `<section class="artwork light-table">
    <div class="mount"><div class="ticket">
      <div class="laminate">
        <div class="print"><div class="surface"></div><div class="surface alternate"></div></div>
        <div class="foil"></div>
        <div class="stamp"><img src="images/zzz-logo-dark-ui.webp" alt="ZZZ">${titles.pass}</div>
        <div class="ticket-name"><div></div><span></span></div>
        <div class="stub"><span></span><b></b></div>
      </div>
    </div></div>
    <div class="scrub"><button id="first">${labels[0]}</button>
      <input id="tilt" type="range" min="0" max="100" value="0" aria-label="${t('Tilt the pass','パスを傾ける','倾斜卡片','傾斜卡片')}">
      <button id="second">${labels[1]}</button></div>
    </section>
    <div class="controls">${selector()}<select id="look" aria-label="${labels[1]}"></select>
      <div class="pass-actions">
        <a id="printPass" href="studio.html#pass">${t('Print pass','パスを印刷','打印通行证','打印通行證')} ↗</a>
        <button id="turn">${tiltLabel}</button>
        <button id="gyro" aria-pressed="false" ${touch && !reduced.matches ? '' : 'hidden'}>${gyroLabel}</button>
      </div></div>`;
  const mount = $('.mount'), thumb = $('#tilt'), alt = $('.alternate'), lookSelect = $('#look');
  const gyro = $('#gyro'), turn = $('#turn'), hint = $('#hint'), dragHint = hint.textContent;
  let value = 0, request, sensor, restingSide;
  function image(layer,i) {
    const look = d.looks[i];
    const [file,focus,height] = i ? [look.file,look.focus,look.height] : [d.stage,d.focus,d.stageHeight];
    layer.style.cssText = artStyle(focus,height,.22,.38);
    layer.innerHTML = `<img src="${file}" alt="">`;
  }
  function paint(x) {
    const side = x < .5 ? 0 : defaultLook.pass;
    if(value === x && visiblePrint === side) return;
    value = x;
    thumb.value = Math.round(x*100);
    mount.style.setProperty('--tilt',x);
    alt.hidden = x === 0;
    alt.style.maskImage = x === 1 ? 'none' : '';
    if (visiblePrint === side) return;
    visiblePrint = side;
    syncLinks();
    $('#printPass').href = 'studio.html?'+new URLSearchParams({agent:d.slug,lang,art:d.looks[side].file})+'#pass';
    caption(d,d.looks[side]);
    $('.ticket-name span').textContent = lookName(d.looks[side]);
    $('.stub b').textContent = pad(side+1);
    $('#first').setAttribute('aria-pressed',x<.5);
    $('#second').setAttribute('aria-pressed',x>=.5);
  }
  function pose(x,y) {
    mount.style.setProperty('--lean',x);
    mount.style.setProperty('--pitch',y);
    // The lens opens radially, including pure vertical and diagonal motion.
    const step = Math.max(0,Math.min(1,(Math.hypot(x,y)-.18)/.64));
    const mix = step*step*(3-2*step);
    paint(restingSide ? 1-mix : mix);
  }
  function manual(message = dragHint) {
    sensor?.stop();
    sensor = null;
    mount.classList.remove('sensing');
    mount.style.removeProperty('--lean');
    mount.style.removeProperty('--pitch');
    gyro.setAttribute('aria-pressed',false);
    gyro.textContent = gyroLabel;
    turn.textContent = tiltLabel;
    hint.textContent = message;
  }
  gyro.onclick = async () => {
    if(sensor) {
      manual();
      slide(+(value >= .5));
      return;
    }
    const missing = t('No tilt signal. Drag the pass.','傾きを検出できません。ドラッグで操作できます。','未检测到方向信号，可拖动卡片。','未檢測到方向信號，可拖曳卡片。');
    const denied = t('Motion access denied. Drag the pass.','モーションが許可されていません。ドラッグで操作できます。','未获运动权限，可拖动卡片。','未獲運動權限，可拖曳卡片。');
    if(!window.isSecureContext) return manual(t('Phone tilt needs HTTPS.','傾き操作にはHTTPSが必要です。','体感倾斜需要 HTTPS。','體感傾斜需要 HTTPS。'));
    if(!window.DeviceOrientationEvent) return manual(missing);
    if(typeof DeviceOrientationEvent.requestPermission === 'function') {
      gyro.disabled = true;
      try {
        const result = await DeviceOrientationEvent.requestPermission();
        if(!mount.isConnected) return;
        if(result !== 'granted') return manual(denied);
      } catch(error) {
        if(!mount.isConnected) return;
        if(error.name === 'NotAllowedError' || error.name === 'SecurityError') return manual(denied);
        throw error;
      } finally {
        gyro.disabled = false;
      }
    }
    cancelAnimationFrame(request);
    restingSide = +(value >= .5);
    mount.classList.add('sensing');
    gyro.setAttribute('aria-pressed',true);
    gyro.textContent = t('Tilt on','傾きオン','体感已开启','體感已開啟');
    turn.textContent = t('Recenter','基準を合わせる','重新校准','重新校准');
    hint.textContent = t('Tilt in any direction','好きな方向に傾けてください','向任意方向倾斜手机','向任意方向傾斜手機');
    sensor = trackPassTilt(pose,() => manual(missing));
  };
  function slide(end) {
    if(sensor) manual();
    cancelAnimationFrame(request);
    const start = value, then = performance.now();
    function advance(now) {
      const p = Math.max(0,Math.min((now-then)/190,1));
      paint(start + (end-start)*(p*p*(3-2*p)));
      if(p<1) request = requestAnimationFrame(advance);
    }
    if(reduced.matches) paint(end);
    else request = requestAnimationFrame(advance);
  }
  function flip() { slide(+(value < .5)); }
  turn.onclick = () => sensor ? sensor.centre() : flip();
  replay = flip;
  $('#first').onclick = () => slide(0);
  $('#second').onclick = () => slide(1);
  function loadCard() {
    cancelAnimationFrame(request);
    $('.ticket-name div').textContent = name(d);
    $('.stub span').textContent = faction(d);
    image($('.surface'),0);
    image(alt,defaultLook.pass);
    lookSelect.hidden = d.looks.length < 3;
    lookSelect.innerHTML = d.looks.slice(1).map((l,i)=>`<option value="${i+1}">${escapeText(lookName(l))}</option>`).join('');
    lookSelect.value = defaultLook.pass;
    visiblePrint = undefined;
    restingSide = 0;
    if(sensor) sensor.centre();
    else paint(0);
  }
  $('#agent').onchange = e => {
    d = selected.pass = choose(e.target.value);
    defaultLook.pass = 1;
    loadCard();
    updateAddress();
  };
  lookSelect.onchange = () => {
    image(alt,defaultLook.pass = +lookSelect.value);
    updateAddress();
    if(sensor) {
      restingSide = 1;
      sensor.centre();
    } else slide(1);
  };
  function scrub(x,y=.5) {
    if(sensor) manual();
    cancelAnimationFrame(request);
    mount.style.setProperty('--pitch',2*y-1);
    paint(x);
  }
  thumb.oninput = () => scrub(thumb.valueAsNumber/100);
  bindDrag(mount,scrub,() => {
    mount.style.removeProperty('--pitch');
    slide(+(value >= .5));
  });
  keys = e => shiftByKey(e,2,+(value>=.5),slide);
  cleanup = () => {sensor?.stop();cancelAnimationFrame(request);};
  loadCard();
}
start();
