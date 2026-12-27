const codes=new Set(['exact_week_not_found','weekly_candidate_unqualified','calendar_source_unverified','weekly_hydration_failure','stale_weekly_candidate','catalog_changed','no_key','key_not_found','expired','device_mismatch','blocked','forbidden','packs_disabled','weekly_feature_unavailable','net','server_error','bad_request','recovery_invalid','recovery_used','recovery_expired','recovery_exhausted','invalid_meals','target_outside_server_range','too_many_exclusions','legacy_price','invalid_price','invalid_difficulty','invalid_time','family_size_limit','settings_invalid','mandatory_capacity_unavailable','mandatory_deadline_capacity_unavailable','individual_bounds','unknown']);
const reasons=new Set(['candidate_contract','qualification_missing','individual_bounds','individual_macro_bounds','calendar','macro_bounds','final_calendar_failure','pack_size_mismatch','purchase_balance_mismatch','short_mix_calendar_infeasible','strict_final_stock_shortfall','strict_medium_stock_shortfall','authoritative_safety_failure','budget_or_family_macro_interval','legacy_plan_safety','diversity_failure','mandatory_capacity_unavailable','mandatory_deadline_capacity_unavailable','repeated_calendar_candidate','bounded_physical_search','weekly_probe_8','weekly_probe_13','weekly_probe_16','qa_rpc_exception','new_package_expires','purchase_or_stock_shortfall','ledger','unknown']);
const safe=(x,set)=>typeof x==='string'&&set.has(x)?x:'unknown';
const release=x=>typeof x==='string'&&/^V[0-9]{1,6}$/.test(x)?x:'unknown';
const catalog=x=>typeof x==='string'&&/^[a-f0-9]{64}-composition-v[0-9]+-[a-z0-9-]{1,100}$/.test(x)?x:'unknown';
function category(code){
 if(['no_key','key_not_found','expired','device_mismatch','blocked','forbidden'].includes(code))return 'access';
 if(['exact_week_not_found','recovery_exhausted','recovery_used','recovery_expired'].includes(code))return 'server_no_plan';
 if(['weekly_candidate_unqualified','calendar_source_unverified','weekly_hydration_failure'].includes(code))return 'client_qualification';
 if(['stale_weekly_candidate','catalog_changed'].includes(code))return 'stale';
 if(['packs_disabled','weekly_feature_unavailable'].includes(code))return 'service_unavailable';
 if(code==='net')return 'network';
 if(['bad_request','recovery_invalid'].includes(code))return 'contract';
 if(['invalid_meals','target_outside_server_range','too_many_exclusions','legacy_price','invalid_price','invalid_difficulty','invalid_time','family_size_limit','settings_invalid','individual_bounds'].includes(code))return 'settings';
 if(['mandatory_capacity_unavailable','mandatory_deadline_capacity_unavailable'].includes(code))return 'stock';
 return 'other';
}
const texts={
 access:'Нет доступа к сбору. Проверьте ключ; настройки питания менять не нужно.',
 server_no_plan:'Не найден подходящий недельный рацион. Настройки и холодильник сохранены.',
 client_qualification:'Неделя не прошла проверку. Рацион не сохранён, холодильник не изменён.',
 stale:'Данные изменились во время сбора. Запустите сбор повторно.',
 service_unavailable:'Сбор временно недоступен. Настройки и холодильник сохранены.',
 network:'Нет связи с сервером. Настройки и холодильник сохранены.',
 contract:'Не удалось передать данные для подбора. Настройки и холодильник сохранены.',
 settings:'Есть неподдерживаемая настройка. Проверьте отмеченные ограничения.',
 stock:'Обязательный остаток не удалось безопасно использовать. Ничего не списано.',
 other:'Не удалось завершить сбор. Настройки и холодильник сохранены.'
};
export function diagnoseWeeklyFailure(input={}){
 const code=safe(input.code,codes),reason=safe(input.detail?.reason,reasons),kind=category(code),attempts=Array.isArray(input.attempts)?input.attempts.slice(0,3).map(a=>Object.freeze({stage:['server','client','qualified'].includes(a?.stage)?a.stage:'unknown',code:safe(a?.code,codes),reason:safe(a?.reason,reasons)})):[];
 const receipt=Object.freeze({schema:'racion-diagnostic-v1',app:release(input.appRelease),catalog:catalog(input.catalogVersion),category:kind,code,reason,attempts:Object.freeze(attempts),http:[400,401,403,409,422,429,500,502,503,504].includes(input.httpStatus)?input.httpStatus:0});
 const statusText=kind==='client_qualification'&&['strict_final_stock_shortfall','strict_medium_stock_shortfall'].includes(reason)?'Не удалось собрать неделю с учётом нужных остатков. Настройки и холодильник сохранены.':texts[kind];
 return Object.freeze({category:kind,statusText,receipt});
}
export function serializeDiagnostic(receipt){return JSON.stringify(diagnoseWeeklyFailure({appRelease:receipt?.app,catalogVersion:receipt?.catalog,code:receipt?.code,detail:{reason:receipt?.reason},attempts:receipt?.attempts,httpStatus:receipt?.http}).receipt,null,2);}
