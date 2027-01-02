// Source-only general lane prototype. No activation, no transport, no label attestation.
// Uses the same finite compiler/recipe/pack/adaptation implementation as strict R3.1.
import {compileGeneralCompositionCatalog,validateRecipes,validatePack,evaluateAdaptedPack,V7,ROLES} from './nutrition-validator-general-r3.1-candidate.mjs';
import {canonicalSourceJSON,sourceDigest} from './r3-source-provenance-adapter-r3.1.mjs';
import {verifyR3NativeProfile} from './r3-native-admission-guard-r3.3.mjs';
const CAP='general-composition-v1',obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype,own=(o,k)=>Object.hasOwn(o,k),token=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=512,finite=x=>typeof x==='number'&&Number.isFinite(x),positive=x=>finite(x)&&x>0,hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),uniq=a=>new Set(a).size===a.length;
const exact=(x,k)=>obj(x)&&Object.keys(x).length===k.length&&k.every(a=>own(x,a));
const same=(a,b)=>canonicalSourceJSON(a)===canonicalSourceJSON(b);
const source=x=>obj(x)&&token(x.url)&&x.url.startsWith('https://')&&token(x.edition)&&token(x.record);
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
function reject(code){const e=new Error(code);e.code=code;throw e}
function freeze(x){if(x&&typeof x==='object'){for(const v of Object.values(x))freeze(v);Object.freeze(x)}return x}
const snap=x=>freeze(JSON.parse(canonicalSourceJSON(x)));
const brands=new WeakMap(),bundleBrands=new WeakMap(),planBrands=new WeakMap();
function assertNoneProfile(profile){if(!obj(profile)||profile.allergy!=='none'||profile.eligibilityReviewed!==true||profile.requiresSpecialDiet!==false||!Array.isArray(profile.legacyRestrictions)||profile.legacyRestrictions.length||!Array.isArray(profile.members)||!profile.members.length||profile.members.length>5||profile.members.some(m=>!obj(m)||!token(m.id)||m.requiresSpecialDiet!==false||m.requirementsComplete!==true||!Array.isArray(m.allergyGroups)||m.allergyGroups.length)||!uniq(profile.members.map(m=>m.id)))reject('general_profile_scope')}
function assertSelector(s){if(!exact(s,['version','meals','tier','allergen','allergenIds','style'])||s.version!==2||![3,4].includes(s.meals)||!['economy','basic','premium','vip'].includes(s.tier)||!['classic','healthy'].includes(s.style)||s.allergen!=='none'||!Array.isArray(s.allergenIds)||s.allergenIds.length)reject('general_selector_scope')}
function exactDefs(catalog,defs){if(!Array.isArray(defs)||defs.length!==67||defs.some(n=>!exact(n,['id','unit'])||!token(n.id)||!token(n.unit))||!uniq(defs.map(n=>n.id))||!same(catalog.nutrients.map(n=>[n.id,n.unit]).sort(),defs.map(n=>[n.id,n.unit]).sort()))reject('general_nutrient_schema')}
// Pin comes from independent immutable registry, never constructed from raw catalog supplied by caller.
// This fixture demonstrates capability separation only; actual independent source record still missing.
export async function normalizeGeneralCatalog({catalog,activeIndex,sourceRef,expectedNutrientDefs,verifyPinnedGeneralSource}={}){
 ({catalog,activeIndex,sourceRef,expectedNutrientDefs}=snap({catalog,activeIndex,sourceRef,expectedNutrientDefs}));
 if(typeof verifyPinnedGeneralSource!=='function'||!exact(sourceRef,['capability','compositionVersion','catalogDigest','activeIndexDigest','compositionProofDigest','approvalRef'])||sourceRef.capability!==CAP||sourceRef.compositionVersion!==catalog.version||!token(sourceRef.approvalRef)||!['catalogDigest','activeIndexDigest','compositionProofDigest'].every(k=>hex(sourceRef[k])))reject('general_source_ref');
 if(await sourceDigest(catalog)!==sourceRef.catalogDigest||await sourceDigest(activeIndex)!==sourceRef.activeIndexDigest)reject('general_source_digest');
 const approval=snap(await verifyPinnedGeneralSource());if(!exact(approval,['ref','status','compositionProofByProductId'])||!same(approval.ref,sourceRef)||!['verified_independent_general_source','synthetic_fixture'].includes(approval.status)||await sourceDigest(approval.compositionProofByProductId)!==sourceRef.compositionProofDigest)reject('general_source_not_pinned');
 exactDefs(catalog,expectedNutrientDefs);
 if(activeIndex.version!==V7||!Array.isArray(activeIndex.products)||!Array.isArray(activeIndex.archived)||!uniq(activeIndex.products.map(p=>p.id))||!uniq(activeIndex.archived)||!Array.isArray(catalog.products)||!catalog.products.length||!uniq(catalog.products.map(p=>p.id)))reject('general_identity_scope');
 const active=new Map(activeIndex.products.map(p=>[p.id,p])),archived=new Set(activeIndex.archived),proofs=approval.compositionProofByProductId;
 const compiled=compileGeneralCompositionCatalog(catalog,activeIndex,{approvedCompositionVersion:sourceRef.compositionVersion,compositionProofByProductId:proofs});if(!compiled.ok)reject('general_composition_review_failed');
 const registry={},reviews={},products=[];
 async function put(record){const ref='sha256:'+await sourceDigest(record);registry[ref]=record;return ref}
 for(const p of catalog.products){
  const proof=proofs[p.id],i=active.get(p.id);
  if(!i||archived.has(p.id)||p.archived===true||!token(p.name)||!token(p.foodForm)||!exact(proof,['status','productId','foodForm','active','archived','directMask','identitySource','compositionSource','marketSource','nutritionSource','marketReview','nutritionReview'])||proof.marketReview!=='independent_verified'||proof.nutritionReview!=='independent_verified'||!source(proof.marketSource)||!source(proof.nutritionSource)||!same(proof.marketSource,p.priceSource)||!same(proof.nutritionSource,p.nutrientSource)||!Number.isSafeInteger(i.allergens)||i.allergens<0||i.allergens>2047||(p.allergens&i.allergens)!==i.allergens||!date(p.priceDate)||!finite(p.pricePerKg)||p.pricePerKg<0||!token(p.priceRegion)||!obj(p.values)||Object.keys(p.values).length!==67||!expectedNutrientDefs.every(n=>own(p.values,n.id)))reject('general_product_review_invalid');
  const identityRef=await put({kind:'identity',productId:p.id,foodForm:p.foodForm,active:true,archived:false,activeIndexDigest:sourceRef.activeIndexDigest,source:proof.identitySource});
  const compositionRef=await put({kind:'direct-composition-not-label',productId:p.id,foodForm:p.foodForm,directMask:p.allergens,source:proof.compositionSource});
  const nutrientSource=await put({kind:'nutrient-base',productId:p.id,source:p.nutrientSource});
  const priceSource=await put({kind:'price',productId:p.id,pricePerKg:p.pricePerKg,date:p.priceDate,region:p.priceRegion,source:p.priceSource});
  // Preserve actual source status. Label source, when present, is documentary only, never complete label proof.
  const labelSource=source(p.allergenSource)?await put({kind:'reported-label-source-not-complete-review',productId:p.id,status:p.allergenReview,source:p.allergenSource}):null;
  const nutrientSources={};
  for(const n of expectedNutrientDefs){const v=p.values[n.id];if(v===null)continue;const e=p.evidence[n.id];nutrientSources[n.id]=await put({kind:'nutrient-field',productId:p.id,nutrientId:n.id,value:v,unit:n.unit,source:e.source??p.nutrientSource,evidence:e})}
  reviews[p.id]={capability:CAP,allergensComplete:false,identityRef,compositionRef,nutrientSources};
  products.push({id:p.id,name:p.name,foodForm:p.foodForm,allergenReview:p.allergenReview,allergenSource:labelSource,allergens:p.allergens,allergensComplete:false,compositionRef,values:p.values,nutrientSource,pricePerKg:p.pricePerKg,priceSource,priceRegion:p.priceRegion,priceDate:p.priceDate});
 }
 const normalized={capability:CAP,version:catalog.version,identityVersion:V7,nutrients:expectedNutrientDefs,products,sourceAdmission:{capability:CAP,status:approval.status,sourceRef,sourceRegistryDigest:await sourceDigest(registry)},sourceRegistry:registry};
 const out=freeze({capability:CAP,catalog:normalized,reviewByProductId:reviews,conversionDigest:await sourceDigest({catalog:normalized,reviewByProductId:reviews}),certified:false,activationAllowed:false});
 brands.set(out,{rawCatalog:catalog,activeIndex,compiled,approvalStatus:approval.status});return out;
}
// Exact independent recipe/pack/portion review records; no canonical lane duplicates or group fallback.
export async function admitGeneralBundle({normalized,recipes,packs,portionBounds,bundleRef,verifyPinnedBundle}={}){
 const b=brands.get(normalized);if(!b)reject('general_conversion_unbranded');
 ({recipes,packs,portionBounds,bundleRef}=snap({recipes,packs,portionBounds,bundleRef}));
 if(typeof verifyPinnedBundle!=='function'||!exact(bundleRef,['capability','catalogVersion','conversionDigest','manifestDigest','approvalRef'])||bundleRef.capability!==CAP||bundleRef.catalogVersion!==normalized.catalog.version||bundleRef.conversionDigest!==normalized.conversionDigest||!hex(bundleRef.manifestDigest)||!token(bundleRef.approvalRef)||!Array.isArray(recipes)||!recipes.length||!Array.isArray(packs)||!packs.length||!obj(portionBounds))reject('general_bundle_ref');
 const approval=snap(await verifyPinnedBundle());if(!exact(approval,['ref','status','recipeReviews','packReviews','portionBounds'])||!same(approval.ref,bundleRef)||!['verified_independent_general_bundle','synthetic_fixture'].includes(approval.status)||!same(portionBounds,approval.portionBounds)||await sourceDigest({recipeReviews:approval.recipeReviews,packReviews:approval.packReviews,portionBounds})!==bundleRef.manifestDigest)reject('general_bundle_not_pinned');
 async function bind(rows,reviews){if(!Array.isArray(reviews)||rows.length!==reviews.length||!uniq(rows.map(r=>r.id))||!uniq(reviews.map(r=>r.id)))reject('general_bundle_review_set');const map=new Map(reviews.map(r=>[r.id,r]));for(const row of rows){const r=map.get(row.id);if(!exact(r,['id','digest','reviewId'])||!hex(r.digest)||!token(r.reviewId)||r.digest!==await sourceDigest(row))reject('general_bundle_review_mismatch')}}
 await bind(recipes,approval.recipeReviews);await bind(packs,approval.packReviews);
 if(Object.keys(portionBounds).length!==recipes.length||recipes.some(r=>{const p=portionBounds[r.id];return !exact(p,['min','max'])||!positive(p.min)||!positive(p.max)||p.min>p.max||p.max>10}))reject('general_portion_review_missing');
 const rs=validateRecipes(recipes,b.compiled);if(!rs.ok)reject('general_recipe_invalid');
 const byId=new Map();for(const pack of packs){if(pack.allergy!=='none'||!Array.isArray(pack.days)||!pack.days.every((d,i)=>d.day===i+1&&Array.isArray(d.meals)&&d.meals.every((m,j)=>m.role===ROLES[j])))reject('general_pack_scope');const check=validatePack(pack,rs);if(!check.ok)reject('general_pack_invalid');byId.set(pack.id,check)}
 const proofStatus=freeze({source:normalized.catalog.sourceAdmission.status,bundle:approval.status,synthetic:normalized.catalog.sourceAdmission.status==='synthetic_fixture'||approval.status==='synthetic_fixture'});
 const out=freeze({capability:CAP,normalized,recipes,packs,portionBounds,bundleRef,proofStatus,certified:false,activationAllowed:false});bundleBrands.set(out,{compiled:b.compiled,byId,packReviews:new Map(approval.packReviews.map(r=>[r.id,r.reviewId])),recipeReviews:new Map(approval.recipeReviews.map(r=>[r.id,r.reviewId])),approvalStatus:approval.status});return out;
}
// Independent local native profile + exact shared finite adaptation verification. No solver.
// Member portions are supplied by existing bounded adapter, not generated in this module.
export async function verifyGeneralPlan({bundle,selector,packId,profileArgs,portionsByMemberId}={}){
 const b=bundleBrands.get(bundle);if(!b)reject('general_bundle_unbranded');
 const {verifyPinnedNormRef,...raw}=profileArgs||{};({selector,packId,portionsByMemberId}=snap({selector,packId,portionsByMemberId}));const p=snap(raw);
 assertSelector(selector);assertNoneProfile(p.profile);exactDefs(bundle.normalized.catalog,p.expectedNutrientDefs);
 const pack=b.byId.get(packId);if(!pack||pack.pack.tier!==selector.tier||pack.pack.style!==selector.style||pack.pack.mealsPerDay!==selector.meals)reject('general_plan_scope');
 const verified=await verifyR3NativeProfile({...p,verifyPinnedNormRef});const vp=verified.verifiedProfile;
 if(!obj(portionsByMemberId)||Object.keys(portionsByMemberId).length!==vp.profile.members.length||vp.profile.members.some(m=>!obj(portionsByMemberId[m.id])))reject('general_portion_roster');
 const household=vp.approvedNormMembers.map(n=>({id:n.id,allergy:'none',unsupportedCondition:false,portions:portionsByMemberId[n.id],bounds:n.bounds,normReview:n.normReview,normSource:n.normSource}));
 const result=evaluateAdaptedPack(pack,b.compiled,household,{expectedRosterIds:vp.profile.members.map(m=>m.id),portionBounds:bundle.portionBounds});
 if(!result.ok)reject('general_adaptation_invalid');
 const out=freeze({capability:CAP,selector,proofStatus:bundle.proofStatus,packId,weekReviewId:b.packReviews.get(packId),verifiedProfile:vp,adapted:result,sourceCatalog:bundle.normalized.catalog,reviewByProductId:bundle.normalized.reviewByProductId,allergensCompleteAsserted:false,certified:false,activationAllowed:false});planBrands.set(out,{bundle,pack,portionsByMemberId});return out;
}

// Pure candidate bridge input, not a native application state writer. Never expose a strict-compatible index.
// Native app still must independently verify numeric records, exact member portions, limits and transaction scope.
export async function makeGeneralNativeBridgeInput(verifiedPlan){
 const b=planBrands.get(verifiedPlan);if(!b)reject('general_plan_unbranded');
 const {bundle,pack,portionsByMemberId}=b,people=verifiedPlan.verifiedProfile.profile.members;
 const sourceRows=new Map(verifiedPlan.sourceCatalog.products.map(p=>[p.id,p]));
 const dayMeals=pack.pack.days.map(day=>({day:day.day,meals:day.meals.map(m=>{
  const recipe=bundle.recipes.find(r=>r.id===m.recipeId);
  return {role:m.role,recipeId:m.recipeId,memberPortions:people.map(person=>({memberId:person.id,scale:portionsByMemberId[person.id][day.day+':'+m.role],ingredients:recipe.ingredients.map(i=>{
   const product=sourceRows.get(i.productId),grams=i.grams*portionsByMemberId[person.id][day.day+':'+m.role];if(!product||!positive(grams))reject('general_bridge_ingredient_invalid');
   const review=verifiedPlan.reviewByProductId[i.productId];if(review.capability!==CAP||review.allergensComplete!==false||review.compositionRef!==product.compositionRef)reject('general_bridge_product_scope');
   return {productId:i.productId,grams,allergenMask:product.allergens,allergenReview:product.allergenReview,allergenSource:product.allergenSource,allergensComplete:false,compositionRef:review.compositionRef,identityRef:review.identityRef,nutrientSources:review.nutrientSources};
  })}))};
 })}));
 const binding={admissionMode:CAP,selector:verifiedPlan.selector,proofStatus:verifiedPlan.proofStatus,packId:verifiedPlan.packId,weekReviewId:verifiedPlan.weekReviewId,conversionDigest:bundle.normalized.conversionDigest,bundleManifestDigest:bundle.bundleRef.manifestDigest,normDigest:verifiedPlan.verifiedProfile.normRef.digest,memberIds:people.map(m=>m.id),dayMeals};
 return freeze({admissionMode:CAP,proofStatus:verifiedPlan.proofStatus,selector:verifiedPlan.selector,capabilityDigest:await sourceDigest(binding),binding,sourceCatalog:verifiedPlan.sourceCatalog,reviewByProductId:verifiedPlan.reviewByProductId,adapted:verifiedPlan.adapted,activationAllowed:false,canPersist:false});
}

// Branded review-only details accessor; no pack ranking/fingerprint implied.
export function getGeneralNativeReviewedDetails(verifiedPlan){
 const b=planBrands.get(verifiedPlan);if(!b)reject('general_plan_unbranded');
 const reviewed=bundleBrands.get(b.bundle);if(!reviewed)reject('general_bundle_unbranded');
 const ids=[...new Set(b.pack.pack.days.flatMap(d=>d.meals.map(m=>m.recipeId)))];
 return freeze({pack:b.pack.pack,weekReviewId:reviewed.packReviews.get(b.pack.pack.id),
 recipeDetails:ids.map(id=>({...b.bundle.recipes.find(r=>r.id===id),reviewId:reviewed.recipeReviews.get(id)})),
 activationAllowed:false,canPersist:false});
}
