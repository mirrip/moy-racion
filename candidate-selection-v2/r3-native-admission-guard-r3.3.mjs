// R3 source-only runtime admission proposal. Strict/group lane only. Existing native/engine remain unchanged.
// Call for approved immutable data before constructing selection; no network, writes, or general-label bypass.
import {validateRecipes,validatePack,V7} from './nutrition-validator-r3.1.mjs';
import {verifyNormalizedNativeCatalog,sourceDigest,canonicalSourceJSON} from './r3-source-provenance-adapter-r3.1.mjs';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype,own=(o,k)=>Object.hasOwn(o,k),token=x=>typeof x==='string'&&x.trim().length>0&&x.length<=512&&x===x.trim();
const exact=(x,k)=>obj(x)&&Object.keys(x).length===k.length&&k.every(a=>own(x,a));
const finite=x=>typeof x==='number'&&Number.isFinite(x),positive=x=>finite(x)&&x>0,hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const validSource=s=>obj(s)&&token(s.url)&&/^https:\/\//.test(s.url)&&token(s.edition)&&token(s.record);
const same=(a,b)=>canonicalSourceJSON(a)===canonicalSourceJSON(b),uniq=a=>new Set(a).size===a.length, MACROS=['kcal','p','f','c'],ROLES=['breakfast','lunch','dinner','snack'];
function reject(code){const e=new Error(code);e.code=code;throw e}
function freeze(x){if(x&&typeof x==='object'){for(const v of Object.values(x))freeze(v);Object.freeze(x)}return x}
function snapshot(x){if(x===null||x===undefined)return null;return freeze(JSON.parse(canonicalSourceJSON(x)))}
function defsMap(defs){if(!Array.isArray(defs)||defs.length!==67||defs.some(n=>!obj(n)||!token(n.id)||!token(n.unit))||!uniq(defs.map(n=>n.id)))reject('invalid_native_defs');return new Map(defs.map(n=>[n.id,n.unit]));}
export async function verifyR3NativeBundle({catalog,reviewByProductId,recipes,packs,expectedNutrientDefs,conversionRef,verifyPinnedConversion,bundleRef,verifyPinnedBundle}={}){
 ({catalog,reviewByProductId,recipes,packs,expectedNutrientDefs,conversionRef,bundleRef}=snapshot({catalog,reviewByProductId,recipes,packs,expectedNutrientDefs,conversionRef,bundleRef}));
 const units=defsMap(expectedNutrientDefs);
 if(!obj(catalog)||catalog.identityVersion!==V7||!Array.isArray(catalog.nutrients)||!same(catalog.nutrients.map(n=>[n.id,n.unit]).sort(),[...units].sort())||!Array.isArray(recipes)||!recipes.length||!Array.isArray(packs)||!packs.length||!exact(conversionRef,['catalogVersion','conversionDigest','sourceCatalogDigest','activeIndexDigest','approvalRef'])||conversionRef.catalogVersion!==catalog.version||!['conversionDigest','sourceCatalogDigest','activeIndexDigest'].every(k=>hex(conversionRef[k]))||!token(conversionRef.approvalRef)||typeof verifyPinnedConversion!=='function')reject('invalid_r3_native_context');
 const pinned=snapshot(await verifyPinnedConversion());if(!exact(pinned,Object.keys(conversionRef))||!same(pinned,conversionRef))reject('conversion_not_pinned');
 if(await sourceDigest({nativeCatalog:catalog,reviewByProductId})!==conversionRef.conversionDigest||conversionRef.sourceCatalogDigest!==catalog.sourceAdmission?.sourceRef?.catalogDigest||conversionRef.activeIndexDigest!==catalog.sourceAdmission?.sourceRef?.activeIndexDigest||conversionRef.approvalRef!==catalog.sourceAdmission?.sourceRef?.approvalRef)reject('conversion_digest_mismatch');
 if(!exact(bundleRef,['catalogVersion','conversionDigest','manifestDigest','approvalRef'])||bundleRef.catalogVersion!==catalog.version||bundleRef.conversionDigest!==conversionRef.conversionDigest||!hex(bundleRef.manifestDigest)||!token(bundleRef.approvalRef)||typeof verifyPinnedBundle!=='function')reject('invalid_review_bundle_ref');
 const approval=snapshot(await verifyPinnedBundle());
 if(!exact(approval,['ref','status','recipeReviews','packReviews'])||!same(approval.ref,bundleRef)||!['verified_independent_bundle','synthetic_fixture'].includes(approval.status)||!Array.isArray(approval.recipeReviews)||!Array.isArray(approval.packReviews))reject('bundle_not_pinned');
 if(await sourceDigest({recipeReviews:approval.recipeReviews,packReviews:approval.packReviews})!==bundleRef.manifestDigest)reject('bundle_manifest_digest');
 async function bindRows(rows,reviews){
  if(rows.length!==reviews.length||!uniq(rows.map(r=>r.id))||!uniq(reviews.map(r=>r.id)))reject('bundle_review_set');
  const byId=new Map(reviews.map(r=>[r.id,r]));
  for(const row of rows){const r=byId.get(row.id);if(!exact(r,['id','digest','reviewId'])||!hex(r.digest)||!token(r.reviewId)||r.digest!==await sourceDigest(row))reject('bundle_review_mismatch')}
 }
 await bindRows(recipes,approval.recipeReviews);await bindRows(packs,approval.packReviews);
 const sourceProof=await verifyNormalizedNativeCatalog(catalog,reviewByProductId);
 // R3 validates exact ingredient IDs/grams/raw serving mass, integer cooking times, all essential macros incl fiber known.
 // Known null other fields remain null; profile-specific hard unknowns checked separately in adaptation/native stage.
 if(!uniq(catalog.products.map(p=>p.id)))reject('duplicate_native_product');
 const compiled={ok:true,diagnostic:false,version:catalog.version,rows:new Map(catalog.products.map(p=>[p.id,p])),units:Object.fromEntries(units)};
 // Defense in depth: finite raw ingredients, per-field arithmetic and computed cost; retain unknown null.
 const productMap=compiled.rows;
 for(const p of catalog.products)for(const [k,v] of Object.entries(p.values)){
  if(v===null)continue;const record=catalog.sourceRegistry[reviewByProductId[p.id].nutrientSources[k]],e=record?.evidence,locator=e?.recordId??e?.sourceCode??e?.code??e?.field;
  if(!obj(e)||!token(e.method)||!(token(locator)||Number.isSafeInteger(locator))||!['analytical','published_estimate','derived','source_logical_zero'].includes(e.valueKind)||e.valueKind==='source_logical_zero'&&v!==0||e.valueKind==='derived'&&!token(e.conversion))reject('r3_field_evidence_invalid');
 }
 for(const recipe of recipes){
  if(!obj(recipe)||!Array.isArray(recipe.ingredients))reject('r3_recipe_admission_failed');
  let mass=0,cost=0;const totals=new Map();
  for(const ing of recipe.ingredients){
   const p=productMap.get(ing?.productId);if(!p||!positive(ing?.grams))reject('r3_recipe_admission_failed');
   mass+=ing.grams;const ic=p.pricePerKg*ing.grams/1000;cost+=ic;
   if(!finite(mass)||!finite(ic)||!finite(cost)||!finite(p.pricePerKg)||p.pricePerKg<0)reject('r3_arithmetic_overflow');
   for(const [k,v] of Object.entries(p.values)){if(v===null)continue;const value=v*ing.grams/100;const total=(totals.get(k)??0)+value;if(!finite(value)||!finite(total))reject('r3_arithmetic_overflow');totals.set(k,total)}
  }
 }
 const rs=validateRecipes(recipes,compiled);if(!rs.ok)reject('r3_recipe_admission_failed');
 const seen=new Set();for(const pack of packs){if(!obj(pack)||!Array.isArray(pack.days)||seen.has(pack.id)||!pack.days.every((d,i)=>obj(d)&&Array.isArray(d.meals)&&d.day===i+1&&d.meals.every((m,j)=>obj(m)&&m.role===ROLES[j])))reject('r3_pack_canonical_order');seen.add(pack.id);const p=validatePack(pack,rs);if(!p.ok)reject('r3_pack_admission_failed');let cost=0,mass=0;const totals=new Map();for(const slot of p.slots){cost+=slot.item.price;mass+=slot.item.recipe.servingGrams;if(!finite(cost)||!finite(mass))reject('r3_arithmetic_overflow');for(const [k,v] of Object.entries(slot.item.nutrition)){const total=(totals.get(k)??0)+v.knownSubtotal;if(!finite(total)||!finite(v.coveredGrams)||!finite(v.unknownGrams))reject('r3_arithmetic_overflow');totals.set(k,total)}}}
 return {ok:true,sourceRegistryDigest:sourceProof.sourceRegistryDigest,eligibleForReview:sourceProof.eligibleForReview&&approval.status==='verified_independent_bundle',certified:false,activationAllowed:false,verifiedBundle:freeze({catalog,reviewByProductId,recipes,packs,bundleRef,conversionRef})};
}
// Approved norm source record to engine limits cross-check, not an invented norm generator.
// Macro bounds remain exact native weekly values (daily-average source ×7 exactly once).
export async function verifyR3NativeProfile({profile,nativePeople,approvedNormMembers,requiredHardNutrientIds,requiredHardPolicy,expectedNutrientDefs,normRef,verifyPinnedNormRef}={}){
 ({profile,nativePeople,approvedNormMembers,requiredHardNutrientIds,requiredHardPolicy,expectedNutrientDefs,normRef}=snapshot({profile,nativePeople,approvedNormMembers,requiredHardNutrientIds,requiredHardPolicy,expectedNutrientDefs,normRef}));
 const units=defsMap(expectedNutrientDefs);
 if(!obj(profile)||profile.eligibilityReviewed!==true||profile.requiresSpecialDiet!==false||!Array.isArray(profile.legacyRestrictions)||profile.legacyRestrictions.length!==0||!Array.isArray(profile.members)||!profile.members.length||profile.members.length>5||!Array.isArray(nativePeople)||!Array.isArray(approvedNormMembers)||!Array.isArray(requiredHardNutrientIds)||!uniq(requiredHardNutrientIds)||!MACROS.every(k=>requiredHardNutrientIds.includes(k))||requiredHardNutrientIds.some(k=>!units.has(k))||!exact(normRef,['digest','reviewId','rosterIds'])||!hex(normRef.digest)||!token(normRef.reviewId)||typeof verifyPinnedNormRef!=='function')reject('invalid_norm_context');
 if(!['none','milk','egg','nuts','fish'].includes(profile.allergy)||profile.members.some(m=>!obj(m)||!Array.isArray(m.allergyGroups)||m.allergyGroups.length>1||m.allergyGroups.some(g=>!['milk','egg','nuts','fish'].includes(g)))||new Set(profile.members.flatMap(m=>m.allergyGroups)).size>1||profile.members.some(m=>m.requiresSpecialDiet!==false)||profile.members.some(m=>m.allergyGroups.some(g=>g!==profile.allergy))||profile.allergy!=='none'&&!profile.members.some(m=>m.allergyGroups.includes(profile.allergy)))reject('unsupported_profile_scope');
 if(profile.members.some(m=>!obj(m))||nativePeople.some(n=>!obj(n))||approvedNormMembers.some(n=>!obj(n)))reject('norm_roster_mismatch');
 const ids=profile.members.map(m=>m.id);if(!uniq(ids)||ids.some(id=>!token(id))||!same(nativePeople.map(n=>n.id),ids)||!same(approvedNormMembers.map(n=>n.id),ids)||!same(normRef.rosterIds,ids))reject('norm_roster_mismatch');
 const pinned=snapshot(await verifyPinnedNormRef());if(!exact(pinned,Object.keys(normRef))||!same(pinned,normRef))reject('norm_not_pinned');
 if(!obj(requiredHardPolicy)||!same(Object.keys(requiredHardPolicy).sort(),[...requiredHardNutrientIds].sort())||Object.values(requiredHardPolicy).some(x=>!exact(x,['min','max','period'])||typeof x.min!=='boolean'||typeof x.max!=='boolean'||!x.min&&!x.max||!['daily','weekly-average'].includes(x.period)))reject('required_norm_policy_invalid');
 if(await sourceDigest({members:approvedNormMembers,requiredHardNutrientIds,requiredHardPolicy,profileAllergy:profile.allergy,memberAllergyGroups:profile.members.map(m=>({id:m.id,groups:m.allergyGroups}))})!==normRef.digest)reject('norm_digest_mismatch');
 const registry={};
 for(let i=0;i<ids.length;i++){
  const m=profile.members[i],native=nativePeople[i],n=approvedNormMembers[i];
  if(!obj(n)||n.normReview!=='independent_verified'||!validSource(n.normSource)||n.unsupportedCondition!==false||!obj(n.bounds)||m.requirementsComplete!==true||m.requiresSpecialDiet!==false||!obj(native.targets)||!obj(native.limits)||!obj(n.targets)||!MACROS.every(k=>positive(native.targets[k])&&native.targets[k]===n.targets[k])||m.energyTargetKcal!==native.targets.kcal||!Array.isArray(m.limits)||!Array.isArray(m.referenceLimits))reject('norm_review_missing');
  const expected=[],references=[];
  for(const [k,b] of Object.entries(n.bounds)){
   if(!units.has(k)||!obj(b)||b.unit!==units.get(k)||!['daily','weekly-average'].includes(b.period)||!validSource(b.source)||!['hard','reference'].includes(b.kind)||b.min!==null&&(!finite(b.min)||b.min<0)||b.max!==null&&(!finite(b.max)||b.max<=0)||b.min!==null&&b.max!==null&&b.min>b.max||b.max!==null&&b.scope!=='food-total')reject('norm_bound_invalid');
   if(b.kind==='hard'&&b.min===null&&b.max===null)reject('norm_bound_invalid');
   if(b.kind==='hard'&&b.max!==null&&b.period!=='daily'&&!MACROS.includes(k))reject('hard_ceiling_period');
   const factor=b.period==='weekly-average'?7:1,row={id:k,unit:b.unit,period:b.period==='daily'?'day':'week',...(b.min!==null?{min:b.min*factor}:{}),...(b.max!==null?{max:b.max*factor}:{})};
   if((row.min!==undefined&&!finite(row.min))||(row.max!==undefined&&!finite(row.max)))reject('norm_bound_overflow');
   (b.kind==='hard'?expected:references).push(row);
  }
  for(const k of MACROS){const b=n.bounds[k],lim=native.limits[k];if(b?.kind!=='hard'||b.period!=='weekly-average'||!positive(b.min)||!positive(b.max)||!positive(lim?.min)||!positive(lim?.max)||b.min!==lim.min||b.max!==lim.max)reject('native_macro_interval_mismatch')}
  if(n.bounds.fib?.kind!=='reference'||!positive(n.bounds.fib.min)||!requiredHardNutrientIds.every(k=>{const b=n.bounds[k],p=requiredHardPolicy[k];return b?.kind==='hard'&&b.period===p.period&&(!p.min||positive(b.min))&&(!p.max||positive(b.max))}))reject('required_norm_policy_missing');
  const compare=(a,b)=>same([...a].sort((x,y)=>(x.period+':'+x.id).localeCompare(y.period+':'+y.id)),[...b].sort((x,y)=>(x.period+':'+x.id).localeCompare(y.period+':'+y.id)));
  if(!compare(m.limits,expected)||!compare(m.referenceLimits,references))reject('normalized_norm_bounds_mismatch');
  const ref='sha256:'+await sourceDigest(n);if(m.requirementsSource!==ref)reject('norm_source_ref_mismatch');registry[ref]=n;
 }
 return {ok:true,certified:false,activationAllowed:false,normRegistry:freeze(registry),verifiedProfile:freeze({profile,nativePeople,approvedNormMembers,requiredHardNutrientIds,requiredHardPolicy,normRef})};
}
