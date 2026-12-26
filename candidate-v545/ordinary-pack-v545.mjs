// Trial-only refinement after recipe/calendar search: actual advertised sizes only.
// Never change the selected recipe, grams, purchase type, storage horizon or user size.
const E=1e-5,fin=Number.isFinite;
export function minimizeOrdinaryPacks({arr,ledger,b,lots,app,catalog,startDay,allPurchaseCalendars}){
 const calendar=arr.calendar.slice(),next=ledger.slice(),changes=[],pm=new Map(catalog.products.map(p=>[p.id,p]));
 for(let i=0;i<ledger.length;i++){
  const e=ledger[i],j=calendar.findIndex(x=>x.id===e.id),base=calendar[j],h=app.horizonQA[e.id],explicit=b.packageSizes?.[e.id],p=pm.get(e.id),sizes=b.packageAlternatives?.[e.id];
  if(e.shortStorage||e.packMix||!base?.ok||!fin(base.reconciledPurchase)||base.reconciledPurchase<=E||!Number.isInteger(h)||h<14||h>90||fin(explicit)&&explicit>0||!p||!Array.isArray(sizes)||sizes.length<2||p.unit==='pcs'||app.isFrozenProduct(e.id))continue;
  let best=base,be=e;for(const size of [...new Set(sizes)]){
   if(!fin(size)||size<=0||Math.abs(size-e.packSize)<=E)continue;
   const candidate={...e,packSize:size,purchase:Math.ceil((Math.max(0,e.plannedUse-e.initial)-1e-7)/size)*size};
   let v;try{[v]=allPurchaseCalendars({items:arr.items,days:b.days,ledger:[candidate],lots,startDay,catalog,app});}catch{continue;}
   if(!v?.ok||!fin(v.reconciledPurchase)||!fin(v.expiredUnused)||!fin(v.forecast)||v.expiredUnused>base.expiredUnused+E||v.forecast>base.forecast+E||v.reconciledPurchase>=best.reconciledPurchase-E)continue;
   if(v.days.some(d=>Math.abs(d.grams/size-Math.round(d.grams/size))>E))continue;
   best=v;be=candidate;
  }
  if(best!==base){calendar[j]=best;next[i]=be;changes.push({id:e.id,from:e.packSize,to:be.packSize,fromPurchase:base.reconciledPurchase,toPurchase:best.reconciledPurchase});}
 }
 return {ledger:next,calendar,changes};
}
