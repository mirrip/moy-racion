// Offline projection of actual chef drafts into V8 review worklist.
// This never constructs an approved catalog, fresh recipe manifest, pairing approval or executable plan.
import {canonicalSourceJSON,sourceDigest} from './r3-source-provenance-adapter-r3.1.mjs';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype,token=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=512,finite=x=>typeof x==='number'&&Number.isFinite(x),positive=x=>finite(x)&&x>0,hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),uniq=a=>new Set(a).size===a.length;
const same=(a,b)=>canonicalSourceJSON(a)===canonicalSourceJSON(b);
const snap=x=>JSON.parse(canonicalSourceJSON(x));
const roles=['breakfast','lunch','dinner','snack'];
const sanitize=x=>x.toLowerCase().replace(/[^a-z0-9_-]+/g,'_').replace(/-/g,'_');
const sourceIndexBrands=new WeakSet();
const urlOk=x=>typeof x==='string'&&/^https:\/\/(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9-]+(?::[0-9]+)?(?:[/?#][^\s]*)?$/i.test(x);
const sourceUrls=r=>{const urls=Array.isArray(r.sourceCrosscheck)?r.sourceCrosscheck:Array.isArray(r.sources)?r.sources.map(s=>s?.url):[];if(urls.some(u=>!urlOk(u)))reject('draft_bridge_source_url');return urls};
function reject(code){const e=new Error(code);e.code=code;throw e}
function sums(rows){const out={};for(const r of rows){if(!token(r.productId)||!positive(r.grams))reject('invalid_measured_ingredient');out[r.productId]=(out[r.productId]||0)+r.grams;if(!finite(out[r.productId]))reject('ingredient_overflow')}return out}
function sameMass(a,b){return same(Object.keys(a).sort(),Object.keys(b).sort())&&Object.keys(a).every(k=>Math.abs(a[k]-b[k])<=1e-7*Math.max(1,a[k]))}
function srcOk(ref){return obj(ref)&&token(ref.path)&&typeof ref.commit==='string'&&/^[a-f0-9]{7,40}$/.test(ref.commit)}
function scopeFromPack(packs,rid){let a=[];for(const p of packs)for(const d of p.days)for(const m of d.meals)if(m.recipeId===rid)a.push({packId:p.id,day:d.day,role:m.role,tier:p.tier,style:p.style});return a}
// Build exact source-ID references from supplied authorized sidecar records; never infer v8_ aliases from older IDs.
export async function buildDiagnosticSourceIndex(sidecars){
 if(!Array.isArray(sidecars)||sidecars.some(s=>!srcOk(s.ref)||!Array.isArray(s.records)))reject('invalid_source_sidecar');
 const rows=new Map();for(const s of sidecars){const ref=snap(s.ref);for(let i=0;i<s.records.length;i++){const p=snap(s.records[i]),id=p.candidateV8Id||p.id;if(!token(id))reject('invalid_source_id');const sources=rows.get(id)||[];sources.push({sourceRef:ref,recordIndex:i,recordId:id,recordDigest:await sourceDigest(p),foodForm:p.foodForm??p.proposedSpecificForm??p.form??null,sourceIdentityStatus:p.identityReview?.status??p.identityStatus??p.sourceReview??p.decision??null,sourceCarbohydrateBasis:p.carbohydrateBasis??null,sourceReleaseReady:p.releaseReady===true,referenceOnly:true});rows.set(id,sources)}}
 const out=Object.fromEntries([...rows.entries()].sort((a,b)=>a[0].localeCompare(b[0])));function deepFreeze(x){if(x&&typeof x==='object'){for(const v of Object.values(x))deepFreeze(v);Object.freeze(x)}return x}deepFreeze(out);sourceIndexBrands.add(out);return out;
}
function exactComponentMembership(r){
 const raw=r.components;
 if(!Array.isArray(raw)||!raw.length)return {kind:'missing_author_component_partition',rows:[],conserves:null};
 const allMeasured=raw.every(c=>Array.isArray(c.ingredients)&&c.ingredients.length);
 if(allMeasured){
  if(raw.some(c=>!token(c.componentId))||!uniq(raw.map(c=>c.componentId)))reject('draft_bridge_duplicate_or_missing_component_id');
  let rows=raw.map(c=>({authorComponentId:c.componentId??null,authorConceptId:c.conceptId??null,title:c.title??null,authorKind:c.kind??null,authorForm:c.form??null,ingredients:c.ingredients.map(i=>({productId:i.productId,grams:i.grams})),sourceReviewStatus:c.review??null,authorOptionalNote:c.optionalNote??c.note??null,fixedPieceCount:c.fixedPieceCount??null,stepIndices:raw.length===1?r.steps.map((_,i)=>i):null,stepBindingStatus:raw.length===1?'structural_single_component_only':'missing_author_step_partition'}));
  return {kind:'author_measured_components',rows,conserves:sameMass(sums(r.ingredients),sums(rows.flatMap(c=>c.ingredients)))};
 }
 // Classic author provided disjoint membership IDs but not individual grams. Exact deterministic projection only
 // when every raw ingredient belongs once. No inference from titles or instruction wording.
 if(raw.every(c=>Array.isArray(c.productIds)&&c.productIds.length)){
  const all=raw.flatMap(c=>c.productIds),ids=r.ingredients.map(i=>i.productId);if(!uniq(all)||!uniq(ids)||!same([...all].sort(),[...ids].sort()))return {kind:'ambiguous_author_component_membership',rows:[],conserves:false};
  const rows=raw.map(c=>({authorComponentId:c.componentId??null,authorConceptId:c.conceptId??null,title:c.title??null,authorKind:c.kind??null,authorForm:c.form??null,ingredients:c.productIds.map(k=>{const i=r.ingredients.find(x=>x.productId===k);return {productId:k,grams:i.grams}}),sourceReviewStatus:null,authorOptionalNote:c.note??null,fixedPieceCount:c.fixedPieceCount??null,stepIndices:raw.length===1?r.steps.map((_,i)=>i):null,stepBindingStatus:raw.length===1?'structural_single_component_only':'missing_author_step_partition'}));
  return {kind:'exact_membership_projection_diagnostic_only',rows,conserves:sameMass(sums(r.ingredients),sums(rows.flatMap(c=>c.ingredients)))};
 }
 return {kind:'ambiguous_author_component_membership',rows:[],conserves:false};
}
function pairMatches(urls,candidatePairs){return candidatePairs.map(p=>({sourcePairId:p.sourcePairId,matchingSourceUrls:(p.sourceReferences||[]).filter(u=>urls.includes(u)),status:'source_url_overlap_only_not_pair_approval'})).filter(r=>r.matchingSourceUrls.length)}
export async function compileAuthorDraftDiagnostic({draft,sourceRef,sourceIndex,componentReferenceMap}={}){
 if(!sourceIndexBrands.has(sourceIndex))reject('draft_bridge_source_index_unbranded');
 for(const [id,records] of Object.entries(sourceIndex)){if(!Array.isArray(records)||!records.length||records.some(r=>r.recordId!==id||r.referenceOnly!==true||!hex(r.recordDigest)||!srcOk(r.sourceRef)))reject('draft_bridge_source_index_provenance')}
 ({draft,sourceRef,sourceIndex,componentReferenceMap}=snap({draft,sourceRef,sourceIndex,componentReferenceMap}));
 if(!srcOk(sourceRef)||!obj(sourceIndex)||!obj(componentReferenceMap)||!Array.isArray(componentReferenceMap.concepts)||!Array.isArray(draft.recipes)||!draft.recipes.length)reject('draft_bridge_input');
 const packs=Array.isArray(draft.packs)?draft.packs:draft.pack?[draft.pack]:[];
 if(!packs.length||!uniq(draft.recipes.map(r=>r.id))||!uniq(packs.map(p=>p.id)))reject('draft_bridge_id_set');
 const packCandidateIds=packs.map(p=>'fresh_'+sanitize(p.id));if(!uniq(packCandidateIds)||packCandidateIds.some(id=>id.length>96))reject('draft_bridge_candidate_id_collision');
 const legacy4=['breakfast','lunch','snack','dinner'];for(const p of packs){if(!token(p.id)||![3,4].includes(p.mealsPerDay)||!['economy','basic','premium','vip'].includes(p.tier)||!['classic','healthy'].includes(p.style)||!['none','milk','egg','nuts','fish'].includes(p.allergy)||!Array.isArray(p.days)||p.days.length!==7||p.days.some((d,i)=>d.day!==i+1||!Array.isArray(d.meals)||d.meals.length!==p.mealsPerDay||!(same(d.meals.map(m=>m.role),roles.slice(0,p.mealsPerDay))||p.mealsPerDay===4&&same(d.meals.map(m=>m.role),legacy4))))reject('draft_bridge_pack_shape')}
 const concepts=new Map(componentReferenceMap.concepts.map(c=>[c.candidateComponentId,c]));
 const rows=[],newIds=new Set(packCandidateIds),usedProducts=new Set(),allUrls=new Set(),observations={};
 for(const r of draft.recipes){
  if(!token(r.id)||!token(r.title)||!roles.includes(r.role)||!Array.isArray(r.ingredients)||!r.ingredients.length||!Array.isArray(r.steps)||!r.steps.length||!positive(r.servingGrams)||!finite(r.activeMinutes)||!finite(r.totalMinutes)||!uniq(r.ingredients.map(i=>i.productId)))reject('draft_bridge_recipe_shape');
  const scope=scopeFromPack(packs,r.id);if(!scope.length||scope.some(s=>s.role!==r.role)||!uniq(scope.map(s=>s.packId+'|'+s.day+'|'+s.role)))reject('draft_bridge_slot_scope');
  const candidateRecipeId='fresh_'+sanitize(r.id);if(newIds.has(candidateRecipeId)||candidateRecipeId.length>96)reject('draft_bridge_candidate_id_collision');newIds.add(candidateRecipeId);
  const ingredients=r.ingredients.map(i=>({productId:i.productId,grams:i.grams})),mass=Object.values(sums(ingredients)).reduce((a,b)=>a+b,0);if(!finite(mass)||Math.abs(mass-r.servingGrams)>1e-7*Math.max(1,mass))reject('draft_bridge_mass');
  const comp=exactComponentMembership(r);if(comp.conserves===false&&comp.kind==='author_measured_components')reject('draft_bridge_component_conservation');
  const candidateRecipe={id:candidateRecipeId,title:r.title,role:r.role,activeMinutes:r.activeMinutes,totalMinutes:r.totalMinutes,servingGrams:r.servingGrams,ingredients,steps:r.steps};
  const exactSourceIds=ingredients.map(i=>{usedProducts.add(i.productId);const exactCandidates=i.productId.startsWith('v8_')?(sourceIndex[i.productId]||[]):[],author=r.ingredients.find(g=>g.productId===i.productId);return {productId:i.productId,grams:i.grams,authorFormRef:author.formRef??null,authorBasis:author.basis??null,previousTasteReference:author.previousTasteReference??null,exactCandidateSourceRecordDigests:exactCandidates.map(s=>s.recordDigest),sourceStatus:exactCandidates.length?'exact_candidate_id_reference_only':i.productId.startsWith('v8_')?'unresolved_exact_v8_source_id':'legacy_unqualified_id_requires_explicit_reviewed_v8_mapping',approved:false}});
  const urls=sourceUrls(r);urls.forEach(u=>allUrls.add(u));
  const style=scope[0].style,candidatePairs=style==='healthy'?componentReferenceMap.healthyPairReferences:componentReferenceMap.classicPairReferences;
  const cRows=comp.rows.map(c=>({...c,exactReferenceConcept:c.authorConceptId&&concepts.has(c.authorConceptId)?{candidateComponentId:c.authorConceptId,status:'exact_id_reference_only'}:null,referenceConceptStatus:c.authorConceptId?concepts.has(c.authorConceptId)?'exact_reference_id':'author_concept_id_requires_explicit_mapping':'author_concept_id_missing',reviewId:null,portionPolicy:null,approved:false}));
  const optionalSteps=r.steps.map((s,i)=>({text:s,index:i})).filter(x=>typeof x.text==='string'&&x.text.toLowerCase().includes('по вкусу'));
  const explicitBinding=r.conceptBinding?{componentPairId:r.conceptBinding.componentPairId,catalogRef:r.conceptBinding.catalogRef,catalogSection:r.conceptBinding.catalogSection,catalogRowIndexZeroBased:r.conceptBinding.catalogRowIndexZeroBased??null,sourceRecipeRef:r.conceptBinding.sourceRecipeRef??null,sourceRecipeId:r.conceptBinding.sourceRecipeId??null,scope:r.conceptBinding.scope??null,reportedIntegrity:r.conceptBinding.recipeBindingDigest?.algorithm??null,rawBindingDigest:await sourceDigest(r.conceptBinding)}:null;
  const gaps=['independent_author_and_recipe_approval_missing','independent_pairing_approval_missing','fresh_legacy_inventory_complete_pin_missing','native_class_portion_policy_missing','canonical_catalog_release_digest_missing','actual_source_form_market_label_review_missing'];
  if(exactSourceIds.some(i=>i.sourceStatus==='legacy_unqualified_id_requires_explicit_reviewed_v8_mapping'))gaps.push('legacy_ingredients_need_explicit_reviewed_v8_mapping');
  if(exactSourceIds.some(i=>i.sourceStatus==='unresolved_exact_v8_source_id'))gaps.push('exact_source_id_unresolved');
  if(comp.kind==='missing_author_component_partition'||comp.kind==='ambiguous_author_component_membership')gaps.push('component_partition_author_missing');
  if(cRows.some(c=>c.stepIndices===null))gaps.push('component_step_partition_author_missing');
  if(cRows.some(c=>c.referenceConceptStatus!=='exact_reference_id'))gaps.push('component_reference_concept_explicit_mapping_missing');
  if(optionalSteps.length)gaps.push('optional_note_component_binding_and_exact_display_review_missing');
  if(r.ingredients.some(i=>/pasta|macaron/.test(i.productId)))gaps.push('pasta_meaningful_main_source_specific_portion_proof_missing');
  if(!urls.length)gaps.push('culinary_source_reference_missing');
  for(const g of gaps)observations[g]=(observations[g]||0)+1;
  rows.push({authorRecipeId:r.id,candidateRecipeId,rawAuthorRecordDigest:await sourceDigest(r),candidateRecipeShapeDigest:await sourceDigest(candidateRecipe),candidateRecipeShape:candidateRecipe,scope,componentPartitionStatus:comp.kind,componentConservation:comp.conserves,components:cRows,authorPairId:r.pairId??null,authorArrangement:r.componentArrangement??null,authorConceptBinding:explicitBinding,candidatePairSourceMatches:pairMatches(urls,candidatePairs||[]),authorCulinarySourceUrls:urls,optionalRawSteps:optionalSteps,sourceReferences:exactSourceIds,missingEvidence:gaps,identityVersion:null,recipeReviewId:null,pairingReviewId:null,approved:false,activationAllowed:false});
 }
 for(const p of packs){if(p.days.some(d=>d.meals.some(m=>!draft.recipes.some(r=>r.id===m.recipeId&&r.role===m.role))))reject('draft_bridge_pack_shape')}
 return {schema:'racion-authored-bridge-diagnostic-v1',status:'diagnostic_not_release_do_not_admit',sourceRef,rawDraftDigest:await sourceDigest(draft),authorPackRefs:packs.map(p=>({id:p.id,candidatePackId:'fresh_'+sanitize(p.id),tier:p.tier,style:p.style,mealsPerDay:p.mealsPerDay,allergy:p.allergy,rawAuthorRoleOrderByDay:p.days.map(d=>({day:d.day,roles:d.meals.map(m=>m.role)})),roleProjection:p.days.some(d=>!same(d.meals.map(m=>m.role),roles.slice(0,p.mealsPerDay)))?'canonical_known_legacy_order_projection':'already_canonical',days:p.days.map(d=>({day:d.day,meals:[...d.meals].sort((a,b)=>roles.indexOf(a.role)-roles.indexOf(b.role)).map(m=>({role:m.role,recipeId:'fresh_'+sanitize(m.recipeId)}))})),approved:false})),recipes:rows,sourceRecordIndex:Object.fromEntries([...usedProducts].filter(id=>id.startsWith('v8_')&&(sourceIndex[id]||[]).length).sort().map(id=>[id,sourceIndex[id]])),summary:{recipes:rows.length,packs:packs.length,exactMeasuredComponentPartitions:rows.filter(r=>r.componentPartitionStatus==='author_measured_components').length,diagnosticMembershipProjections:rows.filter(r=>r.componentPartitionStatus==='exact_membership_projection_diagnostic_only').length,missingComponentPartitions:rows.filter(r=>!r.components.length).length,sourceIds:[...usedProducts].sort(),exactV8SourceIds:[...usedProducts].filter(id=>id.startsWith('v8_')&&(sourceIndex[id]||[]).length).sort(),unresolvedV8SourceIds:[...usedProducts].filter(id=>id.startsWith('v8_')&&!(sourceIndex[id]||[]).length).sort(),legacyUnqualifiedIds:[...usedProducts].filter(id=>!id.startsWith('v8_')).sort(),distinctCulinarySourceUrls:allUrls.size,gaps:observations,approvedRecipes:0},activationAllowed:false,canPersist:false};
}
