import {arrangeChronologyV529} from './risk-placement-v533.mjs';
import {createChronologyScore} from '../candidate-v528/chronology-arranger-v528.mjs';
import {rebalanceCandidate,verifyFactorChange} from '../candidate-v530/portion-rebalance-v530.mjs?v=20261229-v647';
// Downstream adapter always performs its original finalCalendarAudit and source checks.
export function arrangeV530(args,{prepared,catalog,app,hydrateRecipe}){
 const base=arrangeChronologyV529(args);
 if(base.metrics.bad===0||!Array.isArray(base.items)||base.items.length!==args.items.length)return base;
 let r;try{r=rebalanceCandidate({candidate:{items:args.items},arranged:base.items,prepared,catalog,app});if(!r.ok)return {...base,portionRebalance530:{attempted:true,reason:r.reason}};
 const next=r.originalArrangement;if(next.some(x=>!hydrateRecipe(x,{prepared,catalog})?.ok))return {...base,portionRebalance530:{attempted:true,reason:'rehydration_refused'}};
 const audit=verifyFactorChange(base.items,next,prepared,catalog,app);
 if(!audit.ok)return {...base,portionRebalance530:{attempted:true,reason:'risk_reaudit_refused'}};
 const scored=createChronologyScore({...args,items:next})(next);
 if(scored.metrics.bad!==0||scored.metrics.shortageEvents!==0||scored.calendar.some(x=>!x.ok))return {...base,portionRebalance530:{attempted:true,reason:'calendar_reaudit_refused'}};
 return {...base,...scored,items:next,packageQualified:true,knownDailyUpperQualified:!scored.metrics.unknown,requiresFinalAudit:true,portionRebalance530:{attempted:true,acceptedCandidate:true,ms:r.ms,individualWithinTarget:audit.individualWithinTarget,missingUpperCount:r.missingUpper.length}};
 }catch{return {...base,portionRebalance530:{attempted:true,reason:'rebalance_exception'}}}
}
