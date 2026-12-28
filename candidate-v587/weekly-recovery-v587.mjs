// Retry only real candidate qualification failures, not auth, stale state, or corruption.
// Wire invariants: payload, catalog, date, and revisions are identical; only receipt/requestId change.
import {diagnosticErrorDetail} from './diagnostics-v587.mjs?v=20261229-v636';
const RETRY_REASONS=new Set(['final_calendar_failure','strict_final_stock_shortfall','strict_medium_stock_shortfall','short_mix_calendar_infeasible','new_leftover','new_package_expires','purchase_or_stock_shortfall','purchase_mass_mismatch','purchase_balance_mismatch','pack_size_mismatch','authoritative_safety_failure','budget_or_family_macro_interval','individual_macro_bounds','diversity_failure','legacy_plan_safety','calendar','ledger']);
const RETRY_CODES=new Set(['weekly_candidate_unqualified','calendar_source_unverified']);
export function shouldRecover(e){return RETRY_CODES.has(e?.code)&&RETRY_REASONS.has(e.data?.detail?.reason||e.detail?.reason);}
function token(reply,attempt){
 const r=reply?.week?.recovery;
 return r?.attempt===attempt&&r.maxAttempts===3&&typeof r.receipt==='string'&&r.receipt.length>=100&&r.receipt.length<=20000&&/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(r.receipt)?r.receipt:null;
}
// Only a directly proven locally validated subset of the latest signed set.
// A capability flag from that response permits the optional hint. Old servers
// get the original recovery wire; no new fields when unsupported.
export function recoveryConflictHint(reply,error){
 if(reply?.week?.recovery?.conflictHints!==true)return null;
 const keys=error?.data?.detail?.provenRecipeKeys,items=reply?.week?.items;
 if(!Array.isArray(keys)||keys.length<2||keys.length>10||new Set(keys).size!==keys.length||!Array.isArray(items))return null;
 const actual=new Set(items.filter(x=>typeof x?.id==='string'&&/^[blds]$/.test(x.meal)).map(x=>x.id+':'+x.meal));
 if(!keys.every(k=>typeof k==='string'&&/^[A-Za-z0-9_-]{1,200}:[blds]$/.test(k)&&actual.has(k)))return null;
 return {kind:'joint_calendar_conflict',recipeKeys:[...keys]};
}
export async function collectQualifiedWeek({ctx,call,receive,checkCurrent,verify,onRetry=()=>{},newId=()=>crypto.randomUUID(),clock=()=>Date.now(),totalTimeoutMs=180000}){
 if(!ctx?.wire||typeof call!=='function'||typeof receive!=='function'||typeof checkCurrent!=='function'||typeof verify!=='function')throw Error('weekly_recovery_contract');
 const begin=clock(),original=ctx.wire,attempts=[];
 let current=ctx;
 for(let attempt=0;attempt<3;attempt++){
   checkCurrent();verify(current);
   const remaining=totalTimeoutMs-(clock()-begin);
   if(remaining<=0){const e=Object.assign(Error('Время сбора истекло.'),{code:'net',attempts:attempts.slice()});throw e;}
   let reply;try{reply=await call(current.wire,Math.max(1,remaining));}catch(e){e.weeklyAttempts=[...attempts,{attempt,stage:'server',code:e.code||'unknown',...diagnosticErrorDetail(e)}];throw e;}
   checkCurrent();
   try{
    const draft=receive(reply,current);
    attempts.push({attempt,stage:'qualified'});
    return {ctx:current,reply,draft,attempts};
   }catch(e){
    attempts.push({attempt,stage:'client',code:e.code||'unknown',...diagnosticErrorDetail(e)});
    const receipt=token(reply,attempt);
    if(!shouldRecover(e)||!receipt||attempt>=2||totalTimeoutMs-(clock()-begin)<=0){e.weeklyAttempts=attempts.slice();throw e;}
    checkCurrent();
    // Never transmit client-supplied ingredient exclusions or altered profile/stock.
    const hint=recoveryConflictHint(reply,e);
    current={...ctx,wire:{...original,requestId:newId(),recovery:{receipt,reason:'calendar_rejected',...(hint?{hint}:{})}}};
    onRetry(attempt+1);
   }
 }
 throw Error('unreachable');
}
