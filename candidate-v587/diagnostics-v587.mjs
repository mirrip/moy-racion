const codes=new Set(['exact_week_not_found','weekly_candidate_unqualified','calendar_source_unverified','weekly_hydration_failure','stale_weekly_candidate','stale_response','catalog_changed','no_key','key_not_found','expired','device_mismatch','blocked','forbidden','packs_disabled','weekly_feature_unavailable','net','server_error','calculator_error','weekly_transport_unavailable','rate_limited','bad_request','recovery_invalid','recovery_used','recovery_expired','recovery_exhausted','invalid_meals','target_outside_server_range','too_many_exclusions','legacy_price','invalid_price','invalid_difficulty','invalid_time','family_size_limit','settings_invalid','mandatory_capacity_unavailable','mandatory_deadline_capacity_unavailable','individual_bounds','unknown']);
const reasons=new Set(['candidate_contract','qualification_missing','individual_bounds','individual_macro_bounds','individual_meal_portion_empty','calendar','macro_bounds','final_calendar_failure','pack_size_mismatch','purchase_balance_mismatch','short_mix_calendar_infeasible','short_mix_search_limit','strict_final_stock_shortfall','strict_medium_stock_shortfall','authoritative_safety_failure','budget_or_family_macro_interval','budget_proof_invalid','legacy_plan_safety','diversity_failure','mandatory_capacity_unavailable','mandatory_deadline_capacity_unavailable','repeated_calendar_candidate','bounded_physical_search','weekly_probe_8','weekly_probe_13','weekly_probe_16','qa_rpc_exception','new_package_expires','purchase_or_stock_shortfall','ledger',"independent_seed_infeasible","independent_work_limit_no_witness","independent_resource_limit_no_witness","independent_bounded_search_no_witness","independent_nonmeal_portion","independent_stock_compact_separate_fair","independent_contract_or_model_error","proportional_candidate_unqualified","known_slot_capacity_infeasible","repeated_exact_result","strict_stock_candidate_shortfall","factor_repair_no_witness","factor_repair_contract_error","factor_repair_unqualified",'plan_after_expiry','unknown']);
const safe=(x,set)=>typeof x==='string'&&set.has(x)?x:'unknown';
const fields=new Set(['version','requestId','start','inventoryRevision','profileRevision','catalogVersion','payload','stock','stockAge','priorityUse','mandatoryUse','expiry','packageSizes','packageAlternatives','storePrices','days','meals','filters','family','riskCaps','weeklyBudget','macroBounds','legacySafety','previousPlan','productPreference','microHints','macroSteering','recovery','plan_horizon']);
const status=x=>Number.isInteger(x)&&x>=100&&x<=599?x:0;
const transport=x=>x==='direct'||x==='relay'?x:null;
// API details are untrusted; keep only known names, never free-form messages, values or IDs.
export function diagnosticErrorDetail(e={}){
 const candidates=[e?.data?.detail,e?.detail,e?.data,e];
 let reason='unknown',field='unknown';
 for(const x of candidates){const q=typeof x==='string'?x:x?.reason;if(reason==='unknown'&&safe(q,reasons)!=='unknown')reason=q;if(field==='unknown'&&safe(x?.field,fields)!=='unknown')field=x.field;}
 return {reason,...(field!=='unknown'?{field}:{})};
}
const release=x=>typeof x==='string'&&/^V[0-9]{1,6}$/.test(x)?x:'unknown';
const catalog=x=>typeof x==='string'&&/^[a-f0-9]{64}-composition-v[0-9]+-[a-z0-9-]{1,100}$/.test(x)?x:'unknown';
function category(code,reason){
 if(['no_key','key_not_found','expired','device_mismatch','blocked','forbidden'].includes(code))return 'access';
 // The gateway can wrap an actual infrastructure/model failure in exact_week_not_found.
 if(code==='exact_week_not_found'&&reason==='qa_rpc_exception')return 'service_unavailable';
 if(code==='exact_week_not_found'&&['independent_contract_or_model_error','factor_repair_contract_error'].includes(reason))return 'contract';
 if(['exact_week_not_found','recovery_exhausted','recovery_used','recovery_expired'].includes(code))return 'server_no_plan';
 if(['weekly_candidate_unqualified','calendar_source_unverified','weekly_hydration_failure'].includes(code))return 'client_qualification';
 if(['stale_weekly_candidate','stale_response','catalog_changed'].includes(code))return 'stale';
 if(['packs_disabled','weekly_feature_unavailable','weekly_transport_unavailable','server_error','calculator_error','rate_limited'].includes(code))return 'service_unavailable';
 if(code==='net')return 'network';
 if(['bad_request','recovery_invalid'].includes(code))return 'contract';
 if(['invalid_meals','target_outside_server_range','too_many_exclusions','legacy_price','invalid_price','invalid_difficulty','invalid_time','family_size_limit','settings_invalid','individual_bounds'].includes(code))return 'settings';
 if(['mandatory_capacity_unavailable','mandatory_deadline_capacity_unavailable'].includes(code))return 'stock';
 return 'other';
}
const texts={
 access:'Нет доступа к сбору. Проверьте ключ; настройки питания менять не нужно.',
 server_no_plan:'Не удалось подобрать подходящую неделю. Настройки и холодильник сохранены.',
 client_qualification:'Неделя не прошла проверку. Рацион и остатки не изменены.',
 stale:'Данные изменились во время сбора. Запустите сбор повторно.',
 service_unavailable:'Сбор временно недоступен. Настройки и холодильник сохранены.',
 network:'Не удалось дождаться ответа сервера. Настройки и холодильник сохранены.',
 contract:'Не удалось передать данные для подбора. Настройки и холодильник сохранены.',
 settings:'Эта настройка подбора пока не поддерживается.',
 stock:'Обязательный остаток не удалось безопасно использовать. Ничего не списано.',
 other:'Не удалось завершить сбор. Настройки и холодильник сохранены.'
};
// Optional support-only aggregates; all inputs are untrusted and no identifiers are emitted.
const supportReasons=new Set(['weekly_probe_8','weekly_probe_13','weekly_probe_16','mandatory_capacity_unavailable','mandatory_deadline_capacity_unavailable']);
const searchReasons=new Set(['weekly_probe_8','weekly_probe_13','weekly_probe_16','mandatory_capacity_unavailable','mandatory_deadline_capacity_unavailable','known_slot_capacity_infeasible','repeated_candidate_cut','qa_rpc_exception']);
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const within=(n,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=max;
const intWithin=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
const keysOnly=(x,allowed)=>plain(x)&&Object.keys(x).every(k=>allowed.includes(k));
function reasonCounts(rows){
 if(!Array.isArray(rows)||rows.length<1||rows.length>12||rows.some(r=>!searchReasons.has(r)))return null;
 return [...searchReasons].map(reason=>({reason,count:rows.filter(r=>r===reason).length})).filter(x=>x.count>0);
}
function rawSupport(detail,reason){
 if(!plain(detail)||detail.reason!==reason)return {};
 const out={};
 const trials=detail.searchTrials;
 if(Array.isArray(trials)&&trials.length>=1&&trials.length<=5&&trials.every(t=>plain(t)&&Object.keys(t).sort().join(',')==='ms,reason,searchSeed,smallPool,status,wide'&&typeof t.wide==='boolean'&&typeof t.smallPool==='boolean'&&intWithin(t.searchSeed,0,1000000)&&within(t.ms,180000)&&t.status===200&&searchReasons.has(t.reason))){
  const counts=reasonCounts(trials.map(t=>t.reason));if(counts)out.searchReasonCounts=counts;
 }
 const issues=detail.knownIssues;
 if(['mandatory_capacity_unavailable','mandatory_deadline_capacity_unavailable'].includes(reason)&&Array.isArray(issues)&&issues.length>=1&&issues.length<=20&&issues.every(i=>plain(i)&&Object.keys(i).sort().join(',')==='g,id,upper'&&typeof i.id==='string'&&/^[a-z0-9_]{1,120}$/.test(i.id)&&within(i.g,1000000)&&within(i.upper,1000000)&&i.g-i.upper>1e-5)&&new Set(issues.map(i=>i.id)).size===issues.length){
  const round=n=>Math.round(n*1000)/1000;
  out.capacity={reportedIssueCount:issues.length,reportedRequiredG:round(issues.reduce((n,i)=>n+i.g,0)),reportedUpperG:round(issues.reduce((n,i)=>n+i.upper,0)),reportedExcessG:round(issues.reduce((n,i)=>n+i.g-i.upper,0))};
 }
 return out;
}
function sanitizeSupport(input){
 if(!plain(input))return null;
 const out={};
 for(const [k,lo,hi] of [['meals',3,5],['familyCount',1,12],['stockCount',0,500]])if(intWithin(input[k],lo,hi))out[k]=input[k];
 for(const k of ['requestedBudget','initialBudget','attemptedBudget'])if(within(input[k],500000))out[k]=Math.round(input[k]*100)/100;
 for(const k of ['fallbackAvailable','budgetRecoveryAttempted','lowBudgetProbeEligible'])if(typeof input[k]==='boolean')out[k]=input[k];
 const counts=input.searchReasonCounts;
 if(Array.isArray(counts)&&counts.length>=1&&counts.length<=5&&counts.every(x=>keysOnly(x,['reason','count'])&&searchReasons.has(x.reason)&&intWithin(x.count,1,5))&&counts.reduce((n,r)=>n+r.count,0)<=5&&new Set(counts.map(x=>x.reason)).size===counts.length)out.searchReasonCounts=counts.map(x=>Object.freeze({reason:x.reason,count:x.count}));
 const c=input.capacity;
 if(keysOnly(c,['reportedIssueCount','reportedRequiredG','reportedUpperG','reportedExcessG'])&&intWithin(c.reportedIssueCount,1,20)&&['reportedRequiredG','reportedUpperG','reportedExcessG'].every(k=>within(c[k],20000000))&&c.reportedRequiredG>=c.reportedUpperG&&c.reportedExcessG>0&&Math.abs(c.reportedRequiredG-c.reportedUpperG-c.reportedExcessG)<=0.002)out.capacity=Object.freeze({reportedIssueCount:c.reportedIssueCount,reportedRequiredG:Math.round(c.reportedRequiredG*1000)/1000,reportedUpperG:Math.round(c.reportedUpperG*1000)/1000,reportedExcessG:Math.round(c.reportedExcessG*1000)/1000});
 return Object.keys(out).length?Object.freeze(out):null;
}
export function diagnoseWeeklyFailure(input={}){
 const code=safe(input.code,codes),detail=diagnosticErrorDetail({detail:input.detail}),reason=detail.reason,kind=category(code,reason),attempts=Array.isArray(input.attempts)?input.attempts.slice(0,4).map(a=>Object.freeze({stage:['server','client','qualified'].includes(a?.stage)?a.stage:'unknown',code:safe(a?.code,codes),...diagnosticErrorDetail(a)})):[];
 const combinedSupport={...sanitizeSupport(input.support),...rawSupport(input.rawErrorDetail,reason)};
 if(!['mandatory_capacity_unavailable','mandatory_deadline_capacity_unavailable'].includes(reason))delete combinedSupport.capacity;
 const support=supportReasons.has(reason)?sanitizeSupport(combinedSupport):null;
 const receipt=Object.freeze({schema:'racion-diagnostic-v1',app:release(input.appRelease),catalog:catalog(input.catalogVersion),category:kind,code,...detail,attempts:Object.freeze(attempts),http:status(input.httpStatus),...(transport(input.transport)?{transport:transport(input.transport)}:{}),...(support?{support}:{})});
 let statusText=texts[kind];
 if(code==='catalog_changed')statusText='Каталог обновился. Обновите страницу перед повторным сбором. Настройки сохранены.';
 else if(code==='rate_limited')statusText='Слишком много запросов. Попробуйте позже. Настройки и холодильник сохранены.';
 else if(kind==='service_unavailable')statusText='Сбор временно недоступен. Попробуйте позже. Настройки и холодильник сохранены.';
 else if(kind==='server_no_plan'&&['independent_work_limit_no_witness','independent_resource_limit_no_witness','independent_bounded_search_no_witness','bounded_physical_search','factor_repair_no_witness'].includes(reason))statusText='Пока не удалось найти подходящую неделю. Настройки и холодильник сохранены. Можно повторить сбор.';
 else if(kind==='client_qualification'&&reason==='short_mix_search_limit')statusText='Пока не удалось завершить распределение блюд по срокам хранения. Рацион и остатки не изменены. Можно повторить сбор.';
 else if(kind==='client_qualification'&&reason==='short_mix_calendar_infeasible')statusText='Подобранные блюда не удалось распределить по срокам хранения. Рацион и остатки не изменены.';
 else if((kind==='client_qualification'&&['strict_final_stock_shortfall','strict_medium_stock_shortfall'].includes(reason))||(kind==='server_no_plan'&&['mandatory_capacity_unavailable','mandatory_deadline_capacity_unavailable','strict_stock_candidate_shortfall'].includes(reason)))statusText='Не удалось собрать неделю с учётом нужных остатков. Настройки и холодильник сохранены.';
 return Object.freeze({category:kind,statusText,receipt});
}
export function serializeDiagnostic(receipt){return JSON.stringify(diagnoseWeeklyFailure({appRelease:receipt?.app,catalogVersion:receipt?.catalog,code:receipt?.code,detail:{reason:receipt?.reason,field:receipt?.field},attempts:receipt?.attempts,httpStatus:receipt?.http,transport:receipt?.transport,support:receipt?.support}).receipt,null,2);}
