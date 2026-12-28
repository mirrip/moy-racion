import {arrangeV530 as prior} from '../candidate-v533/arrange-v533.mjs?v=20261229-v647';
import {createChronologyScore} from '../candidate-v528/chronology-arranger-v528.mjs';
import {deadlinePlacement} from './deadline-placer.mjs';
export function arrangeV530(args,opts){
 const base=prior(args,opts);if(base.packageQualified||!Array.isArray(base.calendar)||!Array.isArray(base.items)||base.items.length!==args.items.length)return base;
 try{const x=deadlinePlacement(args,base,createChronologyScore(args),{maxStates:500000,maxMs:2500,maxLeaves:300});if(!x.best)return {...base,deadlinePlacement542:{status:x.status,states:x.states??0,target:x.target??[]}};
  // Re-run the exact recipe verifier and both independent known safety audits.
  const next=x.best.items,p=opts.prepared.wire.payload,pm=new Map(opts.catalog.products.map(g=>[g.id,g]));if(next.some(y=>!opts.hydrateRecipe(y,{prepared:opts.prepared,catalog:opts.catalog})?.ok)||!opts.app.sourceEnvelopeAuditQA(next,p,pm).qualified||!opts.app.legacySafetyAuditQA({items:next},p.legacySafety,opts.catalog,p.days))return {...base,deadlinePlacement542:{status:'final_safety_refused'}};
  return {...base,...x.best,placementProofs:base.placementProofs??[],deadlinePlacement542:{status:x.status,states:x.states,target:x.target,leaves:x.leaves,ms:x.ms}};
 }catch{return {...base,deadlinePlacement542:{status:'exception'}}}
}
