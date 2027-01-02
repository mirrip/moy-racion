// Candidate-only pure library: selection of pre-verified weekly packs.
// Inputs MUST originate from a trusted verified catalog + requirements provider.
// No network, fridge, recipe generation, side effects, or medical guarantees.
export const TIERS=Object.freeze(['economy','basic','premium','vip']);
export const ALLERGIES=Object.freeze(['none','milk','egg','nuts','fish']);
export const STYLES=Object.freeze(['classic','healthy']);
const GROUPS=ALLERGIES.slice(1);
const ROLES=['breakfast','lunch','dinner','snack'];
const fail=(code,detail={})=>({ok:false,code,...detail});
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const positive=x=>finite(x)&&x>0;
const token=x=>typeof x==='string'&&x.length>0&&x.length<=128;
const unique=a=>new Set(a).size===a.length;
const assert=(ok,msg)=>{if(!ok)throw new TypeError(msg)};
const groupKey=(tier,meals,allergy)=>JSON.stringify([tier,meals,allergy]);
const fingerprint=p=>JSON.stringify(p.days.map(d=>d.meals.map(m=>m.recipeId)));
const menuClass=p=>JSON.stringify(p.days.flatMap(d=>d.meals.map(m=>[m.role,m.recipeId])).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:a[1]<b[1]?-1:a[1]>b[1]?1:0));
const nkey=(id,unit)=>JSON.stringify([id,unit]);
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const validSource=s=>token(s);
const deeplyFreeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.freeze(x);for(const v of Object.values(x))deeplyFreeze(v);}return x;};
function exactObjectMap(items,label){
 assert(Array.isArray(items),label+' array required');
 const map=new Map();
 for(const x of items){assert(plain(x)&&token(x.id)&&!map.has(x.id),label+' duplicate or invalid ID');map.set(x.id,x);}
 return map;
}
function roleList(meals){return ROLES.slice(0,meals);}
function validateFoodData(p){
 assert(p.allergensComplete===true&&validSource(p.allergenSource)&&Array.isArray(p.allergenGroups)&&unique(p.allergenGroups)&&p.allergenGroups.every(g=>GROUPS.includes(g)), 'unknown allergen data '+p.id);
 // Ingredients must carry complete classification of hidden components/cross-contact from trusted catalog.
 assert(Array.isArray(p.nutrients), 'nutrient list '+p.id);
 const keys=p.nutrients.map(n=>n&&nkey(n.id,n.unit));assert(unique(keys),'duplicate nutrient '+p.id);
 for(const n of p.nutrients)assert(plain(n)&&token(n.id)&&token(n.unit)&&(n.valuePer100g===null||(finite(n.valuePer100g)&&n.valuePer100g>=0))&&(n.valuePer100g===null||validSource(n.source)), 'bad nutrient '+p.id);
}
function recipeCheck(r,products){
 assert(r.catalog==='standard'&&validSource(r.qualityReviewId),'non-standard/unreviewed recipe '+r.id);
 assert(token(r.title)&&ROLES.includes(r.role)&&positive(r.activeMinutes)&&positive(r.totalMinutes)&&r.totalMinutes>=r.activeMinutes&&positive(r.servingGrams),'invalid recipe '+r.id);
 // The limits below are the approved product design requirements, not invented time data.
 const lo=r.role==='breakfast'?10:r.role==='snack'?0:20;
 const hi=r.role==='breakfast'?30:r.role==='snack'?20:60;
 assert(r.totalMinutes>=lo&&r.totalMinutes<=hi,'recipe time outside approved lane '+r.id);
 assert(Array.isArray(r.steps)&&r.steps.length>0&&r.steps.every(s=>typeof s==='string'&&s.trim()),'missing steps '+r.id);
 assert(Array.isArray(r.ingredients)&&r.ingredients.length&&unique(r.ingredients.map(i=>i.productId))&&r.ingredients.every(i=>positive(i.grams)&&products.has(i.productId)), 'invalid ingredients '+r.id);
 assert(plain(r.portionScale)&&positive(r.portionScale.min)&&positive(r.portionScale.max)&&r.portionScale.min<=1&&r.portionScale.max>=1,'unverified portion bounds '+r.id);
 return new Set(r.ingredients.flatMap(i=>products.get(i.productId).allergenGroups));
}
export function createPackIndex(input,{styleMode='combined',maxPerLane=16}={}){
 assert(['combined','split'].includes(styleMode)&&Number.isInteger(maxPerLane)&&maxPerLane>0&&maxPerLane<=16,'invalid index config');
 // Copy only JSON-shaped supplied data; prevent caller mutation after validation.
 const material=JSON.parse(JSON.stringify(input));
 const products=exactObjectMap(material.products,'products'),recipes=exactObjectMap(material.recipes,'recipes'),packs=exactObjectMap(material.packs,'packs');
 for(const p of products.values())validateFoodData(p);
 const flags=new Map();for(const r of recipes.values())flags.set(r.id,recipeCheck(r,products));
 const lanes=new Map(),seen=new Set();
 for(const p of packs.values()){
  assert(TIERS.includes(p.tier)&&[3,4].includes(p.mealsPerDay)&&ALLERGIES.includes(p.allergy)&&STYLES.includes(p.style)&&validSource(p.weekReviewId),'invalid/unreviewed pack '+p.id);
  assert(Array.isArray(p.days)&&p.days.length===7,'incomplete week '+p.id);
  for(let di=0;di<7;di++){
   const d=p.days[di],roles=roleList(p.mealsPerDay);
   assert(d.day===di+1&&Array.isArray(d.meals)&&d.meals.length===roles.length&&d.meals.every((m,j)=>m.role===roles[j]&&recipes.get(m.recipeId)?.role===m.role),'wrong day or meal roles '+p.id);
   for(const m of d.meals) assert(p.allergy==='none'||!flags.get(m.recipeId).has(p.allergy),'allergy mismatch '+p.id);
  }
  const key=groupKey(p.tier,p.mealsPerDay,p.allergy),fp=fingerprint(p),repeatClass=menuClass(p),dupe=JSON.stringify([key,repeatClass]);
  // Equivalent menu sequences across compatible lanes MAY be shared, but never duplicated inside a lane even under another style label.
  assert(!seen.has(dupe),'duplicate weekly menu within lane '+p.id);seen.add(dupe);
  const a=lanes.get(key)||[];a.push({pack:p,fingerprint:fp,repeatClass});lanes.set(key,a);
 }
 for(const a of lanes.values()){
  assert(a.length<=maxPerLane*(styleMode==='split'?2:1),'lane capacity');
  if(styleMode==='split')for(const s of STYLES)assert(a.filter(x=>x.pack.style===s).length<=maxPerLane,'style lane capacity');
  a.sort((x,y)=>x.pack.id<y.pack.id?-1:x.pack.id>y.pack.id?1:0);
 }
 const coverage=[];for(const t of TIERS)for(const m of [3,4])for(const a of ALLERGIES){
  const entries=lanes.get(groupKey(t,m,a))||[];
  coverage.push({tier:t,mealsPerDay:m,allergy:a,count:entries.length,styles:Object.fromEntries(STYLES.map(s=>[s,entries.filter(x=>x.pack.style===s).length]))});
 }
 deeplyFreeze(material);deeplyFreeze(coverage);
 return Object.freeze({styleMode,targetPositions:40*maxPerLane*(styleMode==='split'?2:1),coverage,
  getLane:(t,m,a)=>Object.freeze((lanes.get(groupKey(t,m,a))||[]).map(x=>Object.freeze({pack:x.pack,fingerprint:x.fingerprint,repeatClass:x.repeatClass}))),
  getRecipe:id=>recipes.get(id),getProduct:id=>products.get(id),getPack:id=>packs.get(id)});
}
export function chooseTier({manualTier,budgetHint,anchors}={}){
 if(manualTier!==undefined)return TIERS.includes(manualTier)?{ok:true,tier:manualTier,origin:'manual'}:fail('invalid_manual_tier');
 // No conversion from pricing per meal to household budget, no guessed premium/VIP anchors.
 if(!plain(budgetHint)||!positive(budgetHint.amount)||!token(budgetHint.currency)||!token(budgetHint.scope)||!token(budgetHint.region)||!Array.isArray(anchors))return fail('tier_choice_required');
 const compatible=anchors.filter(a=>a.currency===budgetHint.currency&&a.scope===budgetHint.scope&&a.region===budgetHint.region&&positive(a.amount)&&validSource(a.source)&&TIERS.includes(a.tier));
 if(compatible.length!==4||!unique(compatible.map(a=>a.tier)))return fail('tier_choice_required');
 compatible.sort((a,b)=>Math.abs(a.amount-budgetHint.amount)-Math.abs(b.amount-budgetHint.amount)||TIERS.indexOf(a.tier)-TIERS.indexOf(b.tier));
 return {ok:true,tier:compatible[0].tier,origin:'budget_hint'};
}
function parseProfile(profile){
 if(!plain(profile)||![3,4].includes(profile.mealsPerDay)||!ALLERGIES.includes(profile.allergy)||!STYLES.includes(profile.style))return fail('unsupported_profile');
 // Explicit trusted migration/health eligibility evidence required; never silently drop old limitations.
 if(profile.eligibilityReviewed!==true||profile.requiresSpecialDiet!==false||!Array.isArray(profile.legacyRestrictions)||profile.legacyRestrictions.length!==0)return fail('unsupported_safety_constraints');
 if(!Array.isArray(profile.members)||!profile.members.length||profile.members.length>8||!unique(profile.members.map(m=>m.id)))return fail('unsupported_member_scope');
 for(const m of profile.members){
  if(!token(m.id)||m.requirementsComplete!==true||!validSource(m.requirementsSource)||!Array.isArray(m.allergyGroups)||!unique(m.allergyGroups)||m.allergyGroups.length>1||m.allergyGroups.some(g=>!GROUPS.includes(g))||m.requiresSpecialDiet!==false)return fail('unsupported_safety_constraints');
  if(m.allergyGroups.some(g=>g!==profile.allergy))return fail('unsupported_safety_constraints');
  if(!Array.isArray(m.limits)||!m.limits.length||!unique(m.limits.map(l=>JSON.stringify([l.period,l.id,l.unit]))))return fail('missing_requirements');
  if(!['kcal','p','f','c'].every(id=>m.limits.some(l=>l.id===id)))return fail('missing_requirements');
  for(const l of m.limits)if(!['day','week'].includes(l.period)||!token(l.id)||!token(l.unit)||!((l.min===undefined||finite(l.min)&&l.min>=0)&&(l.max===undefined||positive(l.max)))||(l.min===undefined&&l.max===undefined)||(l.min!==undefined&&l.max!==undefined&&l.min>l.max))return fail('invalid_requirements');
 }
 return {ok:true};
}
function addKnownTotal(out,product,grams,keys){
 const vals=new Map(product.nutrients.map(n=>[nkey(n.id,n.unit),n]));
 for(const [k,v] of vals)if(!keys.has(k))keys.add(k);
 // All missing keys must be marked unknown across ingredients, not zero.
 for(const k of keys){
  const n=vals.get(k),entry=out.get(k)||{sum:0,unknown:false,sources:new Set()};
  if(!n||n.valuePer100g===null){entry.unknown=true;}else{
   const q=n.valuePer100g*grams/100;
   if(!finite(q)||!finite(entry.sum+q))entry.unknown=true;else entry.sum+=q;
   entry.sources.add(n.source);
  }
  out.set(k,entry);
 }
}
function serialTotals(map){return [...map.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>{const [id,unit]=JSON.parse(k);return {id,unit,value:v.unknown?null:v.sum,knownSubtotal:v.sum,sourceRefs:[...v.sources].sort()};});}
function satisfies(map,limits,period){
 for(const l of limits.filter(l=>l.period===period)){const x=map.get(nkey(l.id,l.unit));if(!x||x.unknown||!finite(x.sum)||l.min!==undefined&&x.sum<l.min||l.max!==undefined&&x.sum>l.max)return false;}
 return true;
}
export function validateAdaptation(index,pack,profile,scales){
 // Adapter is a bounded pure scale provider, NOT a certification. Recalculate from product source values.
 const valid=parseProfile(profile);if(!valid.ok)return valid;
 if(!pack||index.getPack(pack.id)!==pack||pack.mealsPerDay!==profile.mealsPerDay||pack.allergy!==profile.allergy||pack.style!==profile.style)return fail('unsafe_pack_scope');
 if(!plain(scales))return fail('portion_adapter_invalid');
 const people=[];
 for(const m of profile.members){
  const personScales=Object.hasOwn(scales,m.id)?scales[m.id]:null;if(!Array.isArray(personScales)||personScales.length!==7)return fail('portion_adapter_invalid');
  // Build relevant nutrient universe BEFORE accumulation so absent preceding ingredients cannot appear known.
  const keys=new Set(m.limits.map(l=>nkey(l.id,l.unit)));
  for(const d of pack.days)for(const meal of d.meals)for(const ing of index.getRecipe(meal.recipeId).ingredients)for(const n of index.getProduct(ing.productId).nutrients)keys.add(nkey(n.id,n.unit));
  const week=new Map(),days=[];
  for(let di=0;di<7;di++){
   const d=pack.days[di],row=personScales[di];if(!Array.isArray(row)||row.length!==d.meals.length)return fail('portion_adapter_invalid');
   const daily=new Map(),meals=[];
   for(let j=0;j<row.length;j++){
    const scale=row[j],meal=d.meals[j],r=index.getRecipe(meal.recipeId);
    if(!positive(scale)||scale<r.portionScale.min||scale>r.portionScale.max)return fail('portion_range');
    const ingredients=[];
    for(const ing of r.ingredients){
     const p=index.getProduct(ing.productId);
     if(!p.allergensComplete||profile.allergy!=='none'&&p.allergenGroups.includes(profile.allergy))return fail('unsafe_ingredient');
     const grams=ing.grams*scale;if(!positive(grams))return fail('portion_range');
     ingredients.push({productId:ing.productId,grams});
     addKnownTotal(daily,p,grams,keys);addKnownTotal(week,p,grams,keys);
    }
    meals.push({role:meal.role,recipeId:r.id,scale,ingredients});
   }
   if(!satisfies(daily,m.limits,'day'))return fail('hard_nutrient_limits');
   days.push({day:d.day,meals,nutrients:serialTotals(daily)});
  }
  if(!satisfies(week,m.limits,'week'))return fail('hard_nutrient_limits');
  people.push({memberId:m.id,requirementsSource:m.requirementsSource,days,weekNutrients:serialTotals(week)});
 }
 return {ok:true,people};
}
function orderHistory(entries,history){
 const lastId=new Map(),lastFP=new Map(),lastClass=new Map();
 for(let i=0;i<history.length;i++){const h=history[i];if(!plain(h)||!token(h.packId))continue;lastId.set(h.packId,i);if(typeof h.fingerprint==='string')lastFP.set(h.fingerprint,i);if(typeof h.repeatClass==='string')lastClass.set(h.repeatClass,i);}
 const rec=e=>Math.max(lastId.get(e.pack.id)??-1,lastFP.get(e.fingerprint)??-1,lastClass.get(e.repeatClass)??-1);
 return [...entries].sort((a,b)=>rec(a)-rec(b)||(a.pack.id<b.pack.id?-1:a.pack.id>b.pack.id?1:0));
}
export function selectWeek(index,{profile,manualTier,budgetHint,anchors,history=[],portionAdapter}){
 const valid=parseProfile(profile);if(!valid.ok)return valid;
 try{profile=deeplyFreeze(JSON.parse(JSON.stringify(profile)));}catch{return fail('invalid_request');}
 const tier=chooseTier({manualTier,budgetHint,anchors});if(!tier.ok)return tier;
 if(!Array.isArray(history)||typeof portionAdapter!=='function')return fail('invalid_request');
 const lane=(t)=>index.getLane(t,profile.mealsPerDay,profile.allergy).filter(x=>x.pack.style===profile.style);
 const alternatives=()=>TIERS.filter(t=>t!==tier.tier&&lane(t).length>0);
 const entries=orderHistory(lane(tier.tier),history.map(h=>h&&typeof h.packId==='string'&&index.getPack(h.packId)?{...h,fingerprint:fingerprint(index.getPack(h.packId)),repeatClass:menuClass(index.getPack(h.packId))}:h));if(!entries.length)return fail('pack_unavailable',{availableAlternativeTiers:alternatives()});
 // Max 16 verified menus per style per lane. No optimization/generation. One proposed scaling per pack.
 const attempts=[];
 for(const e of entries){
  let scales;try{scales=portionAdapter(e.pack,profile);}catch{attempts.push({packId:e.pack.id,code:'portion_adapter_failed'});continue;}
  let result;try{result=validateAdaptation(index,e.pack,profile,scales);}catch{result=fail('portion_adapter_invalid');}
  if(!result.ok){attempts.push({packId:e.pack.id,code:result.code});continue;}
  return {ok:true,packId:e.pack.id,weekReviewId:e.pack.weekReviewId,tier:tier.tier,tierOrigin:tier.origin,style:e.pack.style,mealsPerDay:e.pack.mealsPerDay,allergy:e.pack.allergy,fingerprint:e.fingerprint,repeatClass:e.repeatClass,people:result.people,attempts};
 }
 return fail('no_safe_adapted_pack',{attempts,availableAlternativeTiers:alternatives()});
}

const MASKS=Object.freeze({milk:3,egg:4,nuts:24,fish:96});
export function adaptReviewedCatalog({catalog,recipes,packs,reviewByRecipeId,reviewByPackId,reviewByProductId}){
 // Only the explicit verified metadata provider can attest that allergen review is complete.
 assert(token(catalog?.version)&&Array.isArray(catalog.nutrients)&&Array.isArray(catalog.products),'invalid catalog envelope');
 const defs=exactObjectMap(catalog.nutrients,'nutrient definitions');
 assert([...defs.values()].every(n=>token(n.unit)),'missing nutrient unit');
 const products=catalog.products.map(p=>{
  const review=reviewByProductId?.[p.id];
  assert(p.allergenReview==='verified'&&review?.allergensComplete===true&&validSource(review.evidence)&&validSource(p.allergenSource)&&Number.isSafeInteger(p.allergens)&&p.allergens>=0&&p.allergens<=0x7fffffff,'unverified product '+p.id);
  // Preserve all original bits. Only four approved groups are mapped; other constraints are unsupported.
  const groups=GROUPS.filter(g=>(p.allergens&MASKS[g])!==0);
  return {id:p.id,allergenMask:p.allergens,allergensComplete:true,allergenGroups:groups,allergenSource:p.allergenSource,
   allergensCompletenessSource:review.evidence,
   nutrients:[...defs.values()].map(n=>{
    const v=p.values?.[n.id],value=finite(v)&&v>=0?v:null;
    const source=review.nutrientSources?.[n.id]??p.nutrientSource;
    assert(value===null||validSource(source),'missing nutrient provenance '+p.id+'/'+n.id);
    return {id:n.id,unit:n.unit,valuePer100g:value,source:value===null?null:source};
   })};
 });
 return {catalogVersion:catalog.version,products,recipes:recipes.map(r=>{
  const v=reviewByRecipeId?.[r.id];assert(v?.approved===true&&v.catalog==='standard'&&validSource(v.id),'unreviewed recipe '+r.id);
  return {...r,catalog:v.catalog,qualityReviewId:v.id,portionScale:v.portionScale};
 }),packs:packs.map(p=>{const v=reviewByPackId?.[p.id];assert(v?.approved===true&&validSource(v.id),'unreviewed pack '+p.id);return {...p,weekReviewId:v.id};})};
}
export function coverageReport(index,{targetClassic=8,targetHealthy=8}={}){
 const rows=index.coverage.map(r=>{
  const target=index.styleMode==='split'?32:16;
  const classic=index.styleMode==='split'?16:targetClassic,healthy=index.styleMode==='split'?16:targetHealthy;
  assert(Number.isInteger(classic)&&classic>=0&&Number.isInteger(healthy)&&healthy>=0&&classic+healthy===target,'unapproved target allocation');
  return {...r,target,shortfall:Math.max(0,target-r.count),styleShortfall:{classic:Math.max(0,classic-r.styles.classic),healthy:Math.max(0,healthy-r.styles.healthy)}};
 });
 const fingerprints=new Set(),repeatClasses=new Set(),ids=new Set();for(const r of rows)for(const e of index.getLane(r.tier,r.mealsPerDay,r.allergy)){fingerprints.add(e.fingerprint);repeatClasses.add(e.repeatClass);ids.add(e.pack.id);}
 const count=rows.reduce((s,r)=>s+r.count,0),target=rows.reduce((s,r)=>s+r.target,0);
 return {target,validatedPositions:count,missingPositions:rows.reduce((s,r)=>s+r.shortfall,0),distinctPackIds:ids.size,distinctMenuFingerprints:fingerprints.size,distinctMenuRepeatClasses:repeatClasses.size,styleAllocationSatisfied:rows.every(r=>Object.values(r.styleShortfall).every(x=>x===0)),rows};
}

const UI_IDS=Object.freeze({none:[],milk:['milk'],egg:['eggs'],nuts:['nuts','peanut'],fish:['fish','seafood']});
export function bindSelectionRequest(request, trustedProfile){
 // A UI selector is not medical authorization: trusted member/legacy evidence is separate.
 if(!plain(request)||request.version!==2||!TIERS.includes(request.tier)||![3,4].includes(request.meals)||!ALLERGIES.includes(request.allergen)||!STYLES.includes(request.style)||!Array.isArray(request.allergenIds)||!unique(request.allergenIds)||request.allergenIds.length!==UI_IDS[request.allergen].length||!UI_IDS[request.allergen].every(id=>request.allergenIds.includes(id)))return fail('invalid_request');
 const profile={...trustedProfile,mealsPerDay:request.meals,allergy:request.allergen,style:request.style};
 const v=parseProfile(profile);return v.ok?{ok:true,profile,manualTier:request.tier}:v;
}

export function proportionalPortionAdapter(index,pack,profile){
 // A proposal only: known base recipe energy -> supplied authoritative per-member daily target.
 // It does not assert other nutrients are adequate. selectWeek validates every bound afterwards.
 const days=pack.days.map(d=>{
  let total=0;
  for(const meal of d.meals)for(const ing of index.getRecipe(meal.recipeId).ingredients){
   const q=index.getProduct(ing.productId).nutrients.find(n=>n.id==='kcal'&&n.unit==='kcal');
   if(!q||!finite(q.valuePer100g)||q.valuePer100g<0)throw Error('unknown energy');
   total+=q.valuePer100g*ing.grams/100;
  }
  if(!positive(total))throw Error('invalid energy');
  return total;
 });
 return Object.fromEntries(profile.members.map(m=>{
  if(!positive(m.energyTargetKcal)||!validSource(m.energyTargetSource))throw Error('trusted target required');
  return [m.id,pack.days.map((d,i)=>d.meals.map(()=>m.energyTargetKcal/days[i]))];
 }));
}
