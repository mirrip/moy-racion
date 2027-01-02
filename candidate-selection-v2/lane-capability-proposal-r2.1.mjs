// Architecture prototype only. Separate product proof dimensions; do not coerce general proof into allergensComplete.
// Existing pack selector/native admission remain strict and unchanged until an independently reviewed migration.
import {sourceDigest,canonicalSourceJSON} from './r3-source-provenance-adapter-r3.1.mjs';
const GROUP_MASK=Object.freeze({milk:3,egg:4,nuts:24,fish:96});
const own=(o,k)=>Object.hasOwn(o,k),obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),token=x=>typeof x==='string'&&x.trim().length>0&&x.length<=512&&x===x.trim();
const id=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9_-]{0,95}$/.test(x),uniq=a=>new Set(a).size===a.length,finite=x=>typeof x==='number'&&Number.isFinite(x);
const sameSet=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&uniq(a)&&uniq(b)&&a.every(x=>b.includes(x));
const exact=(x,k)=>obj(x)&&Object.keys(x).length===k.length&&k.every(a=>own(x,a));
const fail=code=>({ok:false,code,certified:false});
const isoDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const freeze=x=>{if(x&&typeof x==='object'){for(const v of Object.values(x))freeze(v);Object.freeze(x)}return x};
const snapshot=x=>freeze(JSON.parse(canonicalSourceJSON(x)));
const REF_KEYS=['releaseId','catalogVersion','packId','weekReviewId','recipeIds','productIds'];
function checkLocalCapability({selector,profile,packProof,trustedPackRef,products,expectedNutrientDefs}={}){
 if(!obj(selector)||!obj(profile)||!obj(packProof)||!Array.isArray(products)||!products.length||products.some(p=>!obj(p)||!id(p.id))||!uniq(products.map(p=>p.id)))return fail('invalid_capability_input');
 if(!Array.isArray(expectedNutrientDefs)||expectedNutrientDefs.length!==67||expectedNutrientDefs.some(n=>!obj(n)||!id(n.id)||!token(n.unit))||!uniq(expectedNutrientDefs.map(n=>n.id)))return fail('invalid_nutrient_schema');
 const units=new Map(expectedNutrientDefs.map(n=>[n.id,n.unit]));
 if(!['kcal','p','f','c','fib'].every(k=>units.has(k)))return fail('invalid_nutrient_schema');
 if(!exact(trustedPackRef,REF_KEYS)||REF_KEYS.slice(0,4).some(k=>!token(trustedPackRef[k])||packProof[k]!==trustedPackRef[k])||!Array.isArray(trustedPackRef.recipeIds)||!trustedPackRef.recipeIds.length||!trustedPackRef.recipeIds.every(id)||!sameSet(trustedPackRef.recipeIds,packProof.recipeIds)||!sameSet(trustedPackRef.productIds,packProof.productIds)||!sameSet(trustedPackRef.productIds,products.map(p=>p.id)))return fail('pack_reference_mismatch');
 if(!exact(selector,['version','meals','tier','allergen','allergenIds','style'])||selector.version!==2||![3,4].includes(selector.meals)||!['economy','basic','premium','vip'].includes(selector.tier)||!['classic','healthy'].includes(selector.style))return fail('invalid_selector');
 const group=selector.allergen,none=group==='none';if(!none&&!own(GROUP_MASK,group))return fail('unsupported_group');
 const expectedIds={none:[],milk:['milk'],egg:['eggs'],nuts:['nuts','peanut'],fish:['fish','seafood']}[group];if(!sameSet(selector.allergenIds,expectedIds))return fail('invalid_selector');
 const capability=none?'general-composition-v1':'group-label-reviewed-v1';
 if(packProof.capability!==capability||packProof.allergy!==group||packProof.tier!==selector.tier||packProof.meals!==selector.meals||packProof.style!==selector.style||packProof.approved!==true||!token(packProof.reviewId))return fail('pack_capability_mismatch');
 if(profile.eligibilityReviewed!==true||profile.requiresSpecialDiet!==false||!Array.isArray(profile.legacyRestrictions)||profile.legacyRestrictions.length!==0||profile.allergy!==group||!Array.isArray(profile.members)||!profile.members.length||profile.members.length>5||profile.members.some(m=>!obj(m)||!token(m.id))||!uniq(profile.members.map(m=>m.id)))return fail('unsupported_profile');
 const required=new Set(['kcal','p','f','c','fib']);
 for(const m of profile.members){
  if(m.requirementsComplete!==true||!token(m.requirementsSource)||m.requiresSpecialDiet!==false||!Array.isArray(m.allergyGroups)||m.allergyGroups.length>1||m.allergyGroups.some(g=>none||g!==group)||!Array.isArray(m.limits)||!m.limits.length)return fail('unsupported_member');
  const seen=new Set();
  for(const l of m.limits){const key=l?.period+'|'+l?.id+'|'+l?.unit;if(!obj(l)||!id(l.id)||units.get(l.id)!==l.unit||!['day','week'].includes(l.period)||seen.has(key)||l.min===undefined&&l.max===undefined||l.min!==undefined&&(!finite(l.min)||l.min<0)||l.max!==undefined&&(!finite(l.max)||l.max<=0)||l.min!==undefined&&l.max!==undefined&&l.min>l.max)return fail('invalid_requirements');seen.add(key);required.add(l.id);}
  if(!['kcal','p','f','c'].every(k=>m.limits.some(l=>l.id===k&&l.period==='week'&&finite(l.min)&&l.min>0&&finite(l.max)&&l.max>=l.min)))return fail('missing_macro_bounds');
 }
 if(!none&&!profile.members.some(m=>m.allergyGroups.includes(group)))return fail('unsupported_profile');
 for(const p of products){
  const review=p.sourceReview;
  // This is a separate approved composition/price source proof, NOT a known-allergen-free or label claim.
  if(!token(p.foodForm)||p.archived!==false||review?.foodForm!==p.foodForm||review?.identityReviewed!==true||review.foodFormReviewed!==true||review.compositionReviewed!==true||review.numericSourceReviewed!==true||review.priceReviewed!==true||review.directCompositionMaskReviewed!==true||!token(review.reviewId)||!token(review.identityEvidenceRef)||!token(review.compositionEvidenceRef)||!token(review.numericEvidenceRef)||!token(review.priceEvidenceRef)||!Number.isSafeInteger(p.allergens)||p.allergens<0||p.allergens>2047||!finite(p.pricePerKg)||!finite(p.pricePerKg*2000)||p.pricePerKg<0||!token(p.priceRegion)||!isoDate(p.priceDate)||!obj(p.values)||Object.keys(p.values).length!==67||!expectedNutrientDefs.every(n=>own(p.values,n.id))||!obj(review.nutrientSources))return fail('composition_or_source_unreviewed');
  for(const [k,v] of Object.entries(p.values)){if(v!==null&&(!finite(v)||v<0||!finite(v*2000)||!token(review.nutrientSources[k])))return fail('numeric_source_invalid')}
  for(const k of required)if(p.values[k]===null||!finite(p.values[k])||p.values[k]<0||!token(review.nutrientSources[k]))return fail('required_nutrient_unknown');
  if(none){
   // No label attestation is sought for a profile without any declared allergy/special diet.
   // Preserve the actual unknown label status; never synthesize allergensComplete.
   if(!['unverified','verified'].includes(p.allergenReview)||p.allergenReview==='unverified'&&p.allergensComplete===true)return fail('unknown_or_inconsistent_label_status');
  }else{
   // Current group-specific strict gate: actual group proof plus underlying complete label/hidden/cross-contact review.
   const proof=p.groupLabelProof?.[group],allowedGroups=Object.keys(GROUP_MASK);
   if(p.allergenReview!=='verified'||p.allergensComplete!==true||!token(p.allergenSource)||!exact(proof,['status','group','packagingEvidenceRef','hiddenIngredientEvidenceRef','crossContactEvidenceRef','foodFormRef','crossContactGroups','unresolvedPotentialGroups'])||proof.status!=='verified'||proof.group!==group||!token(proof.packagingEvidenceRef)||!token(proof.hiddenIngredientEvidenceRef)||!token(proof.crossContactEvidenceRef)||proof.foodFormRef!==review.identityEvidenceRef||![proof.crossContactGroups,proof.unresolvedPotentialGroups].every(a=>Array.isArray(a)&&uniq(a)&&a.every(g=>allowedGroups.includes(g))))return fail('group_label_evidence_missing');
   if((p.allergens&GROUP_MASK[group])!==0||proof.crossContactGroups.includes(group)||proof.unresolvedPotentialGroups.includes(group))return fail('group_allergen_present_or_unresolved');
  }
 }
 return {ok:true,certified:false,capability,labelVariabilityAcknowledgementRequired:none?'ordinary_product_variability':'check_actual_label_and_cross_contact',allergensCompleteAsserted:false,requiresExactNativeNutrientAndPortionVerification:true};
}

// No production/general activation. Provider must independently resolve an approved immutable release;
// never build this pin from supplied request data. Synthetic status only exercises the shape.
export async function checkLaneCapability(input={}){
 try{
  if(typeof input.verifyPinnedCapability!=='function')return fail('capability_pin_missing');
  const {verifyPinnedCapability,...raw}=input,x=snapshot(raw);
  const local=checkLocalCapability(x);if(!local.ok)return local;
  const {capabilityRef,packProof,trustedPackRef,products,expectedNutrientDefs,activeIdentity,selector,profile,sourceRegistry}=x;
  if(!exact(capabilityRef,['releaseId','catalogVersion','packId','digest','approvalRef'])||!sha(capabilityRef.digest)||!token(capabilityRef.approvalRef)||['releaseId','catalogVersion','packId'].some(k=>capabilityRef[k]!==trustedPackRef[k]))return fail('invalid_capability_ref');
  const approved=snapshot(await verifyPinnedCapability());
  if(!exact(approved,['ref','status'])||!['verified_independent_capability','synthetic_fixture'].includes(approved.status)||canonicalSourceJSON(approved.ref)!==canonicalSourceJSON(capabilityRef))return fail('capability_not_pinned');
  const digest=await sourceDigest({packProof,trustedPackRef,products,expectedNutrientDefs,activeIdentity,selector,sourceRegistry});
  if(digest!==capabilityRef.digest)return fail('capability_digest_mismatch');
  if(!obj(activeIdentity)||!sameSet(Object.keys(activeIdentity),products.map(p=>p.id))||!obj(sourceRegistry))return fail('identity_proof_missing');
  for(const [ref,r] of Object.entries(sourceRegistry))if(ref!=='sha256:'+await sourceDigest(r))return fail('source_digest_mismatch');
  const record=(ref,p,kind)=>{const r=sourceRegistry[ref];return obj(r)&&r.kind===kind&&r.productId===p.id&&r.foodForm===p.foodForm&&token(r.sourceRef)?r:null};
  for(const p of products){
   const a=activeIdentity[p.id],r=p.sourceReview;
   if(!exact(a,['id','active','archived','foodForm','allergens','identityEvidenceRef'])||a.id!==p.id||a.active!==true||a.archived!==false||a.foodForm!==p.foodForm||a.allergens!==p.allergens||a.identityEvidenceRef!==r.identityEvidenceRef)return fail('identity_proof_mismatch');
   for(const [k,kind] of [['identityEvidenceRef','identity'],['compositionEvidenceRef','composition'],['numericEvidenceRef','nutrient-base'],['priceEvidenceRef','price']])if(!record(r[k],p,kind))return fail('source_record_mismatch');
   const price=sourceRegistry[r.priceEvidenceRef];if(price.pricePerKg!==p.pricePerKg||price.region!==p.priceRegion||price.date!==p.priceDate)return fail('source_record_mismatch');
   const comp=sourceRegistry[r.compositionEvidenceRef];if(comp.allergens!==p.allergens)return fail('source_record_mismatch');
   for(const [k,v] of Object.entries(p.values)){if(v===null){if(own(r.nutrientSources,k))return fail('source_record_mismatch');continue}const q=record(r.nutrientSources[k],p,'nutrient-field');if(!q||q.nutrientId!==k||q.value!==v||q.unit!==expectedNutrientDefs.find(n=>n.id===k)?.unit||!token(q.method)||!token(q.recordId))return fail('source_record_mismatch')}
   if(selector.allergen!=='none'){const g=p.groupLabelProof[selector.allergen];for(const [k,kind] of [['packagingEvidenceRef','packaging'],['hiddenIngredientEvidenceRef','hidden-ingredient'],['crossContactEvidenceRef','cross-contact']]){const q=record(g[k],p,kind);if(!q||q.group!==selector.allergen||kind==='cross-contact'&&(!sameSet(q.crossContactGroups,g.crossContactGroups)||!sameSet(q.unresolvedPotentialGroups,g.unresolvedPotentialGroups)))return fail('source_record_mismatch')}}
  }
  return {...local,eligibleForReview:false,activationAllowed:false,verifiedCapability:freeze({capabilityRef,selector,products,activeIdentity,sourceRegistry,profile})};
 }catch{return fail('invalid_capability_input')}
}
