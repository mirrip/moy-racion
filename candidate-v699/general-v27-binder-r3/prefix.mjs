const ensure=(x,e)=>{if(!x)throw Error(e)};
export function prepareExpiryPrefixRequirements(prepared,verifyCombinedStock){
 ensure(typeof verifyCombinedStock==='function'&&verifyCombinedStock()===true,'deadline_combined_replay_required');
 const days=prepared?.wire?.payload?.days,start=prepared?.today,lots=prepared?.strictStock?.lots;
 ensure(days===7&&Number.isInteger(start)&&Array.isArray(lots),'deadline_source_contract');
 const E=1e-5,contract=prepared.strictStock,physical=prepared.lots,near=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=E;
 ensure(Array.isArray(physical)&&physical.every(l=>typeof l.lotId==='string'&&l.lotId)&&new Set(physical.map(l=>l.lotId)).size===physical.length&&new Set(lots.map(l=>l.lotId)).size===lots.length,'deadline_physical_identity');
 const by=new Map(physical.map(l=>[l.lotId,l])),need=new Map,base=new Map,approx=new Map;
 for(const l of lots){const p=by.get(l.lotId);ensure(typeof l.id==='string'&&l.id&&typeof l.lotId==='string'&&l.lotId&&typeof l.full==='boolean'&&Number.isFinite(l.required)&&l.required>=0&&Number.isFinite(l.initial)&&l.initial>E&&l.required<=l.initial+E&&Number.isInteger(l.physicalThrough)&&l.physicalThrough>=start&&p?.id===l.id&&p.verified===true&&near(p.g,l.initial)&&p.usableThroughDay===l.physicalThrough,'deadline_lot_contract');
  if(l.full&&!near(l.required,l.initial)){const cap=prepared.stockCapSource??prepared.jointStockSource,orig=cap?.contract?.lots?.find(x=>x.lotId===l.lotId);ensure(Number.isFinite(l.allowedExcess)&&l.allowedExcess>=0&&near(l.required+l.allowedExcess,l.initial)&&near(l.originalRequired,l.initial)&&orig?.full===true&&orig.id===l.id&&near(orig.required,l.initial)&&near(orig.initial,l.initial)&&orig.physicalThrough===l.physicalThrough,'deadline_full_lot_correlation');}
  if(l.required>E){need.set(l.id,(need.get(l.id)||0)+l.required);const m=l.full?base:approx;m.set(l.id,(m.get(l.id)||0)+l.required)}
 }
 for(const [m,target]of [[need,contract.required],[base,contract.base],[approx,contract.approx],[need,prepared.wire.payload.mandatoryUse]]){ensure(target&&typeof target==='object'&&!Array.isArray(target),'deadline_required_map');for(const id of new Set([...m.keys(),...Object.keys(target)]))ensure(near(m.get(id)||0,target[id]??0),'deadline_required_correlation')}
 const required=lots.filter(l=>l.full===true&&l.required>E&&l.physicalThrough<start+days);
 const out=[];for(const id of new Set(required.map(l=>l.id))){
  const p=required.filter(l=>l.id===id);
  for(const d of [...new Set(p.map(l=>l.physicalThrough-start))].sort((a,b)=>a-b)){const due=p.filter(l=>l.physicalThrough<=start+d);out.push({id,through:d,grams:due.reduce((s,l)=>s+l.required,0),lotCount:due.length})}
 }
 return out; // internal local source input only; never export IDs/amounts through diagnostics.
}
