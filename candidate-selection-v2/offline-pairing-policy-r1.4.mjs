// Offline authoring/admission pairing policy for fresh V8 recipes. No Cartesian menu, no new solver,
// no network, no runtime query, no product release. Approved explicit pair records only.
import {canonicalSourceJSON,sourceDigest} from './r3-source-provenance-adapter-r3.1.mjs';
import {resolveFreshIngredient,verifyFreshRecipeBatch} from './fresh-ingredient-identity-registry-r1.3.mjs';
const ROLES=['breakfast','lunch','dinner','snack'],TIERS=['economy','basic','premium','vip'],STYLES=['classic','healthy'];
const KINDS=['protein','garnish','salad','breakfast','snack','composed'];
const FORMS=['protein','garnish','salad','porridge','breakfast','snack','composed_main','composed_pasta','plain_pasta'];
const ARRANGEMENTS=['single_composed','single_breakfast','single_snack','separate_plate','paired_breakfast'];
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype,own=(o,k)=>Object.hasOwn(o,k),token=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=512,id=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9_-]{0,95}$/.test(x),hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),finite=x=>typeof x==='number'&&Number.isFinite(x),positive=x=>finite(x)&&x>0,uniq=a=>new Set(a).size===a.length;
const exact=(x,k)=>obj(x)&&Object.keys(x).length===k.length&&k.every(a=>own(x,a));
const same=(a,b)=>canonicalSourceJSON(a)===canonicalSourceJSON(b);
const source=x=>obj(x)&&token(x.url)&&x.url.startsWith('https://')&&token(x.edition)&&token(x.record);
function reject(code){const e=new Error(code);e.code=code;throw e}
function freeze(x){if(x&&typeof x==='object'){for(const v of Object.values(x))freeze(v);Object.freeze(x)}return x}
const snap=x=>freeze(JSON.parse(canonicalSourceJSON(x))),setEq=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&uniq(a)&&uniq(b)&&same([...a].sort(),[...b].sort()),exactMap=(m,ids)=>obj(m)&&setEq(Object.keys(m),ids);
const hasScope=(x,allowed)=>Array.isArray(x)&&x.length>0&&uniq(x)&&x.every(v=>allowed.includes(v));
const scopeKey=(recipeId,tier,style,role)=>[recipeId,tier,style,role].join('|');
const norm=x=>x.normalize('NFKC').toLowerCase().replace(/ё/g,'е').trim();
const isPasta=c=>c==='pasta'||c==='macaroni';
const hasBuckwheatText=x=>typeof x==='string'&&(/(?:^|[^a-z])buckwheat(?:$|[^a-z])/i.test(norm(x))||/(?:^|[^а-я])греч(?:к|нев)[а-я]*(?:$|[^а-я])/u.test(norm(x)));
// Lexical defense only; caller must independently verify mandatory display projection lineage.
// The separate display artifact must pass this after its exact source/pin checks, not be added as an unknown recipe field.
export function assertOrdinaryCookingTexts({title='',steps=[],mandatoryDisplayTexts=[]}={}){
 if(typeof title!=='string'||!Array.isArray(steps)||!Array.isArray(mandatoryDisplayTexts)||[...steps,...mandatoryDisplayTexts].some(x=>typeof x!=='string'))reject('pairing_cooking_text_shape');
 if([title,...steps,...mandatoryDisplayTexts].some(hasBuckwheatText))reject('pairing_taste_excluded');
 return true;
}
const hasBuckwheatIdentity=p=>[p.id,p.displayName,p.foodForm,p.foodFormCode,...(Array.isArray(p.aliases)?p.aliases.map(a=>a.name):[])].some(hasBuckwheatText);
// Reviewed culinary-protein classes, not the presence of protein nutrients; milk/grain remain legitimate porridge ingredients.
const separatedProteinClasses=['meat','fish','poultry','beef','pork','chicken','turkey','shrimp','salmon','trout','egg','tvorog','curd','cottage_cheese'];
const curdClasses=['tvorog','curd','cottage_cheese'];
const optionalTexts=['Добавки по вкусу','Приправы по вкусу'];
const requiredExcludedClasses=['bulgur','pollock','lentils','buckwheat'];
// Independently reviewed explicit authoring scope. Approval refs are pinned out-of-band by caller.
// No implicit preference ranking, no generation, no automatic fallback to nearby pair.
export async function verifyOfflinePairingPolicy({registry,freshRecipeArgs,pairingManifest,pairingRef,verifyPinnedPairing}={}){
 if(!registry||!freshRecipeArgs||typeof verifyPinnedPairing!=='function')reject('pairing_context');
 // Actual V8 recipe proof brand/label/legacy-inventory/source/author checks remain authoritative.
 // Copy only independent data here; existing verifier snapshots its own manifest.
 const {admitted,manifest:rawRecipeManifest,recipeRef:rawRecipeRef,legacyInventory:rawLegacyInventory,verifyPinnedRecipes,verifyPinnedLegacyInventory}=freshRecipeArgs;
 const legacyInventory=snap(rawLegacyInventory);
 const recipeManifest=snap(rawRecipeManifest),recipeRef=snap(rawRecipeRef);
 ({pairingManifest,pairingRef}=snap({pairingManifest,pairingRef}));
 if(!registry.registryRef||registry.identityVersion!==admitted?.identityVersion||registry.registryRef.manifestDigest!==admitted.catalogRef.registryDigest||!Array.isArray(registry.manifest?.products)||!registry.manifest.products.length||await sourceDigest(registry.manifest)!==registry.registryRef.manifestDigest)reject('pairing_registry_scope');
 // resolveFreshIngredient checks the immutable registry WeakMap brand, not just a JSON lookalike.
 const productMap=new Map();for(const p of registry.manifest.products){const v=resolveFreshIngredient(registry,p.displayName);if(!v||v.id!==p.id)reject('pairing_registry_scope');productMap.set(p.id,{product:p,allowed:v.ordinaryPackAllowed})}
 const c=admitted.catalog;if(!obj(c)||await sourceDigest({catalog:c,carbohydrateDerivations:admitted.carbohydrateDerivations,rawCatalogDigest:admitted.catalogRef.catalogDigest})!==admitted.canonicalCatalogDigest)reject('pairing_catalog_scope');
 if(!exact(pairingManifest,['schema','identityVersion','registryDigest','canonicalCatalogDigest','recipeManifestDigest','recipeReviewProofDigest','ownerPolicy','components','pairs'])||pairingManifest.schema!=='racion-offline-pairing-v1'||pairingManifest.identityVersion!==registry.identityVersion||pairingManifest.registryDigest!==registry.registryRef.manifestDigest||pairingManifest.canonicalCatalogDigest!==admitted.canonicalCatalogDigest||pairingManifest.recipeManifestDigest!==recipeRef.manifestDigest||pairingManifest.recipeReviewProofDigest!==recipeRef.reviewProofDigest||await sourceDigest(recipeManifest)!==recipeRef.manifestDigest||!Array.isArray(pairingManifest.components)||!pairingManifest.components.length||!Array.isArray(pairingManifest.pairs)||!pairingManifest.pairs.length)reject('pairing_manifest_scope');
 if(!exact(pairingRef,['identityVersion','registryDigest','canonicalCatalogDigest','recipeManifestDigest','recipeReviewProofDigest','pairingManifestDigest','reviewProofDigest','approvalRef'])||!['identityVersion','registryDigest','canonicalCatalogDigest','recipeManifestDigest','recipeReviewProofDigest'].every(k=>pairingRef[k]===pairingManifest[k])||!hex(pairingRef.pairingManifestDigest)||!hex(pairingRef.reviewProofDigest)||!token(pairingRef.approvalRef)||await sourceDigest(pairingManifest)!==pairingRef.pairingManifestDigest)reject('pairing_pin');
 const approval=snap(await verifyPinnedPairing());
 if(!exact(approval,['ref','status','proof'])||!same(approval.ref,pairingRef)||!['verified_independent_pairing_policy','synthetic_fixture'].includes(approval.status)||await sourceDigest(approval.proof)!==pairingRef.reviewProofDigest)reject('pairing_not_pinned');
 const pol=pairingManifest.ownerPolicy,proof=approval.proof;
 if(!exact(pol,['version','ownerDecisionRef','excludedClasses','prohibitedGarnishForms','prohibitedClassPairs','optionalTexts','porridgeProteinService'])||pol.version!==2||!token(pol.ownerDecisionRef)||!Array.isArray(pol.excludedClasses)||!uniq(pol.excludedClasses)||!pol.excludedClasses.every(id)||!requiredExcludedClasses.every(k=>pol.excludedClasses.includes(k))||!setEq(pol.prohibitedGarnishForms,['plain_pasta'])||!Array.isArray(pol.prohibitedClassPairs)||!pol.prohibitedClassPairs.some(p=>setEq(p,['beef','buckwheat']))||pol.prohibitedClassPairs.some(p=>!Array.isArray(p)||p.length!==2||!uniq(p)||!p.every(id))||!setEq(pol.optionalTexts,optionalTexts)||pol.porridgeProteinService!=='separate')reject('pairing_owner_policy');
 if(!exact(proof,['ownerDecisionRef','ownerPolicyDigest','independentEditorialReviewRef','componentReviews','pairReviews'])||proof.ownerDecisionRef!==pol.ownerDecisionRef||await sourceDigest(pol)!==proof.ownerPolicyDigest||!token(proof.independentEditorialReviewRef)||!exactMap(proof.componentReviews,pairingManifest.components.map(x=>x.id))||!exactMap(proof.pairReviews,pairingManifest.pairs.map(x=>x.id)))reject('pairing_review_set');
 const catalogProducts=new Set(c.products.map(p=>p.id)),components=new Map();
 for(const x of pairingManifest.components){
  const review=proof.componentReviews[x.id];
  if(!exact(x,['id','kind','form','title','allowedRoles','allowedStyles','allowedTiers','ingredients','culinaryClasses','source','reviewId','optionalNote','pastaCompositionProof'])||!id(x.id)||!x.id.startsWith('cmp_v8_')||!KINDS.includes(x.kind)||!FORMS.includes(x.form)||!token(x.title)||!hasScope(x.allowedRoles,ROLES)||!hasScope(x.allowedStyles,STYLES)||!hasScope(x.allowedTiers,TIERS)||!source(x.source)||!token(x.reviewId)||!Array.isArray(x.ingredients)||!x.ingredients.length||!uniq(x.ingredients.map(i=>i.productId))||!Array.isArray(x.culinaryClasses)||!x.culinaryClasses.length||!uniq(x.culinaryClasses)||!x.culinaryClasses.every(id)||!(x.optionalNote===null||optionalTexts.includes(x.optionalNote))||!exact(review,['reviewId','digest','reviewSource'])||review.reviewId!==x.reviewId||!source(review.reviewSource)||review.digest!==await sourceDigest(x))reject('pairing_component_review');
  const classes=new Set(x.culinaryClasses),ingredientClasses=new Set(),pastaIds=[],nonPastaIds=[];let hasPasta=false,hasNonPasta=false;
  for(const i of x.ingredients){const p=productMap.get(i.productId);if(!exact(i,['productId','grams'])||!p||!p.allowed||!catalogProducts.has(i.productId)||!positive(i.grams)||i.grams>2000)reject('pairing_ingredient_scope');
   const cls=[...p.product.tasteTaxonomy.classes];if((hasBuckwheatIdentity(p.product)||cls.some(k=>/^buckwheat(?:_|$)/.test(k)))&&!cls.includes('buckwheat'))cls.push('buckwheat');cls.forEach(k=>{classes.add(k);ingredientClasses.add(k)});if(cls.some(isPasta)){hasPasta=true;pastaIds.push(i.productId)}else{hasNonPasta=true;nonPastaIds.push(i.productId)}
  }
  if(hasBuckwheatText(x.title)||[...classes].some(k=>pol.excludedClasses.includes(k)))reject('pairing_taste_excluded');
  if(x.form==='porridge'&&(x.kind!=='breakfast'||[...ingredientClasses].some(k=>separatedProteinClasses.includes(k))))reject('pairing_porridge_protein_not_separate');
  if(x.form==='porridge'&&x.optionalNote!=='Добавки по вкусу')reject('pairing_porridge_optional_note');
  if(x.form==='plain_pasta'||x.kind==='garnish'&&(hasPasta||[...classes].some(isPasta)))reject('pairing_plain_pasta_side');
  if(x.form==='composed_pasta'){
   if(x.kind!=='composed'||!hasPasta||!hasNonPasta)reject('pairing_pasta_not_composed');
   // Meaningful composed ingredient quantity must be supported by actual source-specific reviewed portion evidence.
   const q=x.pastaCompositionProof;
   if(!exact(q,['reviewId','source','sourceRecordDigest','sourceRecord','meaningfulCompositionReviewed'])||!token(q.reviewId)||!source(q.source)||q.meaningfulCompositionReviewed!==true||!hex(q.sourceRecordDigest)||await sourceDigest(q.sourceRecord)!==q.sourceRecordDigest)reject('pairing_pasta_composition_unreviewed');
   const r=q.sourceRecord;if(!exact(r,['source','basis','pastaProductIds','mainIngredientClasses','mainIngredientGramsByProductId','reviewedMinimumMainGramsByProductId','reviewedRecipeIngredientGramsByProductId'])||!source(r.source)||r.basis!=='edible_input_per_recipe_portion'||!setEq(r.pastaProductIds,pastaIds)||!Array.isArray(r.mainIngredientClasses)||!r.mainIngredientClasses.length||!uniq(r.mainIngredientClasses)||!r.mainIngredientClasses.every(id)||!obj(r.mainIngredientGramsByProductId)||!Object.keys(r.mainIngredientGramsByProductId).length||!exactMap(r.reviewedMinimumMainGramsByProductId,Object.keys(r.mainIngredientGramsByProductId))||!exactMap(r.reviewedRecipeIngredientGramsByProductId,x.ingredients.map(i=>i.productId)))reject('pairing_pasta_composition_unreviewed');
   if(x.ingredients.some(i=>r.reviewedRecipeIngredientGramsByProductId[i.productId]!==i.grams))reject('pairing_pasta_composition_unreviewed');
   for(const [id,g] of Object.entries(r.mainIngredientGramsByProductId)){const product=productMap.get(id)?.product,minimum=r.reviewedMinimumMainGramsByProductId[id],measured=x.ingredients.find(i=>i.productId===id)?.grams;if(!nonPastaIds.includes(id)||!positive(g)||!positive(minimum)||g<minimum||measured!==g||!product?.tasteTaxonomy.classes.some(k=>r.mainIngredientClasses.includes(k)))reject('pairing_pasta_composition_unreviewed')}
  }else if(x.pastaCompositionProof!==null)reject('pairing_pasta_composition_unreviewed');
  if(hasPasta&&x.form!=='composed_pasta')reject('pairing_pasta_not_composed');
  // Do not infer valid cuisine from tags; every component and pair has an actual independent review.
  components.set(x.id,{record:x,classes,ingredientClasses});
 }
 for(const r of recipeManifest.recipes)assertOrdinaryCookingTexts({title:r.title,steps:r.steps});
 const recipes=new Map(recipeManifest.recipes.map(r=>[r.id,r])),pairs=new Map();
 for(const p of pairingManifest.pairs){
  const review=proof.pairReviews[p.id],recipe=recipes.get(p.recipeId);
  if(!exact(p,['id','recipeId','role','tier','style','arrangement','components','recipeDigest','portionPolicy','portionPolicyDigest','optionalNotes','source','reviewId'])||!id(p.id)||!p.id.startsWith('pair_v8_')||!recipe||p.role!==recipe.role||!ROLES.includes(p.role)||!TIERS.includes(p.tier)||!STYLES.includes(p.style)||!ARRANGEMENTS.includes(p.arrangement)||!Array.isArray(p.components)||!p.components.length||!uniq(p.components.map(x=>x.componentId))||!hex(p.recipeDigest)||p.recipeDigest!==await sourceDigest(recipe)||!source(p.source)||!token(p.reviewId)||!exact(review,['reviewId','digest','reviewSource','portionPolicyDigest'])||review.reviewId!==p.reviewId||!source(review.reviewSource)||review.digest!==await sourceDigest(p)||review.portionPolicyDigest!==p.portionPolicyDigest||!hex(p.portionPolicyDigest)||await sourceDigest(p.portionPolicy)!==p.portionPolicyDigest||!Array.isArray(p.optionalNotes))reject('pairing_pair_review');
  const pp=p.portionPolicy;if(!exact(pp,['reviewId','source','boundsByComponentId'])||!token(pp.reviewId)||!source(pp.source)||!exactMap(pp.boundsByComponentId,p.components.map(x=>x.componentId)))reject('pairing_portion_policy');
  const totals=new Map(),classes=new Set(),notes=[],selected=[];
  for(const ref of p.components){const c=components.get(ref.componentId),u=pp.boundsByComponentId[ref.componentId];
   if(!exact(ref,['componentId','scale','service'])||!c||!positive(ref.scale)||!['separate','integrated'].includes(ref.service)||!exact(u,['min','max'])||!positive(u.min)||!positive(u.max)||u.min>u.max||u.max>10||ref.scale<u.min||ref.scale>u.max||!c.record.allowedRoles.includes(p.role)||!c.record.allowedTiers.includes(p.tier)||!c.record.allowedStyles.includes(p.style))reject('pairing_component_scope');
   if(c.record.form==='composed_pasta'){const sourceRecord=c.record.pastaCompositionProof.sourceRecord;for(const [id,g] of Object.entries(sourceRecord.mainIngredientGramsByProductId)){const minimum=sourceRecord.reviewedMinimumMainGramsByProductId[id],actual=g*ref.scale,rangeMin=g*u.min;if(!finite(actual)||!finite(rangeMin)||actual+1e-7<minimum||rangeMin+1e-7<minimum)reject('pairing_pasta_portion_below_reviewed_minimum')}}
   selected.push({record:c.record,service:ref.service,ingredientClasses:c.ingredientClasses});c.classes.forEach(k=>classes.add(k));
   for(const i of c.record.ingredients){const g=i.grams*ref.scale,n=(totals.get(i.productId)||0)+g;if(!positive(g)||!finite(n))reject('pairing_portion_arithmetic');totals.set(i.productId,n)}
   if(c.record.optionalNote!==null)notes.push({componentId:c.record.id,text:c.record.optionalNote,accounting:'not_included_not_applied'});
  }
  if(pol.prohibitedClassPairs.some(a=>a.every(k=>classes.has(k))))reject('pairing_prohibited_combination');
  if(p.arrangement==='single_composed'&&(selected.length!==1||selected[0].record.kind!=='composed'||selected[0].service!=='integrated'))reject('pairing_arrangement');
  if(p.arrangement==='single_breakfast'&&(p.role!=='breakfast'||selected.length!==1||!['breakfast','composed'].includes(selected[0].record.kind)))reject('pairing_arrangement');
  if(p.arrangement==='single_snack'&&(p.role!=='snack'||selected.length!==1||!['snack','composed'].includes(selected[0].record.kind)))reject('pairing_arrangement');
  if(p.arrangement==='paired_breakfast'&&(p.role!=='breakfast'||selected.length<2))reject('pairing_arrangement');
  // A plate is not forced to have a garnish/salad; a reviewed single protein or mixed plate is valid.
  if(p.arrangement==='separate_plate'&&selected.some(x=>x.service!=='separate'))reject('pairing_arrangement');
  const porridge=selected.filter(x=>x.record.form==='porridge'),protein=selected.filter(x=>[...x.ingredientClasses].some(k=>separatedProteinClasses.includes(k)));
  if(porridge.length&&(!protein.length||p.arrangement!=='paired_breakfast'||[...porridge,...protein].some(x=>x.service!=='separate')))reject('pairing_porridge_protein_not_separate');
  if(porridge.length&&protein.some(x=>[...x.ingredientClasses].some(k=>curdClasses.includes(k))&&x.record.optionalNote!=='Добавки по вкусу'))reject('pairing_porridge_optional_note');
  if(selected.some(x=>x.record.form==='composed_pasta')&&p.arrangement!=='single_composed')reject('pairing_pasta_not_composed');
  if(!setEq([...totals.keys()],recipe.ingredients.map(i=>i.productId))||recipe.ingredients.some(i=>!finite(i.grams)||Math.abs(i.grams-totals.get(i.productId))>1e-7*Math.max(1,i.grams)))reject('pairing_recipe_ingredients_mismatch');
  // Optional unmeasured wording is never a measured ingredient, extra or nutrient contribution.
  if(!same(p.optionalNotes,notes)||!same(notes.map(n=>n.text).sort(),recipe.steps.filter(s=>norm(s).includes('по вкусу')).sort()))reject('pairing_optional_note_mismatch');
  const key=scopeKey(p.recipeId,p.tier,p.style,p.role);if(pairs.has(key))reject('pairing_duplicate_scope');pairs.set(key,p);
 }
 // Actual packs require exact approved scope; no dynamic pairing from components.
 for(const pack of recipeManifest.packs)for(const d of pack.days)for(const m of d.meals)if(!pairs.has(scopeKey(m.recipeId,pack.tier,pack.style,m.role)))reject('pairing_pack_slot_unreviewed');
 if(recipeManifest.recipes.some(r=>!pairingManifest.pairs.some(p=>p.recipeId===r.id)))reject('pairing_recipe_unreviewed');
 // Call the complete existing V8 verifier once with the exact frozen recipe data we audited.
 const fresh=await verifyFreshRecipeBatch({admitted,manifest:recipeManifest,recipeRef,legacyInventory,verifyPinnedRecipes,verifyPinnedLegacyInventory});
 const status=freeze({pairing:approval.status,recipe:fresh.proofStatus.recipes,legacyInventory:fresh.proofStatus.legacyInventory,identity:fresh.proofStatus.identity,catalog:fresh.proofStatus.catalog,synthetic:approval.status==='synthetic_fixture'||fresh.proofStatus.synthetic});
 return freeze({schema:'racion-offline-pairing-result-v1',identityVersion:registry.identityVersion,pairingRef,recipeRef,proofStatus:status,componentCount:components.size,approvedPairScopeCount:pairs.size,recipeCount:fresh.recipeCount,packCount:fresh.packCount,certified:false,activationAllowed:false,canPersist:false});
}
