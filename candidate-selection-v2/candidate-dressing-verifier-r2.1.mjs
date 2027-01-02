// Separate optional measured dressing verifier. Does not extend canonical pack/index or change prepared result.
// A real provider must pin exact release and policy digest; no default approvals, no network/collection mutation.
import {getPreparedReleaseRef} from './candidate-client-lane.mjs';
const DRESSINGS=Object.freeze({plain:null,sunflower_oil_7:{id:'sunoil',grams:7},olive_oil_7:{id:'oliveoil',grams:7},sour_cream_15_20:{id:'sourcream',grams:20}});
const RELEASE_KEYS=['releaseId','catalogVersion','catalogHash','recipeManifestHash','reviewManifestHash'];
const RK=[...RELEASE_KEYS,'packId','weekReviewId','policyHash'],EPS=1e-8;
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const own=(o,k)=>Object.hasOwn(o,k),plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const exact=(x,k)=>plain(x)&&Object.keys(x).length===k.length&&k.every(a=>own(x,a));
const token=(x,max=512)=>typeof x==='string'&&x.length>0&&x.length<=max;
const uniq=a=>new Set(a).size===a.length,same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function reject(code){const e=new Error(code);e.code=code;throw e}
function freeze(x){if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const v of Object.values(x))freeze(v);Object.freeze(x)}return x}
function parse(bytes){
 if(!(bytes instanceof Uint8Array)||!bytes.byteLength||bytes.byteLength>1024*1024)reject('invalid_dressing_bytes');
 let source,doc;try{source=new TextDecoder('utf-8',{fatal:true}).decode(bytes);doc=JSON.parse(source)}catch{reject('invalid_dressing_json')}
 const stack=[];for(let i=0;i<source.length;i++){let c=source[i];if(c==='{'||c==='['){stack.push(c==='{'?new Set():null);continue}if(c==='}'||c===']'){stack.pop();continue}if(c!=='"')continue;let start=i;for(i++;i<source.length;i++){if(source[i]==='\\'){i++;continue}if(source[i]==='"')break}let j=i+1;while(j<source.length&&/\s/.test(source[j]))j++;let top=stack.at(-1);if(top instanceof Set&&source[j]===':'){let k=JSON.parse(source.slice(start,i+1));if(top.has(k))reject('duplicate_dressing_key');top.add(k)}}
 return doc;
}
async function digest(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('')}
function ingredientMap(r){if(!Array.isArray(r.ingredients)||!r.ingredients.length||r.ingredients.some(i=>!token(i.productId)||!Number.isFinite(i.grams)||i.grams<=0)||!uniq(r.ingredients.map(i=>i.productId)))reject('invalid_variant_ingredients');return new Map(r.ingredients.map(i=>[i.productId,i.grams]))}
function sameDeltas(base,variant,addition){
 const expect=ingredientMap(base),actual=ingredientMap(variant);if(addition)expect.set(addition.id,(expect.get(addition.id)||0)+addition.grams);
 return actual.size===expect.size&&[...expect].every(([id,g])=>actual.has(id)&&Math.abs(actual.get(id)-g)<=EPS)&&Math.abs([...actual.values()].reduce((a,b)=>a+b,0)-variant.servingGrams)<=EPS;
}
export async function verifyDressingManifest({prepared,expectedReleaseRef,policyRef,manifestBytes,verifyPinnedPolicyRef}={}){
 if(!prepared?.selection?.ok||!Array.isArray(prepared.selection.people)||!prepared.selection.people.length||!prepared.index||!prepared.catalog||!exact(expectedReleaseRef,RELEASE_KEYS)||!token(expectedReleaseRef.releaseId)||!token(expectedReleaseRef.catalogVersion)||!RELEASE_KEYS.slice(2).every(k=>hex(expectedReleaseRef[k]))||typeof verifyPinnedPolicyRef!=='function'||!exact(policyRef,RK)||!['releaseId','catalogVersion','packId','weekReviewId'].every(k=>token(policyRef[k]))||!['catalogHash','recipeManifestHash','reviewManifestHash','policyHash'].every(k=>hex(policyRef[k])))reject('invalid_dressing_context');
 const branded=getPreparedReleaseRef(prepared);if(!branded||!RELEASE_KEYS.every(k=>branded[k]===expectedReleaseRef[k]))reject('prepared_release_not_branded');
 const pack=prepared.index.getPack(prepared.selection.packId);
 if(!pack||!RELEASE_KEYS.every(k=>policyRef[k]===expectedReleaseRef[k])||policyRef.catalogVersion!==prepared.catalog.version||policyRef.packId!==pack.id||policyRef.weekReviewId!==pack.weekReviewId)reject('dressing_scope_mismatch');
 const pinned=await verifyPinnedPolicyRef(freeze({...policyRef}));
 if(!exact(pinned,RK)||!RK.every(k=>pinned[k]===policyRef[k]))reject('dressing_policy_untrusted');
 if(!(manifestBytes instanceof Uint8Array)||!manifestBytes.byteLength||manifestBytes.byteLength>1024*1024)reject('invalid_dressing_bytes');
 const bytes=new Uint8Array(manifestBytes);if(await digest(bytes)!==policyRef.policyHash)reject('dressing_digest_mismatch');
 const doc=parse(bytes);
 if(!exact(doc,['schema',...RELEASE_KEYS,'packId','weekReviewId','policy','groups','variantRecipes','plainEvidenceByGroupId'])||doc.schema!=='racion-dressing-policy-manifest-v1'||![...RELEASE_KEYS,'packId','weekReviewId'].every(k=>doc[k]===policyRef[k]))reject('dressing_manifest_scope');
 const {policy,groups,variantRecipes,plainEvidenceByGroupId}=doc;
 if(!exact(policy,['version','approved','reviewId','packId','weekReviewId','catalogVersion','mode','slots'])||policy.version!==1||policy.approved!==true||!token(policy.reviewId)||policy.packId!==pack.id||policy.weekReviewId!==pack.weekReviewId||policy.catalogVersion!==prepared.catalog.version||policy.mode!=='independent-exact-native-revalidate'||!Array.isArray(policy.slots)||!policy.slots.length||policy.slots.length>7*pack.mealsPerDay)reject('unreviewed_dressing_policy');
 if(!Array.isArray(groups)||!groups.length||!uniq(groups.map(g=>g.id))||!Array.isArray(variantRecipes)||!uniq(variantRecipes.map(v=>v.id)))reject('invalid_dressing_groups');
 if(!plain(plainEvidenceByGroupId)||Object.keys(plainEvidenceByGroupId).length!==groups.length||!groups.every(g=>own(plainEvidenceByGroupId,g.id)))reject('plain_evidence_missing');
 const gm=new Map(),vm=new Map(variantRecipes.map(v=>[v.id,v])),usedGroups=new Set(),usedVariants=new Set(),usedSlots=new Set();
 for(const g of groups){
  if(!exact(g,['id','approved','reviewId','baseRecipeId','role','recipeStem','baseIngredients','options'])||!token(g.id)||g.approved!==true||!token(g.reviewId)||!token(g.baseRecipeId)||g.recipeStem!==g.baseRecipeId||!Array.isArray(g.options)||!g.options.length||!uniq(g.options.map(o=>o.id)))reject('unreviewed_dressing_group');
  const base=prepared.index.getRecipe(g.baseRecipeId);if(!base||base.role!==g.role||base.catalog!=='standard'||!token(base.qualityReviewId))reject('dressing_base_recipe_mismatch');
  const plainEvidence=plainEvidenceByGroupId[g.id],baseIds=base.ingredients.map(i=>i.productId).sort();
  if(!same(baseIds,['cucumber','tomato']))reject('plain_base_not_undressed');
  if(!Array.isArray(g.baseIngredients)||g.baseIngredients.some(i=>!exact(i,['productId','grams']))||!same(g.baseIngredients,base.ingredients.map(i=>({productId:i.productId,grams:i.grams})))||base.ingredients.some(i=>!Number.isFinite(i.grams)||i.grams<=0))reject('plain_ingredient_binding');
  if(!exact(plainEvidence,['reviewId','baseReviewId','baseRecipeId','measuredPlain','undressed','ingredientIds'])||plainEvidence.reviewId!==g.reviewId||plainEvidence.baseReviewId!==base.qualityReviewId||plainEvidence.baseRecipeId!==base.id||plainEvidence.measuredPlain!==true||plainEvidence.undressed!==true||!Array.isArray(plainEvidence.ingredientIds)||!same([...plainEvidence.ingredientIds].sort(),baseIds)||baseIds.some(id=>id==='yogurt'||Object.values(DRESSINGS).some(d=>d?.id===id)))reject('plain_base_not_undressed');
  const options=new Map();
  for(const o of g.options){
   if(!exact(o,['id','recipeId','reviewId','approved'])||!own(DRESSINGS,o.id)||!token(o.reviewId)||o.approved!==true)reject('unreviewed_dressing_option');
   if(o.id==='plain'){if(o.recipeId!==base.id||o.reviewId!==base.qualityReviewId)reject('plain_recipe_mismatch');}
   else{
    if(o.recipeId!==g.recipeStem+'--'+o.id||usedVariants.has(o.recipeId))reject('variant_identity_mismatch');
    const v=vm.get(o.recipeId);if(!exact(v,['id','title','role','activeMinutes','totalMinutes','servingGrams','ingredients','steps','portionScale','catalog','qualityReviewId'])||v.catalog!=='standard'||v.qualityReviewId!==o.reviewId||v.role!==base.role||!token(v.title)||!Array.isArray(v.steps)||!v.steps.length||v.steps.some(s=>!token(s,4096))||!Number.isFinite(v.activeMinutes)||!Number.isFinite(v.totalMinutes)||v.activeMinutes<=0||v.activeMinutes>v.totalMinutes||v.totalMinutes>(base.role==='breakfast'?30:base.role==='snack'?20:60)||v.totalMinutes<(base.role==='breakfast'?10:base.role==='snack'?0:20)||!Number.isFinite(v.servingGrams)||v.servingGrams<=0||!exact(v.portionScale,['min','max'])||!Number.isFinite(v.portionScale.min)||!Number.isFinite(v.portionScale.max)||v.portionScale.min<=0||v.portionScale.min>1||v.portionScale.max<1)reject('unreviewed_variant');
    if(prepared.index.getRecipe(v.id)||!sameDeltas(base,v,DRESSINGS[o.id]))reject('variant_ingredient_delta');
    for(const i of v.ingredients){const p=prepared.index.getProduct(i.productId);if(!p||p.allergensComplete!==true||pack.allergy!=='none'&&p.allergenGroups.includes(pack.allergy))reject('variant_product_or_allergy');}
    usedVariants.add(v.id);
   }
   options.set(o.id,o);
  }
  if(!options.has('plain'))reject('missing_plain_option');gm.set(g.id,{g,options,used:new Set()});
 }
 for(const s of policy.slots){
  if(!exact(s,['day','role','baseRecipeId','groupId','allowedOptionIds'])||!Number.isInteger(s.day)||s.day<1||s.day>7||!token(s.role)||!token(s.baseRecipeId)||!Array.isArray(s.allowedOptionIds)||!s.allowedOptionIds.includes('plain')||!uniq(s.allowedOptionIds)||usedSlots.has(s.day+':'+s.role))reject('invalid_dressing_slot');
  const m=pack.days[s.day-1].meals.find(m=>m.role===s.role),group=gm.get(s.groupId);
  if(!m||m.recipeId!==s.baseRecipeId||!group||group.g.baseRecipeId!==s.baseRecipeId||group.g.role!==s.role||s.allowedOptionIds.some(id=>!group.options.has(id)))reject('dressing_slot_scope');
  usedSlots.add(s.day+':'+s.role);usedGroups.add(s.groupId);
  for(const id of s.allowedOptionIds){group.used.add(id);if(id==='plain')continue;const v=vm.get(group.options.get(id).recipeId);
   for(const person of prepared.selection.people){const meal=person.days[s.day-1].meals.find(m=>m.role===s.role);if(!meal||!Number.isFinite(meal.scale)||meal.scale<v.portionScale.min||meal.scale>v.portionScale.max)reject('variant_portion_scope');}
  }
 }
 if(usedGroups.size!==groups.length||usedVariants.size!==variantRecipes.length||[...gm.values()].some(g=>g.used.size!==g.options.size))reject('unreferenced_dressing_option');
 const frozen=freeze({dressingPolicy:policy,dressingGroups:groups,dressingVariantRecipes:variantRecipes});
 // Callback carries exact verified bytes-derived content only. Native verifier still validates full plan after any choice.
 const verifyTrustedPolicy=async ({policy:p,groups:g,variantRecipes:v,packId,weekReviewId,catalogVersion}={})=>({ok:packId===pack.id&&weekReviewId===pack.weekReviewId&&catalogVersion===prepared.catalog.version&&same(p,frozen.dressingPolicy)&&same(g,frozen.dressingGroups)&&same(v,frozen.dressingVariantRecipes),reviewId:policy.reviewId,catalogVersion:prepared.catalog.version});
 return Object.freeze({...frozen,verifyTrustedPolicy});
}
