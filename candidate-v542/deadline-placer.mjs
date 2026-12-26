// Trial-only bounded search for fixed recipe sets. All known risk caps and exact
// product calendar are checked by the existing independent evaluator. No expiry extension.
export function deadlinePlacement(args,base,score,{maxStates=150000,maxMs=700,maxLeaves=120}={}){
 const {days,items,ledger,lots,startDay,upperDaily,productMap,nutrientUpper}=args;
 if(!Number.isInteger(days)||days<2||days>7||items.length>28)return {status:'unsupported'};
 const groups=[...new Set(items.map(x=>x.meal))].map(m=>items.map((x,i)=>x.meal===m?i:-1).filter(i=>i>=0));if(groups.length>4||!groups.every(g=>g.length===days))return {status:'unsupported'};
 const sum=a=>a.reduce((s,n)=>s+n,0),allowed=items.map(()=>new Set(Array.from({length:days},(_,d)=>d))),target=[];const E=1e-5;
 // A failed product with no new purchase, exactly one verified opened lot, and a
 // published window. Every positive use must be within that same lot's dates.
 for(const c of base.calendar.filter(x=>!x.ok)){const e=ledger.find(x=>x.id===c.id),stock=lots.filter(l=>l.id===c.id&&l.verified===true&&l.g>E);if(!e||e.purchase>E||stock.length!==1||stock[0].opened!==true)continue;const l=stock[0],lo=Math.max(0,l.acquiredDay-startDay),hi=Math.min(days-1,l.usableThroughDay-startDay);if(!Number.isInteger(lo)||!Number.isInteger(hi)||lo>hi||e.plannedUse>l.g+E)continue;target.push(c.id);items.forEach((x,i)=>{if(x.ingredients.some(g=>g.id===c.id&&g.adjustedG>E))allowed[i]=new Set([...allowed[i]].filter(d=>d>=lo&&d<=hi))});}
 if(!target.length||allowed.some(a=>!a.size))return {status:'unsupported_or_infeasible_window',target};
 const caps=upperDaily.flatMap((c,j)=>Object.entries(c).map(([k,cap])=>({j,k,cap})));if(caps.some(x=>!Number.isFinite(x.cap)||x.cap<0))return {status:'unsupported'};
 const vectors=items.map(x=>caps.map(({j,k})=>sum(x.ingredients.map(g=>{const v=nutrientUpper(productMap.get(g.id),k==='d'?'vd':k);return Number.isFinite(v)&&v>=0?v*g.adjustedG*x.factors[j]/100:0;}))));
 const start=performance.now();let states=0,leaves=0,stopped=false,best=null,chosen=Array(days),all=(1<<items.length)-1;const list=Array.from({length:days},()=>[]),used=new Float64Array(caps.length),stack=[];
 for(let d=0;d<days;d++){
  function combinations(k,mask){if(k===groups.length){list[d].push({mask,ids:stack.slice()});return;}for(const i of groups[k]){if(!allowed[i].has(d))continue;let ok=true;for(let j=0;j<caps.length;j++){used[j]+=vectors[i][j];if(used[j]>caps[j].cap+E)ok=false;}if(ok){stack.push(i);combinations(k+1,mask|(1<<i));stack.pop();}for(let j=0;j<caps.length;j++)used[j]-=vectors[i][j];}}
  combinations(0,0);list[d].sort((a,b)=>b.ids.filter(i=>base.items[i].day===d).length-a.ids.filter(i=>base.items[i].day===d).length);if(performance.now()-start>maxMs)return {status:'bounded_timeout',target};
 }
 const eligible=list.map(x=>x.length);const dead=new Set();
 function visit(mask,remaining){const memoKey=remaining+":"+mask;if(dead.has(memoKey))return;if(++states>maxStates||performance.now()-start>maxMs||leaves>=maxLeaves){stopped=true;return;}if(!remaining){if(mask!==all)return;leaves++;const restored=items.map(x=>({...x}));for(let d=0;d<days;d++)for(const i of chosen[d].ids){restored[i].day=d;restored[i].slot=items.find(x=>x.day===d&&x.meal===items[i].meal).slot;}const s=score(restored);if(s.metrics.bad===0&&s.metrics.shortageEvents===0&&s.calendar.every(x=>x.ok)){best={...s,items:restored,packageQualified:true,knownDailyUpperQualified:s.metrics.unknown===0,requiresFinalAudit:true};}return;}
  const beforeLeaves=leaves;let dBest=-1,options=null;for(let d=0;d<days;d++)if(remaining&(1<<d)){const candidates=list[d].filter(x=>!(x.mask&mask));if(!candidates.length){dead.add(memoKey);return;}if(!options||candidates.length<options.length){dBest=d;options=candidates;}}
  for(const x of options){chosen[dBest]=x;visit(mask|x.mask,remaining&~(1<<dBest));if(stopped||best)return;}
 if(leaves===beforeLeaves)dead.add(memoKey);
 }
 visit(0,(1<<days)-1);return {status:best?'candidate_found':stopped?'bounded_unknown':'window_risk_search_exhausted',target,states,leaves,eligible,dead:dead.size,ms:performance.now()-start,best};
}
