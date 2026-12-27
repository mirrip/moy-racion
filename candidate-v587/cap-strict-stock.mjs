// Proof-bounded excess contract. No modification of physical stock or dates.
import {verifyStrictWire as originalWire,verifyStrictStockAudit as originalAudit,EPS} from '../candidate-v555/strict-stock-contract.mjs';
const fail=(code,detail={})=>{throw Object.assign(Error(code),{code,detail})};
const fin=Number.isFinite,close=(a,b)=>fin(a)&&fin(b)&&Math.abs(a-b)<=EPS;
const sum=(o,k,g)=>{o[k]=(o[k]||0)+g};
const order=(a,b,physical)=>a.physicalThrough-b.physicalThrough||(physical.get(a.lotId)?.acquiredDay??physical.get(a.lotId)?.enteredDay??0)-(physical.get(b.lotId)?.acquiredDay??physical.get(b.lotId)?.enteredDay??0)||a.lotId.localeCompare(b.lotId);
const deep=x=>JSON.stringify(x);
// computeProof is trusted local complete-catalog upper-bound function, never a
// server/user claim. Caller pins exact catalog/version/filter/norm snapshot.
// This function deliberately does not accept a standalone serialized cap.
export function capStrictStock(ctx,catalog,computeProof){
 const contract=ctx.strictStock,p=ctx.wire.payload;
 originalWire(contract,p);
 if(typeof computeProof!=='function'||catalog.version!==ctx.wire.catalogVersion)fail('proof_snapshot_mismatch');
 const proofSet=computeProof({ctx,catalog});
 if(proofSet?.catalogVersion!==catalog.version||!proofSet.products||typeof proofSet.products!=='object')fail('invalid_upper_proof');
 const proofList=Object.entries(proofSet.products).map(([id,x])=>({...x,id}));
 const proofs=new Map();
 for(const x of proofList){if(!x||typeof x.id!=='string'||proofs.has(x.id)||!fin(x.weeklyUpper)||x.weeklyUpper<0||!Array.isArray(x.deadlineUpper)||x.deadlineUpper.length!==7||x.deadlineUpper.some((g,i)=>!fin(g)||g<0||(i&&g+EPS<x.deadlineUpper[i-1]))||!Array.isArray(x.proofs)||!x.proofs.length)fail('invalid_upper_proof',{id:x?.id});proofs.set(x.id,x);}
 const required={},base={},approx={},lots=[],excess=[],expiry=structuredClone(p.expiry||{}),physical=new Map(ctx.lots.map(l=>[l.lotId,l]));
 for(const id of Object.keys(contract.required)){
  const group=contract.lots.filter(l=>l.id===id).sort((a,b)=>order(a,b,physical)),proof=proofs.get(id);let allocated=0;
  // Check legacy expiry identity before adjusting an existing bucket. It is
  // incremental, not cumulative. Preserve every nonaffected bucket.
  const expPhysical=Array(6).fill(0);
  for(const l of group.filter(x=>x.full&&x.physicalThrough-ctx.today>=0&&x.physicalThrough-ctx.today<6))expPhysical[l.physicalThrough-ctx.today]+=l.initial;
  for(const l of group){
   const offset=l.physicalThrough-ctx.today;if(offset<0)fail('expired_required_lot',{id,lotId:l.lotId});
   // Only proof for this product and true deadline can remove grams. Full
   // remaining physical qty retains original dates; nonfinal medium only
   // has seven-day quota (not a fictitious expiry).
   let bound=proof?Math.min(proof.weeklyUpper,proof.deadlineUpper[Math.min(6,offset)]):Infinity;
   const g=Math.min(l.required,Math.max(0,bound-allocated)),drop=l.required-g;
   if(drop>EPS){
    if(!proof)fail('missing_upper_proof',{id});
    if(l.full&&offset<6){
     const old=expiry[id];if(!Array.isArray(old)||!close(p.expiry?.[id]?.[offset]||0,expPhysical[offset]))fail('unmapped_expiry_bucket',{id,offset});
     old[offset]-=drop;if(old[offset]<-EPS)fail('expiry_cap_underflow',{id,offset});if(old[offset]<EPS)old[offset]=0;
    }
    excess.push({id,lotId:l.lotId,grams:drop,originalRequired:l.required,required:g,physicalThrough:l.physicalThrough,full:l.full,proof:structuredClone(proof)});
   }
   allocated+=g;if(g>EPS){sum(required,id,g);sum(l.full?base:approx,id,g)}
   lots.push({...l,originalRequired:l.required,required:g,allowedExcess:drop>EPS?drop:0});
  }
 }
 for(const id of Object.keys(expiry))if(expiry[id].every(g=>g<=EPS))delete expiry[id];
 if(!excess.length)return ctx;
 const priorityUse={...p.priorityUse};for(const id of new Set(excess.map(x=>x.id)))priorityUse[id]=Math.max(required[id]||0,Math.min(priorityUse[id]||0,proofs.get(id).weeklyUpper));
 const payload=x=>({...x,mandatoryUse:{...required},priorityUse:{...priorityUse},expiry:structuredClone(expiry)});
 const capped={...ctx,prep:{...ctx.prep,payload:payload(ctx.prep.payload),stockGroups:{...ctx.prep.stockGroups,mandatory:{...required}}},shaped:{...ctx.shaped,wire:payload(ctx.shaped.wire),groups:{...ctx.shaped.groups,mandatory:{...required}}},wire:{...ctx.wire,payload:payload(p)},strictStock:{required,base,approx,lots,excess,original:contract},stockExcess:excess,stockCapSource:{contract,wirePayload:structuredClone(p)}};
 originalWire(capped.strictStock,capped.wire.payload);
 if(!closeStock(p.stock,capped.wire.payload.stock)||deep(ctx.lots)!==deep(capped.lots))fail('physical_stock_mutated');
 return capped;
}
function closeStock(a,b){return new Set([...Object.keys(a||{}),...Object.keys(b||{})]).size===Object.keys(a||{}).length&&Object.keys(a||{}).every(k=>close(a[k],b[k]))}
// Exact physical replay output only. Known expiry is never removed: caller must
// continue to expose actual grams in fridge and not mark them consumed/safe.
export function verifyCappedAudit(contract,audit){
 if(!contract?.excess?.length)return originalAudit(contract,audit);
 if(!Array.isArray(audit?.remaining)||!Array.isArray(audit?.warnings))fail('missing_strict_stock_audit');
 const by=new Map();for(const r of audit.remaining){if(by.has(r.lotId))fail('duplicate_final_lot');by.set(r.lotId,r)}
 const actual={},allowedExpiry={},expected=new Map(contract.excess.map(x=>[x.lotId,x]));
 for(const l of contract.lots){const r=by.get(l.lotId);if(!r||r.id!==l.id||r.isNew!==false||!fin(r.g)||r.g<-EPS||r.g>l.initial+EPS||!Number.isInteger(r.usableThroughDay)||r.usableThroughDay>l.physicalThrough)fail('strict_stock_missing_or_invalid_lot',{lotId:l.lotId});
  const used=l.initial-Math.max(0,r.g);sum(actual,l.id,used);
  const x=expected.get(l.lotId);if(x){if(!close(x.grams,l.allowedExcess)||!close(x.originalRequired-l.required,x.grams)||used+EPS<l.required)fail('capped_lot_shortfall',{lotId:l.lotId,required:l.required,used});}
  else if(l.full&&r.g>EPS)fail('strict_final_stock_shortfall',{lotId:l.lotId,grams:r.g});
 }
 for(const[id,g]of Object.entries(contract.required))if((actual[id]||0)+EPS<g)fail('strict_medium_stock_shortfall',{id,required:g,used:actual[id]||0});
 const seen=new Set();for(const w of audit.warnings.filter(w=>w.reason==='old_stock_expires_unused')){
  const x=expected.get(w.lotId),r=by.get(w.lotId);if(!x||!x.full||seen.has(w.lotId)||w.id!==x.id||!r||!close(w.grams,r.g)||w.grams>x.grams+EPS)fail('unproven_old_expiry',{lotId:w.lotId,grams:w.grams});
  seen.add(w.lotId);allowedExpiry[w.lotId]=w.grams;
 }
 return {ok:true,required:{...contract.required},actual,allowedExpiry,expiryGrams:Object.values(allowedExpiry).reduce((a,b)=>a+b,0),reportedExcess:contract.excess};
}

export function verifyCappedWire(ctx,catalog,computeProof){
 if(!ctx.stockCapSource)return originalWire(ctx.strictStock,ctx.wire.payload);
 const original=ctx.stockCapSource,baseline={...ctx,strictStock:original.contract,wire:{...ctx.wire,payload:original.wirePayload}};
 const replay=capStrictStock(baseline,catalog,computeProof);
 for(const k of ['stock','expiry','priorityUse','mandatoryUse'])if(deep(replay.wire.payload[k])!==deep(ctx.wire.payload[k]))fail('capped_wire_changed',{key:k});
 if(deep(replay.strictStock)!==deep(ctx.strictStock))fail('capped_contract_changed');
 return originalWire(ctx.strictStock,ctx.wire.payload);
}

