// V578 real-time known-data decision, no fixture or synthetic evidence.
export function boundedAuditDecision(audit){
 if(!audit||typeof audit.ok!=='boolean'||!Array.isArray(audit.issues))return {ok:false,reason:'invalid_audit'};
 const unknown=audit.issues.filter(x=>x.reason==='unknown_nutrient_upper');
 const known=audit.issues.filter(x=>x.reason!=='unknown_nutrient_upper');
 if(known.length||(!audit.ok&&!unknown.length))return {ok:false,reason:'known_constraint_failure',known};
 return {ok:true,unknownUpperCount:unknown.length,status:unknown.length?'INCOMPLETE':'KNOWN_CHECKS_PASSED'};
}
