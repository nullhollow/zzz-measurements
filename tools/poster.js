// Keep the five hit areas aligned with the sloping frames at any preview width.
const posterFrame = {left:188, top:114, width:270, height:624, step:280, shift:166, radius:54};

// A portrait is framed using the eye position (offset from centre, distance
// from top) and face width, all measured on a 320 px tall proof.
function posterEye(index,size){
  const {left,top,width,step,shift,height}=posterFrame;
  const y=308+(size-100)*1.65;
  return {x:left+index*step+width/2-(y-top)*shift/height-7,y};
}

function createPoster({data, bySlug, name, t, rosterButton, pickerAgents, loadPickerArt, showPreview, ranked}) {
  const picker = document.querySelector('.poster-roster');
  const track = picker.querySelector('.roster-track');
  const lean = posterFrame.shift / posterFrame.height;
  picker.style.setProperty('--poster-angle', Math.atan(lean)+'rad');
  const element = id => document.getElementById(id);
  const draftKey = 'zzz-five-poster-v1';
  const slots = element('posterSlots');
  const canvas = element('posterCanvas');
  const outfit = element('posterOutfit');
  const zoom = element('posterZoom');
  const search = element('posterSearch');
  const exportButton = element('posterExport');
  const undo = [];
  const previews = new Map();
  const icons = new Map();
  let picks, active = 0, sample = false, revision = 0, exporting = false;

  function pick(slug, file, size = 100) {
    const agent = bySlug.get(slug);
    if (!agent) return null;
    const portrait = agent.portraits.find(item => item.file === file) || agent.portraits[0];
    return {slug, file:portrait.file, size, x:0, y:0};
  }

  function restore() {
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(draftKey));
    } catch {
      element('posterStatus').textContent = t('posterStorage');
    }
    if (Array.isArray(saved?.picks) && saved.picks.length === 5) {
      sample = saved.sample === true;
      const seen = new Set();
      picks = saved.picks.map(item => {
        if (!item || seen.has(item.slug)) return null;
        seen.add(item.slug);
        const size = Number.isInteger(item.size) && item.size >= 55 && item.size <= 125 ? item.size : 100;
        const result=pick(item.slug,item.file,size);
        if(result){
          result.x=Number.isFinite(item.x)?Math.max(-240,Math.min(240,item.x)):0;
          result.y=Number.isFinite(item.y)?Math.max(-300,Math.min(300,item.y)):0;
        }
        return result;
      });
      for (const id of ['posterTitle', 'posterAuthor']) {
        if (typeof saved[id] === 'string') element(id).value = saved[id].slice(0,32);
      }
    } else {
      sample = ranked().length === 0;
      const initial = sample ? ['miyabi','belle','anby','nicole','evelyn'] : ranked();
      picks = Array.from({length:5}, (_, i) => pick(initial[i]));
    }
    active = Math.max(0, picks.indexOf(null));
  }

  function save() {
    try {
      localStorage.setItem(draftKey, JSON.stringify({
        picks, sample, posterTitle:element('posterTitle').value, posterAuthor:element('posterAuthor').value
      }));
    } catch {
      element('posterStatus').textContent = t('posterStorage');
    }
  }

  function snapshot() {
    undo.push({picks, active, sample});
    if (undo.length > 50) undo.shift();
  }

  function change(next, index) {
    snapshot();
    picks = next;
    active = index;
    sample = false;
    save();
    render();
  }

  function remove(index) {
    const next = picks.slice();
    next[index] = null;
    change(next, index);
  }

  function choose(slug) {
    const next = sample ? Array(5).fill(null) : picks.slice();
    const previous = next.findIndex(item => item?.slug === slug);
    if (previous >= 0) {
      remove(previous);
      return;
    }
    // Keep the new agent active for outfit edits while filling the other slots.
    const vacancy = next.indexOf(null);
    const index = next[active] && vacancy >= 0 ? vacancy : active;
    next[index] = pick(slug);
    change(next, index);
  }

  function selectSlot(index) {
    active = index;
    const current = picks[index];
    const agent = current && bySlug.get(current.slug);
    for (const [i, button] of Array.from(slots.children).entries()) {
      const label = picks[i] ? name(bySlug.get(picks[i].slug)) : t('favSelect');
      button.setAttribute('aria-label', (i + 1) + ' · ' + label);
      button.setAttribute('aria-pressed', String(!sample && i === active));
    }
    element('posterSelection').textContent = '0' + (index + 1) + ' / ' + (agent ? name(agent) : t('favSelect'));
    outfit.parentElement.hidden = !agent;
    outfit.replaceChildren(...(agent?.portraits || []).map(item => new Option(outfitName(item.label) || t('posterStandard'), item.file)));
    if (current) outfit.value = current.file;
    outfit.disabled = outfit.length <= 1;
    zoom.parentElement.hidden = !current;
    zoom.value = current?.size ?? 100;
    for(const axis of ['x','y']){
      const input=element('poster'+axis.toUpperCase());input.parentElement.hidden=!current;input.value=current?.[axis]||0;
    }
    element('posterLeft').disabled = !current || index === 0;
    element('posterRight').disabled = !current || index === 4;
    element('posterRemove').disabled = !current;
  }

  function roster() {
    const visible = pickerAgents(data,search);
    const grid = element('posterChoices');
    grid.replaceChildren();
    for (const agent of visible) {
      const button = rosterButton(agent);
      button.onclick = () => choose(agent.slug);
      grid.append(button);
    }
    loadPickerArt(grid);
    if (!visible.length) {
      const empty = document.createElement('span');
      empty.className = 'fav-empty';
      empty.textContent = t('favNoResults');
      grid.append(empty);
    }
    markRoster();
  }

  function markRoster() {
    for (const button of element('posterChoices').querySelectorAll('button')) {
      const index = picks.findIndex(item => item?.slug === button.dataset.slug);
      if (sample || index < 0) delete button.dataset.position;
      else button.dataset.position = index + 1;
    }
  }

  function render() {
    selectSlot(active);
    markRoster();
    element('posterUndo').disabled = !undo.length;
    element('posterEditor').querySelector('.poster-tools').hidden = sample;
    element('posterClear').textContent = t(sample ? 'posterUse' : 'posterClear');
    element('posterClear').disabled = !picks.some(Boolean);
    element('posterImport').hidden = ranked().length < 5;
    element('posterEditor').querySelector('.fav-hint').textContent = t(sample ? 'posterSample' : 'posterHint');
    exportButton.disabled = exporting || sample || picks.includes(null);
    preview();
  }

  async function loadImage(path) {
    const image = new Image();
    image.src = path;
    await image.decode();
    return image;
  }

  async function compose(fullSize, request) {
    const title = element('posterTitle').value.trim() || t('posterDefault');
    const author = element('posterAuthor').value.trim();
    const font = getComputedStyle(document.body).getPropertyValue('--disp');
    const people = picks.map(item => {
      if (!item) return null;
      const agent = bySlug.get(item.slug);
      return {
        name:name(agent), size:item.size, x:item.x, y:item.y, icons:agent.icons,
        art:agent.portraits.find(p => p.file === item.file)
      };
    });
    const text = title + author + people.map(person => person?.name).join('');
    const assets = people.map(async person => {
      if (!person) return null;
      const {file,displaySrc} = person.art;
      if (!previews.has(file)) previews.set(file, loadImage(displaySrc));
      return previews.get(file);
    });
    const badges = people.map(async person => {
      if (!person) return;
      person.badges = await Promise.all(person.icons.map(({file}) => {
        if (!icons.has(file)) {
          icons.set(file, loadImage(file).catch(error => {
            icons.delete(file);
            throw error;
          }));
        }
        return icons.get(file);
      }));
    });
    const [images] = await Promise.all([Promise.all(assets), Promise.all(badges), document.fonts.load('42px ' + font, text),
      document.fonts.load('60px '+font, '0123456789')]);
    if (!fullSize && request !== revision) return;
    const output = fullSize ? document.createElement('canvas') : canvas;
    const width=fullSize?3200:Math.max(1600,2*Math.ceil(canvas.clientWidth*devicePixelRatio/2));
    const scale=width/1600;
    if(output.width!==width || output.height!==width/2){
      output.width=width;output.height=width/2;
    }
    const ctx = output.getContext('2d');
    ctx.save();
    ctx.scale(scale,scale);
    ctx.imageSmoothingQuality = 'high';
    drawPoster(ctx, people, images, title, author, font);
    ctx.restore();
    return output;
  }

  let scheduled=0;
  function preview(){
    revision++;
    if(!scheduled)scheduled=requestAnimationFrame(paintPreview);
  }
  async function paintPreview(){
    scheduled=0;
    const request=revision;
    const used = new Set(picks.map(item => item?.file));
    for (const key of previews.keys()) if (!used.has(key)) previews.delete(key);
    try {
      await compose(false, request);
    } catch {
      if (revision !== request) return;
      previews.clear();
      canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
      element('posterStatus').textContent = t('favExportError');
    }
  }

  // Project the fifth slot's right edge down to the first row below search.
  // Stop at the bottom of the portraits so the credit and editor stay clear.
  const layout = new ResizeObserver(entries=>{
    if(!canvas.clientWidth)return;
    const edge = slots.lastElementChild.getBoundingClientRect();
    const box = track.getBoundingClientRect();
    const left = edge.right - (box.top - edge.top) * lean;
    const height = edge.bottom - box.top;
    track.style.setProperty('--picker-offset', (left - box.left)+'px');
    track.style.setProperty('--picker-height', height+'px');
    // A wrapped Sort label can leave room for only one legible row.
    track.style.setProperty('--picker-rows', height >= (box.right - left) / 2 ? 2 : 1);
    if(picks && entries.some(entry=>entry.target===canvas))preview();
  });
  layout.observe(canvas);
  layout.observe(picker.querySelector('.picker-heading'));
  layout.observe(search);

  function open() {
    if (!picks) restore();
    element('posterTitle').placeholder = t('posterDefault');
    search.setAttribute('aria-label',t('favSearch'));
    element('posterLeft').setAttribute('aria-label',t('favEarlier'));
    element('posterRight').setAttribute('aria-label',t('favLater'));
    roster();
    render();
  }

  for (let i = 0; i < 5; i++) {
    const button = document.createElement('button');
    const {left,top,width,height,step,shift,radius} = posterFrame;
    button.style.left = (left + i * step) / 16 + '%';
    button.style.top = top / 8 + '%';
    button.style.width = width / 16 + '%';
    button.style.height = height / 8 + '%';
    button.style.transform = 'skewX(' + Math.atan(-shift / height) + 'rad)';
    button.style.borderRadius = radius / 16 + 'cqw 0';
    button.dataset.slotIndex=i;
    button.onclick = () => {if(!draggedCrop){if(sample)change(picks,i);else selectSlot(i);}};
    slots.append(button);
  }
  search.oninput = roster;
  outfit.onchange = () => {
    const next = picks.slice();
    next[active] = pick(picks[active].slug, outfit.value, picks[active].size);
    change(next, active);
  };
  const points=new Map();
  let cropStart,draggedCrop=false;
  function touchFrame(){
    const [a,b]=points.values();
    return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.hypot(b.x-a.x,b.y-a.y)}:{...a,span:0};
  }
  function anchorCrop(){
    cropStart={...touchFrame(),item:picks[active]};
  }
  function updateCrop(fields){
    picks=picks.map((p,i)=>i===active?{...p,...fields}:p);
    zoom.value=picks[active].size;
    element('posterX').value=picks[active].x;element('posterY').value=picks[active].y;
    element('posterUndo').disabled=false;preview();
  }
  slots.addEventListener('pointerdown',e=>{
    const b=e.target.closest('[data-slot-index]');
    if(!b || e.button!==0 || points.size>=2)return;
    if(!points.size){
      draggedCrop=false;
      if(!picks[Number(b.dataset.slotIndex)])return;
      selectSlot(Number(b.dataset.slotIndex));
    }
    b.setPointerCapture(e.pointerId);points.set(e.pointerId,{x:e.clientX,y:e.clientY});anchorCrop();
  });
  slots.addEventListener('pointermove',e=>{
    if(!points.has(e.pointerId))return;
    points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const frame=touchFrame(),dx=frame.x-cropStart.x,dy=frame.y-cropStart.y;
    if(!draggedCrop){
      if(Math.hypot(dx,dy)<3 && Math.abs(frame.span-cropStart.span)<3)return;
      snapshot();sample=false;draggedCrop=true;render();
    }
    const factor=1600/canvas.getBoundingClientRect().width,p=cropStart.item;
    const size=Math.round(Math.max(55,Math.min(125,p.size*(cropStart.span?frame.span/cropStart.span:1))));
    const eye=posterEye(active,size),target=posterEye(active,100);
    slots.style.setProperty('--axis-x',target.x/16+'%');
    slots.style.setProperty('--axis-y',target.y/8+'%');
    slots.classList.add('guiding');
    function snap(axis,offset,limit){
      const aligned=Math.round(target[axis]-eye[axis]);
      const near=Math.abs(offset-aligned)<=Math.min(14,4*factor);
      slots.classList.toggle('aligned-'+axis,near);
      return near?aligned:Math.round(Math.max(-limit,Math.min(limit,offset)));
    }
    updateCrop({x:snap('x',p.x+dx*factor,240),y:snap('y',p.y+dy*factor,300),size});
  });
  function endPointer(e){
    if(!points.delete(e.pointerId))return;
    if(points.size)anchorCrop();else if(draggedCrop){slots.classList.remove('guiding','aligned-x','aligned-y');save();setTimeout(()=>draggedCrop=false,0);}
  }
  slots.addEventListener('pointerup',endPointer);slots.addEventListener('pointercancel',endPointer);
  for(const axis of ['x','y']){
    const input=element('poster'+axis.toUpperCase());
    let editing=false;
    input.oninput=()=>{if(!editing)snapshot();editing=true;updateCrop({[axis]:input.valueAsNumber});save();};
    input.onchange=()=>{editing=false;};
  }
  let adjusting = false;
  zoom.oninput = () => {
    if (!adjusting) snapshot();
    adjusting = true;
    picks = picks.map((p,i) => i === active ? {...p, size:zoom.valueAsNumber} : p);
    element('posterUndo').disabled = false;
    save();
    preview();
  };
  zoom.onchange = () => { adjusting = false; };
  for (const [id, delta] of [['posterLeft',-1],['posterRight',1]]) {
    element(id).onclick = () => {
      const next = picks.slice();
      const target = active + delta;
      [next[active], next[target]] = [next[target], next[active]];
      change(next, target);
    };
  }
  element('posterRemove').onclick = () => remove(active);
  element('posterClear').onclick = () => change(sample ? picks : Array(5).fill(null),0);
  element('posterImport').onclick = () => change(ranked().map(slug => picks.find(p => p?.slug === slug) || pick(slug)),0);
  element('posterUndo').onclick = () => {
    ({picks, active, sample} = undo.pop());
    save();
    render();
  };
  for (const id of ['posterTitle','posterAuthor']) element(id).oninput = () => { save(); preview(); };
  exportButton.onclick = async () => {
    exporting = true;
    exportButton.disabled = true;
    element('posterStatus').textContent = t('favExporting');
    try {
      await showPreview(await compose(true),'zzz-top-5.jpg',t('posterMode'));
      element('posterStatus').textContent = '';
    } catch {
      element('posterStatus').textContent = t('favExportError');
    } finally {
      exporting = false;
      exportButton.disabled = sample || picks.includes(null);
    }
  };
  return {open,roster};
}

function drawPoster(ctx, people, images, title, author, font) {
  const ink = '#0b0b0e', lime = '#d9fc00', paper = '#fffef6';
  const colours = ['#f56736','#68cfd3','#d9fc00','#ff829f','#8a9bff'];
  const polygon = (colour, ...points) => {
    ctx.beginPath();
    ctx.moveTo(points[0],points[1]);
    for (let i=2; i<points.length; i+=2) ctx.lineTo(points[i], points[i+1]);
    ctx.closePath();
    ctx.fillStyle = colour;
    ctx.fill();
  };
  const tape = (x,y,width,height) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x,y,width,height);
    ctx.clip();
    for (let i=x-height; i<x+width; i+=24) polygon(lime,i,y+height,i+height*.6,y,i+height*.6+12,y,i+12,y+height);
    ctx.restore();
  };
  ctx.fillStyle = '#060608';
  ctx.fillRect(0,0,1600,800);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0,104,1600,644);
  ctx.clip();
  ctx.rotate(-.26);
  for (let x=-300; x<1620; x+=206) {
    ctx.fillStyle = '#1c1c21';
    ctx.fillRect(x,0,192,1240);
    ctx.fillStyle = '#08080b';
    ctx.beginPath();
    for (let y=0; y<1240; y+=123) ctx.roundRect(x+22,y,148,114,8);
    for (let y=0; y<1240; y+=21) {
      ctx.roundRect(x+4,y,12,14,3);
      ctx.roundRect(x+176,y,12,14,3);
    }
    ctx.fill();
  }
  ctx.restore();

  const frame = posterFrame;
  const lean = frame.shift / frame.height;
  for (const [i,person] of people.entries()) {
    const left = frame.left + i * frame.step;
    const colour = colours[i];
    ctx.save();
    ctx.transform(1,0,-lean,1,left,frame.top);
    ctx.beginPath();
    ctx.roundRect(0,0,frame.width,frame.height,[frame.radius,0,frame.radius,0]);
    ctx.fillStyle = '#242428';
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(10,10,frame.width-20,532,[frame.radius-10,0,frame.radius-12,0]);
    ctx.fillStyle = person ? colour : '#303036';
    ctx.fill();
    ctx.clip();
    // Undo the frame's shear so the cutout and print pattern remain upright.
    ctx.transform(1,0,lean,1,-left-lean*frame.top,-frame.top);
    const x = left + frame.width/2 - 72;
    ctx.fillStyle = '#0b0b0e42';
    ctx.beginPath();
    for (let y=116; y<660; y+=11) {
      for (let dx=-210; dx<220; dx+=11) {
        const radius = Math.max(.5,4.7-(y-116)*.012 + dx*.006);
        ctx.moveTo(x+dx+radius,y);
        ctx.arc(x+dx,y,radius,0,2*Math.PI);
      }
    }
    ctx.fill();
    polygon(person ? '#fff4' : '#ffffff0e',x-235,365,x+240,155,x+165,216,x+230,196,x-225,468,x-71,330);
    polygon('#0002',x-250,455,x+228,326,x+240,360,x-139,500,x-77,447);
    if (person) {
      const image = images[i];
      const [dx,eyeline,face] = person.art.focus;
      const zoom = 116 * person.size / (100 * face);
      const h = 320 * zoom, w = h * image.naturalWidth / image.naturalHeight;
      const {x:eyeX,y:eyeY}=posterEye(i,person.size);
      ctx.shadowColor = ink;
      ctx.shadowOffsetX = -7 * ctx.getTransform().a;
      ctx.shadowOffsetY = 6 * ctx.getTransform().a;
      ctx.drawImage(image,eyeX - w/2 - dx*zoom + person.x,eyeY - eyeline*zoom + person.y,w,h);
    } else {
      ctx.fillStyle = '#101014';
      ctx.beginPath();
      ctx.arc(x,385,53,0,Math.PI*2);
      ctx.fill();
      ctx.fillStyle = colour;
      ctx.fillRect(x-26,379,52,12);
      ctx.fillRect(x-6,359,12,52);
    }
    ctx.restore();

    ctx.save();
    ctx.translate(left-frame.shift+49,695);
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(0,0,29,0,2*Math.PI);
    ctx.fill();
    ctx.font = '34px '+font;
    ctx.textAlign = 'center';
    ctx.fillStyle = colour;
    ctx.fillText('0'+(i+1),0,14);
    if (person) {
      const badgeWidth = person.badges.length * 34;
      const available = 163 - badgeWidth;
      ctx.save();
      ctx.transform(1,0,-.15,1,35,0);
      ctx.fillStyle = paper;
      ctx.textAlign = 'left';
      ctx.font = '27px ' + font;
      const label = person.name;
      const parts = label.split(/(?<=・|·)|\s+/u);
      const lines = ctx.measureText(label).width > available*1.32 && parts.length > 1
        ? [parts[0],label.slice(parts[0].length).trim()] : [label];
      if (lines.length === 2) ctx.font = '23px ' + font;
      lines.forEach((line,row) => ctx.fillText(line,0,lines.length === 1 ? 9 : row*25-4,available));
      ctx.restore();
      if (badgeWidth) {
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.roundRect(198-badgeWidth,-21,badgeWidth+10,42,21);
        ctx.fill();
        person.badges.forEach((icon,index) => {
          ctx.drawImage(icon, 203 - badgeWidth + index*34, -17, 34, 34);
        });
      }
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(42,80);
  ctx.transform(1,-.012,-.18,1,0,0);
  ctx.font = '72px '+font;
  const headline = title.toUpperCase();
  const width = Math.min(930,ctx.measureText(headline).width+46);
  polygon(lime,-24,-65,width,-65,width-16,24,-24,24);
  for (const n of [0,1,2]) {
    const edge = width + 9 + n*24;
    polygon(lime,edge,-65,edge+15,-65,edge-1,24,edge-16,24);
  }
  ctx.fillStyle = ink;
  ctx.fillText(headline,0,2,width-44);
  ctx.restore();
  ctx.textAlign = 'right';
  ctx.fillStyle = paper;
  ctx.font = '33px '+font;
  ctx.fillText('ZENLESS ZONE ZERO',1568,author ? 49 : 68);
  if (author) {
    ctx.font = '24px '+font;
    ctx.fillStyle = lime;
    ctx.fillText(author,1568,87,448);
  }
  ctx.fillStyle = '#d0d0d5';
  ctx.font = '18px '+font;
  const credit = 'ZZZ Measurements  /  Art © HoYoverse';
  ctx.fillText(credit,1584,781);
  tape(15,760,1548-ctx.measureText(credit).width,22);
}
