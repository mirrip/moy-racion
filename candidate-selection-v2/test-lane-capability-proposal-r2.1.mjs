import assert from 'node:assert/strict';
import {checkLaneCapability as actual} from './lane-capability-proposal-r2.1.mjs';
import {sourceDigest} from './r3-source-provenance-adapter-r3.1.mjs';
const definitions=[{"id":"kcal","unit":"kcal"},{"id":"p","unit":"g"},{"id":"f","unit":"g"},{"id":"c","unit":"g"},{"id":"fib","unit":"g"},{"id":"water","unit":"g"},{"id":"sugars","unit":"g"},{"id":"sugar_add","unit":"g"},{"id":"starch","unit":"g"},{"id":"sfa","unit":"g"},{"id":"mufa","unit":"g"},{"id":"pufa","unit":"g"},{"id":"n3","unit":"g"},{"id":"n6","unit":"g"},{"id":"trans","unit":"g"},{"id":"chol","unit":"mg"},{"id":"salt","unit":"g"},{"id":"ret","unit":"mcg"},{"id":"car","unit":"mcg"},{"id":"va","unit":"mcg"},{"id":"vd","unit":"mcg"},{"id":"ve","unit":"mg"},{"id":"vk","unit":"mcg"},{"id":"vc","unit":"mg"},{"id":"b1","unit":"mg"},{"id":"b2","unit":"mg"},{"id":"b3","unit":"mg"},{"id":"b5","unit":"mg"},{"id":"b6","unit":"mg"},{"id":"b7","unit":"mcg"},{"id":"fol","unit":"mcg"},{"id":"b12","unit":"mcg"},{"id":"choline","unit":"mg"},{"id":"ca","unit":"mg"},{"id":"ph","unit":"mg"},{"id":"mg","unit":"mg"},{"id":"k","unit":"mg"},{"id":"na","unit":"mg"},{"id":"cl","unit":"mg"},{"id":"s","unit":"mg"},{"id":"fe","unit":"mg"},{"id":"zn","unit":"mg"},{"id":"cu","unit":"mg"},{"id":"mn","unit":"mg"},{"id":"se","unit":"mcg"},{"id":"iod","unit":"mcg"},{"id":"fl","unit":"mcg"},{"id":"cr","unit":"mcg"},{"id":"mo","unit":"mcg"},{"id":"trp","unit":"g"},{"id":"thr","unit":"g"},{"id":"ile","unit":"g"},{"id":"leu","unit":"g"},{"id":"lys","unit":"g"},{"id":"met","unit":"g"},{"id":"cys","unit":"g"},{"id":"phe","unit":"g"},{"id":"tyr","unit":"g"},{"id":"val","unit":"g"},{"id":"his","unit":"g"},{"id":"arg","unit":"g"},{"id":"ala","unit":"g"},{"id":"asp","unit":"g"},{"id":"glu","unit":"g"},{"id":"gly","unit":"g"},{"id":"pro","unit":"g"},{"id":"ser","unit":"g"}],src='SYNTHETIC_PROOF_FIXTURE_ONLY',values=Object.fromEntries(definitions.map(n=>[n.id,({kcal:100,p:10,f:5,c:20,fib:3,na:2})[n.id]??0]));
const sourceReview={foodForm:'fixture',identityReviewed:true,foodFormReviewed:true,compositionReviewed:true,numericSourceReviewed:true,priceReviewed:true,directCompositionMaskReviewed:true,reviewId:src,identityEvidenceRef:src,compositionEvidenceRef:src,numericEvidenceRef:src,priceEvidenceRef:src,nutrientSources:Object.fromEntries(Object.keys(values).map(k=>[k,src]))};
const product={id:'fixture',archived:false,foodForm:'fixture',values,allergens:3,allergenReview:'unverified',allergensComplete:false,pricePerKg:100,priceRegion:'fixture',priceDate:'2027-01-02',sourceReview};
const member={id:'m',requirementsComplete:true,requirementsSource:src,requiresSpecialDiet:false,allergyGroups:[],limits:[{period:'week',id:'na',unit:'mg',max:100},...['kcal','p','f','c'].map(k=>({period:'week',id:k,unit:k==='kcal'?'kcal':'g',min:1,max:10000}))]};
const profile={allergy:'none',eligibilityReviewed:true,requiresSpecialDiet:false,legacyRestrictions:[],members:[member]};
const trustedPackRef={releaseId:src,catalogVersion:src,packId:'pack',weekReviewId:src,recipeIds:['recipe'],productIds:['fixture']};
const req={selector:{version:2,meals:3,tier:'basic',style:'classic',allergen:'none',allergenIds:[]},profile,packProof:{...trustedPackRef,capability:'general-composition-v1',tier:'basic',meals:3,style:'classic',allergy:'none',approved:true,reviewId:src},trustedPackRef,expectedNutrientDefs:definitions,products:[product]};
async function pin(input){
 const x=JSON.parse(JSON.stringify(input)),sourceRegistry={},activeIdentity={};
 async function put(p,kind,extra={}){const r={kind,productId:p.id,foodForm:p.foodForm,sourceRef:'https://fixture.invalid',...extra},ref='sha256:'+await sourceDigest(r);sourceRegistry[ref]=r;return ref}
 for(const p of x.products||[]){if(!p?.sourceReview)continue;const r=p.sourceReview;
 for(const [k,kind,extra] of [['identityEvidenceRef','identity',{}],['compositionEvidenceRef','composition',{allergens:p.allergens}],['numericEvidenceRef','nutrient-base',{}],['priceEvidenceRef','price',{pricePerKg:p.pricePerKg??null,region:p.priceRegion,date:p.priceDate}]]){
 if(r[k])r[k]=await put(p,kind,extra)}
 if(r.nutrientSources)for(const [k,v] of Object.entries(p.values||{})){if(v===null){delete r.nutrientSources[k];continue}if(r.nutrientSources[k])r.nutrientSources[k]=await put(p,'nutrient-field',{nutrientId:k,value:v,unit:definitions.find(n=>n.id===k)?.unit,method:'fixture',recordId:'fixture-'+k})}
 activeIdentity[p.id]={id:p.id,active:true,archived:false,foodForm:p.foodForm,allergens:p.allergens,identityEvidenceRef:r.identityEvidenceRef};
 for(const [group,g] of Object.entries(p.groupLabelProof||{})){if(g.foodFormRef===src)g.foodFormRef=r.identityEvidenceRef;for(const [k,kind] of [['packagingEvidenceRef','packaging'],['hiddenIngredientEvidenceRef','hidden-ingredient'],['crossContactEvidenceRef','cross-contact']])if(g[k])g[k]=await put(p,kind,{group,...(kind==='cross-contact'?{crossContactGroups:g.crossContactGroups,unresolvedPotentialGroups:g.unresolvedPotentialGroups}:{})})}
 }
 const {packProof,trustedPackRef,products,expectedNutrientDefs,selector}=x,capabilityRef={releaseId:trustedPackRef.releaseId,catalogVersion:trustedPackRef.catalogVersion,packId:trustedPackRef.packId,digest:await sourceDigest({packProof,trustedPackRef,products,expectedNutrientDefs,activeIdentity,selector,sourceRegistry}),approvalRef:src};
 return {...x,activeIdentity,sourceRegistry,capabilityRef,verifyPinnedCapability:async()=>({ref:capabilityRef,status:'synthetic_fixture'})}
}
async function checkLaneCapability(input){return actual(await pin(input))}
let n=0;const eq=(a,b)=>{assert.equal(a,b);n++};
let r=await checkLaneCapability(req);eq(r.ok,true);eq(r.certified,false);eq(r.allergensCompleteAsserted,false);eq(product.allergensComplete,false);
eq((await checkLaneCapability({...req,profile:{...profile,members:[{...member,allergyGroups:['milk']}]}})).code,'unsupported_member');
eq((await checkLaneCapability({...req,profile:{...profile,legacyRestrictions:['gluten']}})).code,'unsupported_profile');eq((await checkLaneCapability({...req,profile:{...profile,requiresSpecialDiet:true}})).code,'unsupported_profile');
eq((await checkLaneCapability({...req,products:[{...product,values:{...values,na:null}}]})).code,'required_nutrient_unknown');eq((await checkLaneCapability({...req,products:[{...product,sourceReview:undefined}]})).code,'composition_or_source_unreviewed');
const groupReq={...req,selector:{version:2,meals:3,tier:'basic',style:'classic',allergen:'milk',allergenIds:['milk']},profile:{...profile,allergy:'milk',members:[{...member,allergyGroups:['milk']}]},packProof:{...trustedPackRef,capability:'group-label-reviewed-v1',tier:'basic',meals:3,style:'classic',allergy:'milk',approved:true,reviewId:src},products:[product]};
eq((await checkLaneCapability({...groupReq,packProof:req.packProof})).code,'pack_capability_mismatch');eq((await checkLaneCapability(groupReq)).code,'group_label_evidence_missing');
const verified={...product,allergenReview:'verified',allergensComplete:true,allergenSource:src,groupLabelProof:{milk:{status:'verified',group:'milk',packagingEvidenceRef:src,hiddenIngredientEvidenceRef:src,crossContactEvidenceRef:src,foodFormRef:src,crossContactGroups:[],unresolvedPotentialGroups:[]}}};
eq((await checkLaneCapability({...groupReq,products:[verified]})).code,'group_allergen_present_or_unresolved');
eq((await checkLaneCapability({...groupReq,products:[{...verified,allergens:0}]})).ok,true);
eq((await checkLaneCapability({...groupReq,products:[{...verified,allergens:0,groupLabelProof:{milk:{...verified.groupLabelProof.milk,crossContactEvidenceRef:''}}}]})).code,'group_label_evidence_missing');
eq((await checkLaneCapability({...req,profile:{...profile,members:[{...member,limits:[{period:'week',id:'p',unit:'bananas',min:0}]}]}})).code,'invalid_requirements');
eq((await checkLaneCapability({...req,profile:{...profile,members:[{...member,limits:[{period:'week',id:'p',unit:'g',min:0,max:100}]}]}})).code,'missing_macro_bounds');
eq((await checkLaneCapability({...req,products:[{...product,values:{...values,fib:null}}]})).code,'required_nutrient_unknown');
eq((await checkLaneCapability({...req,products:[{...product,pricePerKg:-1}]})).code,'composition_or_source_unreviewed');eq((await checkLaneCapability({...req,products:[{...product,pricePerKg:undefined}]})).code,'composition_or_source_unreviewed');
eq((await checkLaneCapability({...req,profile:{...profile,members:[{...member,limits:[...member.limits,member.limits[0]]}]}})).code,'invalid_requirements');
eq((await checkLaneCapability({...req,profile:{...profile,members:[{...member,id:'  '}]}})).code,'unsupported_profile');
eq((await checkLaneCapability({...req,products:[{...product,allergens:2**32}]})).code,'composition_or_source_unreviewed');
eq((await checkLaneCapability({...groupReq,products:[{...verified,allergens:0,groupLabelProof:{milk:{...verified.groupLabelProof.milk,crossContactGroups:['milk']}}}]})).code,'group_allergen_present_or_unresolved');
eq((await checkLaneCapability({...groupReq,products:[{...verified,allergens:0,groupLabelProof:{milk:{...verified.groupLabelProof.milk,unresolvedPotentialGroups:['milk']}}}]})).code,'group_allergen_present_or_unresolved');
eq((await checkLaneCapability({...req,products:[null]})).code,'invalid_capability_input');
eq((await checkLaneCapability({...req,packProof:{...req.packProof,productIds:['other']}})).code,'pack_reference_mismatch');
eq((await checkLaneCapability({...req,products:[{...product,allergensComplete:true}]})).code,'unknown_or_inconsistent_label_status');
eq((await checkLaneCapability({...req,products:[{...product,priceDate:'2027-02-31'}]})).code,'composition_or_source_unreviewed');
eq((await checkLaneCapability({...req,products:[{...product,archived:true}]})).code,'composition_or_source_unreviewed');
eq((await checkLaneCapability({...req,products:[{...product,foodForm:'different'}]})).code,'composition_or_source_unreviewed');
eq((await checkLaneCapability({...req,products:[{...product,values:{...values,kcal:Number.MAX_VALUE}}]})).code,'numeric_source_invalid');
eq((await checkLaneCapability({...req,selector:{...req.selector,tier:'wrong'}})).code,'invalid_selector');
eq((await checkLaneCapability({...req,profile:{...profile,members:Array.from({length:6},(_,i)=>({...member,id:'m'+i}))}})).code,'unsupported_profile');
eq((await checkLaneCapability({...req,profile:{...profile,members:[{...member,limits:member.limits.map(l=>l.id==='p'?{...l,min:0}:l)}]}})).code,'missing_macro_bounds');
let pinned=await pin(req);eq((await actual({...pinned,products:[{...pinned.products[0],foodForm:'new',sourceReview:{...pinned.products[0].sourceReview,foodForm:'new'}}]})).code,'capability_digest_mismatch');
eq((await actual({...pinned,verifyPinnedCapability:async()=>null})).code,'capability_not_pinned');
eq((await actual({...pinned,capabilityRef:{...pinned.capabilityRef,digest:'not-digest'}})).code,'invalid_capability_ref');
eq((await checkLaneCapability({...groupReq,profile:{...groupReq.profile,members:[member]},products:[{...verified,allergens:0}]})).code,'unsupported_profile');
console.log(JSON.stringify({assertions:n,syntheticOnly:true}));
