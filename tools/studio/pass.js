import { $, root, all, motion, state, t, name, lookIndex, lookTitle, esc, faction, sync, pick, animate } from './shared.js';

const stocks=['#e2fb28','#ff693d','#eae4d8'];
let ink=0,signature='',reverse=false;
async function load(src){
  const image=new Image();
  image.src=src;await image.decode();return image;
}
function pass(){
  const d=state.agent,index=lookIndex('pass'),look=d.looks[index];
  const cover=index===0?{file:d.stage,focus:d.focus}:look;
  root.innerHTML=`<section class="printer">
    <div class="press-window">
      <button class="pass-mount" id="card" disabled><span class="pass-card">
        <canvas class="pass-front" width="2160" height="1344"></canvas>
        <canvas class="pass-back" width="2160" height="1344"></canvas>
      </span></button>
    </div>
    <aside class="press">
      <div class="kicker">${t('Agent pass','パス発行','代理人证','代理人證')}</div>
      <h1><button class="change${name(d).length>10?' long':''}" id="holder">${esc(name(d))}</button></h1>
      ${d.looks.length>1?`<label class="print-field">${t('Outfit','衣装','服装','服裝')}
        <select id="passLook">${d.looks.map((item,i)=>`<option value="${i}"${i===index?' selected':''}>${esc(lookTitle(item))}</option>`).join('')}</select>
      </label>`:''}
      <div class="swatches">${stocks.map((color,i)=>`<button style="--stock:${color}" data-stock="${i}" aria-label="${t(['Acid','Vermilion','Paper'][i],['ライム','朱色','生成り'][i],['荧光黄','朱红','原纸'][i],['螢光黃','朱紅','原紙'][i])}" aria-pressed="${i===ink}"></button>`).join('')}</div>
      <label class="signature print-field">${t('Signed by','サイン','署名','署名')}<input maxlength="28" placeholder="${t('Your name','名前を入力','你的名字','你的名字')}" autocomplete="off"></label>
      <div class="print-actions"><button class="quiet" id="flip" disabled></button><button class="action" id="download" disabled>${t('Print both sides','両面を保存','保存正反面','儲存正反面')} ↓</button></div>
      <a class="gallery-link" data-gallery="${d.looks.length>1?'pass':'stage'}" href="stage.html">${d.looks.length>1?t('Lenticular pass','角度で変わるパス','光栅卡','光柵卡'):t('Stage','ステージ','舞台','舞台')} ↗</a>
      <div id="printStatus" role="status"></div>
    </aside></section>`;
  const card=$('#card'),front=$('.pass-front'),back=$('.pass-back'),flip=$('#flip'),save=$('#download');
  const tag=$('.signature input'),status=$('#printStatus');
  tag.value=signature;$('#holder').onclick=()=>pick(all,next=>{state.agent=next;pass();sync();$('#holder').focus();});
  if(d.looks.length>1)$('#passLook').onchange=e=>{
    state.look=d.looks[e.target.selectedIndex];pass();sync();$('#passLook').focus();
  };
  function turn(){
    card.classList.toggle('reverse',reverse);
    flip.textContent=reverse?t('See front','表面を見る','查看正面','查看正面'):t('See back','裏面を見る','查看背面','查看背面');
    card.setAttribute('aria-label',[name(d),lookTitle(look),flip.textContent].join(' · '));
  }
  flip.onclick=()=>{reverse=!reverse;turn();};
  let touchStart=null;
  card.onpointerdown=e=>{
    card.setPointerCapture(e.pointerId);
    touchStart=e.pointerType==='touch'?e.clientX:null;
  };
  card.onclick=e=>{if(e.detail===0||touchStart==null||Math.abs(e.clientX-touchStart)<6)flip.click();};
  turn();
  const windowEl=$('.press-window');
  windowEl.onpointermove=e=>{
    if(motion.matches||e.pointerType==='touch')return;
    card.classList.add('tracking');
    const rect=windowEl.getBoundingClientRect();
    const x=(e.clientX-rect.left)/rect.width-.5,y=(e.clientY-rect.top)/rect.height-.5;
    card.style.setProperty('--yaw',x*10+'deg');card.style.setProperty('--pitch',-y*10+'deg');
    card.style.setProperty('--shine',50+x*160+'%');
  };
  windowEl.onpointerleave=windowEl.onpointercancel=()=>{
    card.classList.remove('tracking');card.removeAttribute('style');
  };
  const portrait=load(cover.file);
  const art=cover.file===look.file?portrait:load(look.file);
  const assets=Promise.all([load('images/zzz-logo-dark.webp'),document.fonts.ready]);
  const sides=[];
  function paint(side){
    drawPass(side.canvas,d,side.image,side.logo,look,side.bounds,side.focus);
    if(signature.trim())sign(side);
  }
  function sign(side){
    // Each signature sits on a solid strip between the art and the footer.
    // Restore that strip directly, avoiding a GPU readback of the print.
    const ctx=side.canvas.getContext('2d');
    ctx.save();ctx.scale(2,2);
    if(side.focus){
      ctx.fillStyle='#101014';ctx.fillRect(56,450,380,106);
      if(signature.trim())letter(ctx,signature.trim(),35,68,524,355,'#f1efe7');
    }else{
      ctx.fillStyle=stocks[ink];ctx.fillRect(566,395,446,82);
      if(signature.trim())letter(ctx,signature.trim(),33,568,453,410,'#101014');
    }
    ctx.restore();
  }
  async function prepare(canvas,source,focus){
    const [image,[logo]]=await Promise.all([source,assets]);
    if(!card.isConnected)return;
    const side={canvas,image,logo,focus,bounds:sides.find(s=>s.image===image)?.bounds||artBounds(image,focus||look.focus)};
    sides.push(side);paint(side);
  }
  tag.oninput=()=>{
    signature=tag.value;status.textContent='';
    sides.forEach(sign);
  };
  $('.swatches').onclick=e=>{
    const b=e.target.closest('[data-stock]');if(!b)return;
    ink=Number(b.dataset.stock);status.textContent='';
    for(const option of $('.swatches').children)option.setAttribute('aria-pressed',String(option===b));
    sides.forEach(paint);
  };
  Promise.all([prepare(front,portrait,cover.focus),prepare(back,art)]).then(()=>{
    if(card.isConnected)save.disabled=card.disabled=flip.disabled=false;
  }).catch(()=>{status.textContent=t('Could not load the portrait.','画像を読み込めません。','立绘加载失败。','立繪載入失敗。');});
  save.onclick=()=>{
    const sheet=document.createElement('canvas');
    sheet.width=front.width;sheet.height=front.height*2;
    const ctx=sheet.getContext('2d');
    ctx.drawImage(front,0,0);ctx.drawImage(back,0,front.height);
    save.disabled=true;
    sheet.toBlob(blob=>{
      save.disabled=false;
      if(!blob){status.textContent=t('Export failed','保存に失敗しました','导出失败','匯出失敗');return;}
      const link=document.createElement('a');link.href=URL.createObjectURL(blob);
      link.download='zzz-'+d.slug+(index?'-'+look.label.toLowerCase().replaceAll(' ','-'):'')+'-pass.png';link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      status.textContent='PNG · 2160 × 2688';
      animate(windowEl,[{translate:'0 -9px'},{translate:'0 4px',offset:.7},{translate:'0 0'}],195);
    },'image/png');
  };
}
// The focus table uses a 320-high proof. Sample alpha once per look for layout only.
function artBounds(image,[dx,eye,face]){
  const probe=document.createElement('canvas');
  probe.height=320;
  const width=320*image.naturalWidth/image.naturalHeight;
  probe.width=Math.ceil(width);
  const ctx=probe.getContext('2d');
  ctx.drawImage(image,0,0,width,320);
  const pixels=ctx.getImageData(0,0,probe.width,320).data;
  let left=width,right=0,top=320,bottom=0,crown=eye;
  for(let y=0;y<320;y++)for(let x=0;x<probe.width;x++){
    const alpha=pixels[(y*probe.width+x)*4+3];
    if(!alpha)continue;
    left=Math.min(x,left);right=Math.max(x+1,right);
    top=Math.min(y,top);bottom=y+1;
    // Limit zoom using the silhouette above the face so outstretched wings don't affect it.
    if(alpha>=32&&Math.abs(x-width/2-dx)<.8*face)crown=Math.min(crown,y);
  }
  // Don't shift a full-bleed illustration for rounding at the proof edges.
  if(width-(right-left)<2){left=0;right=width;}
  if(320-(bottom-top)<2){top=0;bottom=320;}
  return {width,left,right,top,bottom,crown};
}
function letter(ctx,label,size,x,y,width,color){
  const family=getComputedStyle(document.body).fontFamily;
  ctx.fillStyle=color;ctx.font=size+'px '+family;
  while(size>17&&ctx.measureText(label).width>width)ctx.font=(--size)+'px '+family;
  ctx.fillText(label,x,y,width);
}
function drawPass(canvas,d,picture,logo,look,bounds,focus){
  const ctx=canvas.getContext('2d'),accent=stocks[ink],black='#101014',paper='#f1efe7';
  ctx.save();ctx.scale(2,2);ctx.imageSmoothingQuality='high';
  const fill=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
  const text=(label,size,x,y,width,color=paper)=>letter(ctx,label,size,x,y,width,color);
  fill(black,0,0,1080,672);fill(accent,24,24,1032,624);
  fill(black,30,30,1020,612);
  const title=t('AGENT PASS','エージェントパス','代理人通行证','代理人通行證');
  if(focus){
    ctx.save();ctx.beginPath();ctx.moveTo(613,24);ctx.lineTo(1056,24);ctx.lineTo(1056,565);ctx.lineTo(449,565);ctx.closePath();ctx.clip();
    fill(accent,0,0,1080,672);
    for(let x=460;x<1060;x+=12)for(let y=32;y<650;y+=12){
      ctx.fillStyle='#0d0d1128';ctx.beginPath();ctx.arc(x,y,(x-450)/175,0,Math.PI*2);ctx.fill();
    }
    const [dx,eye,faceWidth]=focus;
    // The print is 2×. Keep existing close-ups and limit enlargement of smaller sources.
    const native=picture.naturalHeight/(320*2);
    const baseline=Math.min(native,115/faceWidth);
    const head=eye-bounds.crown;
    const scale=Math.max(baseline,Math.min(100/faceWidth,196/head,1.75*native));
    // Leave 10–52 units above the silhouette, keeping the eyes near the usual line
    // even when tall accessories extend past the frame.
    const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
    const rise=head*scale;
    const crownY=clamp(238-rise,24+10,24+52);
    const eyeY=clamp(crownY+rise,196,276);
    ctx.drawImage(picture,790-(bounds.width/2+dx)*scale,eyeY-eye*scale,bounds.width*scale,320*scale);
    ctx.restore();
    ctx.drawImage(logo,59,52,76,109);
    text('ZENLESS ZONE ZERO',26,156,95,410);
    text(title,20,156,130,375,accent);
    text(faction(d),29,68,238,423,accent);
    text(name(d).toUpperCase(),84,62,333,430);
    const role=[d.attribute,d.faction&&d.specialty].filter(Boolean).map(field=>field[state.language]).join(' / ');
    text(role||lookTitle(look),26,68,391,405);
    fill(accent,68,429,94,8);
  }else{
    ctx.save();
    ctx.beginPath();ctx.rect(30,30,1020,534);ctx.clip();
    fill(accent,30,30,1020,534);
    ctx.save();ctx.transform(1,0,-.28,1,0,0);
    fill(paper,30,30,522,534);
    fill(black,552,30,16,534);
    fill(black,577,30,6,534);
    fill(black,686,74,430,78);
    for(let x=695;x<1110;x+=24)fill(black,x,477,10,35);
    ctx.restore();
    const {width,left,right,top,bottom}=bounds;
    const scale=Math.min(518/(right-left),500/(bottom-top));
    ctx.drawImage(picture,306-(right+left)*scale/2,297-(bottom+top)*scale/2,width*scale,320*scale);
    ctx.drawImage(logo,684,82,43,62);
    text(title,32,750,125,257,accent);
    ctx.save();ctx.transform(1,0,-.105,1,0,0);
    const agentName=name(d).toUpperCase();
    const split=agentName.indexOf(' ');
    if(agentName.length>13&&split>0){
      text(agentName.slice(0,split),55,620,244,425,black);
      text(agentName.slice(split+1),55,620,305,425,black);
    }else text(agentName,100,620,299,425,black);
    text(lookTitle(look),36,620,365,420,black);
    ctx.restore();
    ctx.restore();
  }
  fill(black,30,563,1020,79);fill(accent,30,563,1020,3);
  text('Art © HoYoverse',20,67,611,710);
  text(focus?t('PORTRAIT','ポートレート','肖像','肖像'):t('OUTFIT','衣装','服装','服裝'),22,820,611,188,accent);
  ctx.restore();
}
export {pass};
