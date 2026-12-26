// Offline candidate: strict weekly compatible-stock contract on top of the
// preserved V493 prepareTransport output. Existing recipe/food/nutrition gates
// still run; never reinterpret an expired, unverified or incompatible lot.
export const EPS=1e-5;
const fin=Number.isFinite, own=(o,k)=>Object.hasOwn(o,k), sum=(m,k,n)=>m[k]=(m[k]||0)+n;
const die=(reason,detail={})=>{throw Object.assign(Error(reason),{code:reason,detail})};
function close(a,b){return fin(a)&&fin(b)&&Math.abs(a-b)<=EPS;}
function quotaFromNotice(n,lot){if(n.status==='mandatory_use')return lot.g;if(n.status==='medium_weekly_approximate'){
 if(!Number.isInteger(n.planningRemaining)||n.planningRemaining<=7||!fin(n.targetGrams)||n.targetGrams<=EPS||n.targetGrams>lot.g+EPS)die('invalid_medium_quota_notice',{id:n.id,lotId:n.lotId});
 // This is a parity check, not a new policy. Exact original Fs(g,days,7).
 const expected=Math.min(lot.g,lot.g/Math.max(1,Math.floor(n.planningRemaining/7)));if(!close(expected,n.targetGrams))die('medium_quota_formula_mismatch',{id:n.id,lotId:n.lotId,expected,actual:n.targetGrams});return n.targetGrams;
 }return null;}
export function promoteStrictStock(ctx){
 const p=ctx?.prep,wire=ctx?.wire?.payload,shape=ctx?.shaped,day=ctx?.today;if(!p?.payload||!p.stockGroups||!wire||!shape?.wire||!Array.isArray(ctx.lots)||!Array.isArray(p.notices)||!Number.isInteger(day)||wire.days!==7)die('invalid_stock_prepared_contract');
 const eligible=p.payload.stock||{},oldMandatory=p.payload.mandatoryUse||{},notices=p.notices,byLot=new Map();
 for(const l of ctx.lots){if(typeof l.lotId!=='string'||!l.lotId||byLot.has(l.lotId))die('invalid_or_duplicate_lot_identity');byLot.set(l.lotId,l);}
 let required={},base={},approx={},lots=[],seen=new Set();
 for(const n of notices){if(!n||!['mandatory_use','medium_weekly_approximate'].includes(n.status)||!own(eligible,n.id)||eligible[n.id]<=EPS)continue;
  // Incompatible stock's Le notices are also in prep.notices; eligible is the
  // already-authoritative catalog/diet/allergen/forbid filtered total.
  const l=byLot.get(n.lotId);if(!l||l.id!==n.id||seen.has(n.lotId)||l.verified!==true||!fin(l.g)||l.g<=EPS||!Number.isInteger(l.usableThroughDay)||l.usableThroughDay<day||!close(n.grams,l.g)||n.physicalThrough!==l.usableThroughDay)die('invalid_compatible_quota_lot',{id:n.id,lotId:n.lotId});
  if(Number.isInteger(l.acquiredDay)&&l.acquiredDay>day||Number.isInteger(l.labelThroughDay)&&l.usableThroughDay>l.labelThroughDay)die('invalid_compatible_quota_date',{id:n.id,lotId:n.lotId});
  const g=quotaFromNotice(n,l);if(g===null)continue;const full=n.status==='mandatory_use';seen.add(n.lotId);sum(required,n.id,g);sum(full?base:approx,n.id,g);lots.push({id:n.id,lotId:n.lotId,initial:l.g,required:g,full,physicalThrough:l.usableThroughDay});
 }
 for(const id of new Set([...Object.keys(oldMandatory),...Object.keys(base)]))if(!close(oldMandatory[id]||0,base[id]||0))die('mandatory_notice_mismatch',{id,notice:base[id]||0,prepared:oldMandatory[id]||0});
 // Final-week medium is already in original mandatory; adding entire mediumTargets
 // here is wrong. Promote only non-final notice target, then sum by product.
 for(const [id,g]of Object.entries(approx)){const medium=p.stockGroups.mediumTargets?.[id]||0;if(medium+EPS<g||medium>required[id]+EPS)die('medium_target_notice_mismatch',{id,medium,g});}
 for(const [id,g]of Object.entries(required)){if(!fin(eligible[id])||eligible[id]+EPS<g||!fin(wire.stock?.[id])||wire.stock[id]+EPS<g||!fin(wire.priorityUse?.[id])||wire.priorityUse[id]+EPS<g||Math.abs(p.reservation?.reserved?.[id]||0)>EPS)die('required_stock_not_exposed',{id,required:g,wireStock:wire.stock?.[id]});}
 const priority=(o)=>({...o,...Object.fromEntries(Object.entries(required).map(([id,g])=>[id,Math.max(o?.[id]||0,g)]))});
 const payload=x=>({...x,mandatoryUse:{...required},priorityUse:priority(x.priorityUse)});
 const groups={...shape.groups,mandatory:{...required},approximate:{...shape.groups?.approximate}};for(const id of Object.keys(approx))delete groups.approximate[id];
 const promoted={...ctx,prep:{...p,payload:payload(p.payload),stockGroups:{...p.stockGroups,mandatory:{...required}}},shaped:{...shape,wire:payload(shape.wire),groups},wire:{...ctx.wire,payload:payload(wire)},strictStock:{required,base,approx,lots}};
 return promoted;
}
// Check AFTER existing precheck / on every gateway retry. No hidden or soft quota.
export function verifyStrictWire(contract,payload){const r=contract?.required;if(!r||!payload)die('invalid_stock_contract');for(const id of new Set([...Object.keys(r),...Object.keys(payload.mandatoryUse||{})]))if(!close(r[id]||0,payload.mandatoryUse?.[id]||0)||r[id]>EPS&&(!(payload.stock?.[id]+EPS>=r[id])||!(payload.priorityUse?.[id]+EPS>=r[id])))die('strict_stock_wire_shortfall',{id,required:r[id]||0,actual:payload.mandatoryUse?.[id]||0});return true;}
export function strictStockTrialPolicy(payload,{overCapacity=false,forceSoft=false}={}){const required=Object.values(payload?.mandatoryUse||{}).some(g=>fin(g)&&g>EPS);return required?(overCapacity?{ok:false,reason:'mandatory_capacity_unavailable',mandatoryTrial:true,allowSoftFallback:false}:{ok:true,mandatoryTrial:true,allowSoftFallback:false,ignoredSoftRequest:forceSoft===true}):{ok:true,mandatoryTrial:false,allowSoftFallback:false};}
// Server candidate check after authoritative recipe hydration. This checks only
// mass; client still independently checks true OLD lot use in final FEFO audit.
export function verifyCandidateStockMass(contract,items){if(!Array.isArray(items))die('invalid_stock_candidate');let use={};for(const item of items){if(!Array.isArray(item.factors)||item.factors.some(f=>!fin(f)||f<=0)||!Array.isArray(item.ingredients))die('invalid_stock_candidate');const f=item.factors.reduce((a,b)=>a+b,0);for(const g of item.ingredients){if(!fin(g.adjustedG)||g.adjustedG<0)die('invalid_stock_candidate');sum(use,g.id,g.adjustedG*f);}}for(const[id,g]of Object.entries(contract.required))if((use[id]||0)+EPS<g)die('strict_stock_candidate_shortfall',{id,required:g,used:use[id]||0});return true;}
// Called only after original final-calendar/nutrient safety verification. `remaining`
// is the independent V521 finalCalendarAudit FEFO replay, not solver ledger claims.
// A final/urgent lot must be fully exhausted individually. Non-final medium
// quotas for same product are additive, and overuse of one medium lot can cover
// the group's weekly quota; ordinary/new lots never satisfy a quota.
export function verifyStrictStockAudit(contract,audit){if(!contract?.required||!Array.isArray(contract.lots)||!Array.isArray(audit?.remaining))die('missing_strict_stock_audit');let actual={},seen=new Set(),rows=new Map();for(const x of audit.remaining){if(rows.has(x.lotId))die('duplicate_final_lot',{lotId:x.lotId});rows.set(x.lotId,x);}
 for(const l of contract.lots){const row=rows.get(l.lotId);if(!row||row.isNew!==false||row.id!==l.id||!fin(row.g)||row.g<-EPS||row.g>l.initial+EPS||!Number.isInteger(row.usableThroughDay)||row.usableThroughDay>l.physicalThrough)die('strict_stock_missing_or_invalid_lot',{id:l.id,lotId:l.lotId});const used=Math.max(0,l.initial-Math.max(0,row.g));sum(actual,l.id,used);if(l.full&&row.g>EPS)die('strict_final_stock_shortfall',{id:l.id,lotId:l.lotId,required:l.initial,used,shortfall:row.g});}
 for(const[id,g]of Object.entries(contract.required)){const used=actual[id]||0;if(used+EPS<g)die('strict_medium_stock_shortfall',{id,required:g,used,shortfall:g-used});}return {ok:true,required:{...contract.required},actual};
}
