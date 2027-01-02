import assert from 'node:assert/strict';
import {prepareFreshCarbohydrateSource} from './fresh-carbohydrate-source-adapter-r1.1.mjs';
import {sourceDigest} from './r3-source-provenance-adapter-r3.1.mjs';
const S={url:'https://example.invalid/mock-source',edition:'fixture',record:'same-source-row'};
const form='synthetic edible food raw',h='a'.repeat(64),productId='v8_fixture';
const field=(id,value,basis)=>({nutrientId:id,value,unit:'g',foodForm:form,massBasis:'edible_input_per_100g',source:S,recordId:id+'-fixture',method:'mock source field',valueKind:'published_estimate',basis,publicationOrigin:'source_published_exact_field',conversion:null});
const clone=x=>JSON.parse(JSON.stringify(x));
function fixture({total=21.49,fiber=5.5,available=15.99,mode='source_total_to_available',rounding=0,parity=1e-8}={}){
 const basis=mode==='source_total_to_available'?'total_includes_fiber':'available_excludes_fiber';
 return {candidate:{productId,foodForm:form,candidateRecordDigest:h,reportedBasis:'prederived_available',reportedAvailableValue:available,reportedFiberValue:fiber,candidateDerivation:'prior diagnostic estimate'},sourceRecord:{productId,foodForm:form,mode,source:S,carbohydrate:field('c',total,basis),fiber:fiber===null?null:field('fib',fiber,'dietary_fiber'),definitionReview:{reviewId:'mock-definition',foodForm:form,unit:'g',massBasis:'edible_input_per_100g',basis,source:S,explicitDefinitionReviewed:true,sameFoodFormAndBasis:true,roundingToleranceGPer100g:rounding,publishedAvailableFieldReviewed:mode==='source_published_available'},availableParityToleranceGPer100g:parity}};
}
async function run(x,changeApproval,changeRef){const {candidate,sourceRecord}=clone(x),ref={productId,candidateDigest:await sourceDigest(candidate),sourceRecordDigest:await sourceDigest(sourceRecord),reviewRef:'mock-review'};const approval={ref:clone(ref),status:'synthetic_fixture',approvedSourceRecordDigest:ref.sourceRecordDigest,candidateRecordDigest:candidate.candidateRecordDigest,definitionReviewId:'mock-definition'};if(changeApproval)changeApproval(approval);if(changeRef)changeRef(ref);return prepareFreshCarbohydrateSource({candidate,sourceRecord,ref,verifyPinnedSource:async()=>approval})}
let n=0;async function good(name,x,check){const r=await run(x);assert.equal(r.activationAllowed,false);assert.equal(r.canPersist,false);assert.equal(r.actualCatalogApproval,null);check(r);n++;console.log('PASS',name)}
async function bad(name,x,code,changeApproval,changeRef){await assert.rejects(run(x,changeApproval,changeRef),e=>e.code===code);n++;console.log('PASS',name)}
const total=fixture();
await good('kidney source raw total once',total,r=>{assert.equal(r.registryCarbohydrateInput.values.c,21.49);assert.equal(r.registryCarbohydrateInput.values.fib,5.5);assert.ok(Math.abs(r.expectedCanonicalAvailable-15.99)<1e-8);assert.ok(r.registryCarbohydrateInput.totalToAvailableProof);assert.equal(r.registryCarbohydrateInput.carbohydrateBasis,'total_includes_fiber')});
await good('published available never subtract',fixture({total:15.99,available:15.99,mode:'source_published_available'}),r=>{assert.equal(r.registryCarbohydrateInput.values.c,15.99);assert.equal(r.expectedCanonicalAvailable,15.99);assert.equal(r.registryCarbohydrateInput.totalToAvailableProof,null);assert.equal(r.derivation,null)});
await good('explicit available with unknown fiber still source only',fixture({total:5,fiber:null,available:5,mode:'source_published_available'}),r=>assert.equal(r.registryCarbohydrateInput.values.fib,null));
await good('total equal fiber yields zero',fixture({total:20,fiber:20,available:0}),r=>assert.equal(r.expectedCanonicalAvailable,0));
await good('reviewed rounding negative clamp',fixture({total:4.98,fiber:5,available:0,rounding:.03}),r=>{assert.equal(r.expectedCanonicalAvailable,0);assert.equal(r.derivation.roundingAdjustedToZero,true)});
await good('candidate rounded parity',fixture({total:21.49,fiber:5.5,available:16,parity:.02}),r=>assert.ok(Math.abs(r.expectedCanonicalAvailable-15.99)<1e-8));
await bad('negative without tolerance',fixture({total:4.98,fiber:5,available:0}),'carb_total_below_fiber');
await bad('material negative despite rounding',fixture({total:4,fiber:6,available:0,rounding:1}),'carb_total_below_fiber');
await bad('candidate available double subtract',fixture({total:15.99,fiber:5.5,available:15.99}),'carb_candidate_available_mismatch');
await bad('missing total fiber',fixture({total:20,fiber:null,available:20}),'carb_raw_total_or_fiber_missing');
let x=clone(total);x.sourceRecord.carbohydrate.valueKind='derived';x.sourceRecord.carbohydrate.conversion='published source derivation';x.sourceRecord.carbohydrate.publicationOrigin='local_candidate';await bad('derived total not source-published raw',x,'carb_raw_field_mismatch');
x=fixture({total:15.99,available:15.99,mode:'source_published_available'});x.sourceRecord.carbohydrate.valueKind='derived';x.sourceRecord.carbohydrate.conversion='published source derivation';x.sourceRecord.carbohydrate.publicationOrigin='local_candidate';await bad('local derived available cannot relabel',x,'carb_raw_field_mismatch');
x=fixture({total:15.99,available:15.99,mode:'source_published_available'});x.sourceRecord.carbohydrate.valueKind='derived';x.sourceRecord.carbohydrate.conversion='published source derivation';await good('published explicit available field source-computed',x,r=>{assert.equal(r.expectedCanonicalAvailable,15.99);assert.equal(r.derivation,null)});
x=clone(total);x.sourceRecord.carbohydrate.valueKind='derived';x.sourceRecord.carbohydrate.conversion='published source derivation';await good('published total by source difference is raw source field',x,r=>assert.equal(r.registryCarbohydrateInput.values.c,21.49));
x=clone(total);x.sourceRecord.fiber.source.record='other-row';await bad('different food record',x,'carb_raw_field_mismatch');
x=clone(total);x.sourceRecord.fiber.foodForm='other form';await bad('different form',x,'carb_raw_field_mismatch');
x=clone(total);x.sourceRecord.carbohydrate.unit='mg';await bad('wrong units',x,'carb_raw_field_mismatch');
x=clone(total);x.sourceRecord.fiber.massBasis='per serving';await bad('wrong mass basis',x,'carb_raw_field_mismatch');
x=clone(total);x.sourceRecord.definitionReview.explicitDefinitionReviewed=false;await bad('ambiguous basis',x,'carb_definition_unreviewed');
x=clone(total);x.sourceRecord.definitionReview.roundingToleranceGPer100g=2;await bad('unbounded tolerance',x,'carb_definition_unreviewed');
x=clone(total);x.candidate.reportedFiberValue=2;await bad('candidate fiber mismatch',x,'carb_candidate_fiber_mismatch');
await bad('source independent ref digest mismatch',total,'carb_source_not_pinned',a=>a.approvedSourceRecordDigest='b'.repeat(64));
await bad('candidate raw record pin mismatch',total,'carb_source_not_pinned',a=>a.candidateRecordDigest='b'.repeat(64));
await bad('unknown proof status',total,'carb_source_not_pinned',a=>a.status='candidate');
await bad('source ref wrong hash',total,'carb_source_ref',null,r=>r.sourceRecordDigest='b'.repeat(64));
const race=clone(total),raceRef={productId,candidateDigest:await sourceDigest(race.candidate),sourceRecordDigest:await sourceDigest(race.sourceRecord),reviewRef:'mock-review'},raceApproval={ref:raceRef,status:'synthetic_fixture',approvedSourceRecordDigest:raceRef.sourceRecordDigest,candidateRecordDigest:race.candidate.candidateRecordDigest,definitionReviewId:'mock-definition'};const r=await prepareFreshCarbohydrateSource({...race,ref:raceRef,verifyPinnedSource:async()=>{race.sourceRecord.carbohydrate.value=99;race.candidate.reportedAvailableValue=99;return raceApproval}});assert.equal(r.registryCarbohydrateInput.values.c,21.49);assert.equal(r.rawSourceRecord.carbohydrate.value,21.49);assert.equal(Object.isFrozen(r.rawSourceRecord.carbohydrate),true);n++;console.log('PASS frozen before asynchronous proof');
await bad('published available 95+fiber10 physical overflow',fixture({total:95,fiber:10,available:95,mode:'source_published_available'}),'carb_available_fiber_mass_overflow');
await good('published available+fiber source rounding 100.5 within 101g',fixture({total:90.5,fiber:10,available:90.5,mode:'source_published_available'}),r=>assert.equal(r.expectedCanonicalAvailable,90.5));
console.log('PASS total',n);
