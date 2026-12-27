// Joint necessary bounds: physical mass cap from authoritative recipe hydrator,
// and known kcal lower-bound sum vs modeled weekly family maximum.
// Allocation is explicitly a policy choice, NOT a proof that a named item
// individually cannot be used. No stock or acquisition/expiry dates changed.
import {verifyStrictWire,EPS} from '../candidate-v555/strict-stock-contract.mjs';
import {capStrictStock,verifyCappedAudit} from './cap-strict-stock.mjs';
const fail=(code,detail={})=>{throw Object.assign(Error(code),{code,detail})};
const fin=Number.isFinite,clone=structuredClone,sum=(a,k,g)=>a[k]=(a[k]||0)+g,eq=(a,b)=>Math.abs(a-b)<=EPS;
const mealMass={b:450,l:550,d:550,s:250},patterns={3:'bld',4:'blsd',5:'bslsd'};
export function jointCapacityPlan(ctx,catalog){
 const p=ctx.wire.payload,c=ctx.strictStock,pattern=patterns[p.meals],n=p.family?.portions?.length;
 if(catalog.version!==ctx.wire.catalogVersion||p.days!==7||!pattern||!Number.isInteger(n)||n<1||!Array.isArray(c?.lots))fail('joint_proof_input');
 // Hydrator independently enforces adjustedMass*maxFactor <=1.1*mealCap.
 // sumFactor <= n*maxFactor for every positive factor; never assume ratios.
 const dayMass=n*(1.1*[...pattern].reduce((z,k)=>z+mealMass[k],0)+EPS*pattern.length);
 const maxE=p.macroBounds?.kcal?.max;
 const energyUpper=fin(maxE)&&maxE>=0?maxE+EPS:null;
 const by=new Map(catalog.products.map(x=>[x.id,x])),physical=new Map(ctx.lots.map(x=>[x.lotId,x]));
 const rows=c.lots.map(l=>{
  if(!by.has(l.id)||!fin(l.required)||l.required<0||!Number.isInteger(l.physicalThrough)||l.physicalThrough<ctx.today)fail('joint_proof_lot',{lotId:l.lotId});
  const k=by.get(l.id).nutrients?.kcal;
  // Unknown is a zero LOWER bound only, not a nutritional zero.
  const kcalPerG=fin(k)&&k>=0?k/100:0;
  return {...l,due:l.full?Math.min(6,l.physicalThrough-ctx.today):6,kcalPerG,kcalSource:fin(k)&&k>=0?'known_catalog_kcal':'unknown_lower_bound_only'};
 });
 const prefix=Array.from({length:7},(_,d)=>{const grams=rows.filter(l=>l.due<=d).reduce((a,l)=>a+l.required,0);return {day:d,requiredG:grams,upperG:dayMass*(d+1),excessG:Math.max(0,grams-dayMass*(d+1))}});
 const kcal=rows.reduce((z,l)=>z+l.kcalPerG*l.required,0);
 const energy={knownRequiredKcal:kcal,upperKcal:energyUpper,excessKcal:energyUpper===null?0:Math.max(0,kcal-energyUpper)};
 if(!prefix.some(x=>x.excessG>EPS)&&energy.excessKcal<=EPS)return null;
 // Lexicographic objective: maximize grams of earliest due class first,
 // then max grams in each later class. Within a class, lowest known kcal/g
 // first maximizes mass under the remaining energy bound; ties stable lot
 // identity. Full/medium groups are distinct at final day, full first.
 const sorted=rows.sort((a,b)=>a.due-b.due||Number(b.full)-Number(a.full)||a.kcalPerG-b.kcalPerG||a.id.localeCompare(b.id)||(physical.get(a.lotId)?.acquiredDay??physical.get(a.lotId)?.enteredDay??0)-(physical.get(b.lotId)?.acquiredDay??physical.get(b.lotId)?.enteredDay??0)||a.lotId.localeCompare(b.lotId));
 let mass=0,e=0;const allocation=[];
 for(const l of sorted){
   const roomM=Math.max(0,dayMass*(l.due+1)-mass),roomE=energyUpper===null||l.kcalPerG===0?Infinity:Math.max(0,energyUpper-e)/l.kcalPerG;
   const required=Math.min(l.required,roomM,roomE),excess=Math.max(0,l.required-required);
   allocation.push({id:l.id,lotId:l.lotId,due:l.due,full:l.full,originalRequired:l.required,required,excess,kcalPerG:l.kcalPerG,kcalSource:l.kcalSource,roomMassG:roomM,roomEnergyKcal:energyUpper===null?null:Math.max(0,energyUpper-e)});
   mass+=required;e+=required*l.kcalPerG;
 }
 return {kind:'joint_necessary_capacity',version:catalog.version,policy:'lexicographic_earliest_due_full_first_max_grams_then_lowest_kcal_stable_id',qualification:'joint overload proven; item allocation is policy, not individual impossibility',dayMass,energy,prefix,allocation};
}
export function capJointStock(ctx,catalog){
 const trace=jointCapacityPlan(ctx,catalog);if(!trace)return ctx;
 const c=ctx.strictStock,p=ctx.wire.payload,by=new Map(trace.allocation.map(x=>[x.lotId,x])),prior=new Map((c.excess||[]).map(x=>[x.lotId,x])),expiry=clone(p.expiry||{}),required={},base={},approx={},lots=[],excess=[];
 for(const l of c.lots){
   const a=by.get(l.lotId),old=prior.get(l.lotId),drop=a.excess>EPS?a.excess:0,g=drop?a.required:l.required;
   if(drop&&l.full&&l.physicalThrough-ctx.today<6){
     const day=l.physicalThrough-ctx.today,expected=c.lots.filter(z=>z.id===l.id&&z.full&&z.physicalThrough-ctx.today===day).reduce((z,x)=>z+x.required,0);
     if(!Array.isArray(expiry[l.id])||!eq(p.expiry?.[l.id]?.[day]||0,expected))fail('joint_unmapped_expiry_bucket',{id:l.id,day,expected});
     expiry[l.id][day]-=drop;if(expiry[l.id][day]<-EPS)fail('joint_expiry_underflow');if(expiry[l.id][day]<EPS)expiry[l.id][day]=0;
   }
   if(g>EPS){sum(required,l.id,g);sum(l.full?base:approx,l.id,g)}
   const originalRequired=old?.originalRequired??l.required,allowance=originalRequired-g;
   if(allowance>EPS)excess.push({id:l.id,lotId:l.lotId,grams:allowance,originalRequired,required:g,physicalThrough:l.physicalThrough,full:l.full,proof:old?.proof??null,jointAllocation:drop?{...a,kind:trace.kind,policy:trace.policy}:null});
   lots.push({...l,originalRequired,required:g,allowedExcess:allowance>EPS?allowance:0});
 }
 for(const id of Object.keys(expiry))if(expiry[id].every(x=>x<=EPS))delete expiry[id];
 if(!excess.some(x=>x.jointAllocation))return ctx;
 // Priority may still encourage optional excess consumption. Hard quota alone
 // is capped; full stock remains available for purchase arithmetic and FEFO.
 const change=x=>({...x,mandatoryUse:{...required},expiry:clone(expiry)});
 const out={...ctx,prep:{...ctx.prep,payload:change(ctx.prep.payload),stockGroups:{...ctx.prep.stockGroups,mandatory:{...required}}},shaped:{...ctx.shaped,wire:change(ctx.shaped.wire),groups:{...ctx.shaped.groups,mandatory:{...required}}},wire:{...ctx.wire,payload:change(p)},strictStock:{required,base,approx,lots,excess,original:c.original??c,jointTrace:trace},stockExcess:excess,jointStockSource:{contract:c,wirePayload:clone(p)}};
 verifyStrictWire(out.strictStock,out.wire.payload);return out;
}
export function capCombinedStock(ctx,catalog,computeProof){return capJointStock(capStrictStock(ctx,catalog,computeProof),catalog)}
export function verifyCombinedStock(ctx,catalog,computeProof){
 let baseline=ctx;
 if(ctx.jointStockSource){const q=ctx.jointStockSource;baseline={...baseline,strictStock:q.contract,wire:{...baseline.wire,payload:q.wirePayload}};}
 if(ctx.stockCapSource){const q=ctx.stockCapSource;baseline={...baseline,strictStock:q.contract,wire:{...baseline.wire,payload:q.wirePayload}};}
 const replay=capCombinedStock(baseline,catalog,computeProof);
 for(const key of ['stock','expiry','priorityUse','mandatoryUse'])if(JSON.stringify(replay.wire.payload[key])!==JSON.stringify(ctx.wire.payload[key]))fail('combined_wire_changed',{key});
 if(JSON.stringify(replay.strictStock)!==JSON.stringify(ctx.strictStock))fail('combined_contract_changed');
 return verifyStrictWire(ctx.strictStock,ctx.wire.payload);
}
export {verifyCappedAudit};

