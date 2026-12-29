/* Shared UK cup ordering and exploration math. Keep in step with analysis_math.py. */
const Analysis = (() => {
  const fields = {bust:'bust_cm', waist:'waist_cm', hip:'hip_cm', thigh:'thigh_cm', height:'stature_cm', underbust:'band_cm'};
  const weights = {bust:.25, waist:.2, hip:.2, thigh:.15, height:.2, underbust:0};
  const ukCups='AA A B C D DD E F FF G GG H HH J JJ K KK L LL M MM N NN'.split(' ');
  const cupOrders={uk:ukCups,us:'AA A B C D DD DDD DDDD H I J K L M N O P Q R S T U V'.split(' '),eu:'AA A B C D E F G H I J K L M N O P Q R S T U V'.split(' ')};
  function sizeParts(size){
    const m=/^≈?(\d+)\s*([A-Za-z]+)$/.exec(size||'');
    return m?{cup:m[2].toUpperCase(),band:Number(m[1])}:null;
  }
  function cupSize(size){
    const parts=sizeParts(size);
    const rank=parts?ukCups.indexOf(parts.cup):-1;
    if(rank<0)return null;
    return {...parts,score:rank*10000+parts.band};
  }
  function cupDistribution(roster,system='uk'){
    if(!['uk','us','eu'].includes(system))system='uk';
    const groups=new Map();
    for(const d of roster){const s=system==='uk'?cupSize(d.uk):sizeParts(d[system]);if(s)groups.set(s.cup,(groups.get(s.cup)||0)+1);}
    const order=cup=>system==='uk'?cupSize('0'+cup).score:cup.charCodeAt(0)*1000+cup.length;
    const bins=[...groups].map(([cup,count])=>({cup,count})).sort((a,b)=>order(a.cup)-order(b.cup));
    const peak=Math.max(0,...groups.values());
    return {count:[...groups.values()].reduce((a,b)=>a+b,0),bins,modes:bins.filter(b=>b.count===peak).map(b=>b.cup)};
  }
  function cupLabelSummary(roster,system='uk'){
    if(!['uk','us','eu'].includes(system))system='uk';
    const order=cupOrders[system],counts=new Map(),estimated=new Set();let total=0,count=0,estimatedCount=0;
    for(const d of roster){
      const raw=d[system],parts=sizeParts(raw);if(!parts)continue;
      const cup=system==='us'?({E:'DD',F:'DDD',G:'DDDD'}[parts.cup]||parts.cup):parts.cup,index=order.indexOf(cup);
      if(index<0)continue;total+=index;count++;if(raw.startsWith('≈')){estimatedCount++;estimated.add(cup);}
      counts.set(cup,(counts.get(cup)||0)+1);
    }
    const bins=[...counts].map(([cup,count])=>({cup,count,estimated:estimated.has(cup)})).sort((a,b)=>order.indexOf(a.cup)-order.indexOf(b.cup));
    const peak=Math.max(0,...bins.map(b=>b.count)),meanIndex=count?total/count:null;
    return {count,estimatedCount,bins,modes:bins.filter(b=>b.count===peak).map(b=>b.cup),modeCount:peak,meanIndex,meanLabel:count?order[Math.round(meanIndex)]:null};
  }
  function numericSummary(values){
    const sorted=values.filter(v=>v!=null).sort((a,b)=>a-b),n=sorted.length;
    return {count:n,median:quantile(sorted,.5),q1:quantile(sorted,.25),q3:quantile(sorted,.75)};
  }
  function quantile(sorted,p){
    if(!sorted.length)return null;
    const i=(sorted.length-1)*p,lo=Math.floor(i),hi=Math.ceil(i);
    return sorted[lo]+(sorted[hi]-sorted[lo])*(i-lo);
  }
  function cupMatrix(roster,system='uk'){
    if(!['uk','us','eu'].includes(system))system='uk';
    const sizes=roster.map(d=>({d,s:system==='uk'?cupSize(d.uk):sizeParts(d[system])})).filter(x=>x.s);
    const bands=[...new Set(sizes.map(x=>x.s.band))].sort((a,b)=>a-b);
    const cups=cupDistribution(roster,system).bins.map(b=>b.cup);
    const cells=bands.flatMap(band=>cups.map(cup=>({band,cup,slugs:sizes.filter(x=>x.s.band===band&&x.s.cup===cup).map(x=>x.d.slug)})));
    return {bands,cups,cells};
  }
  const percentage = (v,h) => v != null && h > 0 ? v / h * 100 : null;
  function value(d,key,basis='raw',target=160){
    const v = d[fields[key]];
    if(key === 'height' || basis === 'raw') return v ?? null;
    return v != null && d.stature_cm > 0 ? v / d.stature_cm * (basis === 'scaled' ? target : 100) : null;
  }
  const displayed = v => v == null ? null : Number(v.toFixed(1));
  const difference = (v,r) => v != null && r != null ? v-r : null;
  function outcome(left,right){
    const a=displayed(left), b=displayed(right);
    return a == null || b == null ? null : a === b ? 'equal' : b > a ? 'higher' : 'lower';
  }
  function gameOutcome(left,right,key,basis='raw',unit='cm'){
    const score=d=>{
      if(key==='cup')return cupSize(d.uk)?.score??null;
      const v=value(d,key,basis);
      return v!=null&&unit==='in'&&(basis!=='height'||key==='height')?v/2.54:v;
    };
    return outcome(score(left),score(right));
  }
  function matches(roster,source,chosen=weights,basis='raw'){
    const spans={};
    for(const key of Object.keys(fields)){
      const vs=roster.map(d=>value(d,key,basis)).filter(v=>v!=null);
      spans[key]=vs.length ? Math.max(...vs)-Math.min(...vs)||1 : 1;
    }
    return roster.filter(d=>d.slug!==source.slug).map(d=>{
      let score=0,total=0;const components=[];
      for(const key of Object.keys(fields)){
        const w=chosen[key]||0, a=value(source,key,basis), b=value(d,key,basis);
        if(!Number.isFinite(w)||w<=0||a==null||b==null) continue;
        const difference=Math.abs(a-b),weighted=w*difference/spans[key];
        score+=weighted; total+=w;components.push({key,difference,weight:w,contribution:weighted});
      }
      return {d,score:total ? score/total : null,components:components.map(c=>({...c,weight:c.weight/total,contribution:c.contribution/total}))};
    }).filter(x=>x.score!=null).sort((a,b)=>a.score-b.score);
  }
  function distribution(values,count=10){
    const vs=values.filter(v=>v!=null&&Number.isFinite(v)).sort((a,b)=>a-b), n=vs.length;
    if(!n) return {count:0,median:null,bins:[]};
    const lo=vs[0],hi=vs[n-1],size=lo===hi?1:count,step=(hi-lo)/size;
    const bins=Array.from({length:size},(_,i)=>({lo:lo+i*step,hi:lo+(i+1)*step,count:0}));
    bins[bins.length-1].hi=hi;
    for(const v of vs) bins[step ? Math.min(size-1,Math.floor((v-lo)/step)) : 0].count++;
    return {count:n,median:(vs[Math.floor((n-1)/2)]+vs[Math.floor(n/2)])/2,bins};
  }
  function binIndex(value,bins){
    if(!Number.isFinite(value)||!bins.length)return -1;
    const lo=bins[0].lo,hi=bins[bins.length-1].hi;
    if(value<lo||value>hi)return -1;
    return hi===lo?0:Math.min(bins.length-1,Math.floor((value-lo)/((hi-lo)/bins.length)));
  }
  function ratio(d,numerator,denominator){
    const a=value(d,numerator),b=value(d,denominator);
    return a!=null&&b>0?a/b:null;
  }
  function relationship(pairs){
    const points=pairs.filter(p=>p[0]!=null&&p[1]!=null),n=points.length;
    if(n<3)return {count:n,r:null,slope:null,intercept:null};
    const mx=points.reduce((s,p)=>s+p[0],0)/n,my=points.reduce((s,p)=>s+p[1],0)/n;
    let xx=0,yy=0,xy=0;
    for(const [x,y] of points){xx+=(x-mx)**2;yy+=(y-my)**2;xy+=(x-mx)*(y-my);}
    if(!xx||!yy)return {count:n,r:null,slope:null,intercept:null};
    return {count:n,r:Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy))),slope:xy/xx,intercept:my-xy/xx*mx};
  }
  function rangeFailures(d,ranges){
    return Object.entries(ranges).flatMap(([field,[lo,hi]])=>{
      const v=d[field];
      return v==null?[{field,value:null,limit:null}]:v<lo-1e-6?[{field,value:v,limit:lo}]:v>hi+1e-6?[{field,value:v,limit:hi}]:[];
    });
  }
  function percentile(v,values){
    const known=values.filter(x=>x!=null);
    if(v==null||!known.length)return null;
    if(known.length===1)return .5;
    const below=known.filter(x=>x<v).length,equal=known.filter(x=>x===v).length;
    return (below+(equal-1)/2)/(known.length-1);
  }
  function percentileAt(v,values){
    const sorted=values.filter(x=>x!=null).sort((a,b)=>a-b),n=sorted.length;
    if(!n)return null;if(n===1)return .5;
    if(v<=sorted[0])return 0;if(v>=sorted[n-1])return 1;
    if(sorted.includes(v))return percentile(v,sorted);
    const hi=sorted.findIndex(x=>x>v),lo=hi-1;
    return (lo+(v-sorted[lo])/(sorted[hi]-sorted[lo]))/(n-1);
  }
  function percentileRange(values,lo,hi){
    const sorted=values.filter(v=>v!=null).sort((a,b)=>a-b);
    return sorted.length?[quantile(sorted,lo),quantile(sorted,hi)]:null;
  }
  return {fields,weights,sizeParts,cupSize,cupLabelSummary,numericSummary,cupDistribution,cupMatrix,percentage,value,displayed,difference,outcome,gameOutcome,matches,distribution,binIndex,ratio,relationship,rangeFailures,percentile,percentileAt,percentileRange};
})();
if(typeof module!=='undefined')module.exports=Analysis;

export {Analysis};
export const records = {"zhao":{"stature_cm":118.0,"bust_cm":40.5,"waist_cm":36.7,"hip_cm":63.5,"thigh_cm":42.5},"ju_fufu":{"stature_cm":142.0,"bust_cm":47.1,"waist_cm":41.1,"hip_cm":70.2,"thigh_cm":42.4},"soukaku":{"stature_cm":145.0,"bust_cm":47.3,"waist_cm":40.0,"hip_cm":67.2,"thigh_cm":39.7},"sunna":{"stature_cm":154.0,"bust_cm":48.0,"waist_cm":39.5,"hip_cm":69.3,"thigh_cm":41.6},"roxy":{"stature_cm":144.0,"bust_cm":48.3,"waist_cm":38.1,"hip_cm":70.6,"thigh_cm":42.0},"aria":{"stature_cm":150.0,"bust_cm":49.8,"waist_cm":37.1,"hip_cm":72.6,"thigh_cm":41.4},"aria_construct":{"stature_cm":140.0,"bust_cm":51.6,"waist_cm":41.3,"hip_cm":80.4,"thigh_cm":53.2},"koleda":{"stature_cm":150.0,"bust_cm":50.0,"waist_cm":39.7,"hip_cm":66.1,"thigh_cm":null},"norma":{"stature_cm":150.0,"bust_cm":50.3,"waist_cm":38.4,"hip_cm":69.3,"thigh_cm":41.6},"lucy":{"stature_cm":152.0,"bust_cm":52.7,"waist_cm":39.6,"hip_cm":69.0,"thigh_cm":41.2},"nangong_yu":{"stature_cm":156.0,"bust_cm":51.3,"waist_cm":39.5,"hip_cm":70.9,"thigh_cm":42.4},"dialyn":{"stature_cm":145.0,"bust_cm":51.4,"waist_cm":38.0,"hip_cm":71.6,"thigh_cm":43.4},"piper":{"stature_cm":151.0,"bust_cm":52.4,"waist_cm":42.1,"hip_cm":75.3,"thigh_cm":44.7},"corin":{"stature_cm":141.0,"bust_cm":52.6,"waist_cm":41.2,"hip_cm":69.4,"thigh_cm":39.8},"nekomata":{"stature_cm":148.0,"bust_cm":51.9,"waist_cm":39.8,"hip_cm":67.4,"thigh_cm":39.8},"qingyi":{"stature_cm":142.0,"bust_cm":52.1,"waist_cm":39.4,"hip_cm":73.0,"thigh_cm":42.8},"phoenix":{"stature_cm":156.0,"bust_cm":59.4,"waist_cm":40.6,"hip_cm":78.8,"thigh_cm":44.9},"seed":{"stature_cm":153.0,"bust_cm":60.1,"waist_cm":42.8,"hip_cm":77.0,"thigh_cm":45.1},"yuzuha":{"stature_cm":162.0,"bust_cm":60.8,"waist_cm":40.8,"hip_cm":79.9,"thigh_cm":46.8},"miyabi":{"stature_cm":152.1,"bust_cm":60.8,"waist_cm":43.9,"hip_cm":66.3,"thigh_cm":40.2},"vivian":{"stature_cm":162.0,"bust_cm":58.2,"waist_cm":43.2,"hip_cm":77.7,"thigh_cm":44.9},"belle":{"stature_cm":158.0,"bust_cm":61.9,"waist_cm":41.2,"hip_cm":75.5,"thigh_cm":44.3},"anby":{"stature_cm":156.0,"bust_cm":63.5,"waist_cm":43.3,"hip_cm":78.5,"thigh_cm":45.4},"soldier_11":{"stature_cm":160.0,"bust_cm":62.9,"waist_cm":47.1,"hip_cm":80.5,"thigh_cm":46.1},"lucia":{"stature_cm":160.0,"bust_cm":64.6,"waist_cm":44.9,"hip_cm":81.9,"thigh_cm":49.0},"promeia":{"stature_cm":174.0,"bust_cm":66.8,"waist_cm":46.8,"hip_cm":89.3,"thigh_cm":48.1},"claret":{"stature_cm":166.0,"bust_cm":67.4,"waist_cm":43.8,"hip_cm":77.1,"thigh_cm":45.8},"ellen_joe":{"stature_cm":161.0,"bust_cm":63.0,"waist_cm":42.0,"hip_cm":79.3,"thigh_cm":46.0},"alice":{"stature_cm":163.0,"bust_cm":65.2,"waist_cm":42.2,"hip_cm":78.1,"thigh_cm":45.7},"ye_shunguang":{"stature_cm":162.0,"bust_cm":65.5,"waist_cm":42.6,"hip_cm":76.9,"thigh_cm":44.3},"orphie":{"stature_cm":158.0,"bust_cm":66.9,"waist_cm":44.4,"hip_cm":77.6,"thigh_cm":46.9},"burnice":{"stature_cm":160.0,"bust_cm":67.4,"waist_cm":43.8,"hip_cm":79.6,"thigh_cm":46.1},"cissia":{"stature_cm":156.0,"bust_cm":67.2,"waist_cm":42.5,"hip_cm":77.1,"thigh_cm":44.9},"nicole":{"stature_cm":165.0,"bust_cm":68.1,"waist_cm":44.9,"hip_cm":80.4,"thigh_cm":46.2},"trigger":{"stature_cm":173.0,"bust_cm":69.6,"waist_cm":49.3,"hip_cm":89.0,"thigh_cm":52.4},"jane_doe":{"stature_cm":170.0,"bust_cm":71.3,"waist_cm":49.1,"hip_cm":89.6,"thigh_cm":52.9},"zhu_yuan":{"stature_cm":175.0,"bust_cm":71.1,"waist_cm":51.2,"hip_cm":94.1,"thigh_cm":55.3},"sigrid":{"stature_cm":175.0,"bust_cm":72.3,"waist_cm":48.0,"hip_cm":89.6,"thigh_cm":53.1},"astra_yao":{"stature_cm":176.0,"bust_cm":71.4,"waist_cm":45.9,"hip_cm":87.9,"thigh_cm":51.3},"evelyn":{"stature_cm":173.0,"bust_cm":74.6,"waist_cm":49.9,"hip_cm":86.3,"thigh_cm":52.8},"remielle":{"stature_cm":167.0,"bust_cm":72.1,"waist_cm":42.0,"hip_cm":83.8,"thigh_cm":53.2},"pulchra":{"stature_cm":173.0,"bust_cm":73.8,"waist_cm":47.4,"hip_cm":93.8,"thigh_cm":53.1},"yi_xuan":{"stature_cm":172.0,"bust_cm":75.1,"waist_cm":49.5,"hip_cm":87.9,"thigh_cm":52.9},"yanagi":{"stature_cm":169.0,"bust_cm":79.0,"waist_cm":50.5,"hip_cm":91.2,"thigh_cm":51.2},"grace":{"stature_cm":170.0,"bust_cm":76.4,"waist_cm":49.3,"hip_cm":91.4,"thigh_cm":52.5},"velina":{"stature_cm":172.0,"bust_cm":77.5,"waist_cm":45.7,"hip_cm":87.9,"thigh_cm":52.1},"caesar":{"stature_cm":176.0,"bust_cm":78.3,"waist_cm":51.9,"hip_cm":91.7,"thigh_cm":53.8},"yidhari":{"stature_cm":171.0,"bust_cm":79.5,"waist_cm":46.0,"hip_cm":87.3,"thigh_cm":51.5},"rina":{"stature_cm":173.0,"bust_cm":80.3,"waist_cm":50.8,"hip_cm":91.1,"thigh_cm":54.3},"eldreda_sunbringer":{"stature_cm":176.0,"bust_cm":78.8,"waist_cm":46.7,"hip_cm":87.3,"thigh_cm":52.7},"kafka":{"stature_cm":170.0,"bust_cm":74.1,"waist_cm":48.5,"hip_cm":86.6,"thigh_cm":52.0},"cecilia":{"stature_cm":169.0,"bust_cm":76.0,"waist_cm":42.9,"hip_cm":83.9,"thigh_cm":46.3},"dracaene_sunbringer":{"stature_cm":140.0,"bust_cm":47.4,"waist_cm":39.3,"hip_cm":70.3,"thigh_cm":41.8},"lindverne_sunbringer":{"stature_cm":155.0,"bust_cm":61.8,"waist_cm":39.6,"hip_cm":74.8,"thigh_cm":43.7},"robin":{"stature_cm":156.0,"bust_cm":58.3,"waist_cm":40.8,"hip_cm":77.6,"thigh_cm":45.3}};