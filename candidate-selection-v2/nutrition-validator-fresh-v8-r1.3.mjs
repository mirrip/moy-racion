/* Candidate only; no network, writes, or production imports. Node ESM / browser. */
export const VERSION='recipe-pack-v1';
export const ALLERGY=Object.freeze({none:0,milk:3,egg:4,nuts:24,fish:96});
export const ROLES=['breakfast','lunch','dinner','snack'];
export const TIERS=['economy','basic','premium','vip'];
export const REQUIRED_MACROS=['kcal','p','f','c','fib'];
export const V7='da76d164ce3eadf2fd646adf11812113297ee81d75357c237dc8a102e33b9206-composition-v7-proven-canonical-four-v589-current-exact-seasoning-bounds-v1';
const own=(o,k)=>Object.hasOwn(o,k),obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x),num=x=>typeof x==='number'&&Number.isFinite(x),positive=x=>num(x)&&x>0,id=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9_-]{0,95}$/.test(x),str=x=>typeof x==='string'&&!!x.trim(),int=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
const timeRange={breakfast:[10,30],lunch:[20,60],dinner:[20,60],snack:[1,20]};
const fresh=()=>Object.create(null);
const err=(list,where,code)=>list.push({where,code});
const validSource=s=>obj(s)&&str(s.record)&&str(s.edition)&&/^https:\/\//.test(s.url||'');
const checkStrict=(o,keys)=>obj(o)&&Object.keys(o).every(k=>keys.includes(k));
function compileCatalogCore(catalog,activeIndex,{diagnostic=false,approvedCompositionVersion=null,generalProof=null,requiredIdentityVersion=V7,freshIdentity=false}={}){
 const errors=[],rows=new Map();
 if(!obj(catalog)||!Array.isArray(catalog.products)||!Array.isArray(catalog.nutrients)||!obj(activeIndex)||activeIndex.version!==requiredIdentityVersion) return {ok:false,errors:[{where:'catalog',code:'invalid_contract'}]};
 const archived=new Set(activeIndex.archived||[]),identity=new Map((activeIndex.products||[]).filter(p=>!archived.has(p.id)).map(p=>[p.id,p]));
 const units=fresh();for(const n of catalog.nutrients){if(!id(n?.id)||!str(n.unit)||own(units,n.id)){err(errors,'catalog.nutrients','invalid_or_duplicate');continue}units[n.id]=n.unit}
 for(const k of REQUIRED_MACROS)if(!own(units,k))err(errors,'catalog.nutrients','missing_'+k);
 if(!diagnostic&&(!str(approvedCompositionVersion)||catalog.identityVersion!==requiredIdentityVersion||catalog.version!==approvedCompositionVersion||catalog.provenanceStatus!=='independent_verified'||!validSource(catalog.source)))err(errors,'catalog','release_provenance_unverified');
 for(const p of catalog.products){
  const where='catalog.'+(p?.id||'?');
  if(!id(p?.id)||rows.has(p.id)){err(errors,where,'invalid_or_duplicate_id');continue}
  const known=identity.get(p.id);
  if(freshIdentity&&(!p.id.startsWith('v8_')||!known)){err(errors,where,'fresh_identity_not_admitted');continue}
  if(!known&&!diagnostic&&(!obj(p.identityReview)||p.identityReview.status!=='independent_verified'||!validSource(p.identityReview.source))){err(errors,where,'new_product_requires_review');continue}
  if(archived.has(p.id)){err(errors,where,'archived_product');continue}
  if(!Number.isSafeInteger(p.allergens)||p.allergens<0||p.allergens>2047||(known&&(p.allergens&known.allergens)!==known.allergens)||freshIdentity&&(p.allergens!==known.allergens||p.foodForm!==known.foodForm)){err(errors,where,'allergen_mask_mismatch');continue}
  if(generalProof!==null){const proof=generalProof[p.id];if(!known||!obj(proof)||proof.status!=='independent_verified_composition'||proof.productId!==p.id||proof.foodForm!==p.foodForm||proof.active!==true||proof.archived!==false||proof.directMask!==p.allergens||!validSource(proof.identitySource)||!validSource(proof.compositionSource)||!['verified','unverified'].includes(p.allergenReview)||p.allergenReview==='verified'&&!validSource(p.allergenSource)){err(errors,where,'general_composition_unverified');continue}}else if(!['verified','unverified'].includes(p.allergenReview)||!diagnostic&&(p.allergenReview!=='verified'||!validSource(p.allergenSource))){err(errors,where,'allergen_composition_unverified');continue}
  if(!obj(p.values)||Object.keys(p.values).some(k=>!own(units,k)||p.values[k]!==null&&(!num(p.values[k])||p.values[k]<0))){err(errors,where,'nutrient_invalid');continue}
  if(!diagnostic&&(!validSource(p.nutrientSource)||!str(p.foodForm))){err(errors,where,'nutrient_provenance_missing');continue}
  // Published typical values/compiled reference estimates are allowed, not invented guaranteed maxima.
  // The externally approved composition version attests the record set; each numeric field remains traceable.
  if(!diagnostic){
   if(!obj(p.evidence)){err(errors,where,'field_evidence_missing');continue}
   let invalid=false;
   for(const [k,v] of Object.entries(p.values)){
    if(v===null)continue;
    const e=p.evidence[k],source=e?.source??p.nutrientSource;
    const locator=e?.recordId??e?.sourceCode??e?.code??e?.field;
    if(!obj(e)||!num(e.value)||e.value!==v||e.unit!==units[k]||!validSource(source)||!(str(locator)||Number.isSafeInteger(locator))||!str(e.method)||!['analytical','published_estimate','derived','source_logical_zero'].includes(e.valueKind)||e.valueKind==='source_logical_zero'&&v!==0||e.valueKind==='derived'&&!str(e.conversion)){
     err(errors,where+'.'+k,'field_evidence_invalid');invalid=true;
    }
   }
   if(invalid)continue;
  }
  const freshGeneralUnknownPrice=freshIdentity&&generalProof!==null&&p.pricePerKg===null&&p.priceSource===null&&p.priceRegion===null&&p.priceDate===null;
  if(p.pricePerKg!==null&&(!num(p.pricePerKg)||p.pricePerKg<0)||!diagnostic&&!freshGeneralUnknownPrice&&(p.pricePerKg===null||!validSource(p.priceSource)||!str(p.priceRegion)||!/^\d{4}-\d{2}-\d{2}$/.test(p.priceDate||''))){err(errors,where,'price_provenance_invalid');continue}
  rows.set(p.id,p);
 }
 return {ok:!errors.length,errors,rows,units,diagnostic,version:catalog.version};
}
// Strict and diagnostic entry point retains prior R3.1 semantics. General capability never uses diagnostic.
export function compileCatalog(catalog,activeIndex,{diagnostic=false,approvedCompositionVersion=null}={}){
 return compileCatalogCore(catalog,activeIndex,{diagnostic,approvedCompositionVersion});
}
// Internal data compiler for a distinct general lane; proof must be authenticated independently upstream.
// Structural proof is not authorization. Does not grant labels/allergensComplete or readiness.
export function compileGeneralCompositionCatalog(catalog,activeIndex,{approvedCompositionVersion,compositionProofByProductId}={}){
 if(!obj(compositionProofByProductId)||!Array.isArray(catalog?.products)||Object.keys(compositionProofByProductId).length!==catalog.products.length||catalog.products.some(p=>!own(compositionProofByProductId,p?.id)))return {ok:false,errors:[{where:'catalog',code:'general_proof_set'}]};
 return compileCatalogCore(catalog,activeIndex,{diagnostic:false,approvedCompositionVersion,generalProof:compositionProofByProductId});
}
// Explicit new identity version. Requires an external independent pinned registry verifier.
// Structural input is not release authorization; V7 strict/diagnostic/general exports stay unchanged.
function compileFreshIdentitySourceCore(catalog,activeIndex,{capability,approvedCompositionVersion,approvedIdentityVersion,compositionProofByProductId}={}){
 const fail=code=>({ok:false,errors:[{where:'catalog',code}]});
 if(typeof approvedIdentityVersion!=='string'||!/^racion-ingredient-identity-v8-[a-f0-9]{64}$/.test(approvedIdentityVersion)||activeIndex?.version!==approvedIdentityVersion||catalog?.identityVersion!==approvedIdentityVersion||!['general-composition-v1','group-label-reviewed-v1'].includes(capability))return fail('fresh_identity_version_mismatch');
 const general=capability==='general-composition-v1';if(general&&(!obj(compositionProofByProductId)||!Array.isArray(catalog?.products)||Object.keys(compositionProofByProductId).length!==catalog.products.length||catalog.products.some(p=>!own(compositionProofByProductId,p?.id))))return fail('general_proof_set');
 return compileCatalogCore(catalog,activeIndex,{diagnostic:false,approvedCompositionVersion,generalProof:general?compositionProofByProductId:null,requiredIdentityVersion:approvedIdentityVersion,freshIdentity:true});
}
// Raw source validation is deliberately not an executable compiler: no row map is returned.
export function validateFreshRawSourceCatalog(catalog,activeIndex,options={}){
 if(!Array.isArray(catalog?.products)||catalog.products.some(p=>!['available_excludes_fiber','total_includes_fiber'].includes(p.carbohydrateBasis)))return {ok:false,errors:[{where:'catalog',code:'fresh_carbohydrate_basis_unresolved'}]};
 const result=compileFreshIdentitySourceCore(catalog,activeIndex,options);return {ok:result.ok,errors:result.errors};
}
// Only canonical available carbohydrate enters the shared finite executable arithmetic.
export function compileFreshIdentityCatalog(catalog,activeIndex,options={}){
 if(!Array.isArray(catalog?.products)||catalog.products.some(p=>p.carbohydrateBasis!=='available_excludes_fiber'))return {ok:false,errors:[{where:'catalog',code:'fresh_canonical_carbohydrate_required'}]};
 return compileFreshIdentitySourceCore(catalog,activeIndex,options);
}
function finishTotals(totals){return Object.fromEntries(Object.entries(totals).map(([k,x])=>[k,{value:x.unknownGrams===0?x.known:null,knownSubtotal:x.known,unknownGrams:x.unknownGrams,coveredGrams:x.covered,unit:x.unit}]))}
function accumulator(units){return Object.fromEntries(Object.entries(units).map(([k,unit])=>[k,{known:0,unknownGrams:0,covered:0,unit}]))}
function plus(totals,values,grams){if(!positive(grams))return false;for(const [k,t] of Object.entries(totals)){const val=values[k];if(val===null||val===undefined){const next=t.unknownGrams+grams;if(!num(next))return false;t.unknownGrams=next;continue}const contribution=val*grams/100,next=t.known+contribution,covered=t.covered+grams;if(!num(contribution)||!num(next)||!num(covered))return false;t.known=next;t.covered=covered}return true}
export function validateRecipes(recipes,c){
 const errors=[],results=new Map();
 if(!c.ok||!Array.isArray(recipes))return {ok:false,errors:[{where:'recipes',code:'catalog_invalid_or_recipe_list'}],results};
 for(const r of recipes){
  const q='recipe.'+(r?.id||'?'),n=errors.length;
  if(!checkStrict(r,['id','title','role','activeMinutes','totalMinutes','servingGrams','ingredients','steps'])||!id(r.id)||!str(r.title)||!ROLES.includes(r.role)||results.has(r.id)){err(errors,q,'recipe_shape_or_duplicate');continue}
  const [min,max]=timeRange[r.role];if(!int(r.totalMinutes,min,max)||!int(r.activeMinutes,1,r.totalMinutes))err(errors,q,'time_range');
  if(!positive(r.servingGrams)||r.servingGrams>2000||!Array.isArray(r.ingredients)||r.ingredients.length<1||!Array.isArray(r.steps)||!r.steps.length||r.steps.some(x=>!str(x))) {err(errors,q,'serving_steps_ingredients');continue}
  let mass=0,allergens=0,price=0,priceMissing=false;const seen=new Set(),totals=accumulator(c.units);
  for(const x of r.ingredients){
   if(!checkStrict(x,['productId','grams'])||!id(x.productId)||!positive(x.grams)||x.grams>2000||seen.has(x.productId)){err(errors,q,'invalid_or_duplicate_ingredient');continue}
   seen.add(x.productId);const p=c.rows.get(x.productId);if(!p){err(errors,q,'unresolved_product_'+x.productId);continue}
   mass+=x.grams;allergens|=p.allergens;if(!num(mass)||!plus(totals,p.values,x.grams))return {ok:false,errors:[{where:q,code:'nonfinite_recipe_arithmetic'}],results:new Map()};if(p.pricePerKg===null)priceMissing=true;else {const cost=p.pricePerKg*x.grams/1000;price+=cost;if(!num(cost)||!num(price))return {ok:false,errors:[{where:q,code:'nonfinite_recipe_price'}],results:new Map()}};
  }
  // servingGrams denotes declared edible INPUT mass; cooked serving size separately reviewed via yield.
  if(Math.abs(mass-r.servingGrams)>1e-7*Math.max(1,mass))err(errors,q,'declared_mass_mismatch');
  const nutrition=finishTotals(totals);if(REQUIRED_MACROS.some(k=>nutrition[k]?.value===null||!own(nutrition,k)))err(errors,q,'essential_macro_unknown');
  if(errors.length===n)results.set(r.id,{recipe:r,nutrition,allergens,price:priceMissing?null:price});
 }
 return {ok:!errors.length,errors,results};
}
export function validatePack(pack,r){
 const errors=[];
 if(!r.ok||!checkStrict(pack,['id','tier','mealsPerDay','allergy','style','days'])||!id(pack.id)||!TIERS.includes(pack.tier)||![3,4].includes(pack.mealsPerDay)||!own(ALLERGY,pack.allergy)||!['classic','healthy'].includes(pack.style)||!Array.isArray(pack.days)||pack.days.length!==7)return {ok:false,errors:[{where:'pack',code:'pack_shape'}]};
 const seen=new Set(),slots=[];
 for(const d of pack.days){
  if(!checkStrict(d,['day','meals'])||!int(d.day,1,7)||seen.has(d.day)||!Array.isArray(d.meals)||d.meals.length!==pack.mealsPerDay){err(errors,'pack','day_shape_or_duplicate');continue}
  seen.add(d.day);const roles=new Set();
  for(const m of d.meals){
   const where='pack.day'+d.day;
   if(!checkStrict(m,['role','recipeId'])||!ROLES.slice(0,pack.mealsPerDay).includes(m.role)||roles.has(m.role)){err(errors,where,'role_missing_or_duplicate');continue}roles.add(m.role);
   const item=r.results.get(m.recipeId);if(!item||item.recipe.role!==m.role){err(errors,where,'recipe_missing_or_role_mismatch');continue}
   if(item.allergens&ALLERGY[pack.allergy])err(errors,where,'excluded_allergen');
   slots.push({day:d.day,role:m.role,item});
  }
 }
 if(slots.length!==7*pack.mealsPerDay)err(errors,'pack','slot_count');
 return {ok:!errors.length,errors,slots,pack};
}
export function evaluateAdaptedPack(p,c,household,{expectedRosterIds=null,portionBounds=null}={}){
 const errors=[],people=[],purchases=new Map();let totalCost=0,unknownCost=false;
 if(!p.ok||!Array.isArray(household)||!household.length)return {ok:false,errors:[{where:'household',code:'input_invalid'}]};
 const seen=new Set(),units=c.units;
 if(!c.diagnostic&&(!Array.isArray(expectedRosterIds)||expectedRosterIds.length!==household.length||new Set(expectedRosterIds).size!==expectedRosterIds.length||!expectedRosterIds.every(x=>id(x)&&household.some(m=>m?.id===x))||!obj(portionBounds)))return {ok:false,errors:[{where:'household',code:'roster_or_portion_policy_unverified'}]};
 for(const member of household){
  if(!obj(member)||!id(member.id)||seen.has(member.id)||!obj(member.portions)||!obj(member.bounds)||!['none',p.pack.allergy].includes(member.allergy)||member.unsupportedCondition!==false){err(errors,'household','unsupported_or_invalid_profile');continue}seen.add(member.id);
  const weekly=accumulator(units),days=Array.from({length:7},()=>accumulator(units));let cost=0,unknownPrice=false;
  for(const s of p.slots){
   const key=s.day+':'+s.role,mult=member.portions[key];
   const range=portionBounds?.[s.item.recipe.id];
   if(!positive(mult)||mult>10||!c.diagnostic&&(!obj(range)||!positive(range.min)||!positive(range.max)||range.min>range.max||mult<range.min||mult>range.max)){err(errors,member.id+'.'+key,'portion_missing_or_invalid');continue}
   for(const g of s.item.recipe.ingredients){const row=c.rows.get(g.productId),grams=g.grams*mult,where=member.id+'.'+key; if(!positive(grams)||!plus(weekly,row.values,grams)||!plus(days[s.day-1],row.values,grams))return {ok:false,releaseReady:false,errors:[{where,code:'nonfinite_portion_arithmetic'}]};const purchase=(purchases.get(g.productId)||0)+grams;if(!num(purchase))return {ok:false,releaseReady:false,errors:[{where,code:'nonfinite_purchase_arithmetic'}]};purchases.set(g.productId,purchase);if(row.pricePerKg===null)unknownPrice=true;else{const contribution=row.pricePerKg*grams/1000;cost+=contribution;if(!num(contribution)||!num(cost))return {ok:false,releaseReady:false,errors:[{where,code:'nonfinite_portion_price'}]}}}
  }
  if(Object.keys(member.portions).length!==p.slots.length)err(errors,member.id,'unexpected_portion_key');
  const totals=finishTotals(weekly),daily=days.map(finishTotals),findings=[];
  // Bounds are independently approved per-person daily values, not family averaged. Max may apply only to specified source/form.
  for(const k of REQUIRED_MACROS){
   const b=member.bounds[k];if(!own(member.bounds,k))err(errors,member.id,'missing_macro_bound_'+k);
   else if(!c.diagnostic){const essential=k!=='fib';if(!obj(b)||!positive(b.min)||essential&&(!positive(b.max)||b.min>b.max||b.kind!=='hard')||!essential&&b.kind!=='reference')err(errors,member.id,'macro_policy_incomplete_'+k);}
  }
  for(const [k,b] of Object.entries(member.bounds)){
   if(!own(units,k)||!obj(b)||b.unit!==units[k]||!['daily','weekly-average'].includes(b.period)||!validSource(b.source)||!['hard','reference'].includes(b.kind)||b.min!==null&&(!num(b.min)||b.min<0)||b.max!==null&&(!num(b.max)||b.max<0)||b.min!==null&&b.max!==null&&b.min>b.max||b.max!==null&&b.scope!=='food-total'){err(errors,member.id+'.'+k,'norm_invalid_or_scope_unresolved');continue}
   if(b.max!==null&&b.kind==='hard'&&b.period!=='daily'&&!['kcal','p','f','c'].includes(k)){err(errors,member.id+'.'+k,'hard_ceiling_must_check_day');continue}
   const samples=b.period==='daily'?daily.map(d=>d[k]):[totals[k]],factor=b.period==='daily'?1:7;
   if(b.min!==null&&!num(b.min*factor)||b.max!==null&&!num(b.max*factor))return {ok:false,releaseReady:false,errors:[{where:member.id+'.'+k,code:'nonfinite_bound_arithmetic'}]};
   samples.forEach((v,i)=>{const label=member.id+'.'+k+'.'+(b.period==='daily'?'day'+(i+1):'week');
    if(v.value===null){findings.push({where:label,status:'unknown',kind:b.kind});if(b.kind==='hard')err(errors,label,'hard_bound_unknown');return}
    const below=b.min!==null&&v.value<b.min*factor,above=b.max!==null&&v.value>b.max*factor;
    findings.push({where:label,status:below?'below':above?'above':'within',kind:b.kind});if((below||above)&&b.kind==='hard')err(errors,label,'hard_bound_violation');
   });
  }
  if(!c.diagnostic&&(member.normReview!=='independent_verified'||!validSource(member.normSource)))err(errors,member.id,'norm_provenance_unverified');
  if(unknownPrice)unknownCost=true;else {totalCost+=cost;if(!num(totalCost))return {ok:false,releaseReady:false,errors:[{where:'household',code:'nonfinite_family_price'}]}}people.push({id:member.id,totals,daily,cost:unknownPrice?null:cost,findings});
 }
 let familyOverflow=false;const familyNutrition=Object.fromEntries(Object.keys(units).map(k=>{
  const values=people.map(p=>p.totals[k]),knownSubtotal=values.reduce((sum,v)=>sum+v.knownSubtotal,0),unknownGrams=values.reduce((sum,v)=>sum+v.unknownGrams,0),coveredGrams=values.reduce((sum,v)=>sum+v.coveredGrams,0);
  if(!num(knownSubtotal)||!num(unknownGrams)||!num(coveredGrams))familyOverflow=true;
  return [k,{value:errors.length||!people.length||unknownGrams?null:knownSubtotal,knownSubtotal,unknownGrams,coveredGrams,unit:units[k]}]
 }));
 if(familyOverflow)return {ok:false,releaseReady:false,errors:[{where:'household',code:'nonfinite_family_arithmetic'}]};
 return {ok:!errors.length,releaseReady:false,errors,people,familyNutrition,purchases:[...purchases].map(([productId,grams])=>({productId,grams})),totalCost:unknownCost?null:totalCost,priceTier:p.pack.tier,diagnostic:c.diagnostic,notes:['Input-form nutrient arithmetic; cooking yield and retention separately require reviewed evidence.','Price category is guidance, not a blocking budget.','Not a medical or allergy guarantee. Independent source/adaptation/food quality review still required.']};
}
