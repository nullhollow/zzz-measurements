// Render only the Stage, using its current geometry and decoded source artwork.
async function saveStage(zone, filename) {
  const pick = s => zone.querySelector(s);
  const bounds = zone.getBoundingClientRect();
  const W = bounds.width, H = bounds.height;
  const scale = Math.min(Math.max(2, devicePixelRatio), 4096 / Math.max(W,H));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W*scale);
  canvas.height = Math.round(H*scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width/W,canvas.height/H);
  ctx.imageSmoothingQuality = 'high';
  const sheet = pick('.sheet'), bank = pick('.bank'), hero = pick('.cut img');
  const solo = zone.classList.contains('solo'), plain = zone.dataset.stock==='plain';
  const accent = getComputedStyle(zone).getPropertyValue('--accent');
  const logo = document.querySelector('.brand img');
  const area = bank.getBoundingClientRect();
  const tiles = solo ? [] : [...bank.querySelectorAll('.tile')].filter(tile=>{
    const r=tile.getBoundingClientRect();
    return r.bottom>=area.top && r.top<=area.bottom;
  });
  const images = tiles.map(tile=>tile.querySelector('img'));
  for(const img of images)if(!img.src)img.src=img.dataset.src;
  await Promise.all([document.fonts.ready,hero.decode(),logo.decode(),...images.map(img=>img.decode())]);
  if(!zone.isConnected || hero!==pick('.cut img'))return;

  function fill(color,x,y,w,h){
    ctx.fillStyle=color;ctx.fillRect(x,y,w,h);
  }
  function transform(el){
    const style=getComputedStyle(el), m=new DOMMatrix(style.transform);
    const [x,y]=style.transformOrigin.split(' ').map(parseFloat);
    ctx.translate(el.offsetLeft+x,el.offsetTop+y);
    ctx.transform(m.a,m.b,m.c,m.d,m.e,m.f);
    ctx.translate(-x,-y);
  }
  function lettering(el, outline=false){
    const style=getComputedStyle(el);
    const size=parseFloat(style.fontSize), line=parseFloat(style.lineHeight)||size;
    ctx.font=style.fontWeight+' '+size+'px '+style.fontFamily;
    ctx.letterSpacing=style.letterSpacing;
    ctx.textBaseline='alphabetic';
    ctx.fillStyle=style.color;
    const x=parseFloat(style.paddingLeft)+parseFloat(style.borderLeftWidth);
    const width=el.offsetWidth-x-parseFloat(style.paddingRight)-parseFloat(style.borderRightWidth);
    const text=style.textTransform==='uppercase'?el.textContent.toUpperCase():el.textContent;
    const rows=[''];
    // Follow the browser's line breaks, including names without spaces.
    if(el.offsetHeight>=line*1.7 && el.firstChild?.nodeType===Node.TEXT_NODE){
      const range=document.createRange();
      let start;
      for(let i=0;i<text.length;i++){
        range.setStart(el.firstChild,i);range.setEnd(el.firstChild,i+1);
        const y=range.getBoundingClientRect().top;
        if(start===undefined)start=y;
        if(y-start>line*.65){rows.push('');start=y;}
        rows[rows.length-1]+=text[i];
      }
    }else rows[0]=text;
    ctx.textAlign=style.textAlign==='center'?'center':'left';
    const metrics=ctx.measureText(text);
    const baseline=(metrics.fontBoundingBoxAscent-metrics.fontBoundingBoxDescent)/2;
    rows.forEach((row,i)=>{
      const at=ctx.textAlign==='center'?el.offsetWidth/2:x;
      const y=el.offsetHeight/2+(i-(rows.length-1)/2)*line+baseline;
      if(outline){
        ctx.strokeStyle=accent;ctx.lineWidth=parseFloat(style.webkitTextStrokeWidth);
        ctx.strokeText(row,at,y,width);
      }else ctx.fillText(row.trim(),at,y,width);
    });
  }
  fill(getComputedStyle(sheet).backgroundColor,0,0,W,H);
  const before=getComputedStyle(sheet,'::before');
  if(!plain){
    ctx.save();ctx.beginPath();
    for(const [x,y] of before.clipPath.slice(8,-1).split(',').map(pair=>pair.trim().split(' ').map(parseFloat)))
      ctx.lineTo(W*x/100,H*y/100);
    ctx.clip();fill(accent,0,0,W,H);
    const pitch=zone.dataset.stock==='press'?5:6;
    const dots=document.createElement('canvas');
    dots.width=dots.height=pitch*4;
    const pen=dots.getContext('2d');
    pen.fillStyle=pitch===5?'#13131470':'#08080b45';pen.beginPath();
    pen.arc(pitch*2,pitch*2,pitch===5?4:5,0,Math.PI*2);pen.fill();
    ctx.scale(.25,.25);fill(ctx.createPattern(dots,'repeat'),0,0,W*4,H*4);ctx.restore();
  }
  const pattern=plain?before:getComputedStyle(sheet,'::after');
  const w=parseFloat(pattern.width), step=plain?104:95, dy=step*logo.naturalHeight/logo.naturalWidth;
  ctx.save();ctx.translate(W-w/2,H/2);
  const matrix=new DOMMatrix(pattern.transform);
  ctx.transform(matrix.a,matrix.b,matrix.c,matrix.d,matrix.e,matrix.f);
  ctx.beginPath();ctx.rect(-w/2,-H/2,w,H);ctx.clip();ctx.globalAlpha=Number(pattern.opacity);
  for(let x=-step/2-Math.ceil(w/step/2)*step;x<w/2;x+=step)
    for(let y=-dy/2-Math.ceil(H/dy/2)*dy;y<H/2;y+=dy)ctx.drawImage(logo,x,y,step,dy);
  ctx.restore();
  if(!plain&&!solo){
    const type=pick('.type');ctx.save();transform(type);ctx.globalAlpha=.87;
    const ink=zone.dataset.stock==='ink';
    if(ink)ctx.globalCompositeOperation='difference';
    lettering(type,ink);ctx.restore();
  }
  function draw(img){
    const r=img.getBoundingClientRect();
    ctx.drawImage(img,r.left-bounds.left,r.top-bounds.top,r.width,r.height);
  }
  if(!plain){
    const shadow=document.createElement('canvas');
    shadow.width=canvas.width;shadow.height=canvas.height;
    const mask=shadow.getContext('2d'),r=pick('.underprint').getBoundingClientRect();
    mask.scale(canvas.width/W,canvas.height/H);
    mask.drawImage(hero,r.left-bounds.left,r.top-bounds.top,r.width,r.height);
    mask.globalCompositeOperation='source-in';
    mask.fillStyle=getComputedStyle(pick('.underprint')).backgroundColor;mask.fillRect(0,0,W,H);
    ctx.drawImage(shadow,0,0,W,H);
  }
  draw(hero);
  if(!solo){
    const tag=pick('.name');
    ctx.save();transform(tag);
    for(const el of tag.children){
      if(!el.textContent)continue;
      ctx.save();ctx.translate(el.offsetLeft,el.offsetTop);
      fill('#0b0b0d',0,0,el.offsetWidth,el.offsetHeight);
      if(el.tagName==='SPAN')fill(accent,3,3,el.offsetWidth-6,el.offsetHeight-3);
      lettering(el);ctx.restore();
    }
    ctx.restore();
    const slope=new DOMMatrix(getComputedStyle(bank).transform).c;
    const bx=area.left-bounds.left, by=area.top-bounds.top;
    ctx.save();ctx.translate(bx,by);ctx.transform(1,0,slope,1,0,0);
    if(by>0){
      const toggle=pick('#expandStage');
      fill('#17171a',0,-by,bank.clientWidth,by);
      const icon=toggle.querySelector('svg').getBoundingClientRect();
      const x=icon.left-area.left;
      for(const dx of [1,10])for(const dy of [1,10])fill(accent,x+dx,-by/2-9+dy,7,7);
      ctx.font=getComputedStyle(toggle).font;ctx.fillStyle='#f4f2e9';ctx.textBaseline='middle';
      ctx.fillText(toggle.textContent,x+26,-by/2);
    }
    ctx.beginPath();ctx.rect(0,0,bank.clientWidth,area.height);ctx.clip();
    fill('#080809',0,0,bank.clientWidth,area.height);
    ctx.translate(0,-bank.scrollTop);
    for(const [i,tile] of tiles.entries()){
      const tw=tile.offsetWidth,th=tile.offsetHeight;
      const label=tile.querySelector('b'),word=label.firstElementChild;
      ctx.save();ctx.translate(tile.offsetLeft,tile.offsetTop);
      ctx.beginPath();ctx.roundRect(0,0,tw,th,slope?[0,tw*.08,0,tw*.05]:tw*.17);
      if(tile.getAttribute('aria-pressed')==='true'){
        ctx.strokeStyle=accent;ctx.lineWidth=slope?8:6;ctx.stroke();
      }
      ctx.clip();fill('#313137',0,0,tw,th);
      ctx.save();ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);draw(images[i]);ctx.restore();
      if(label.offsetHeight){
        ctx.translate(0,label.offsetTop);
        const active=tile.getAttribute('aria-pressed')==='true';
        fill(active?accent:'#161618',0,0,tw,label.offsetHeight);
        transform(word);lettering(word);
      }
      ctx.restore();
    }
    ctx.restore();
  }
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  if(!blob)throw new Error('Stage PNG encoding failed');
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);link.download=filename;link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),60000);
}
