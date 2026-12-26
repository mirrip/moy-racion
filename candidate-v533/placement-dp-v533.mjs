// Fixed-amount, no-old-stock, uniform verified opening horizon specialist.
// A witness is only returned after the independent production calendar evaluator.
const E=1e-5, sum=a=>a.reduce((s,n)=>s+n,0), fin=Number.isFinite;
export function proveDailyPackPlacement({id,items,days,mix,horizon,evaluate,maxStates=50000,oldLots=[],exhaustiveNegative,maxExhaustiveStates=1000000}){
  const unsupported=reason=>({id,status:'unsupported',reason});
  if(!Array.isArray(items)||!Number.isInteger(days)||days<1||days>7||!Array.isArray(mix)||!mix.length||mix.length>2||!Number.isInteger(horizon)||horizon<1||typeof evaluate!=='function'||!Number.isSafeInteger(maxStates)||maxStates<1||oldLots.length)return unsupported('unsupported_fixed_pack_contract');
  mix=mix.slice().sort((a,b)=>a.grams-b.grams);
  const grams=x=>sum(x.ingredients.filter(g=>g.id===id).map(g=>g.adjustedG*sum(x.factors)));
  const uses=items.map((x,i)=>({i,id:x.id,meal:x.meal,grams:grams(x)})).filter(x=>x.grams>E);
  if(!uses.length||uses.length>28||uses.some(x=>!fin(x.grams))||mix.some(x=>!fin(x.grams)||x.grams<=0||!Number.isSafeInteger(x.count)||x.count<1||x.count>1000))return unsupported('invalid_fixed_pack_contract');
  const meals=[...new Set(items.map(x=>x.meal))], slots=Array.from({length:days},(_,d)=>Object.fromEntries(meals.map(m=>[m,items.filter(x=>x.day===d&&x.meal===m).length])));
  const total=sum(uses.map(x=>x.grams)),mass=sum(mix.map(x=>x.grams*x.count));
  if(Math.abs(total-mass)>E)return {id,status:'infeasible',reason:'fixed_pack_mass_mismatch',total,mass,states:0};
  const bits=uses.map((x,i)=>1<<i),all=(1<<uses.length)-1;
  let states=0,limited=false,unknown=false;
  const memo=new Set(),choiceCache=new Map(),history=[],daily=Array(days).fill(0);
  const remainingFor=(mask,m)=>uses.filter((x,i)=>(mask&bits[i])!==0&&x.meal===m).length;
  function choices(d,mask){
    const key=d+':'+mask;if(choiceCache.has(key))return choiceCache.get(key);
    const out=[];
    function build(m,chosen){
      if(m===meals.length){const indices=uses.map((_,i)=>i).filter(i=>(chosen&bits[i])!==0);out.push({mask:chosen,need:sum(indices.map(i=>uses[i].grams)),indices,preferred:indices.filter(i=>items[uses[i].i].day===d).length});return;}
      const meal=meals[m],ids=uses.map((_,i)=>i).filter(i=>(mask&bits[i])!==0&&uses[i].meal===meal),cap=slots[d][meal],future=slots.slice(d+1).reduce((s,z)=>s+z[meal],0),min=Math.max(0,ids.length-future);
      function comb(p,n,b){if(n>=min)build(m+1,chosen|b);if(n>=cap)return;for(let j=p;j<ids.length;j++)comb(j+1,n+1,b|bits[ids[j]]);}
      if(min<=cap)comb(0,0,0);
    }
    build(0,0);out.sort((a,b)=>b.preferred-a.preferred||b.need-a.need);choiceCache.set(key,out);return out;
  }
  function consume(lots,need){
    const out=lots.map(x=>({...x})).sort((a,b)=>a.through-b.through);
    for(const l of out){if(need<=E)break;const x=Math.min(l.remaining,need);l.remaining-=x;need-=x;}return {lots:out.filter(x=>x.remaining>E),need:Math.max(0,need)};
  }
  function transitions(d,counts,lots,need){
    const before=consume(lots,need);need=before.need;
    if(need<=E)return [{counts,lots:before.lots}];
    const out=[],k0=mix[0].grams,k1=mix[1]?.grams??0;
    for(let a=0;a<=counts[0];a++){
      const b=k1?Math.max(0,Math.ceil((need-a*k0-E)/k1)):0;if(b>(counts[1]??0))continue;
      const mass=a*k0+b*k1,min=Math.min(a?k0:Infinity,b?k1:Infinity);
      if(mass<need-E||!fin(min)||mass-min>=need-E)continue;
      const newLots=[];for(let n=0;n<a;n++)newLots.push({remaining:k0,through:d+horizon-1});for(let n=0;n<b;n++)newLots.push({remaining:k1,through:d+horizon-1});
      // Existing policy opens kind 0, then kind 1; lots share expiry and acquisitions.
      const after=consume([...before.lots,...newLots],need);if(after.need>E)continue;
      out.push({counts:counts.map((n,k)=>n-(k===0?a:b)),lots:after.lots,mass});
    }
    return out.sort((a,b)=>a.mass-b.mass);
  }
  function walk(d,mask,counts,lots){
    if(++states>maxStates){limited=true;return null;}
    if(lots.some(x=>x.remaining>E&&x.through<d))return null;
    if(d===days){if(mask||counts.some(Boolean)||lots.some(x=>x.remaining>E))return null;const cal=evaluate(id,daily.slice());if(cal?.ok)return cal;unknown=true;return null;}
    if(meals.some(m=>remainingFor(mask,m)>slots.slice(d).reduce((s,z)=>s+z[m],0)))return null;
    // Do not collapse distinct floating-point remaining quantities.
    const key=JSON.stringify([d,mask,counts,lots.map(x=>[x.through,x.remaining])]);
    if(memo.has(key))return null;memo.add(key);
    for(const c of choices(d,mask)){
      // One FEFO expiry pruning check: every active lot expiring today must be fully consumed today.
      if(c.need+E<sum(lots.filter(x=>x.through===d).map(x=>x.remaining)))continue;
      for(const t of transitions(d,counts,lots,c.need)){
        daily[d]=c.need;history[d]=c.indices;
        const result=walk(d+1,mask^c.mask,t.counts,t.lots);
        if(result)return result;if(limited)return null;
      }
    }
    return null;
  }
  const cal=walk(0,all,mix.map(x=>x.count),[]);
  // For mixed sizes, failure is not an authoritative negative because equal-age
  // ordering may differ from app serial order. Always defer to generic fallback.
  if(!cal&&!limited&&!unknown&&mix.length>1&&typeof exhaustiveNegative==='function'&&slots.every(x=>meals.every(m=>x[m]===slots[0][m]))){
    const proof=exhaustiveNegative({id,items,days,mix,horizon,evaluate,maxStates:maxExhaustiveStates,oldLots});
    if(proof?.status==='infeasible'&&proof.reason==='no_fixed_amount_placement')return {...proof,reason:'no_fixed_amount_mixed_exhaustive_placement',dpStates:states,exhaustiveStates:proof.states,uses:uses.map(({i,...x})=>x),slots};
    if(proof?.status==='feasible'&&evaluate(id,proof.dailyUses)?.ok)return {...proof,dpStates:states,exhaustiveStates:proof.states,uses:uses.map(({i,...x})=>x),slots};
    return {id,status:'unknown',reason:'mixed_exhaustive_incomplete',states,exhaustiveStates:proof?.states,exhaustiveReason:proof?.reason,uses:uses.map(({i,...x})=>x),slots};
  }
  return {id,status:cal?'feasible':limited||unknown||mix.length>1?'unknown':'infeasible',reason:cal?'single_product_dp_witness':limited?'placement_dp_search_limit':unknown?'opening_search_incomplete':mix.length>1?'mixed_policy_negative_unverified':'no_fixed_amount_dp_placement',states,uses:uses.map(({i,...x})=>x),slots,...(cal?{assignment:history.flatMap((indices,day)=>indices.map(i=>({...uses[i],day}))),dailyUses:daily.slice(),calendar:cal}:{})};
}
// Independent enumeration with exact recomputation (avoids negative floating residuals
// from incremental add/subtract in the legacy enumerator).
export function exhaustiveMixedPlacement({id,items,days,evaluate,maxStates=1000000}){
 const uses=items.map((x,i)=>({i,id:x.id,meal:x.meal,grams:sum(x.ingredients.filter(g=>g.id===id).map(g=>g.adjustedG*sum(x.factors)))})).filter(x=>x.grams>E).sort((a,b)=>a.meal.localeCompare(b.meal)||b.grams-a.grams||a.id.localeCompare(b.id));
 const slots=Array.from({length:days},(_,d)=>Object.fromEntries([...new Set(items.map(x=>x.meal))].map(m=>[m,items.filter(x=>x.day===d&&x.meal===m).length]))),assigned=[],occupied=slots.map(()=>({})),memo=new Set();let states=0,limited=false,unknown=false,proof=null;
 function visit(i){if(++states>maxStates){limited=true;return false;}if(i===uses.length){const daily=Array.from({length:days},(_,d)=>sum(uses.filter((x,k)=>assigned[k]===d).map(x=>x.grams)));const key=JSON.stringify(daily);if(memo.has(key))return false;memo.add(key);const r=evaluate(id,daily);if(r?.ok){proof={assignment:uses.map((x,k)=>({...x,day:assigned[k]})),dailyUses:daily,calendar:r};return true;}if(r?.reason!=='short_mix_calendar_infeasible')unknown=true;return false;}
 const x=uses[i];for(let d=0;d<days;d++){if((occupied[d][x.meal]??0)>=slots[d][x.meal])continue;if(i>0&&uses[i-1].meal===x.meal&&uses[i-1].grams===x.grams&&d<assigned[i-1])continue;occupied[d][x.meal]=(occupied[d][x.meal]??0)+1;assigned[i]=d;if(visit(i+1))return true;occupied[d][x.meal]--;if(limited)return false;}return false;}
 const found=visit(0);return {id,status:found?'feasible':limited||unknown?'unknown':'infeasible',reason:found?'single_product_witness':limited?'placement_search_limit':unknown?'opening_search_incomplete':'no_fixed_amount_placement',states,...proof};
}
