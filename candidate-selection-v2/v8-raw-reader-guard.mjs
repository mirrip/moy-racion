// Reader-first barrier only. This module does not admit or persist V8 raw plans.
export function legacyStateAllowsWithoutV8RawReader(s){
 if(!s||typeof s!=='object'||Array.isArray(s))return false;
 const rawPlan=x=>!!x&&(x.selectionVersion===3||x.schema==='racion-v8-raw-plan-v1');
 return !(Object.keys(s).some(k=>k.startsWith('selectionV8RawLedger'))||rawPlan(s.plan)||rawPlan(s.lastWeek)||Object.keys(s.analytics?.closedSelectionV8Days||{}).length>0||Object.values(s.analytics?.plannedDays||{}).some(r=>r?.historyKind==='v8_raw_planned')||Object.values(s.analytics?.days||{}).some(r=>r?.historyKind==='v8_raw_confirmed'));
}
