// Candidate-only V8 carbohydrate source admission adapter. Does not approve identity, catalog or a pack.
// Output is a projection for independently pinned R1.2 inputs, not a second executable conversion.
import {canonicalSourceJSON,sourceDigest} from './r3-source-provenance-adapter-r3.1.mjs';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const exact=(x,k)=>obj(x)&&Object.keys(x).length===k.length&&k.every(a=>Object.hasOwn(x,a));
const token=x=>typeof x==='string'&&x.trim().length>0&&x.length<=4096;
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const gram=x=>finite(x)&&x>=0&&x<=100;
const tolerance=x=>finite(x)&&x>=0&&x<=1;
const same=(a,b)=>canonicalSourceJSON(a)===canonicalSourceJSON(b);
const source=x=>exact(x,['url','edition','record'])&&token(x.url)&&x.url.startsWith('https://')&&token(x.edition)&&token(x.record);
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x)}return x};
const snap=x=>freeze(JSON.parse(canonicalSourceJSON(x)));
const fail=code=>{throw Object.assign(new Error(code),{code})};
const FIELD=['nutrientId','value','unit','foodForm','massBasis','source','recordId','method','valueKind','basis','publicationOrigin','conversion'];
const validField=(x,id,form,basis)=>exact(x,FIELD)&&x.nutrientId===id&&gram(x.value)&&x.unit==='g'&&x.foodForm===form&&x.massBasis==='edible_input_per_100g'&&source(x.source)&&token(x.recordId)&&token(x.method)&&['analytical','published_estimate','source_logical_zero','derived'].includes(x.valueKind)&&x.basis===basis&&x.publicationOrigin==='source_published_exact_field'&&(x.valueKind==='derived'?token(x.conversion):x.conversion===null)&&(x.valueKind!=='source_logical_zero'||x.value===0);
function asEvidence(x){return {value:x.value,unit:x.unit,recordId:x.recordId,method:x.method,valueKind:x.valueKind,source:x.source,...(x.conversion===null?{}:{conversion:x.conversion})}}
export async function prepareFreshCarbohydrateSource({candidate,sourceRecord,ref,verifyPinnedSource}={}){
 ({candidate,sourceRecord,ref}=snap({candidate,sourceRecord,ref}));
 if(!exact(candidate,['productId','foodForm','candidateRecordDigest','reportedBasis','reportedAvailableValue','reportedFiberValue','candidateDerivation'])||!/^v8_[a-z0-9_]+$/.test(candidate.productId)||!token(candidate.foodForm)||!hex(candidate.candidateRecordDigest)||!['available_excludes_fiber','total_includes_fiber','prederived_available','ambiguous'].includes(candidate.reportedBasis)||!(candidate.reportedAvailableValue===null||gram(candidate.reportedAvailableValue))||!(candidate.reportedFiberValue===null||gram(candidate.reportedFiberValue))||!(candidate.candidateDerivation===null||token(candidate.candidateDerivation)))fail('carb_candidate_shape');
 if(!exact(ref,['productId','candidateDigest','sourceRecordDigest','reviewRef'])||ref.productId!==candidate.productId||!hex(ref.candidateDigest)||!hex(ref.sourceRecordDigest)||!token(ref.reviewRef)||typeof verifyPinnedSource!=='function'||await sourceDigest(candidate)!==ref.candidateDigest||await sourceDigest(sourceRecord)!==ref.sourceRecordDigest)fail('carb_source_ref');
 if(!exact(sourceRecord,['productId','foodForm','mode','source','carbohydrate','fiber','definitionReview','availableParityToleranceGPer100g'])||sourceRecord.productId!==candidate.productId||sourceRecord.foodForm!==candidate.foodForm||!source(sourceRecord.source)||!['source_published_available','source_total_to_available'].includes(sourceRecord.mode)||!tolerance(sourceRecord.availableParityToleranceGPer100g))fail('carb_source_record');
 const a=snap(await verifyPinnedSource());
 if(!exact(a,['ref','status','approvedSourceRecordDigest','candidateRecordDigest','definitionReviewId'])||!same(a.ref,ref)||!['independent_source_review','synthetic_fixture'].includes(a.status)||a.approvedSourceRecordDigest!==ref.sourceRecordDigest||a.candidateRecordDigest!==candidate.candidateRecordDigest||!token(a.definitionReviewId))fail('carb_source_not_pinned');
 const s=sourceRecord,d=s.definitionReview,total=s.mode==='source_total_to_available',basis=total?'total_includes_fiber':'available_excludes_fiber';
 if(!exact(d,['reviewId','foodForm','unit','massBasis','basis','source','explicitDefinitionReviewed','sameFoodFormAndBasis','roundingToleranceGPer100g','publishedAvailableFieldReviewed'])||d.reviewId!==a.definitionReviewId||d.foodForm!==candidate.foodForm||d.unit!=='g'||d.massBasis!=='edible_input_per_100g'||d.basis!==basis||!source(d.source)||d.explicitDefinitionReviewed!==true||d.sameFoodFormAndBasis!==true||!tolerance(d.roundingToleranceGPer100g)||d.publishedAvailableFieldReviewed!==!total)fail('carb_definition_unreviewed');
 const c=s.carbohydrate,f=s.fiber;
 if(!validField(c,'c',candidate.foodForm,basis)||!same(c.source,s.source)||f!==null&&(!validField(f,'fib',candidate.foodForm,'dietary_fiber')||!same(f.source,s.source)))fail('carb_raw_field_mismatch');
 if(candidate.reportedFiberValue!==null&&(!f||Math.abs(candidate.reportedFiberValue-f.value)>1e-10))fail('carb_candidate_fiber_mismatch');
 let available,proof=null,derivation=null;
 if(total){
  // The R1.2 registry receives the exact SOURCE TOTAL. Never feed an already available c into its subtract branch.
  if(!f)fail('carb_raw_total_or_fiber_missing');
  const diff=c.value-f.value;if(diff< -d.roundingToleranceGPer100g-1e-10)fail('carb_total_below_fiber');
  available=diff<0?0:diff;
  proof={status:'independent_reviewed_compatible_definition',foodForm:candidate.foodForm,unit:'g',basis:'edible_input_per_100g',definitionCompatible:true,fiberSameFoodFormAndBasis:true,source:d.source,roundingToleranceGPer100g:d.roundingToleranceGPer100g};
  derivation={rawTotal:c.value,rawFiber:f.value,rawTotalEvidence:c,rawFiberEvidence:f,roundingDifference:diff,roundingAdjustedToZero:diff<0,expectedRegistryAvailable:available};
 }else{
  // Independent source must explicitly publish an available field; a candidate's own prederived method is not sufficient.
  // An explicitly published compositional field may itself be derived by the source; local candidate transformations cannot pass the publication-origin gate.
  if(d.roundingToleranceGPer100g!==0)fail('carb_available_unexpected_rounding');
  available=c.value;
 }
 if(f!==null&&available+f.value>101+1e-7)fail('carb_available_fiber_mass_overflow');
 if(candidate.reportedAvailableValue!==null&&Math.abs(candidate.reportedAvailableValue-available)>s.availableParityToleranceGPer100g+1e-10)fail('carb_candidate_available_mismatch');
 return freeze({status:'source_projection_only',productId:candidate.productId,sourceProofStatus:a.status,sourceRecordDigest:ref.sourceRecordDigest,candidateDigest:ref.candidateDigest,reviewRef:ref.reviewRef,rawSourceRecord:s,candidate,registryCarbohydrateInput:{carbohydrateBasis:basis,carbohydrateBasisSource:d.source,values:{c:c.value,fib:f?.value??null},evidence:{c:asEvidence(c),fib:f===null?null:asEvidence(f)},totalToAvailableProof:proof},expectedCanonicalAvailable:available,derivation,actualCatalogApproval:null,activationAllowed:false,canPersist:false});
}
