// Offline strict R3 provenance normalization only. General/no-label capability deliberately unsupported here.
// Data R3 compiler dependency stays unchanged, no diagnostic flag, no activation, no live data retrieval.
import {compileCatalog,V7} from './nutrition-validator-r3.1.mjs';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype,own=(o,k)=>Object.hasOwn(o,k),token=x=>typeof x==='string'&&x.trim().length>0&&x.length<=4096;
const exact=(x,k)=>obj(x)&&Object.keys(x).length===k.length&&k.every(a=>own(x,a));
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const validSource=s=>obj(s)&&token(s.url)&&/^https:\/\//.test(s.url)&&token(s.edition)&&token(s.record);
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const isoDate=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
function reject(code){const e=new Error(code);e.code=code;throw e}
export function canonicalSourceJSON(x){
 if(x===null||typeof x==='boolean'||typeof x==='string'||finite(x))return JSON.stringify(x);
 if(Array.isArray(x))return '['+x.map(canonicalSourceJSON).join(',')+']';
 if(obj(x))return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonicalSourceJSON(x[k])).join(',')+'}';
 reject('invalid_source_json');
}
export async function sourceDigest(x){const b=new TextEncoder().encode(canonicalSourceJSON(x));return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(n=>n.toString(16).padStart(2,'0')).join('')}
function freeze(x){if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const v of Object.values(x))freeze(v);Object.freeze(x)}return x}
const REF=['compositionVersion','catalogDigest','activeIndexDigest','approvalRef'];
const same=(a,b)=>canonicalSourceJSON(a)===canonicalSourceJSON(b);
function exactMap(m,ids){return obj(m)&&Object.keys(m).length===ids.length&&ids.every(id=>own(m,id))}
export async function normalizeStrictR3Catalog({catalog,activeIndex,sourceRef,verifyPinnedSourceRelease}={}){
 if(!obj(catalog)||!obj(activeIndex)||!exact(sourceRef,REF)||!token(sourceRef.compositionVersion)||!hex(sourceRef.catalogDigest)||!hex(sourceRef.activeIndexDigest)||!token(sourceRef.approvalRef)||typeof verifyPinnedSourceRelease!=='function')reject('invalid_source_request');
 // Exact digest verification prior to approval lookup and compile; snapshot avoids mutable inputs.
 catalog=freeze(JSON.parse(JSON.stringify(catalog)));activeIndex=freeze(JSON.parse(JSON.stringify(activeIndex)));sourceRef=freeze({...sourceRef});
 const [ch,ih]=await Promise.all([sourceDigest(catalog),sourceDigest(activeIndex)]);
 if(ch!==sourceRef.catalogDigest||ih!==sourceRef.activeIndexDigest||catalog.version!==sourceRef.compositionVersion)reject('source_digest_mismatch');
 const returned=await verifyPinnedSourceRelease(sourceRef);let approval;try{approval=freeze(JSON.parse(JSON.stringify(returned)))}catch{reject('source_release_untrusted')}
 if(!exact(approval,[...REF,'status','identityProofByProductId','allergenProofByProductId'])||!REF.every(k=>approval[k]===sourceRef[k])||!['verified_independent_source','synthetic_fixture'].includes(approval.status))reject('source_release_untrusted');
 // Actual R3 checks overall provenance, active ID/mask, exact per-field value/unit/method/record and price source.
 const compiled=compileCatalog(catalog,activeIndex,{diagnostic:false,approvedCompositionVersion:sourceRef.compositionVersion});
 if(!compiled.ok)reject('strict_r3_review_failed');
 if(catalog.nutrients.length!==67||new Set(catalog.nutrients.map(n=>n.id)).size!==67||activeIndex.version!==V7)reject('native_nutrient_schema');
 if(!Array.isArray(activeIndex.products)||new Set(activeIndex.products.map(p=>p.id)).size!==activeIndex.products.length||!Array.isArray(activeIndex.archived??[]))reject('identity_index_invalid');
 const ids=catalog.products.map(p=>p.id),active=new Map(activeIndex.products.map(p=>[p.id,p])),archived=new Set(activeIndex.archived||[]);
 if(!exactMap(approval.identityProofByProductId,ids)||!exactMap(approval.allergenProofByProductId,ids))reject('source_product_proof_set');
 const sourceRegistry=Object.create(null),identityByProductId=Object.create(null),reviewByProductId=Object.create(null),products=[];
 async function put(record){const key='sha256:'+await sourceDigest(record);if(own(sourceRegistry,key)&&!same(sourceRegistry[key],record))reject('source_hash_collision');sourceRegistry[key]=record;return key;}
 for(const p of catalog.products){
  const ip=approval.identityProofByProductId[p.id],ap=approval.allergenProofByProductId[p.id],row=active.get(p.id);
  if(!row||archived.has(p.id)||!exact(ip,['status','productId','foodForm','archived','activeIndexVersion','source'])||ip.status!=='verified'||ip.productId!==p.id||ip.foodForm!==p.foodForm||ip.archived!==false||ip.activeIndexVersion!==V7||!validSource(ip.source))reject('active_food_form_unverified');
  if(!exact(ap,['status','productId','foodForm','allergenMask','allergensComplete','packagingSource','hiddenIngredientSource','crossContactSource'])||ap.status!=='verified'||ap.productId!==p.id||ap.foodForm!==p.foodForm||ap.allergenMask!==p.allergens||ap.allergensComplete!==true||![ap.packagingSource,ap.hiddenIngredientSource,ap.crossContactSource].every(validSource))reject('complete_label_review_missing');
  if(!Number.isSafeInteger(p.allergens)||p.allergens<0||p.allergens>2047||!isoDate(p.priceDate)||!finite(p.pricePerKg)||p.pricePerKg<0||!token(p.priceRegion))reject('native_product_shape');
  const identityRef=await put({kind:'identity',productId:p.id,foodForm:p.foodForm,active:true,archived:false,activeIndexVersion:V7,activeIndexDigest:ih,source:ip.source});
  const allergenRef=await put({kind:'allergen-complete-review',productId:p.id,foodForm:p.foodForm,mask:p.allergens,source:p.allergenSource,packagingSource:ap.packagingSource,hiddenIngredientSource:ap.hiddenIngredientSource,crossContactSource:ap.crossContactSource});
  const nutrientRef=await put({kind:'nutrient-base',productId:p.id,source:p.nutrientSource});
  const priceRef=await put({kind:'price',productId:p.id,pricePerKg:p.pricePerKg,region:p.priceRegion,date:p.priceDate,source:p.priceSource});
  const values={},nutrientSources={};
  for(const n of catalog.nutrients){const v=own(p.values,n.id)?p.values[n.id]:null;values[n.id]=v;if(v===null)continue;const e=p.evidence[n.id];
   nutrientSources[n.id]=await put({kind:'nutrient-field',productId:p.id,nutrientId:n.id,value:v,unit:n.unit,source:e.source??p.nutrientSource,evidence:e});
  }
  identityByProductId[p.id]={identityRef,foodForm:p.foodForm,active:true,archived:false};
  reviewByProductId[p.id]={allergensComplete:true,evidence:allergenRef,nutrientSources};
  products.push({id:p.id,name:p.name,foodForm:p.foodForm,allergenReview:'verified',allergenSource:allergenRef,allergens:p.allergens,values,nutrientSource:nutrientRef,pricePerKg:p.pricePerKg,priceSource:priceRef,priceRegion:p.priceRegion,priceDate:p.priceDate});
 }
 const registry=Object.fromEntries(Object.entries(sourceRegistry)),sourceAdmission={schema:'racion-native-source-admission-v1',status:approval.status,sourceRef,activeIndexVersion:V7,activeIds:activeIndex.products.map(p=>p.id).filter(id=>!archived.has(id)).sort(),archivedIds:[...archived].sort(),identityByProductId:Object.fromEntries(Object.entries(identityByProductId)),sourceRegistryDigest:await sourceDigest(registry)};
 const nativeCatalog={version:catalog.version,identityVersion:V7,nutrients:catalog.nutrients.map(n=>({id:n.id,unit:n.unit})),products,sourceAdmission,sourceRegistry:registry};
 const nativeReviews=Object.fromEntries(Object.entries(reviewByProductId));
 const conversionDigest=await sourceDigest({nativeCatalog,reviewByProductId:nativeReviews});
 return freeze({nativeCatalog,reviewByProductId:nativeReviews,conversionDigest,eligibleForReview:approval.status==='verified_independent_source',activationAllowed:false});
}
// Runtime/local source-record consistency check for R3 candidate catalog. Pinned release trust is separate.
// Verify every reference to immutable complete record; call/cache only for immutable catalog bytes hash, not mutable snapshots.
export async function verifyNormalizedNativeCatalog(catalog,reviewByProductId){
 if(!obj(catalog)||catalog.identityVersion!==V7||!obj(catalog.sourceAdmission)||!obj(catalog.sourceRegistry)||!Array.isArray(catalog.products)||!Array.isArray(catalog.nutrients))reject('normalized_source_missing');
 const a=catalog.sourceAdmission,r=catalog.sourceRegistry,ids=catalog.products.map(p=>p.id);
 if(a.schema!=='racion-native-source-admission-v1'||!['verified_independent_source','synthetic_fixture'].includes(a.status)||!exact(a.sourceRef,REF)||!hex(a.sourceRef.catalogDigest)||!hex(a.sourceRef.activeIndexDigest)||a.sourceRef.compositionVersion!==catalog.version||a.activeIndexVersion!==V7||!Array.isArray(a.activeIds)||!Array.isArray(a.archivedIds)||new Set(a.activeIds).size!==a.activeIds.length||new Set(a.archivedIds).size!==a.archivedIds.length||a.activeIds.some(id=>a.archivedIds.includes(id))||!exactMap(a.identityByProductId,ids)||!exactMap(reviewByProductId,ids))reject('normalized_identity_scope');
 if(await sourceDigest(r)!==a.sourceRegistryDigest)reject('normalized_registry_digest');
 for(const [ref,record] of Object.entries(r))if(ref!=='sha256:'+await sourceDigest(record))reject('normalized_record_digest');
 for(const p of catalog.products){
  const ip=a.identityByProductId[p.id],pr=reviewByProductId[p.id],ident=r[ip?.identityRef],alg=r[p.allergenSource],nut=r[p.nutrientSource],price=r[p.priceSource];
  if(!a.activeIds.includes(p.id)||a.archivedIds.includes(p.id)||ip?.foodForm!==p.foodForm||ip.active!==true||ip.archived!==false||ident?.kind!=='identity'||ident.productId!==p.id||ident.foodForm!==p.foodForm||ident.active!==true||ident.archived!==false||ident.activeIndexDigest!==a.sourceRef.activeIndexDigest||!validSource(ident.source))reject('normalized_identity_mismatch');
  if(alg?.kind!=='allergen-complete-review'||alg.productId!==p.id||alg.foodForm!==p.foodForm||alg.mask!==p.allergens||!Number.isSafeInteger(p.allergens)||p.allergens<0||p.allergens>2047||p.allergenReview!=='verified'||pr?.allergensComplete!==true||pr.evidence!==p.allergenSource||![alg.source,alg.packagingSource,alg.hiddenIngredientSource,alg.crossContactSource].every(validSource))reject('normalized_allergen_mismatch');
  if(nut?.kind!=='nutrient-base'||nut.productId!==p.id||!validSource(nut.source)||price?.kind!=='price'||price.productId!==p.id||price.pricePerKg!==p.pricePerKg||price.region!==p.priceRegion||price.date!==p.priceDate||!isoDate(p.priceDate)||!validSource(price.source))reject('normalized_source_mismatch');
  for(const n of catalog.nutrients){if(!own(p.values,n.id))reject('normalized_missing_value');const v=p.values[n.id],ref=pr.nutrientSources?.[n.id];if(v===null){if(ref!==undefined)reject('unknown_value_has_source');continue}const field=r[ref];if(!finite(v)||v<0||field?.kind!=='nutrient-field'||field.productId!==p.id||field.nutrientId!==n.id||field.value!==v||field.unit!==n.unit||field.evidence?.value!==v||field.evidence?.unit!==n.unit||!validSource(field.source))reject('normalized_numeric_mismatch');}
 }
 return {ok:true,sourceRegistryDigest:a.sourceRegistryDigest,eligibleForReview:a.status==='verified_independent_source',certified:false};
}
