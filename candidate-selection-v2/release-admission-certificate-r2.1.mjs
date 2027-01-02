// Offline trusted release admission gate. Produces a review certificate and exact staging rows,
// NEVER sends SQL, seals a release, activates a pointer, or treats mock evidence as real approval.
import {decodeReviewedBundle} from './candidate-client-lane.mjs';
import {coverageReportByTier} from './coverage-by-tier.mjs';
const RK=['releaseId','catalogVersion','catalogHash','recipeManifestHash','reviewManifestHash'];
const own=(o,k)=>Object.hasOwn(o,k),plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const exact=(x,k)=>plain(x)&&Object.keys(x).length===k.length&&k.every(a=>own(x,a));
const token=(x,max=512)=>typeof x==='string'&&x.length>0&&x.length<=max;
const digestHex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
function reject(code){const e=new Error(code);e.code=code;throw e}
export function canonicalJSON(x){
 if(x===null||typeof x==='boolean'||typeof x==='string'||typeof x==='number'&&Number.isFinite(x))return JSON.stringify(x);
 if(Array.isArray(x))return '['+x.map(canonicalJSON).join(',')+']';
 if(plain(x))return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonicalJSON(x[k])).join(',')+'}';
 reject('invalid_canonical_value');
}
export async function recordDigest(x){const b=new TextEncoder().encode(canonicalJSON(x));return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(n=>n.toString(16).padStart(2,'0')).join('')}
function freeze(x){if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const v of Object.values(x))freeze(v);Object.freeze(x)}return x}
function same(a,b){return canonicalJSON(a)===canonicalJSON(b)}
function requireExactMap(map,ids){if(!plain(map)||Object.keys(map).length!==ids.length||!ids.every(id=>own(map,id)))reject('approval_record_set_mismatch')}
function semanticMultiset(pack,keys){return pack.days.flatMap(d=>d.meals.map(m=>m.role+'|'+keys[m.recipeId])).sort()}
function differences(a,b){const counts=new Map();for(const k of b)counts.set(k,(counts.get(k)||0)+1);let changed=0;for(const k of a){let n=counts.get(k)||0;if(n>0)counts.set(k,n-1);else changed++;}return changed}
export async function buildAdmissionCertificate({refs,docs,expectedNutrientDefs,targetByTier,declaredComplete,verifyPinnedRelease,verifyIndependentAdmission}={}){
 if(!exact(refs,RK)||typeof declaredComplete!=='boolean'||typeof verifyPinnedRelease!=='function'||typeof verifyIndependentAdmission!=='function')reject('invalid_admission_request');
 refs=freeze(JSON.parse(JSON.stringify(refs)));targetByTier=freeze(JSON.parse(JSON.stringify(targetByTier)));
 const pinned=await verifyPinnedRelease(freeze({...refs}));if(!exact(pinned,RK)||!RK.every(k=>pinned[k]===refs[k]))reject('release_not_pinned');
 // Verifier queried by immutable release ref ONLY; it must return pre-existing approved record digests, not echo computed rows.
 const untrustedEvidence=await verifyIndependentAdmission(freeze({...refs}));
 let evidence;try{evidence=freeze(JSON.parse(JSON.stringify(untrustedEvidence)))}catch{reject('admission_evidence_missing_or_mismatch')}
 const keys=[...RK,'status','approvalRef','ownerSampleApprovalRef','independentEditorialReviewRef','semanticCoverageReviewRef','nutritionSafetyReviewRef','allergySafetyReviewRef','tierTargetApprovalRef','targetByTier','declaredComplete','approvedProductDigests','approvedRecipeDigests','approvedPackDigests','semanticRecipeKeys','semanticMinChangedByMeals'];
 if(!exact(evidence,keys)||!RK.every(k=>evidence[k]===refs[k])||!['verified_reviewed_release','synthetic_fixture'].includes(evidence.status)||!['approvalRef','ownerSampleApprovalRef','independentEditorialReviewRef','semanticCoverageReviewRef','nutritionSafetyReviewRef','allergySafetyReviewRef','tierTargetApprovalRef'].every(k=>token(evidence[k]))||!same(evidence.targetByTier,targetByTier)||evidence.declaredComplete!==declaredComplete)reject('admission_evidence_missing_or_mismatch');
 const min=evidence.semanticMinChangedByMeals;if(!exact(min,['3','4'])||![3,4].every(n=>Number.isInteger(min[n])&&min[n]>=1&&min[n]<=7*n))reject('invalid_editorial_novelty_policy');
 const {catalog,recipe,review,index}=await decodeReviewedBundle(refs,docs,expectedNutrientDefs);
 if(review.approvalRef!==evidence.approvalRef||review.ownerSampleApprovalRef!==evidence.ownerSampleApprovalRef||review.independentEditorialReviewRef!==evidence.independentEditorialReviewRef)reject('admission_review_ref_mismatch');
 const pids=catalog.products.map(p=>p.id),rids=recipe.recipes.map(r=>r.id),kids=recipe.packs.map(p=>p.id);
 requireExactMap(evidence.approvedProductDigests,pids);requireExactMap(evidence.approvedRecipeDigests,rids);requireExactMap(evidence.approvedPackDigests,kids);requireExactMap(evidence.semanticRecipeKeys,rids);
 if(rids.some(id=>!token(evidence.semanticRecipeKeys[id])))reject('semantic_keys_unreviewed');
 const productRows=[],recipeRows=[],packRows=[],semantics=new Map(),ranks=new Map();
 for(const p of catalog.products){const ref=await recordDigest({record:p,review:review.reviewByProductId[p.id]});if(!digestHex(evidence.approvedProductDigests[p.id])||ref!==evidence.approvedProductDigests[p.id])reject('product_approval_digest_mismatch');
  productRows.push({release_id:refs.releaseId,product_id:p.id,numeric_ref:ref,allergen_mask:p.allergens,allergen_evidence_ref:review.reviewByProductId[p.id].evidence});}
 for(const r of recipe.recipes){const ref=await recordDigest({record:r,review:review.reviewByRecipeId[r.id],semanticKey:evidence.semanticRecipeKeys[r.id]});if(!digestHex(evidence.approvedRecipeDigests[r.id])||ref!==evidence.approvedRecipeDigests[r.id])reject('recipe_approval_digest_mismatch');
  const mask=r.ingredients.reduce((acc,i)=>acc|index.getProduct(i.productId).allergenMask,0);
  recipeRows.push({release_id:refs.releaseId,recipe_id:r.id,role:r.role,numeric_ref:ref,review_id:review.reviewByRecipeId[r.id].id,allergen_mask:mask,allergen_evidence_ref:evidence.allergySafetyReviewRef,ingredients_json:JSON.stringify(r.ingredients),variant_manifest_ref:null});}
 for(const p of recipe.packs){
  const rank=review.rankByPackId[p.id],classRefs=review.classReviewRefsByPackId[p.id],ref=await recordDigest({record:p,review:review.reviewByPackId[p.id],classRefs,rank});if(!digestHex(evidence.approvedPackDigests[p.id])||ref!==evidence.approvedPackDigests[p.id])reject('pack_approval_digest_mismatch');
  const laneKey=JSON.stringify([p.tier,p.mealsPerDay,p.allergy]),styleKey=JSON.stringify([p.tier,p.mealsPerDay,p.allergy,p.style]),signature=semanticMultiset(p,evidence.semanticRecipeKeys),prior=semantics.get(laneKey)||[];
  for(const old of prior){const changed=differences(signature,old.signature);if(changed===0)reject('duplicate_semantic_week');if(old.style===p.style&&changed<min[p.mealsPerDay])reject('editorial_near_duplicate_week');}
  prior.push({style:p.style,signature});semantics.set(laneKey,prior);
  const a=ranks.get(styleKey)||[];a.push(rank);ranks.set(styleKey,a);
  const entry=index.getLane(p.tier,p.mealsPerDay,p.allergy).find(e=>e.pack.id===p.id);if(!entry)reject('pack_reference_missing');
  packRows.push({release_id:refs.releaseId,pack_id:p.id,tier:p.tier,meals:p.mealsPerDay,allergy:p.allergy,style:p.style,rank,week_review_id:entry.pack.weekReviewId,fingerprint:entry.fingerprint,repeat_class:entry.repeatClass,slots_json:JSON.stringify(entry.pack.days.flatMap(d=>d.meals.map(m=>({day:d.day,role:m.role,recipeId:m.recipeId})))),class_review_refs_json:JSON.stringify(classRefs)});
 }
 for(const a of ranks.values())if(a.sort((x,y)=>x-y).some((r,i)=>r!==i))reject('noncontiguous_lane_rank');
 const coverage=coverageReportByTier(index,targetByTier);
 if(coverage.overTargetPositions>0||declaredComplete&&(coverage.missingPositions>0||coverage.validatedPositions!==coverage.target))reject('coverage_declaration_mismatch');
 const releaseRow={release_id:refs.releaseId,catalog_version:refs.catalogVersion,catalog_hash:refs.catalogHash,recipe_manifest_hash:refs.recipeManifestHash,review_manifest_hash:refs.reviewManifestHash,review_id:review.approvalRef,sealed:0};
 const staging={release:releaseRow,products:productRows.sort((a,b)=>a.product_id<b.product_id?-1:a.product_id>b.product_id?1:0),recipes:recipeRows.sort((a,b)=>a.recipe_id<b.recipe_id?-1:a.recipe_id>b.recipe_id?1:0),packs:packRows.sort((a,b)=>a.pack_id<b.pack_id?-1:a.pack_id>b.pack_id?1:0)};
 const summary={schema:'racion-release-admission-certificate-v1',refs:{...refs},declaredComplete,evidence:{status:evidence.status,approvalRef:evidence.approvalRef,semanticCoverageReviewRef:evidence.semanticCoverageReviewRef,nutritionSafetyReviewRef:evidence.nutritionSafetyReviewRef,allergySafetyReviewRef:evidence.allergySafetyReviewRef,tierTargetApprovalRef:evidence.tierTargetApprovalRef},coverage,stagingDigest:await recordDigest(staging),eligibleForSealReview:evidence.status==='verified_reviewed_release'&&declaredComplete&&coverage.missingPositions===0&&coverage.overTargetPositions===0,activationAllowed:false};
 return freeze({...summary,certificateDigest:await recordDigest(summary),staging});
}
