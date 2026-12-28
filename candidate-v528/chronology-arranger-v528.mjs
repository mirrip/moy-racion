import {isUndatedDryLot,lotUsableOn,compareUsableLots} from '../candidate-v587/undated-dry-stock.mjs';
// Pure browser-side chronology: no new recipe, quantity, person or date assumptions.
const EPS=1e-5, sum=a=>a.reduce((x,y)=>x+y,0), finite=x=>typeof x==='number'&&Number.isFinite(x);
export function createChronologyScore({days,items,ledger,lots,startDay,productMap,upperDaily,nutrientUpper,principalAnchors,purchaseCalendar,isShort,familyWeekly,windowDays=3}) {
 const prep=items.map(x=>({groups:principalAnchors(x.ingredients,productMap),grams:Object.fromEntries([...new Set(x.ingredients.map(g=>g.id))].map(id=>[id,sum(x.ingredients.filter(g=>g.id===id).map(g=>g.adjustedG*sum(x.factors)))])),macro:Object.fromEntries(['kcal','p','f','c'].map(k=>[k,sum(x.ingredients.map(g=>(finite(productMap.get(g.id)?.nutrients?.[k])?productMap.get(g.id).nutrients[k]:0)*g.adjustedG*sum(x.factors)/100))])),known:upperDaily.map((cap,j)=>Object.fromEntries(Object.keys(cap).map(k=>[k,x.ingredients.reduce((s,g)=>{const n=nutrientUpper(productMap.get(g.id),k==='d'?'vd':k);if(finite(n)&&n>=0)s.value+=n*g.adjustedG*x.factors[j]/100;else s.missing=true;return s;},{value:0,missing:false})])))}));
 return function score(work){
  const draft=Array.from({length:days},()=>({slots:[]})),n=upperDaily.map(()=>Array.from({length:days},()=>({}))),m=Array.from({length:days},()=>({kcal:0,p:0,f:0,c:0})),grp=Array.from({length:days},()=>({})),uses=Array.from({length:days},()=>({}));
  for(let i=0;i<work.length;i++){const x=work[i],q=prep[i],d=x.day;draft[d].slots.push({plannedFactors:x.factors,dish:{ing:x.ingredients.map(g=>({id:g.id,g:g.adjustedG}))}});for(let j=0;j<upperDaily.length;j++)for(const[k,v]of Object.entries(q.known[j])){const prev=n[j][d][k]??{value:0,missing:false};n[j][d][k]={value:prev.value+v.value,missing:prev.missing||v.missing};}
   for(const k of Object.keys(m[d]))m[d][k]+=q.macro[k]; for(const[id,g]of Object.entries(q.grams))uses[d][id]=(uses[d][id]||0)+g;for(const g of q.groups)grp[d][g]=(grp[d][g]||0)+1;}
  let unknown=0,bad=0,excess=0;for(let j=0;j<n.length;j++)for(let d=0;d<days;d++)for(const[k,v]of Object.entries(n[j][d])){if(v.missing)unknown++;const cap=upperDaily[j][k];if(v.value>cap+EPS){bad++;excess+=(v.value/Math.max(EPS,cap)-1)**2}}
  const calendar=purchaseCalendar({len:days,ledger,days:draft},lots,startDay),packBad=calendar.filter(x=>!x.ok),packMass=sum(packBad.map(x=>finite(x.grams)?x.grams:100));
  const stock=lots.filter(l=>l.verified===true&&finite(l.g)&&l.g>EPS&&(isUndatedDryLot(l)||Number.isInteger(l.acquiredDay)&&Number.isInteger(l.usableThroughDay))).map(l=>({...l,remaining:l.g,old:true,isNew:false}));
  // Use only feasible calendar openings, preserving acquisition day and expiry.
  for(const p of calendar)if(p.ok)for(const e of p.days||[])if(Number.isInteger(e.day)&&Number.isInteger(e.through)&&finite(e.grams)&&e.grams>EPS)stock.push({id:p.id,remaining:e.grams,acquiredDay:startDay+e.day,usableThroughDay:startDay+e.through,opened:true,verified:true,old:false,isNew:true,lotId:'new:'+p.id+':'+e.day});
  let shortage=0,shortageEvents=0,oldExpiry=0,oldEarly=0,oldUsed=0;
  for(let d=0;d<days;d++){const now=startDay+d;for(const[id,amount]of Object.entries(uses[d])){let need=amount;const avail=stock.filter(l=>l.id===id&&l.remaining>EPS&&lotUsableOn(l,now)).sort(compareUsableLots);
  for(const l of avail){if(need<=EPS)break;if(l.opened===false){l.opened=true;l.openedDay=now;if(l.storage!=='frozen'){if(!Number.isInteger(l.afterOpenDays)||l.afterOpenDays<1){shortageEvents++;continue;}l.usableThroughDay=Math.min(l.usableThroughDay,now+l.afterOpenDays-1);}}const take=Math.min(need,l.remaining);need-=take;l.remaining-=take;if(l.old&&isShort(id)){oldEarly+=d*take;oldUsed+=take;}}
  if(need>EPS){shortageEvents++;shortage+=need;}}for(const l of stock)if(l.old&&l.remaining>EPS&&l.usableThroughDay===now&&isShort(l.id))oldExpiry+=l.remaining;}
  let within=0,adjacent=0;for(let d=0;d<days;d++)for(const[g,v]of Object.entries(grp[d])){within+=Math.max(0,v-1);if(d&&grp[d-1][g])adjacent++;}
  // Relative squared deviation is SOFT. Weekly targets remain authority.
  const width=Math.min(days,Math.max(1,windowDays)),rolling=sum(Array.from({length:days-width+1},(_,d)=>sum(Object.keys(m[d]).map(k=>{const target=familyWeekly?.[k]*width/days;if(!finite(target)||target<=0)return 0;return ((sum(m.slice(d,d+width).map(x=>x[k]))-target)/target)**2;}))));
  return {score:[unknown,bad,excess,shortageEvents,shortage,oldExpiry,packBad.length,packMass,-oldUsed,oldEarly,within,adjacent,rolling],calendar,metrics:{unknown,bad,excess,packBad:packBad.length,packMass,shortageEvents,shortage,oldExpiry,oldUsed,oldEarly,within,adjacent,rolling}};
 };
}
// Preserve historical score indices; lexicographic optimization uses explicit precedence.
export const CHRONOLOGY_RANK_ORDER=[1,2,6,7,3,4,5,8,9,10,11,12,0];
export function chronologyRankLess(a,b){for(const i of CHRONOLOGY_RANK_ORDER){if(a[i]<b[i]-1e-7)return true;if(a[i]>b[i]+1e-7)return false;}return false;}
export function arrangeChronology(args){const original=args.items.map(x=>({...x})),score=createChronologyScore({...args,items:original});let bestAll,bestItems;const less=chronologyRankLess;function swap(work,i,j){const a=work[i],b=work[j];[a.day,b.day]=[b.day,a.day];[a.slot,b.slot]=[b.slot,a.slot];}
 for(let trial=0;trial<Math.max(1,args.maxRestarts??12);trial++){let work=original.map(x=>({...x})),seed=trial+1;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296};if(trial)for(const m of new Set(work.map(x=>x.meal))){const ix=work.map((x,i)=>x.meal===m?i:-1).filter(i=>i>=0);for(let n=ix.length-1;n>0;n--)swap(work,ix[n],ix[Math.floor(rng()*(n+1))]);}
 let best=score(work);for(let round=0;round<12;round++){let improved=false;for(let i=0;i<work.length;i++)for(let j=i+1;j<work.length;j++){if(work[i].meal!==work[j].meal||work[i].day===work[j].day)continue;swap(work,i,j);let a=score(work);if(less(a.score,best.score)){best=a;improved=true;}else swap(work,i,j);}if(!improved)break;}
 if(!bestAll||less(best.score,bestAll.score)){bestAll=best;bestItems=work.map(x=>({...x}));}}
 return {items:bestItems,...bestAll,packageQualified:bestAll.score[6]===0&&bestAll.score[3]===0,knownDailyUpperQualified:bestAll.score[0]===0&&bestAll.score[1]===0,requiresFinalAudit:true};}

