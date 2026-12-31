// Narrow capability-gated numerical aggregate contract, source-only. No solver or auth.
import {independentFamilyBounds} from './family.mjs';
import {prepareExpiryPrefixRequirements} from './prefix.mjs';
const P='weekly-independent-portions-v1', E='weekly-required-expiry-prefix-v1', M=['kcal','p','f','c'], R=['b','l','d','s'], EPS=1e-5;
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype, fin=Number.isFinite, nonneg=x=>fin(x)&&x>=0&&x<=1e9, pos=x=>nonneg(x)&&x>0, str=x=>typeof x==='string'&&x.length>0&&x.length<=128;
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x);
const need=(v,e)=>{if(!v)throw Error(e)}, own=(x,k)=>Object.hasOwn(x,k), keys=(x,ks)=>plain(x)&&Object.keys(x).sort().join(',')===ks.slice().sort().join(',');
const C=x=>Array.isArray(x)?'['+x.map(C).join(',')+']':plain(x)?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+C(x[k])).join(',')+'}':JSON.stringify(x);
const hash=async x=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(C(x))))].map(v=>v.toString(16).padStart(2,'0')).join('');
const sum=a=>a.reduce((z,n)=>z+n,0), close=(a,b)=>fin(a)&&fin(b)&&Math.abs(a-b)<=EPS, reject=e=>({ok:false,reason:typeof e?.message==='string'&&/^(?:wire_fields|wire_identity|wire_payload|catalog_scope|family_scope|filter_scope|numeric_map_(?:stock|stockAge|priorityUse|mandatoryUse|packageSizes|storePrices)|mandatory_stock|priority_stock|package_alternatives|expiry_scope|macro_scope|risk_scope|legacy_scope|unsupported_soft_extension|previous_plan|prefix_shape|prefix_row|prefix_order|prefix_mass|prefix_required_lower_bound|native_context_callbacks|native_source_proof|actual_individual_bounds|native_adapted_proof|capability_required|extension_contract|individual_bound_fields|individual_macro_binding|role_shares)$/.test(e.message)?e.message:'contract_hold',nativeAdmissionVerified:false,releaseReady:false});
// Proposed authenticated capability fields; these are not present in the old production contract.
export function independentCapabilityEnabled(c){return c?.weekly_enabled===true&&c.weekly_portion_contract===P&&c.weekly_deadline_contract===E;}
const OUT=['version','requestId','start','inventoryRevision','profileRevision','catalogVersion','payload'];
const HARD=['version','days','meals','filters','weeklyBudget','stock','stockAge','priorityUse','mandatoryUse','family','packageSizes','storePrices','expiry','macroBounds','legacySafety','packageAlternatives','riskCaps','productPreference','microHints','macroSteering'];
const DIETS=['all','no_pork','pescatarian','no_fish','vegetarian','vegan','no_dairy','no_eggs'];
const V7='da76d164ce3eadf2fd646adf11812113297ee81d75357c237dc8a102e33b9206-composition-v7-proven-canonical-four-v589-current-exact-seasoning-bounds-v1', RISK=new Set(['ca','ret','vd','d','vc','b6','choline','zn','cu','mn','se','iod','mo','fl','cl','ph','fe','na','sfa','sugar_add','trans','salt']);
const PAT={3:{b:30,l:40,d:30},4:{b:25,l:35,s:10,d:30},5:{b:25,l:30,s:10,d:25}};
function checkOuter(w,catalog,extended){need(keys(w,extended?[...OUT,'portionContract','mandatoryDeadlineContract']:OUT),'wire_fields');need(w.version===(extended?'weekly-v27-envelope':'weekly-v26-envelope')&&uuid(w.requestId)&&/^\d{4}-\d{2}-\d{2}$/.test(w.start)&&Number.isFinite(Date.parse(w.start+'T00:00:00Z'))&&new Date(w.start+'T00:00:00Z').toISOString().slice(0,10)===w.start&&Number.isSafeInteger(w.inventoryRevision)&&w.inventoryRevision>=0&&Number.isSafeInteger(w.profileRevision)&&w.profileRevision>=0&&w.catalogVersion===V7&&catalog?.version===V7,'wire_identity');
 const p=w.payload;need(plain(p)&&HARD.every(k=>own(p,k))&&Object.keys(p).every(k=>HARD.includes(k)||k==='previousPlan')&&p.version==='weekly-v26-clean'&&p.days===7&&own(PAT,p.meals)&&pos(p.weeklyBudget)&&p.weeklyBudget<=500000,'wire_payload');
 const pm=new Map(catalog.products.map(x=>[x.id,x]));need(pm.size===catalog.products.length&&catalog.products.length===322,'catalog_scope');
 need(keys(p.family,['weekly','portions'])&&keys(p.family.weekly,M)&&Object.values(p.family.weekly).every(pos)&&Array.isArray(p.family.portions)&&p.family.portions.length>=1&&p.family.portions.length<=5&&p.family.portions.every(x=>keys(x,['kcal','childSensitive'])&&pos(x.kcal)&&x.kcal>=1200&&x.kcal<=5000&&x.childSensitive===false)&&close(sum(p.family.portions.map(x=>x.kcal))*7,p.family.weekly.kcal),'family_scope');
 const f=p.filters;need(plain(f)&&['diet','allergens','forbid','stove','oven','price','density','difficulty','time'].every(k=>own(f,k))&&Object.keys(f).every(k=>['diet','allergens','forbid','stove','oven','price','density','difficulty','time','density_preference','preference','variant'].includes(k))&&DIETS.includes(f.diet)&&[undefined,'any','light','medium','dense'].includes(f.density_preference)&&[undefined,'balanced','meat','fish','plant'].includes(f.preference)&&(f.variant===undefined||Number.isSafeInteger(f.variant)&&f.variant>=0&&f.variant<=9)&&Number.isSafeInteger(f.allergens)&&f.allergens>=0&&f.allergens<=2047&&Array.isArray(f.forbid)&&f.forbid.length<=40&&f.forbid.every(id=>pm.has(id))&&f.stove===true&&typeof f.oven==='boolean'&&[100,150,220,350,null].includes(f.price)&&['any','light','medium','dense'].includes(f.density)&&[2,5,7,null].includes(f.difficulty)&&keys(f.time,R)&&Object.values(f.time).every(x=>[15,30,60,null].includes(x)),'filter_scope');
 for(const field of ['stock','stockAge','priorityUse','mandatoryUse','packageSizes','storePrices'])need(plain(p[field])&&Object.entries(p[field]).every(([id,g])=>pm.has(id)&&nonneg(g)),'numeric_map_'+field);
 for(const [id,g] of Object.entries(p.mandatoryUse))need(g<=(p.stock[id]??0)+EPS&&g<=(p.priorityUse[id]??0)+EPS,'mandatory_stock');
 for(const [id,g] of Object.entries(p.priorityUse))need(g<=(p.stock[id]??0)+EPS,'priority_stock');
 need(plain(p.packageAlternatives)&&Object.entries(p.packageAlternatives).every(([id,a])=>pm.has(id)&&Array.isArray(a)&&a.length>0&&a.length<=40&&a.every(pos)&&new Set(a).size===a.length),'package_alternatives');
 need(plain(p.expiry)&&Object.entries(p.expiry).every(([id,a])=>pm.has(id)&&Array.isArray(a)&&a.length===6&&a.every(nonneg)&&sum(a)<=(p.stock[id]??0)+EPS),'expiry_scope');
 need(keys(p.macroBounds,M)&&M.every(k=>keys(p.macroBounds[k],['min','max'])&&nonneg(p.macroBounds[k].min)&&nonneg(p.macroBounds[k].max)&&p.macroBounds[k].min<=p.macroBounds[k].max),'macro_scope');
 need(Array.isArray(p.riskCaps)&&p.riskCaps.length===p.family.portions.length&&p.riskCaps.every(x=>plain(x)&&Object.entries(x).every(([k,v])=>RISK.has(k)&&nonneg(v))),'risk_scope');
 need(plain(p.productPreference)&&Object.keys(p.productPreference).length===0&&Array.isArray(p.microHints)&&p.microHints.length===0&&plain(p.macroSteering)&&Object.keys(p.macroSteering).length===0,'unsupported_soft_extension');
 const L=p.legacySafety;need(keys(L,['person','mealNa','mealSfa','mealSugar','daily','weekly'])&&Number.isSafeInteger(L.person)&&L.person>=0&&L.person<p.family.portions.length&&keys(L.mealNa,R)&&keys(L.mealSfa,R)&&keys(L.daily,['na','sfa','sugar_add','ret','ca','d','fe','vc'])&&keys(L.weekly,['fish','rare','egg','red'])&&nonneg(L.mealSugar)&&[...Object.values(L.mealNa),...Object.values(L.mealSfa),...Object.values(L.daily),...Object.values(L.weekly)].every(nonneg),'legacy_scope');
 if(p.previousPlan!==undefined)need(Array.isArray(p.previousPlan)&&p.previousPlan.length<=35&&p.previousPlan.every(x=>keys(x,['id','meal'])&&str(x.id)&&R.includes(x.meal))&&new Set(p.previousPlan.map(x=>x.id)).size===p.previousPlan.length,'previous_plan');
 return p;
}
function validPrefixes(p,rows){need(Array.isArray(rows)&&rows.length<=322*7,'prefix_shape');const previous=new Map,seen=new Set;for(const x of rows){need(keys(x,['id','through','grams','lotCount'])&&str(x.id)&&Number.isInteger(x.through)&&x.through>=0&&x.through<=6&&pos(x.grams)&&Number.isSafeInteger(x.lotCount)&&x.lotCount>=1&&x.lotCount<=1000&&x.grams>EPS*x.lotCount,'prefix_row');const old=previous.get(x.id),k=x.id+'|'+x.through;need(!seen.has(k)&&(!old||x.through>old.through&&x.grams>old.grams&&x.lotCount>old.lotCount),'prefix_order');seen.add(k);previous.set(x.id,x);
 const available=x.through===6?(p.stock[x.id]??0):sum((p.expiry[x.id]??[]).slice(0,x.through+1));need(x.grams<=(p.mandatoryUse[x.id]??0)+EPS*x.lotCount&&x.grams<=available+EPS*x.lotCount,'prefix_mass');}
 // Each V26 physical expiry bucket describes exposed old mass, not a particular mandatory lot.
 // Nevertheless mandatory weekly mass cannot all be allocated to later stock when that stock is insufficient.
 // Required prefix is a necessary lower bound only; this never certifies lot identity or final native FEFO.
 const byId=new Map;for(const row of rows){const a=byId.get(row.id)??[];a.push(row);byId.set(row.id,a);}
 for(const [id,mandatory] of Object.entries(p.mandatoryUse)){const stock=p.stock[id]??0,expiry=p.expiry[id]??[],declared=byId.get(id)??[];let cumulative=0,given=0,index=0;for(let day=0;day<6;day++){cumulative+=expiry[day]??0;while(index<declared.length&&declared[index].through<=day)given=declared[index++].grams;const lower=Math.max(0,mandatory-Math.max(0,stock-cumulative));need(given+EPS>=lower,'prefix_required_lower_bound');}}
 return rows;
}
// Application-only construction: exact existing ctx, original hard stock proof and current-job check.
// No capability -> return original V26 object unchanged for its existing route; no fake independent proof.
export function makeIndependentRequest(ctx,catalog,{capabilities,verifyPrepared,checkCurrent}={}){try{
 if(!independentCapabilityEnabled(capabilities))return {ok:false,reason:'capability_unavailable',legacyWire:ctx?.wire,unchangedLegacy:true,releaseReady:false};
 need(typeof verifyPrepared==='function'&&typeof checkCurrent==='function','native_context_callbacks');checkCurrent();const original=C(ctx.wire),p=checkOuter(ctx.wire,catalog,false);need(verifyPrepared(ctx)===true,'native_source_proof');
 need(Array.isArray(ctx.individualBounds)&&ctx.individualBounds.every(b=>keys(b,M)&&M.every(k=>keys(b[k],['min','max'])&&nonneg(b[k].min)&&nonneg(b[k].max))),'actual_individual_bounds');const macro=independentFamilyBounds(ctx.individualBounds,p.family.portions,p.days);need(macro.ok,'actual_individual_bounds');
 // This is the exact independent family adaptation; original V26 remains untouched.
 const wire={...ctx.wire,version:'weekly-v27-envelope',payload:{...p,macroBounds:macro.familyMacroBounds},portionContract:{schema:P,individualBounds:macro.individualBounds}};
 const adapted={...ctx,wire};const req=prepareExpiryPrefixRequirements(adapted,()=>{checkCurrent();return verifyPrepared(adapted)===true});
 wire.mandatoryDeadlineContract={schema:E,prefixes:req};validPrefixes(wire.payload,req);checkCurrent();need(verifyPrepared(adapted)===true&&C(ctx.wire)===original,'native_adapted_proof');
 return {ok:true,wire,context:adapted,scope:'actual native context caller required; no release claim',releaseReady:false};
 }catch(e){return reject(e)}}
// Server-only typed admission. The capability must come from the authenticated gateway, not the request.
// The result is a checked proposal input, never a proof of native fridge state; client still verifies it.
export async function bindIndependentRequest(wire,catalog,{capabilities}={}){try{
 need(independentCapabilityEnabled(capabilities),'capability_required');const p=checkOuter(wire,catalog,true),pc=wire.portionContract,ec=wire.mandatoryDeadlineContract;
 need(keys(pc,['schema','individualBounds'])&&pc.schema===P&&keys(ec,['schema','prefixes'])&&ec.schema===E,'extension_contract');
 need(Array.isArray(pc.individualBounds)&&pc.individualBounds.every(b=>keys(b,M)&&M.every(k=>keys(b[k],['min','max'])&&nonneg(b[k].min)&&nonneg(b[k].max))),'individual_bound_fields');const macro=independentFamilyBounds(pc.individualBounds,p.family.portions,p.days);need(macro.ok&&C(macro.familyMacroBounds)===C(p.macroBounds),'individual_macro_binding');
 const prefixes=validPrefixes(p,ec.prefixes),pat=PAT[p.meals],shares=p.family.portions.map(x=>x.kcal/sum(p.family.portions.map(y=>y.kcal))),roles=Object.keys(pat);
 need(shares.every(pos)&&Math.abs(sum(shares)-1)<=1e-12,'role_shares');
 // A deterministic first proportional proposal lane; actual independent bounds remain hard.
 // It can be expanded by reviewed split alternatives, and no global infeasibility is inferred.
 const roleSplits=Object.fromEntries(roles.map(k=>[k,[shares.slice()]])),personRoleKcal=p.family.portions.map(x=>Object.fromEntries(roles.map(k=>[k,x.kcal*pat[k]/100])));
 const previousRecipeIds=(p.previousPlan??[]).map(x=>x.id);const preparedProfile={wire,individualBounds:macro.individualBounds,roleSplits,personRoleKcal,previousRecipeIds};preparedProfile.expectedPreparedDigest=await hash(preparedProfile);
 return {ok:true,preparedProfile,expiryPrefixRequirements:prefixes,scope:'server-validated numerical request only; final native audit mandatory',nativeAdmissionVerified:false,releaseReady:false};
 }catch(e){return reject(e)}}
