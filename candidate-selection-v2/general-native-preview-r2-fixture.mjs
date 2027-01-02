import assert from 'node:assert/strict';
import {compileCatalog,compileGeneralCompositionCatalog,V7} from './nutrition-validator-general-r3.1-candidate.mjs';
import {normalizeGeneralCatalog,admitGeneralBundle,verifyGeneralPlan,makeGeneralNativeBridgeInput} from './general-lane-e2e-candidate-r1.1.mjs';
import {sourceDigest} from './r3-source-provenance-adapter-r3.1.mjs';
const definitions=[{"id":"kcal","unit":"kcal"},{"id":"p","unit":"g"},{"id":"f","unit":"g"},{"id":"c","unit":"g"},{"id":"fib","unit":"g"},{"id":"water","unit":"g"},{"id":"sugars","unit":"g"},{"id":"sugar_add","unit":"g"},{"id":"starch","unit":"g"},{"id":"sfa","unit":"g"},{"id":"mufa","unit":"g"},{"id":"pufa","unit":"g"},{"id":"n3","unit":"g"},{"id":"n6","unit":"g"},{"id":"trans","unit":"g"},{"id":"chol","unit":"mg"},{"id":"salt","unit":"g"},{"id":"ret","unit":"mcg"},{"id":"car","unit":"mcg"},{"id":"va","unit":"mcg"},{"id":"vd","unit":"mcg"},{"id":"ve","unit":"mg"},{"id":"vk","unit":"mcg"},{"id":"vc","unit":"mg"},{"id":"b1","unit":"mg"},{"id":"b2","unit":"mg"},{"id":"b3","unit":"mg"},{"id":"b5","unit":"mg"},{"id":"b6","unit":"mg"},{"id":"b7","unit":"mcg"},{"id":"fol","unit":"mcg"},{"id":"b12","unit":"mcg"},{"id":"choline","unit":"mg"},{"id":"ca","unit":"mg"},{"id":"ph","unit":"mg"},{"id":"mg","unit":"mg"},{"id":"k","unit":"mg"},{"id":"na","unit":"mg"},{"id":"cl","unit":"mg"},{"id":"s","unit":"mg"},{"id":"fe","unit":"mg"},{"id":"zn","unit":"mg"},{"id":"cu","unit":"mg"},{"id":"mn","unit":"mg"},{"id":"se","unit":"mcg"},{"id":"iod","unit":"mcg"},{"id":"fl","unit":"mcg"},{"id":"cr","unit":"mcg"},{"id":"mo","unit":"mcg"},{"id":"trp","unit":"g"},{"id":"thr","unit":"g"},{"id":"ile","unit":"g"},{"id":"leu","unit":"g"},{"id":"lys","unit":"g"},{"id":"met","unit":"g"},{"id":"cys","unit":"g"},{"id":"phe","unit":"g"},{"id":"tyr","unit":"g"},{"id":"val","unit":"g"},{"id":"his","unit":"g"},{"id":"arg","unit":"g"},{"id":"ala","unit":"g"},{"id":"asp","unit":"g"},{"id":"glu","unit":"g"},{"id":"gly","unit":"g"},{"id":"pro","unit":"g"},{"id":"ser","unit":"g"}],src={url:'https://fixture.invalid/data',edition:'synthetic only',record:'fixture'};
const values=Object.fromEntries(definitions.map(n=>[n.id,({kcal:100,p:10,f:5,c:20,fib:3})[n.id]??0]));
const product={id:'fixture',name:'Fixture',foodForm:'edible fixture',allergens:0,allergenReview:'verified',allergenSource:src,nutrientSource:src,values,evidence:Object.fromEntries(definitions.map(n=>[n.id,{value:values[n.id],unit:n.unit,recordId:'fixture.'+n.id,method:'synthetic fixture',valueKind:'published_estimate'}])),pricePerKg:100,priceSource:src,priceRegion:'fixture',priceDate:'2027-01-02'};
const cat={version:'fixture-composition',identityVersion:V7,provenanceStatus:'independent_verified',source:src,nutrients:definitions,products:[product]},index={version:V7,products:[{id:'fixture',allergens:0}],archived:[]},roles=['breakfast','lunch','dinner'];
const recipes=roles.map(role=>({id:role,title:'Fixture '+role,role,activeMinutes:10,totalMinutes:20,servingGrams:100,ingredients:[{productId:'fixture',grams:100}],steps:['Fixture only']}));
const packs=[{id:'pack',tier:'basic',style:'classic',mealsPerDay:3,allergy:'none',days:Array.from({length:7},(_,i)=>({day:i+1,meals:roles.map(role=>({role,recipeId:role}))}))}];

let n=0;const eq=(a,b)=>{assert.equal(a,b);n++};async function fail(fn,code,x){await assert.rejects(fn(x),e=>e.code===code);n++}
const noLabel={...product,allergenReview:'unverified'};delete noLabel.allergenSource;
const genCat={...cat,products:[noLabel]};
const compositionProofByProductId={fixture:{status:'independent_verified_composition',productId:'fixture',foodForm:noLabel.foodForm,active:true,archived:false,directMask:0,identitySource:src,compositionSource:src,marketSource:src,nutritionSource:src,marketReview:'independent_verified',nutritionReview:'independent_verified'}};
async function input(c=genCat,proofs=compositionProofByProductId,ix=index){
 const sourceRef={capability:'general-composition-v1',compositionVersion:c.version,catalogDigest:await sourceDigest(c),activeIndexDigest:await sourceDigest(ix),compositionProofDigest:await sourceDigest(proofs),approvalRef:'fixture-source'};
 return {catalog:c,activeIndex:ix,sourceRef,expectedNutrientDefs:definitions,verifyPinnedGeneralSource:async()=>({ref:sourceRef,status:'synthetic_fixture',compositionProofByProductId:proofs})}
}
eq(compileCatalog(cat,index,{approvedCompositionVersion:cat.version}).ok,true);
eq(compileCatalog(genCat,index,{approvedCompositionVersion:cat.version}).ok,false);
eq(compileGeneralCompositionCatalog(genCat,index,{approvedCompositionVersion:cat.version,compositionProofByProductId}).ok,true);
eq(compileGeneralCompositionCatalog(genCat,index,{approvedCompositionVersion:cat.version}).ok,false);
const fixture=await input(),normalized=await normalizeGeneralCatalog(fixture);eq(normalized.catalog.products[0].allergenReview,'unverified');eq(normalized.catalog.products[0].allergensComplete,false);eq(normalized.reviewByProductId.fixture.allergensComplete,false);eq(normalized.activationAllowed,false);eq(Object.isFrozen(normalized.catalog.products[0]),true);
await fail(normalizeGeneralCatalog,'general_source_not_pinned',{...fixture,verifyPinnedGeneralSource:async()=>({})});
await fail(normalizeGeneralCatalog,'general_source_digest',{...fixture,catalog:{...genCat,version:genCat.version,products:[{...noLabel,foodForm:'changed'}]}});
await fail(normalizeGeneralCatalog,'general_composition_review_failed',await input(genCat,{fixture:{...compositionProofByProductId.fixture,directMask:1}}));
await fail(normalizeGeneralCatalog,'general_composition_review_failed',await input(genCat,compositionProofByProductId,{...index,archived:['fixture']}));
const missingEvidence={...noLabel,evidence:{...noLabel.evidence}};delete missingEvidence.evidence.kcal;
await fail(normalizeGeneralCatalog,'general_composition_review_failed',await input({...cat,products:[missingEvidence]}));
await fail(normalizeGeneralCatalog,'general_product_review_invalid',await input({...cat,products:[{...noLabel,priceDate:'2027-02-31'}]}));
await fail(normalizeGeneralCatalog,'general_product_review_invalid',await input(genCat,{fixture:{...compositionProofByProductId.fixture,marketReview:'unverified'}}));
const historic={...genCat,provenanceStatus:'historical_unverified'};await fail(normalizeGeneralCatalog,'general_composition_review_failed',await input(historic));
async function bundleInput(normalized,rr=recipes,pp=packs){const portionBounds=Object.fromEntries(rr.map(r=>[r.id,{min:.8,max:1.2}])),recipeReviews=await Promise.all(rr.map(async r=>({id:r.id,digest:await sourceDigest(r),reviewId:'r-'+r.id}))),packReviews=await Promise.all(pp.map(async r=>({id:r.id,digest:await sourceDigest(r),reviewId:'p-'+r.id}))),bundleRef={capability:'general-composition-v1',catalogVersion:normalized.catalog.version,conversionDigest:normalized.conversionDigest,manifestDigest:await sourceDigest({recipeReviews,packReviews,portionBounds}),approvalRef:'fixture-bundle'};return {normalized,recipes:rr,packs:pp,portionBounds,bundleRef,verifyPinnedBundle:async()=>({ref:bundleRef,status:'synthetic_fixture',recipeReviews,packReviews,portionBounds})}}
const bi=await bundleInput(normalized),bundle=await admitGeneralBundle(bi);eq(bundle.activationAllowed,false);
await fail(admitGeneralBundle,'general_conversion_unbranded',{...bi,normalized:structuredClone(normalized)});
await fail(admitGeneralBundle,'general_bundle_review_mismatch',{...bi,recipes:recipes.map(r=>({...r,title:r.title+' changed'}))});
await fail(admitGeneralBundle,'general_pack_scope',await bundleInput(normalized,recipes,[{...packs[0],allergy:'milk'}]));
await fail(admitGeneralBundle,'general_recipe_invalid',await bundleInput(normalized,recipes.map(r=>({...r,servingGrams:1}))));
const bounds=Object.fromEntries(['kcal','p','f','c'].map(k=>[k,{unit:k==='kcal'?'kcal':'g',period:'weekly-average',kind:'hard',source:src,min:10,max:1000,scope:'food-total'}]));bounds.fib={unit:'g',period:'weekly-average',kind:'reference',source:src,min:20,max:null};bounds.na={unit:'mg',period:'daily',kind:'hard',source:src,min:null,max:2000,scope:'food-total'};
const norm={id:'m',normReview:'independent_verified',normSource:src,unsupportedCondition:false,targets:{kcal:300,p:50,f:45,c:200},bounds};
async function normFixture(record=norm){const approvedNormMembers=[record],requiredHardNutrientIds=['kcal','p','f','c','na'],requiredHardPolicy=Object.fromEntries(requiredHardNutrientIds.map(k=>[k,{min:k!=='na',max:true,period:k==='na'?'daily':'weekly-average'}])),normRef={digest:await sourceDigest({members:approvedNormMembers,requiredHardNutrientIds,requiredHardPolicy,profileAllergy:'none',memberAllergyGroups:[{id:'m',groups:[]}]}),reviewId:'fixture-norm',rosterIds:['m']};
 const member={id:'m',requirementsComplete:true,requirementsSource:'sha256:'+await sourceDigest(record),requiresSpecialDiet:false,allergyGroups:[],energyTargetKcal:300,limits:[...['kcal','p','f','c'].map(k=>({id:k,unit:k==='kcal'?'kcal':'g',period:'week',min:70,max:7000})),{id:'na',unit:'mg',period:'day',max:2000}],referenceLimits:[{id:'fib',unit:'g',period:'week',min:140}]};
 const profile={allergy:'none',eligibilityReviewed:true,requiresSpecialDiet:false,legacyRestrictions:[],members:[member]},nativePeople=[{id:'m',targets:{kcal:300,p:50,f:45,c:200},limits:Object.fromEntries(['kcal','p','f','c'].map(k=>[k,{min:10,max:1000}]))}];
 return {profile,nativePeople,approvedNormMembers,requiredHardNutrientIds,requiredHardPolicy,expectedNutrientDefs:definitions,normRef,verifyPinnedNormRef:async()=>normRef};}

const profileArgs=await normFixture(),selector={version:2,meals:3,tier:'basic',style:'classic',allergen:'none',allergenIds:[]},portionsByMemberId={m:Object.fromEntries(packs[0].days.flatMap(d=>d.meals.map(m=>[d.day+':'+m.role,1])))},pa={bundle,selector,packId:'pack',profileArgs,portionsByMemberId};
const plan=await verifyGeneralPlan(pa);eq(plan.adapted.ok,true);eq(plan.adapted.people[0].totals.kcal.value,2100);eq(plan.weekReviewId,'p-pack');eq(plan.activationAllowed,false);eq(plan.allergensCompleteAsserted,false);eq(plan.sourceCatalog.products[0].allergenReview,'unverified');
await fail(verifyGeneralPlan,'general_bundle_unbranded',{...pa,bundle:structuredClone(bundle)});
await fail(verifyGeneralPlan,'general_selector_scope',{...pa,selector:{...selector,allergen:'milk',allergenIds:['milk']}});
await fail(verifyGeneralPlan,'general_profile_scope',{...pa,profileArgs:{...profileArgs,profile:{...profileArgs.profile,members:[{...profileArgs.profile.members[0],allergyGroups:['milk']}]}}});
await fail(verifyGeneralPlan,'general_profile_scope',{...pa,profileArgs:{...profileArgs,profile:{...profileArgs.profile,requiresSpecialDiet:true}}});
await fail(verifyGeneralPlan,'general_plan_scope',{...pa,selector:{...selector,tier:'premium'}});
await fail(verifyGeneralPlan,'general_adaptation_invalid',{...pa,portionsByMemberId:{m:{...portionsByMemberId.m,'1:breakfast':1.4}}});
await fail(verifyGeneralPlan,'general_portion_roster',{...pa,portionsByMemberId:{}});
let bridge=await makeGeneralNativeBridgeInput(plan);eq(bridge.binding.dayMeals.length,7);eq(bridge.binding.dayMeals[0].meals[0].memberPortions[0].ingredients[0].grams,100);eq(bridge.binding.dayMeals[0].meals[0].memberPortions[0].ingredients[0].allergensComplete,false);eq(bridge.canPersist,false);eq(bridge.admissionMode,'general-composition-v1');
await fail(makeGeneralNativeBridgeInput,'general_plan_unbranded',structuredClone(plan));
await fail(normalizeGeneralCatalog,'general_product_review_invalid',await input({...cat,products:[{...noLabel,archived:true}]}));
await fail(normalizeGeneralCatalog,'general_product_review_invalid',await input({...cat,products:[{...noLabel,name:''}]}));
eq(bridge.proofStatus.source,'synthetic_fixture');eq(bridge.proofStatus.bundle,'synthetic_fixture');eq(bridge.proofStatus.synthetic,true);eq(bridge.binding.selector.tier,'basic');eq(bridge.binding.proofStatus.synthetic,true);
await fail(verifyGeneralPlan,'general_nutrient_schema',{...pa,profileArgs:{...profileArgs,expectedNutrientDefs:definitions.map(n=>n.id==='b12'?{...n,unit:'mg'}:n)}});
let approvedB=await admitGeneralBundle({...bi,verifyPinnedBundle:async()=>({...await bi.verifyPinnedBundle(),status:'verified_independent_general_bundle'})});let mixPlan=await verifyGeneralPlan({...pa,bundle:approvedB});let mixBridge=await makeGeneralNativeBridgeInput(mixPlan);eq(mixBridge.proofStatus.source,'synthetic_fixture');eq(mixBridge.proofStatus.bundle,'verified_independent_general_bundle');eq(mixBridge.proofStatus.synthetic,true);eq(mixBridge.activationAllowed,false);eq(mixBridge.canPersist,false);
const claimedSource=await normalizeGeneralCatalog({...fixture,verifyPinnedGeneralSource:async()=>({...await fixture.verifyPinnedGeneralSource(),status:'verified_independent_general_source'})});const mixedB=await admitGeneralBundle(await bundleInput(claimedSource));const mixedPlan=await verifyGeneralPlan({...pa,bundle:mixedB});const mixedBridge=await makeGeneralNativeBridgeInput(mixedPlan);eq(mixedBridge.proofStatus.source,'verified_independent_general_source');eq(mixedBridge.proofStatus.bundle,'synthetic_fixture');eq(mixedBridge.proofStatus.synthetic,true);eq(mixedBridge.activationAllowed,false);eq(Object.isFrozen(mixedBridge.binding.proofStatus),true);
let bothIn=await bundleInput(claimedSource),bothB=await admitGeneralBundle({...bothIn,verifyPinnedBundle:async()=>({...await bothIn.verifyPinnedBundle(),status:'verified_independent_general_bundle'})});let bothPlan=await verifyGeneralPlan({...pa,bundle:bothB}),bothBridge=await makeGeneralNativeBridgeInput(bothPlan);eq(bothBridge.proofStatus.synthetic,false);eq(bothBridge.activationAllowed,false);eq(bothBridge.canPersist,false);eq(bothPlan.certified,false);
console.log(JSON.stringify({assertions:n,syntheticOnly:true,activationAllowed:false}));

import {makeGeneralNativePreview} from './general-native-preview-r2.mjs';
import {readFile} from 'node:fs/promises';
// Supply exact native sources from the candidate app root when running standalone.
const nutritionSource=await readFile(process.argv[2],'utf8'),analyticsSource=await readFile(process.argv[3],'utf8');
const api=new Function(nutritionSource+'\n'+analyticsSource+'\nreturn RacionAnalytics;')();
const localState={settings:{diet:'all',allergens:[],forbidden:[],medical:{},selectionV2:{version:2,allergen:'none',meals:3,priceTier:'basic',cuisine:'classic'}},people:[{id:'m'}],plan:null,weeklyForecast:null,feed:{active:false},analytics:{days:{'2026-12-01':{old:true}},plannedDays:{},closedWeeklyDays:{},closedSelectionV2Days:{}},fridge:{revision:7,items:[{id:'fixture',grams:5}]},receipts:[{id:'actual',grams:5}],lastWeek:{legacy:true},selectionV2Archive:{old:{closed:true}}};
let fixtures=0;const ck=(a,b)=>{assert.equal(a,b);fixtures++};
for(let count=1;count<=5;count++){
 const ids=Array.from({length:count},(_,i)=>'m'+i),approvedNormMembers=ids.map(id=>({...norm,id})),requiredHardNutrientIds=profileArgs.requiredHardNutrientIds,requiredHardPolicy=profileArgs.requiredHardPolicy;
 const normRef={digest:await sourceDigest({members:approvedNormMembers,requiredHardNutrientIds,requiredHardPolicy,profileAllergy:'none',memberAllergyGroups:ids.map(id=>({id,groups:[]}))}),reviewId:'fixture-norm',rosterIds:ids};
 const members=await Promise.all(approvedNormMembers.map(async row=>({...profileArgs.profile.members[0],id:row.id,requirementsSource:'sha256:'+await sourceDigest(row)})));
 const nativePeople=ids.map(id=>({...profileArgs.nativePeople[0],id,name:'Synthetic '+id})),args={...profileArgs,profile:{...profileArgs.profile,members},nativePeople,approvedNormMembers,normRef,verifyPinnedNormRef:async()=>normRef};
 const portions=Object.fromEntries(ids.map((id,i)=>[id,Object.fromEntries(Object.keys(portionsByMemberId.m).map(k=>[k,0.8+i*0.08]))]));
 const verifiedPlan=await verifyGeneralPlan({...pa,profileArgs:args,portionsByMemberId:portions}),expectedBinding=(await makeGeneralNativeBridgeInput(verifiedPlan)).binding;
 const state={...structuredClone(localState),people:nativePeople.map(p=>({id:p.id,name:p.name,age:30,weight:70,targets:p.targets,limits:p.limits}))},before=JSON.stringify(state);
 // Synthetic derivation (real app uses personTargets/microNorm/RacionAnalytics.targets+limits).
 const deriveNativePeople=state=>state.people.map(p=>({id:p.id,name:p.name,targets:{...p.targets,kcal:p.targets.kcal+(p.age-30)+(p.weight-70)},limits:p.limits}));
 let input={verifiedPlan,expectedBinding,expectedNativePeople:nativePeople,deriveNativePeople,localState:state,start:'2027-01-02',api};
 let preview=await makeGeneralNativePreview(input);assert.equal(preview.ok,true,preview.code);fixtures++;
 ck(preview.calendar.length,7);ck(preview.calendar.every(d=>d.meals.length===3),true);ck(preview.canPersist,false);ck(preview.activationAllowed,false);ck('plan'in preview,false);ck('selectionSeal'in preview,false);ck('selectionVersion'in preview,false);ck(preview.calendar[0].meals[0].dish.ing[0].allergensComplete,false);ck(preview.calendar[0].meals[0].dish.ing[0].allergenReview,'unverified');ck(preview.calendar[0].meals[0].dish.ing[0].allergenSource,null);ck(JSON.stringify(state),before);ck(Math.abs(preview.shopping.rows[0].grams-verifiedPlan.adapted.purchases[0].grams)<1e-8,true);ck(Math.abs(preview.aggregates.all.values.kcal-verifiedPlan.adapted.familyNutrition.kcal.value)<1e-8,true);
 for(const id of ids)ck(Math.abs(preview.aggregates[id].values.kcal-verifiedPlan.adapted.people.find(p=>p.id===id).totals.kcal.value)<1e-8,true);
 const wrong=structuredClone(expectedBinding);wrong.dayMeals[0].meals[0].memberPortions[0].ingredients[0].allergensComplete=true;
 ck((await makeGeneralNativePreview({...input,expectedBinding:wrong})).ok,false);
 ck((await makeGeneralNativePreview({...input,expectedNativePeople:nativePeople.map(p=>({...p,limits:{...p.limits,kcal:{min:500,max:1000}}}))})).ok,false);
 ck((await makeGeneralNativePreview({...input,verifiedPlan:structuredClone(verifiedPlan)})).ok,false);
 ck((await makeGeneralNativePreview({...input,localState:{...state,plan:{legacy:true}}})).code,'general_existing_plan');
 ck((await makeGeneralNativePreview({...input,localState:{...state,analytics:{...state.analytics,days:{'2027-01-02':{history:true}}}}})).code,'general_history_overlap');
 ck((await makeGeneralNativePreview({...input,localState:{...state,settings:{...state.settings,allergens:['milk']}}})).code,'general_native_local_scope');
 ck((await makeGeneralNativePreview({...input,localState:{...state,settings:{...state.settings,medical:{renal:true}}}})).code,'general_native_local_scope');
 ck((await makeGeneralNativePreview({...input,localState:{...state,settings:{...state.settings,forbidden:['fixture']}}})).code,'general_native_local_scope');
 ck((await makeGeneralNativePreview({...input,localState:{...state,people:state.people.map((p,i)=>i===0?{...p,age:50}:p)}})).code,'general_native_stale_profile');
 ck((await makeGeneralNativePreview({...input,localState:{...state,people:state.people.map((p,i)=>i===0?{...p,weight:400}:p)}})).code,'general_native_stale_profile');
 const nativeMissing={...api,makeDay(...args){const day=api.makeDay(...args);day.people[ids[0]].missing.b12=true;return day}};
 ck((await makeGeneralNativePreview({...input,api:nativeMissing})).code,'general_native_engine_parity');
 const aggregateWrong={...api,aggregate(...args){const a=api.aggregate(...args);return {...a,values:{...a.values,kcal:a.values.kcal+1}}}};
 ck((await makeGeneralNativePreview({...input,api:aggregateWrong})).code,'general_native_aggregate_parity');
 const badApi={...api,data:{...api.data,nutrients:api.data.nutrients.map(n=>n.id==='p'?{...n,unit:'mg'}:n)}};
 ck((await makeGeneralNativePreview({...input,api:badApi})).code,'general_native_units');
}
const nullProduct=structuredClone(noLabel);nullProduct.values.b12=null;delete nullProduct.evidence.b12;
const unknownNormalized=await normalizeGeneralCatalog(await input({...genCat,products:[nullProduct]})),unknownBundle=await admitGeneralBundle(await bundleInput(unknownNormalized)),unknownPlan=await verifyGeneralPlan({...pa,bundle:unknownBundle}),unknownBinding=(await makeGeneralNativeBridgeInput(unknownPlan)).binding;
const unknownState={...structuredClone(localState),people:profileArgs.nativePeople};
const unknownPreview=await makeGeneralNativePreview({verifiedPlan:unknownPlan,expectedBinding:unknownBinding,expectedNativePeople:profileArgs.nativePeople,deriveNativePeople:state=>state.people,localState:unknownState,start:'2027-01-02',api});
ck(unknownPreview.ok,true);ck(unknownPreview.daily['2027-01-02'].people.m.missing.b12,true);ck(unknownPreview.aggregates.all.missing.b12,true);
console.log('General native preview controls',fixtures);
