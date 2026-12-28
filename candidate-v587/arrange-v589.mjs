// Candidate V587: same calendar policies, same final independent audit.
// Integrate this module with the candidate-v542 directory layout by changing the
// import prefix only. No UI, recipe, ingredient, quota or food-safety changes.
import {deadlineSearch,knownPrefixMassProof} from './deadline-search-v589.mjs';
import {arrangeV530 as prior} from '../candidate-v542/arrange-v542.mjs?v=20261229-v647';
import {finalCalendarAudit} from '../candidate-v521/final-calendar-audit-v521.mjs';
import {verifyCappedAudit as verifyStrictStockAudit} from './cap-strict-stock.mjs';
import {createChronologyScore,chronologyRankLess} from '../candidate-v528/chronology-arranger-v528.mjs';

// A product calendar depends on that product's uses, original lots, ledger and
// immutable policy. Cache lifetime is strictly one arrangement; do not share
// between households, requests, ledgers or recipe/factor adjustments.
export function memoizeProductCalendars(args,{maxEntries=40000}={}) {
 const cache=new Map(),stats={calls:0,hits:0,misses:0,evictions:0};
 if(typeof args.productCalendar!=='function')return {args,stats};
 function productCalendar(id,uses){
  stats.calls++;
  // No rounding: preserving exact gram input prevents epsilon collisions.
  const key=JSON.stringify([id,uses]);
  if(cache.has(key)){stats.hits++;return cache.get(key);}
  stats.misses++;const value=args.productCalendar(id,uses);
  if(cache.size>=maxEntries){cache.delete(cache.keys().next().value);stats.evictions++;}
  cache.set(key,value);return value;
 }
 function purchaseCalendar(draft,lots,startDay){
  // Equivalent to V578 schedule, whose fixed ledger/lots are the closure of
  // productCalendar. Fall back if anyone calls with a different context.
  if(lots!==args.lots||startDay!==args.startDay||draft.days.length!==args.days)
   return args.purchaseCalendar(draft,lots,startDay);
  const uses=new Map(args.ledger.map(e=>[e.id,Array(args.days).fill(0)]));
  draft.days.forEach((day,d)=>{for(const sl of day.slots){const factor=sl.plannedFactors.reduce((a,b)=>a+b,0);for(const g of sl.dish.ing){if(!uses.has(g.id))return;uses.get(g.id)[d]+=g.g*factor;}}});
  return args.ledger.map(e=>productCalendar(e.id,uses.get(e.id)));
 }
 return {args:{...args,productCalendar,purchaseCalendar},stats};
}
const hardOK=(s,opts)=>s.metrics.bad===0&&s.metrics.shortageEvents===0&&(s.metrics.oldExpiry<=1e-5||opts?.prepared?.strictStock?.excess?.length>0)&&s.calendar.every(c=>c.ok===true);
function sameSources(before,after){return before.length===after.length&&before.every((x,i)=>x.id===after[i].id&&x.meal===after[i].meal&&x.factors===after[i].factors&&x.ingredients===after[i].ingredients);}
function authoritative(candidate,args,opts){
 const items=candidate.items;
 if(!opts?.prepared||!opts?.catalog||!opts?.app||typeof opts?.hydrateRecipe!=='function')return false;
 const {prepared,catalog,app,hydrateRecipe}=opts,p=prepared.wire.payload,pm=new Map(catalog.products.map(x=>[x.id,x]));
 const ledger=args.ledger.map(e=>{const c=candidate.calendar.find(x=>x.id===e.id);return c?{...e,purchase:e.shortStorage?e.purchase:c.reconciledPurchase,packSize:c.packSize,forecast:c.forecast,safeCarry:c.safeCarry,expiredUnused:c.expiredUnused}:e;});
 const audit=finalCalendarAudit({...args,items,ledger,mealPattern:({3:'bld',4:'blsd',5:'bslsd'})[p.meals],purchaseCalendar:candidate.calendar});
 if(audit.issues.some(x=>x.reason!=='unknown_nutrient_upper'))return false;
 if(prepared.strictStock){try{verifyStrictStockAudit(prepared.strictStock,audit);}catch{return false;}}
 return !items.some(x=>!hydrateRecipe(x,{prepared,catalog})?.ok)&&app.sourceEnvelopeAuditQA(items,p,pm).qualified===true&&app.legacySafetyAuditQA({items},p.legacySafety,catalog,p.days)===true;
}
function swap(a,i,j){const out=a.slice(),x=a[i],y=a[j];out[i]={...x,day:y.day,slot:y.slot};out[j]={...y,day:x.day,slot:x.slot};return out;}

// Search at most three swap layers before legacy solver. Keeping a bounded beam
// permits coordinated moves through a plateau rather than greedily demanding
// each isolated swap improve the calendar. No mutation of recipe mass/factors.
export function fastCalendarProposal(args,opts,{maxMs=1800,maxEvaluations=2400,beamWidth=6,depth=3,polishMs=350,polishEvaluations=168}={}){
 const score=createChronologyScore(args),start=performance.now();let evaluations=0;
 const evaluated=items=>{evaluations++;return {items,...score(items)};};
 const first=evaluated(args.items),seen=new Set([args.items.map(x=>x.day+':'+x.slot).join(',')]);
 const accept=c=>hardOK(c,opts)&&sameSources(args.items,c.items)&&authoritative(c,args,opts);
 function finish(candidate,status,level=0){
  // Retain the application's soft priority order after finding a safe witness;
  // a bounded local polish avoids trading all day variety for latency.
  const polishStart=performance.now(),initialEvaluations=evaluations;let best=candidate;
  for(let round=0;round<2;round++){let improved=false;
   for(let i=0;i<args.items.length;i++)for(let j=i+1;j<args.items.length;j++){
    const a=best.items;if(a[i].meal!==a[j].meal||a[i].day===a[j].day)continue;
    if(performance.now()-polishStart>=polishMs||evaluations-initialEvaluations>=polishEvaluations)return {...best,status,evaluations,depth:level,ms:performance.now()-start};
    const c=evaluated(swap(a,i,j));if(chronologyRankLess(c.score,best.score)&&accept(c)){best=c;improved=true;}
   }if(!improved)break;
  }
  return {...best,status,evaluations,depth:level,ms:performance.now()-start};
 }
 if(accept(first))return finish(first,'initial_feasible');
 let beam=[first],best=first;
 for(let level=0;level<depth;level++){
  const next=[];
  for(const candidate of beam){
   for(let i=0;i<args.items.length;i++)for(let j=i+1;j<args.items.length;j++){
    const a=candidate.items;if(a[i].meal!==a[j].meal||a[i].day===a[j].day)continue;
    if(evaluations>=maxEvaluations||performance.now()-start>=maxMs)return {status:'bounded_unknown',best,evaluations,ms:performance.now()-start};
    const items=swap(a,i,j),key=items.map(x=>x.day+':'+x.slot).join(',');if(seen.has(key))continue;seen.add(key);
    const c=evaluated(items);if(chronologyRankLess(c.score,best.score))best=c;
    if(accept(c))return finish(c,'swap_feasible',level+1);
    next.push(c);
   }
  }
  next.sort((a,b)=>chronologyRankLess(a.score,b.score)?-1:chronologyRankLess(b.score,a.score)?1:0);
  beam=next.slice(0,beamWidth);if(!beam.length)break;
 }
 return {status:'bounded_unknown',best,evaluations,ms:performance.now()-start};
}
export function arrangeV530(args,opts){
 const cached=memoizeProductCalendars(args);let fast;
 // A proof over the full allowed flexible envelope (not merely current grams)
 // excludes every placement of this selected set. Still run the unchanged
 // independent pack/physical/stock validators on the ordinary candidate.
 const prefix=knownPrefixMassProof(cached.args,opts?.prepared?.strictStock?.lots??[]);
 if(prefix){const baseline=createChronologyScore(cached.args)(args.items);return {items:args.items,...baseline,packageQualified:false,knownDailyUpperQualified:false,requiresFinalAudit:true,placementProofs:[],provenConflict:null,calendar587:{route:'optimistic_prefix_mass_proven_infeasible',deadline:prefix,cache:{...cached.stats}}};}

 try{fast=fastCalendarProposal(cached.args,opts);}catch(e){fast={status:'proposal_exception',message:String(e.message)};}
 if(fast?.items&&hardOK(fast,opts)&&authoritative(fast,cached.args,opts))return {...fast,packageQualified:true,knownDailyUpperQualified:fast.metrics.unknown===0,requiresFinalAudit:true,placementProofs:[],calendar587:{route:'fast',status:fast.status,evaluations:fast.evaluations,ms:fast.ms,cache:{...cached.stats}}};
 // One complete existing repair pass usually supplies the remaining witness;
 // don't pay for all twelve random restarts after it is independently valid.
 const narrowed=prior({...cached.args,maxRestarts:1},opts);
 if(hardOK(narrowed,opts)&&sameSources(args.items,narrowed.items)&&authoritative(narrowed,cached.args,opts))
  return {...narrowed,calendar587:{route:'legacy_single_verified',fast:fast?.status,evaluations:fast?.evaluations,cache:{...cached.stats}}};
 const score=createChronologyScore(cached.args);const exact=deadlineSearch(cached.args,{...narrowed,strictLots:opts.prepared?.strictStock?.lots??[]},c=>hardOK(c,opts)&&sameSources(args.items,c.items)&&authoritative(c,cached.args,opts),score);
 const summary={...exact,best:undefined};
 if(exact.best)return {...exact.best,packageQualified:true,knownDailyUpperQualified:exact.best.metrics.unknown===0,requiresFinalAudit:true,placementProofs:[],calendar587:{route:'exact_joint_deadlines',deadline:summary,cache:{...cached.stats}}};
 // Only skip all-fixed-grams restarts when a proof is independent of
 // individual factor redistribution, or for a one-person exact exhaustion.
 // V527's outer two-pack flex trigger remains reachable on any eligible fresh
 // two-pack flexible ingredient; never bypass the old fallback in that case.
 const flexibleTwoPack=args.ledger.some(e=>e.shortStorage&&e.initial<=1e-5&&Array.isArray(e.packMix)&&e.packMix.reduce((n,x)=>n+x.count,0)===2&&args.items.some(x=>x.ingredients.some(g=>g.id===e.id&&g.flex===true)));
 const slotProof=['known_slot_capacity_infeasible','known_window_infeasible'].includes(exact.status),singlePerson=opts.prepared?.wire?.payload?.family?.portions?.length===1;
 const proven=slotProof||(singlePerson&&exact.status==='complete_fixed_recipe_search_exhausted');
 const conflict=slotProof&&exact.witness?.recipeKeys?.length>=2?exact.witness:null;
 if(proven&&!flexibleTwoPack&&sameSources(args.items,narrowed.items))return {...narrowed,provenConflict:conflict,calendar587:{route:'fixed_grams_proven_infeasible',deadline:summary,cache:{...cached.stats}}};
 const result=prior(cached.args,opts);
 return {...result,provenConflict:conflict,calendar587:{route:'legacy_fallback',deadline:summary,fast:fast?.status,evaluations:fast?.evaluations,cache:{...cached.stats}}};
}
