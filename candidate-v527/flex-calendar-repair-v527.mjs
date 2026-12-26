// Bounded client-only repair for two fresh packages, with authoritative recipe bounds.
// A proposal never qualifies a plan; the unchanged complete adapter must rerun.
const E=1e-5, sum=a=>a.reduce((s,n)=>s+n,0), fin=Number.isFinite;
export function proposeTwoPackRepair({candidate,prepared,catalog,hydrateRecipe,id,maxProposals=12}){
 const p=prepared?.wire?.payload, prod=catalog?.products?.find(x=>x.id===id);
 if(!p||!prod||prod.unit==='pcs'||typeof hydrateRecipe!=='function'||!Array.isArray(candidate?.items)||!id)return [];
 if((prepared.lots||[]).some(l=>l.id===id&&l.g>E)||(p.stock?.[id]||0)>E||(prepared.prep?.payload?.stock?.[id]||0)>E)return [];
 const mix=candidate.shortPackMix?.[id];if(!Array.isArray(mix)||mix.length<1||mix.length>2)return [];
 const packs=[];for(const m of mix){if(!fin(m.grams)||m.grams<=0||!Number.isSafeInteger(m.count)||m.count<1||m.count>2)return [];for(let j=0;j<m.count;j++)packs.push(m.grams);}
 if(packs.length!==2||Math.abs(sum(packs)-(candidate.shortPurchases?.[id]??-1))>E)return [];
 const rows=[];for(let i=0;i<candidate.items.length;i++){const raw=candidate.items[i],idx=raw.ingredients?.findIndex(g=>g.id===id);if(idx===undefined||idx<0)continue;const r=hydrateRecipe(raw,{prepared,catalog}),g=raw.ingredients[idx],base=r?.dish?.ing?.[idx],factor=sum(raw.factors||[]);if(!r?.ok||base?.id!==id||!fin(base.g)||base.g<=0||!fin(g.adjustedG)||g.adjustedG<=0||!fin(factor)||factor<=0)return [];const flexible=r.flexibleIngredients?.includes(id)===true,cur=g.adjustedG*factor,lo=flexible?base.g*.9*factor:cur,hi=flexible?base.g*1.1*factor:cur;if(cur<lo-E||cur>hi+E)return [];rows.push({i,idx,cur,lo,hi,factor,flexible});}
 if(rows.length<2||rows.length>8||Math.abs(sum(rows.map(x=>x.cur))-sum(packs))>E)return [];
 const proposals=[],seen=new Set();for(let mask=1;mask<(1<<rows.length)-1;mask++){
  const groups=[rows.filter((_,i)=>mask&(1<<i)),rows.filter((_,i)=>!(mask&(1<<i)))];
  if(groups.some((a,i)=>sum(a.map(x=>x.lo))>packs[i]+E||sum(a.map(x=>x.hi))<packs[i]-E))continue;
  for(const mode of ['proportional','forward','reverse']){
   const values=new Map();let possible=true;for(let k=0;k<2;k++){const a=groups[k],delta=packs[k]-sum(a.map(x=>x.cur)),direction=Math.sign(delta),room=x=>Math.max(0,direction>0?x.hi-x.cur:x.cur-x.lo),total=sum(a.map(room));let remain=Math.abs(delta);if(remain>total+E){possible=false;break;}const order=mode==='reverse'?[...a].reverse():a;for(let j=0;j<order.length;j++){const x=order[j],change=mode==='proportional'&&j<order.length-1?(total>0?Math.abs(delta)*room(x)/total:0):Math.min(remain,room(x));if(change>room(x)+E){possible=false;break;}values.set(x.i,x.cur+direction*change);remain-=change;}if(remain>E)possible=false;}
   if(!possible)continue;const changes=rows.map(x=>({recipeIndex:x.i,from:x.cur,to:values.get(x.i),ingredientIndex:x.idx,factor:x.factor,flexible:x.flexible})).filter(x=>Math.abs(x.to-x.from)>1e-8);if(!changes.length||changes.some(x=>!x.flexible))continue;if(Math.abs(sum(changes.map(x=>x.to-x.from)))>E)continue;
   const key=rows.map(x=>values.get(x.i).toFixed(7)).join(':');if(seen.has(key))continue;seen.add(key);
   const items=candidate.items.map((raw,i)=>{const x=changes.find(c=>c.recipeIndex===i);return x?{...raw,ingredients:raw.ingredients.map((g,j)=>j===x.ingredientIndex?{...g,adjustedG:x.to/x.factor}:g)}:raw;});
   if(changes.some(x=>!hydrateRecipe(items[x.recipeIndex],{prepared,catalog})?.ok))continue;
   proposals.push({candidate:{...candidate,items},changes:changes.map(x=>({id:candidate.items[x.recipeIndex].id,from:x.from,to:x.to})),massMoved:sum(changes.map(x=>Math.abs(x.to-x.from)))/2,groups:groups.map((g,k)=>({grams:packs[k],recipes:g.map(x=>candidate.items[x.i].id)}))});
  }
 }
 return proposals.sort((a,b)=>a.massMoved-b.massMoved).slice(0,maxProposals);
}
export function withFlexCalendarRepair(adapt,{maxAttempts=3}={}){return function(args){const result=adapt(args);if(result?.qualified===true||result?.diagnosticCompleted===true)return result;const f=result?.feedback,proof=f?.placementProofs?.find(x=>x.id===f.id&&x.status==='infeasible'&&x.reason==='no_fixed_amount_placement');if(!proof||f.reason!=='short_mix_calendar_infeasible')return result;const alternatives=proposeTwoPackRepair({...args,id:f.id,maxProposals:maxAttempts});const attempts=[];for(const proposal of alternatives){const retry=adapt({...args,candidate:proposal.candidate});attempts.push({massMoved:proposal.massMoved,changes:proposal.changes,groups:proposal.groups,reason:retry?.feedback?.reason??null});if(retry?.qualified===true||retry?.diagnosticCompleted===true)return {...retry,flexCalendarRepair527:{id:f.id,...attempts.at(-1),attempts:attempts.length}};}return {...result,feedback:{...f,flexCalendarRepair527:{attempts,reason:alternatives.length?'full_reaudit_refused':'no_authoritative_flexible_two_pack_repair'}}};};}
