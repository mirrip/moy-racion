// Candidate client provider.prepare. No auth issuance, no network implementation, no native state mutation.
// Uses trusted binary manifests and separately pinned release approval, never trusts server claims alone.
import {adaptReviewedCatalog,createPackIndex,bindSelectionRequest,selectWeek,validateAdaptation} from './pack-selector.mjs';
import {boundedRolePortionAdapter} from './bounded-role-adapter.mjs';
// Browser-local non-enumerable provenance: only a successful verified prepare result is branded.
const PREPARED_RELEASES=new WeakMap();
export function getPreparedReleaseRef(prepared){return prepared&&typeof prepared==='object'?PREPARED_RELEASES.get(prepared)??null:null}
const SELECTOR=['version','meals','tier','allergen','allergenIds','style'],REFS=['releaseId','catalogVersion','catalogHash','recipeManifestHash','reviewManifestHash'];
const GROUPS=Object.freeze({none:[],milk:['milk'],egg:['eggs'],nuts:['nuts','peanut'],fish:['fish','seafood']});
const TIERS=['economy','basic','premium','vip'],STYLES=['classic','healthy'],ROLES=['breakfast','lunch','dinner','snack'];
const own=(o,k)=>Object.hasOwn(o,k),plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const exact=(x,keys)=>plain(x)&&Object.keys(x).length===keys.length&&keys.every(k=>own(x,k));
const token=(x,max=512)=>typeof x==='string'&&x.length>0&&x.length<=max;
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const uniq=a=>new Set(a).size===a.length, same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function reject(code){const e=new Error(code);e.code=code;throw e}
function freeze(x){if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const v of Object.values(x))freeze(v);Object.freeze(x)}return x}
function strictJSON(bytes,max){
 if(!(bytes instanceof Uint8Array)||bytes.byteLength===0||bytes.byteLength>max)reject('invalid_manifest_bytes');
 let source,value;try{source=new TextDecoder('utf-8',{fatal:true}).decode(bytes);value=JSON.parse(source);}catch{reject('invalid_json')}
 // JSON.parse folds duplicate keys. Reject ambiguous top-level AND nested fields, including escaped duplicates.
 const stack=[];
 for(let i=0;i<source.length;i++){
  const c=source[i];if(c==='{'||c==='['){stack.push(c==='{'?new Set():null);continue}if(c==='}'||c===']'){stack.pop();continue}
  if(c!=='"')continue;const start=i;for(i++;i<source.length;i++){if(source[i]==='\\'){i++;continue}if(source[i]==='"')break}
  let next=i+1;while(next<source.length&&/\s/.test(source[next]))next++;
  const top=stack.at(-1);if(top instanceof Set&&source[next]===':'){const key=JSON.parse(source.slice(start,i+1));if(top.has(key))reject('duplicate_manifest_key');top.add(key)}
 }
 return value;
}
async function digest(bytes){if(!(bytes instanceof Uint8Array))reject('invalid_manifest_bytes');return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('');}
function validSelector(request){
 return exact(request,SELECTOR)&&request.version===2&&[3,4].includes(request.meals)&&TIERS.includes(request.tier)&&STYLES.includes(request.style)&&typeof request.allergen==='string'&&own(GROUPS,request.allergen)&&Array.isArray(request.allergenIds)&&same(request.allergenIds,GROUPS[request.allergen]);
}
function responseRefs(body){
 const refs=Object.fromEntries(REFS.map(k=>[k,body[k]]));if(!token(refs.releaseId)||!token(refs.catalogVersion)||!sha(refs.catalogHash)||!sha(refs.recipeManifestHash)||!sha(refs.reviewManifestHash))reject('invalid_release_refs');return refs;
}
function strictResponse(bytes,request){
 const body=strictJSON(bytes,128*1024);
 if(exact(body,['ok','error'])&&body.ok===false&&token(body.error))reject(body.error==='lane_unavailable'?'lane_unavailable':'lane_request_failed');
 if(!exact(body,['ok','version',...REFS,'packs'])||body.ok!==true||body.version!==2||!Array.isArray(body.packs)||!body.packs.length||body.packs.length>8)reject('invalid_lane_response');
 const refs=responseRefs(body),ids=[],ranks=[],fps=[],classes=[],roles=ROLES.slice(0,request.meals);
 for(const p of body.packs){
  if(!exact(p,['packId','weekReviewId','tier','mealsPerDay','allergy','style','rank','fingerprint','repeatClass','days','classReviewRefs'])||!token(p.packId)||!token(p.weekReviewId)||!token(p.fingerprint,8192)||!token(p.repeatClass,8192)||p.tier!==request.tier||p.mealsPerDay!==request.meals||p.allergy!==request.allergen||p.style!==request.style||!Number.isInteger(p.rank)||p.rank<0||p.rank>7||!Array.isArray(p.days)||p.days.length!==7||!Array.isArray(p.classReviewRefs)||!p.classReviewRefs.length||p.classReviewRefs.length>16||p.classReviewRefs.some(x=>!token(x))||!uniq(p.classReviewRefs))reject('invalid_lane_pack');
  for(let di=0;di<7;di++){const d=p.days[di];if(!exact(d,['day','meals'])||d.day!==di+1||!Array.isArray(d.meals)||d.meals.length!==roles.length||d.meals.some((m,i)=>!exact(m,['role','recipeId'])||m.role!==roles[i]||!token(m.recipeId)))reject('invalid_lane_slots')}
  ids.push(p.packId);ranks.push(p.rank);fps.push(p.fingerprint);classes.push(p.repeatClass);
 }
 if(![ids,ranks,fps,classes].every(uniq))reject('duplicate_lane_pack');
 return freeze({refs,packs:body.packs});
}
function mapIds(records,label){
 if(!Array.isArray(records)||!records.length||records.some(r=>!plain(r)||!token(r.id))||!uniq(records.map(r=>r.id)))reject('invalid_'+label);return records.map(r=>r.id);
}
function exactReviewMap(map,ids,label){if(!plain(map)||Object.keys(map).length!==ids.length||!ids.every(id=>own(map,id)))reject('invalid_'+label);}
function validateDocs(catalog,recipe,review,ref,defs){
 if(!plain(catalog)||catalog.version!==ref.catalogVersion||!Array.isArray(catalog.nutrients)||catalog.nutrients.length!==67||catalog.nutrients.some(n=>!plain(n)||!token(n.id)||!token(n.unit))||!same(catalog.nutrients.map(n=>[n.id,n.unit]).sort(),defs.map(n=>[n.id,n.unit]).sort()))reject('catalog_nutrient_schema');
 const ids=mapIds(catalog.products,'product_ids'),nids=defs.map(n=>n.id),recipeIds=mapIds(recipe?.recipes,'recipe_ids'),packIds=mapIds(recipe?.packs,'pack_ids');
 if(!exact(recipe,['schema','releaseId','catalogVersion','recipes','packs'])||recipe.schema!=='racion-verified-recipe-manifest-v2'||recipe.releaseId!==ref.releaseId||recipe.catalogVersion!==ref.catalogVersion)reject('recipe_manifest_scope');
 if(!exact(review,['schema','releaseId','catalogVersion','catalogHash','recipeManifestHash','approvalRef','ownerSampleApprovalRef','independentEditorialReviewRef','reviewByProductId','reviewByRecipeId','reviewByPackId','classReviewRefsByPackId','rankByPackId'])||review.schema!=='racion-verified-review-manifest-v2'||review.releaseId!==ref.releaseId||review.catalogVersion!==ref.catalogVersion||review.catalogHash!==ref.catalogHash||review.recipeManifestHash!==ref.recipeManifestHash||!token(review.approvalRef)||!token(review.ownerSampleApprovalRef)||!token(review.independentEditorialReviewRef))reject('review_manifest_scope');
 exactReviewMap(review.reviewByProductId,ids,'product_review_map');exactReviewMap(review.reviewByRecipeId,recipeIds,'recipe_review_map');exactReviewMap(review.reviewByPackId,packIds,'pack_review_map');exactReviewMap(review.classReviewRefsByPackId,packIds,'class_review_map');exactReviewMap(review.rankByPackId,packIds,'rank_map');
 for(const p of catalog.products){const r=review.reviewByProductId[p.id];if(!token(p.name)||p.allergenReview!=='verified'||!token(p.allergenSource)||!Number.isSafeInteger(p.allergens)||p.allergens<0||!Number.isFinite(p.pricePerKg)||p.pricePerKg<0||!token(p.priceSource)||!token(p.priceRegion)||!token(p.priceDate)||!exact(p.values,nids)||!nids.every(k=>p.values[k]===null||typeof p.values[k]==='number'&&Number.isFinite(p.values[k])&&p.values[k]>=0)||r?.allergensComplete!==true||!token(r.evidence))reject('unreviewed_product');
  for(const k of nids)if(p.values[k]!==null&&!token(r.nutrientSources?.[k]??p.nutrientSource))reject('missing_numeric_provenance');
 }
 for(const p of recipe.recipes){const r=review.reviewByRecipeId[p.id];if(!exact(p,['id','title','role','activeMinutes','totalMinutes','servingGrams','ingredients','steps'])||!Array.isArray(p.ingredients)||p.ingredients.some(i=>!exact(i,['productId','grams']))||!exact(r,['approved','catalog','id','editorialReviewRef','portionScale'])||r.approved!==true||r.catalog!=='standard'||!token(r.id)||!token(r.editorialReviewRef))reject('unreviewed_or_unsupported_recipe');}
 const laneRanks=new Set();for(const p of recipe.packs){const r=review.reviewByPackId[p.id],refs=review.classReviewRefsByPackId[p.id],rank=review.rankByPackId[p.id];if(!exact(p,['id','tier','mealsPerDay','allergy','style','days'])||!Array.isArray(p.days)||p.days.some(d=>!exact(d,['day','meals'])||!Array.isArray(d.meals)||d.meals.some(m=>!exact(m,['role','recipeId'])))||!exact(r,['approved','id'])||r.approved!==true||!token(r.id)||!Array.isArray(refs)||!refs.length||refs.length>16||!uniq(refs)||refs.some(x=>!token(x))||!Number.isInteger(rank)||rank<0||rank>7||['portionVariants','recipeOptions','dressingOptions','ingredientOptions','servingVariants','options','dressingPolicy'].some(k=>own(p,k)))reject('unreviewed_pack');const key=JSON.stringify([p.tier,p.mealsPerDay,p.allergy,p.style,rank]);if(laneRanks.has(key))reject('duplicate_lane_rank');laneRanks.add(key);}
}
// Verifies exact bytes/records only. Caller MUST independently verify trusted release/admission evidence first.
export async function decodeReviewedBundle(refs,docs,defs,{assertCurrent=()=>{}}={}){
 if(!exact(refs,REFS)||!token(refs.releaseId)||!token(refs.catalogVersion)||!REFS.slice(2).every(k=>sha(refs[k]))||!Array.isArray(defs)||defs.length!==67||!uniq(defs.map(n=>n.id))||defs.some(n=>!token(n.id)||!token(n.unit)))reject('invalid_release_refs');
 if(!exact(docs,['catalogBytes','recipeManifestBytes','reviewManifestBytes']))reject('manifest_unavailable');
 // Copy immutable bytes before asynchronous hashing to avoid mutable cache races.
 const sourceKeys=['catalogBytes','recipeManifestBytes','reviewManifestBytes'],max=[32*1024*1024,32*1024*1024,8*1024*1024],copies=[];
 for(let i=0;i<sourceKeys.length;i++){const b=docs[sourceKeys[i]];if(!(b instanceof Uint8Array)||!b.byteLength||b.byteLength>max[i])reject('invalid_manifest_bytes');copies.push(new Uint8Array(b));}
 const hashes=await Promise.all(copies.map(digest));assertCurrent();
 if(!same(hashes,[refs.catalogHash,refs.recipeManifestHash,refs.reviewManifestHash]))reject('manifest_digest_mismatch');
 const [catalog,recipe,review]=copies.map((b,i)=>strictJSON(b,max[i]));validateDocs(catalog,recipe,review,refs,defs);
 let index;try{const data=adaptReviewedCatalog({catalog,recipes:recipe.recipes,packs:recipe.packs,reviewByProductId:review.reviewByProductId,reviewByRecipeId:review.reviewByRecipeId,reviewByPackId:review.reviewByPackId});index=createPackIndex(data,{styleMode:'combined',maxPerLane:16});if(index.coverage.some(r=>r.styles.classic>8||r.styles.healthy>8))reject('lane_capacity')}catch{reject('invalid_reviewed_index')}

 return Object.freeze({catalog:freeze(catalog),recipe:freeze(recipe),review:freeze(review),index});
}
export function createSelectionV2Prepare({readLane,verifyTrustedRelease,loadTrustedRelease,loadTrustedProfile,isCurrentTicket,expectedNutrientDefs,portionAdapter=boundedRolePortionAdapter}={}){
 if(![readLane,verifyTrustedRelease,loadTrustedRelease,loadTrustedProfile,isCurrentTicket,portionAdapter].every(f=>typeof f==='function')||!Array.isArray(expectedNutrientDefs)||expectedNutrientDefs.length!==67||!uniq(expectedNutrientDefs.map(n=>n.id))||expectedNutrientDefs.some(n=>!token(n.id)||!token(n.unit)))throw new TypeError('verified dependencies and exact nutrient schema required');
 const defs=freeze(expectedNutrientDefs.map(n=>({id:n.id,unit:n.unit})));
 return async function prepare({ticket,request,nativePeople,history}={}){
  if(!token(ticket)||!validSelector(request)||!Array.isArray(nativePeople)||!nativePeople.length||!uniq(nativePeople.map(p=>p.id))||nativePeople.some(p=>!token(p.id))||!Array.isArray(history))reject('invalid_prepare_request');
  const selector=freeze(JSON.parse(JSON.stringify(request))),peopleIds=nativePeople.map(p=>p.id),localHistory=freeze(JSON.parse(JSON.stringify(history))),peopleSnapshot=freeze(JSON.parse(JSON.stringify(nativePeople)));
  if(nativePeople.some(p=>!Number.isFinite(p.targets?.kcal)||p.targets.kcal<=0))reject('invalid_native_targets');
  const assertCurrent=()=>{if(isCurrentTicket({ticket,request:selector,nativePeople})!==true)reject('stale_ticket')};
  assertCurrent();
  // Local trusted eligibility/macro/medical requirements provider. Do not send native people to network.
  let trusted;try{trusted=await loadTrustedProfile({ticket,request:selector,nativePeople:peopleSnapshot})}catch{reject('profile_review_unavailable')}assertCurrent();
  const bound=bindSelectionRequest(selector,trusted);if(!bound.ok||!same(bound.profile.members.map(m=>m.id),peopleIds)||bound.profile.members.some((m,i)=>m.energyTargetKcal!==peopleSnapshot[i].targets.kcal))reject('unsupported_member_scope');
  const profile=freeze(JSON.parse(JSON.stringify(bound.profile)));
  // Existing authenticated transport only receives selector; it adds credential envelope itself.
  let laneBytes;try{laneBytes=await readLane(selector)}catch{reject('lane_request_failed')}assertCurrent();
  const {refs,packs}=strictResponse(laneBytes,selector);
  let trustedRef;try{trustedRef=await verifyTrustedRelease(refs)}catch{reject('release_not_trusted')}assertCurrent();
  // Separate provider must return pinned expected descriptor, not simply echo request. Real signature/approval verification is injected.
  if(!exact(trustedRef,REFS)||!REFS.every(k=>trustedRef[k]===refs[k]))reject('release_not_trusted');
  let docs;try{docs=await loadTrustedRelease(refs)}catch{reject('manifest_unavailable')}assertCurrent();
  const {catalog,recipe,review,index}=await decodeReviewedBundle(refs,docs,defs,{assertCurrent});assertCurrent();
  const lane=index.getLane(selector.tier,selector.meals,selector.allergen).filter(e=>e.pack.style===selector.style);
  if(lane.length!==packs.length||lane.length>8)reject('lane_manifest_mismatch');
  for(const p of packs){const e=lane.find(e=>e.pack.id===p.packId);if(!e||e.pack.weekReviewId!==p.weekReviewId||e.fingerprint!==p.fingerprint||e.repeatClass!==p.repeatClass||!same(e.pack.days.map(d=>({day:d.day,meals:d.meals.map(m=>({role:m.role,recipeId:m.recipeId}))})),p.days)||!same(review.classReviewRefsByPackId[p.packId],p.classReviewRefs)||review.rankByPackId[p.packId]!==p.rank)reject('lane_manifest_mismatch');}
  assertCurrent();
  let selection;try{selection=selectWeek(index,{profile,manualTier:selector.tier,history:localHistory,portionAdapter:(pack,p)=>portionAdapter(index,pack,p)})}catch{reject('local_selection_failed')}
  if(!selection.ok||!packs.some(p=>p.packId===selection.packId))reject('no_safe_adapted_pack');
  // Independently validate the exact factor proposal again before returning; native builder repeats its own verifier.
  const scales=Object.fromEntries(selection.people.map(p=>[p.memberId,p.days.map(d=>d.meals.map(m=>m.scale))])),verified=validateAdaptation(index,index.getPack(selection.packId),profile,scales);
  if(!verified.ok||!same(verified.people,selection.people))reject('adaptation_verification_failed');
  assertCurrent();
  const prepared=Object.freeze({ticket,profile,index,catalog:freeze(catalog),selection:freeze(selection)});PREPARED_RELEASES.set(prepared,refs);return prepared;
 };
}
