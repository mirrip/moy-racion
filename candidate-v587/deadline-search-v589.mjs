// Exact bounded chronological search, fixed recipes and authoritative calendar.
// Necessary pruning only; final acceptance delegated to independent V587 audit.
const E=1e-5, sum=a=>a.reduce((s,n)=>s+n,0), fin=Number.isFinite;
// Necessary optimistic prefix bound. Uses only fully hydrated ingredients,
// exact meal seat counts and full mandatory old-lot deadline quantities.
// Every legally flexible ingredient gets its entire allowed +10% envelope;
// factor rebalance preserves each recipe's family sum (with tolerance).
// Never derive a subset hint from this bound: another recipe set may fit.
export function knownPrefixMassProof(args,strictLots){
 const {items,days,startDay}=args;if(!Number.isInteger(days)||days<1||days>7||!Number.isInteger(startDay)||!Array.isArray(items)||!Array.isArray(strictLots)||items.length%days)return null;
 const pattern={3:'bld',4:'blsd',5:'bslsd'}[items.length/days];if(!pattern)return null;
 if(items.some(x=>!Number.isInteger(x.day)||x.day<0||x.day>=days||!Number.isInteger(x.slot)||pattern[x.slot]!==x.meal||!Array.isArray(x.factors)||!x.factors.length||x.factors.some(f=>!fin(f)||f<=0)||!Array.isArray(x.ingredients)||!x.ingredients.length||x.ingredients.some(g=>typeof g.id!=='string'||typeof g.flex!=='boolean'||!fin(g.baseG)||g.baseG<=0||!fin(g.adjustedG)||g.adjustedG<=0)))return null;
 if(new Set(items.map(x=>x.day+':'+x.slot)).size!==items.length)return null;
 const required=strictLots.filter(l=>l.full===true&&l.required>E&&Number.isInteger(l.physicalThrough)&&l.physicalThrough>=startDay&&l.physicalThrough<startDay+days);
 if(required.some(l=>typeof l.id!=='string'||!fin(l.required)))return null;
 const roles=[...new Set(pattern)],seats=Object.fromEntries(roles.map(m=>[m,[...pattern].filter(x=>x===m).length]));
 for(const id of new Set(required.map(l=>l.id))){
  const lots=required.filter(l=>l.id===id),weights=Object.fromEntries(roles.map(m=>[m,items.filter(x=>x.meal===m).map(x=>{
   const factor=sum(x.factors)+E;return sum(x.ingredients.filter(g=>g.id===id).map(g=>Math.max(g.adjustedG,g.flex?1.1000001*g.baseG:g.baseG)+E))*factor;
  }).sort((a,b)=>b-a)]));
  for(const d of [...new Set(lots.map(l=>l.physicalThrough-startDay))].sort((a,b)=>a-b)){
   const due=lots.filter(l=>l.physicalThrough<=startDay+d),need=sum(due.map(l=>l.required)),upper=sum(roles.map(m=>sum(weights[m].slice(0,(d+1)*seats[m]))));
   if(upper+E*Math.max(1,due.length)<need)return {status:'known_optimistic_prefix_mass_infeasible',witness:{id,through:d,required:need,upper,scope:'hydrate_flex_family_mass_envelope'},states:0,leaves:0};
  }
 }
 return null;
}
export function deadlineSearch(args,base,accept,score,{maxStates=180000,maxMs=7000,maxLeaves=1000}={}){
 const {items,days,ledger,lots,startDay,upperDaily,productMap,nutrientUpper,productCalendar}=args;
 if(!Number.isInteger(days)||days<2||days>7||items.length>35||typeof productCalendar!=='function')return {status:'unsupported'};
 const groups=[...new Set(items.map(x=>x.meal))].map(m=>items.map((x,i)=>x.meal===m?i:-1).filter(i=>i>=0));if(groups.length>4||!groups.every(g=>g.length%days===0&&[1,2].includes(g.length/days)))return {status:'unsupported'};
 const capacities=groups.map(g=>g.length/days),mealSlots=groups.map(g=>Array.from({length:days},(_,d)=>g.filter(i=>items[i].day===d).map(i=>items[i].slot).sort((a,b)=>a-b)));
 if(mealSlots.some((arr,k)=>arr.some(x=>x.length!==capacities[k]||new Set(x).size!==x.length))||items.length%days!==0||![3,4,5].includes(items.length/days))return {status:'unsupported'};
 const pattern={3:'bld',4:'blsd',5:'bslsd'}[items.length/days];if(!pattern||items.some(x=>!Number.isInteger(x.slot)||pattern[x.slot]!==x.meal))return {status:'unsupported'};
 const allSlots=Array.from({length:days},(_,d)=>mealSlots.flatMap(a=>a[d]));if(allSlots.some(a=>new Set(a).size!==items.length/days))return {status:'unsupported'};
 const bits=items.map((_,i)=>1n<<BigInt(i));
 const start=performance.now(),all=(1n<<BigInt(items.length))-1n;
 const caps=upperDaily.flatMap((c,j)=>Object.entries(c).map(([k,cap])=>({j,k,cap})));if(caps.some(x=>!fin(x.cap)||x.cap<0))return {status:'unsupported'};
 const vectors=items.map(x=>caps.map(({j,k})=>sum(x.ingredients.map(g=>{const v=nutrientUpper(productMap.get(g.id),k==='d'?'vd':k);return fin(v)&&v>=0?v*g.adjustedG*x.factors[j]/100:0;}))));
 if(vectors.some(v=>v.some((x,k)=>x>caps[k].cap+E))||caps.some((x,k)=>sum(vectors.map(v=>v[k]))>days*x.cap+days*E))return {status:'known_mass_infeasible'};
 const required=base.strictLots??[],allowed=items.map(()=>new Set(Array.from({length:days},(_,d)=>d))),products=[];
 for(const e of ledger){
  const old=lots.filter(x=>x.id===e.id&&x.verified===true&&x.g>E),weights=items.map(x=>sum(x.ingredients.filter(g=>g.id===e.id).map(g=>g.adjustedG*sum(x.factors)))),mask=weights.reduce((m,w,i)=>w>E?m|bits[i]:m,0n);
  if(!mask)continue;
  const c=base.calendar.find(x=>x.id===e.id),h=c?.horizon,onlyOld=e.purchase<=E&&old.length===1&&old[0].opened===true&&e.plannedUse<=old[0].g+E;
  if(onlyOld){const a=Math.max(0,(old[0].enteredDay??old[0].acquiredDay)-startDay),z=Math.min(days-1,old[0].usableThroughDay-startDay);weights.forEach((g,i)=>{if(g>E)allowed[i]=new Set([...allowed[i]].filter(d=>d>=a&&d<=z));});}
  // Single-package span pruning. Uses outside the one new package's opening
  // window must be provided by old stock; ignoring other restrictions here
  // makes the test necessary, not sufficient, and cannot remove a legal plan.
  const mix=e.packMix??(e.packSize>E&&Math.abs(e.purchase-e.packSize)<=E?[{grams:e.packSize,count:1}]:[]),single=!!(e.shortStorage&&e.purchase>E&&mix.length===1&&mix[0].count===1&&Number.isInteger(h)&&h>0);
  const deadlines=[];for(const l of required.filter(l=>l.id===e.id&&l.full&&l.required>E&&l.physicalThrough<startDay+days)){
    const d=l.physicalThrough-startDay;if(d>=0&&d<days)deadlines.push({day:d,g:l.required});
  }
  // All full lots expiring by a given day are independently mandatory.
  const minimum=deadlines.map(q=>({day:q.day,g:sum(deadlines.filter(r=>r.day<=q.day).map(r=>r.g))}));
  const oldMass=sum(old.map(x=>x.g)),heavy=weights.map((g,i)=>g>oldMass+E?i:-1).filter(i=>i>=0),allHeavy=heavy.length>0&&weights.every(g=>g<=E||g>oldMass+E);
  // When EVERY use is larger than all old stock combined, every use needs the
  // sole new package. A mandatory old deadline then bounds the opening day.
  const latestOpen=single&&allHeavy&&minimum.length?Math.min(days-1,...minimum.map(q=>q.day)):days-1;
  if(single&&allHeavy&&latestOpen<days-1)for(const i of heavy)allowed[i]=new Set([...allowed[i]].filter(d=>d<=latestOpen+h-1));
  if(e.shortStorage||minimum.length||required.some(l=>l.id===e.id))products.push({id:e.id,weights,mask,oldMass,single,h,minimum,heavy,latestOpen,daily:Array(days).fill(0)});
 }
 if(allowed.some(a=>!a.size))return {status:'known_window_infeasible'};
 // A capacity witness is independent of nutrients and of heuristic order.
 // All listed items have proof-derived windows within the indicated prefix.
 for(let k=0;k<groups.length;k++)for(let d=0;d<days;d++){
  const g=groups[k],due=g.filter(i=>Math.max(...allowed[i])<=d),capacity=(d+1)*capacities[k];
  if(due.length>capacity){const witnessItems=due.slice(0,capacity+1);return {status:'known_slot_capacity_infeasible',witness:{meal:items[g[0]].meal,through:d,capacity,required:due.length,recipeIds:witnessItems.map(i=>items[i].id),recipeKeys:witnessItems.length<=10?witnessItems.map(i=>items[i].id+':'+items[i].meal):[],scope:'fixed_recipe_grams'},states:0,leaves:0,ms:performance.now()-start};}
 }
 // Constraint-first MRV search over day assignments (2 snack slots/day are
 // interchangeable in bslsd; both have equal meal shares/caps). Work remains
 // linear-size; avoid materializing hundreds of thousands of day groups.
 let states=0,pruned=0,leaves=0,stopped=false,uncertain=false,best=null,checksCount=0;
 const assignment=items.map(()=>-1),groupOf=items.map((_,i)=>groups.findIndex(g=>g.includes(i))),load=Array.from({length:days},()=>new Float64Array(caps.length)),occupied=Array.from({length:days},()=>new Uint8Array(groups.length)),checks=new Map(),reject={deadline:0,span:0,calendar:0,availability:0,upper:0};
 const related=items.map((_,i)=>products.filter(p=>p.weights[i]>E)),latest=allowed.map(a=>Math.max(...a)),relevant=related.map(a=>a.reduce((s,p)=>s+(p.minimum.length?10:0)+(p.single&&p.h<days?8:0),0));
 const guard=()=>states>=maxStates||performance.now()-start>=maxMs||leaves>=maxLeaves;
 function canPlace(i,d){if(occupied[d][groupOf[i]]>=capacities[groupOf[i]])return false;for(let k=0;k<caps.length;k++)if(load[d][k]+vectors[i][k]>caps[k].cap+E)return false;return true;}
 function productValid(p,mask){
  const completed=(p.mask&mask)===p.mask,unassigned=p.weights.map((g,i)=>g>E&&assignment[i]<0?i:-1).filter(i=>i>=0);
  for(const q of p.minimum){let possible=sum(p.daily.slice(0,q.day+1));for(const i of unassigned)if([...allowed[i]].some(d=>d<=q.day&&canPlace(i,d)))possible+=p.weights[i];if(possible+E<q.g){reject.deadline++;return false;}}
  if(p.single){const total=sum(p.daily);let viable=false;for(let a=0;a<=p.latestOpen&&!viable;a++){
   const z=Math.min(days-1,a+p.h-1);if(total-sum(p.daily.slice(a,z+1))>p.oldMass+E)continue;
   const heavyLeft=p.heavy.filter(i=>assignment[i]<0);let possible=true;
   for(let k=0;k<groups.length;k++){
    const remaining=heavyLeft.filter(i=>groupOf[i]===k);if(!remaining.length)continue;
    const options=new Set();for(const i of remaining){const v=[...allowed[i]].filter(q=>q>=a&&q<=z&&canPlace(i,q));if(!v.length){possible=false;break;}v.forEach(d=>options.add(d));}if(!possible)break;
    if(sum([...options].map(d=>capacities[k]-occupied[d][k]))<remaining.length){possible=false;break;}
   }if(possible)viable=true;
  }if(!viable){reject.span++;return false;}}
  if(completed){const uses=Array(days).fill(0);for(let i=0;i<items.length;i++)if(assignment[i]>=0)uses[assignment[i]]+=p.weights[i];const key=JSON.stringify([p.id,uses]),old=checks.get(key);let ok=old;
   if(ok===undefined){checksCount++;const c=productCalendar(p.id,uses);if(c?.ok===true)ok='pass';else {ok='unknown';uncertain=true;}if(checks.size>=40000)checks.delete(checks.keys().next().value);checks.set(key,ok);}
   if(ok==='unknown'){uncertain=true;reject.calendar++;return false;}
  }return true;
 }
 function visit(mask){
  if(guard()){stopped=true;return;}states++;
  if(mask===all){leaves++;const restored=items.map((x,i)=>({...x,day:assignment[i]}));for(let d=0;d<days;d++)for(let k=0;k<groups.length;k++){const ids=groups[k].filter(i=>assignment[i]===d);ids.forEach((i,j)=>restored[i].slot=mealSlots[k][d][j]);}const c={items:restored,...score(restored)};if(accept(c))best=c;return;}
  // MRV: choose next actual recipe with the fewest slots. Prefer urgent and
  // short-package-coupled recipes among equal domains. No heuristic pruning.
  let iBest=-1,options=null;for(let i=0;i<items.length;i++)if(assignment[i]<0){const v=[...allowed[i]].filter(d=>canPlace(i,d));if(!v.length){reject.availability++;return;}
   if(!options||v.length<options.length||v.length===options.length&&(relevant[i]>relevant[iBest]||relevant[i]===relevant[iBest]&&latest[i]<latest[iBest])){iBest=i;options=v;}}
  const i=iBest,k=groupOf[i],preferred=base.items?.[i]?.day??items[i].day;options.sort((a,b)=>Number(b===preferred)-Number(a===preferred)||a-b);
  for(const d of options){if(guard()){stopped=true;return;}assignment[i]=d;occupied[d][k]++;for(let t=0;t<caps.length;t++)load[d][t]+=vectors[i][t];for(const p of related[i])p.daily[d]+=p.weights[i];
   const next=mask|bits[i];let valid=true;for(const p of products){if(!productValid(p,next)){valid=false;break;}if(performance.now()-start>=maxMs){stopped=true;valid=false;break;}}
   if(valid)visit(next);else pruned++;
   for(const p of related[i])p.daily[d]-=p.weights[i];for(let t=0;t<caps.length;t++)load[d][t]-=vectors[i][t];occupied[d][k]--;assignment[i]=-1;if(stopped||best)return;
  }
 }
 visit(0n);return {status:best?'candidate_found':(stopped||uncertain)?'bounded_unknown':leaves===0?'complete_fixed_recipe_search_exhausted':'fixed_candidates_rejected',states,leaves,pruned,reject,productCalendarChecks:checksCount,ms:performance.now()-start,best};
}
