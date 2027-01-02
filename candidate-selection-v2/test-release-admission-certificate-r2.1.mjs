import assert from 'node:assert/strict';
import {buildAdmissionCertificate,recordDigest} from './release-admission-certificate-r2.1.mjs';
const definitions=[{"id":"kcal","unit":"kcal"},{"id":"p","unit":"g"},{"id":"f","unit":"g"},{"id":"c","unit":"g"},{"id":"fib","unit":"g"},{"id":"water","unit":"g"},{"id":"sugars","unit":"g"},{"id":"sugar_add","unit":"g"},{"id":"starch","unit":"g"},{"id":"sfa","unit":"g"},{"id":"mufa","unit":"g"},{"id":"pufa","unit":"g"},{"id":"n3","unit":"g"},{"id":"n6","unit":"g"},{"id":"trans","unit":"g"},{"id":"chol","unit":"mg"},{"id":"salt","unit":"g"},{"id":"ret","unit":"mcg"},{"id":"car","unit":"mcg"},{"id":"va","unit":"mcg"},{"id":"vd","unit":"mcg"},{"id":"ve","unit":"mg"},{"id":"vk","unit":"mcg"},{"id":"vc","unit":"mg"},{"id":"b1","unit":"mg"},{"id":"b2","unit":"mg"},{"id":"b3","unit":"mg"},{"id":"b5","unit":"mg"},{"id":"b6","unit":"mg"},{"id":"b7","unit":"mcg"},{"id":"fol","unit":"mcg"},{"id":"b12","unit":"mcg"},{"id":"choline","unit":"mg"},{"id":"ca","unit":"mg"},{"id":"ph","unit":"mg"},{"id":"mg","unit":"mg"},{"id":"k","unit":"mg"},{"id":"na","unit":"mg"},{"id":"cl","unit":"mg"},{"id":"s","unit":"mg"},{"id":"fe","unit":"mg"},{"id":"zn","unit":"mg"},{"id":"cu","unit":"mg"},{"id":"mn","unit":"mg"},{"id":"se","unit":"mcg"},{"id":"iod","unit":"mcg"},{"id":"fl","unit":"mcg"},{"id":"cr","unit":"mcg"},{"id":"mo","unit":"mcg"},{"id":"trp","unit":"g"},{"id":"thr","unit":"g"},{"id":"ile","unit":"g"},{"id":"leu","unit":"g"},{"id":"lys","unit":"g"},{"id":"met","unit":"g"},{"id":"cys","unit":"g"},{"id":"phe","unit":"g"},{"id":"tyr","unit":"g"},{"id":"val","unit":"g"},{"id":"his","unit":"g"},{"id":"arg","unit":"g"},{"id":"ala","unit":"g"},{"id":"asp","unit":"g"},{"id":"glu","unit":"g"},{"id":"gly","unit":"g"},{"id":"pro","unit":"g"},{"id":"ser","unit":"g"}],src='SYNTHETIC_ONLY',roles=['breakfast','lunch','dinner'];
const encode=x=>new TextEncoder().encode(JSON.stringify(x));
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(x=>x.toString(16).padStart(2,'0')).join('');
const catalog={version:'fixture-catalog',nutrients:definitions,products:[{id:'p0',name:'Fixture',allergenReview:'verified',allergenSource:src,allergens:0,pricePerKg:100,priceSource:src,priceRegion:'fixture',priceDate:'2027-01-02',nutrientSource:src,values:Object.fromEntries(definitions.map(n=>[n.id,({kcal:100,p:10,f:5,c:20})[n.id]??0]))}]};
const recipes=['A','B'].flatMap(id=>roles.map(role=>({id:id+'-'+role,title:'Fixture '+id+role,role,activeMinutes:10,totalMinutes:20,servingGrams:100,ingredients:[{productId:'p0',grams:100}],steps:['Fixture only']})));
const packs=['A','B'].map(id=>({id,tier:'basic',mealsPerDay:3,allergy:'none',style:'classic',days:Array.from({length:7},(_,i)=>({day:i+1,meals:roles.map(role=>({role,recipeId:id+'-'+role}))}))}));
const review0={schema:'racion-verified-review-manifest-v2',releaseId:'fixture-release',catalogVersion:catalog.version,approvalRef:src,ownerSampleApprovalRef:src,independentEditorialReviewRef:src,
 reviewByProductId:{p0:{allergensComplete:true,evidence:src,nutrientSources:{}}},
 reviewByRecipeId:Object.fromEntries(recipes.map(r=>[r.id,{approved:true,catalog:'standard',id:src+'-'+r.id,editorialReviewRef:src,portionScale:{min:.5,max:2}}])),
 reviewByPackId:Object.fromEntries(packs.map(p=>[p.id,{approved:true,id:src+'-'+p.id}])),
 classReviewRefsByPackId:{A:['fixture-class-A'],B:['fixture-class-B']},rankByPackId:{A:0,B:1}};
const targets={economy:{classic:4,healthy:4},basic:{classic:8,healthy:8},premium:{classic:8,healthy:8},vip:{classic:4,healthy:4}};
async function fixture({cat=catalog,rs=recipes,ps=packs,rv=review0,semantic=Object.fromEntries(recipes.map(r=>[r.id,r.id])),complete=false,target=targets}={}){
 const catalogBytes=encode(cat),recipeManifestBytes=encode({schema:'racion-verified-recipe-manifest-v2',releaseId:'fixture-release',catalogVersion:cat.version,recipes:rs,packs:ps}),catalogHash=await digest(catalogBytes),recipeManifestHash=await digest(recipeManifestBytes);
 const reviewManifestBytes=encode({...rv,catalogHash,recipeManifestHash}),reviewManifestHash=await digest(reviewManifestBytes);
 const refs={releaseId:'fixture-release',catalogVersion:cat.version,catalogHash,recipeManifestHash,reviewManifestHash}, docs={catalogBytes,recipeManifestBytes,reviewManifestBytes};
 const approvedProductDigests={},approvedRecipeDigests={},approvedPackDigests={};
 // Mock predetermined record digests simulate independent registry only; never eligible for seal.
 for(const p of cat.products)approvedProductDigests[p.id]=await recordDigest({record:p,review:rv.reviewByProductId[p.id]});
 for(const r of rs)approvedRecipeDigests[r.id]=await recordDigest({record:r,review:rv.reviewByRecipeId[r.id],semanticKey:semantic[r.id]});
 for(const p of ps)approvedPackDigests[p.id]=await recordDigest({record:p,review:rv.reviewByPackId[p.id],classRefs:rv.classReviewRefsByPackId[p.id],rank:rv.rankByPackId[p.id]});
 const evidence={...refs,status:'synthetic_fixture',approvalRef:src,ownerSampleApprovalRef:src,independentEditorialReviewRef:src,semanticCoverageReviewRef:src,nutritionSafetyReviewRef:src,allergySafetyReviewRef:src,tierTargetApprovalRef:src,targetByTier:target,declaredComplete:complete,approvedProductDigests,approvedRecipeDigests,approvedPackDigests,semanticRecipeKeys:semantic,semanticMinChangedByMeals:{3:6,4:7}};
 return {refs,docs,expectedNutrientDefs:definitions,targetByTier:target,declaredComplete:complete,verifyPinnedRelease:async()=>refs,verifyIndependentAdmission:async()=>evidence,evidence};
}
let f=await fixture(),n=0;const eq=(a,b)=>{assert.equal(a,b);n++};async function fail(code,x){await assert.rejects(buildAdmissionCertificate(x),e=>e.code===code);n++}
let c=await buildAdmissionCertificate(f);eq(c.coverage.target,480);eq(c.coverage.validatedPositions,2);eq(c.coverage.missingPositions,478);eq(c.eligibleForSealReview,false);eq(c.activationAllowed,false);eq(c.staging.release.sealed,0);eq(c.staging.packs.length,2);eq(c.staging.recipes.length,6);eq(c.stagingDigest,await recordDigest(c.staging));
const partialVerified=await buildAdmissionCertificate({...f,verifyIndependentAdmission:async()=>({...f.evidence,status:'verified_reviewed_release'})});eq(partialVerified.eligibleForSealReview,false);eq(partialVerified.activationAllowed,false);
await fail('release_not_pinned',{...f,verifyPinnedRelease:async()=>null});
await fail('admission_evidence_missing_or_mismatch',{...f,verifyIndependentAdmission:async()=>null});
await fail('product_approval_digest_mismatch',{...f,verifyIndependentAdmission:async()=>({...f.evidence,approvedProductDigests:{p0:'a'.repeat(64)}})});
await fail('approval_record_set_mismatch',{...f,verifyIndependentAdmission:async()=>({...f.evidence,approvedPackDigests:{A:f.evidence.approvedPackDigests.A}})});
await fail('coverage_declaration_mismatch',await fixture({complete:true}));
await fail('duplicate_semantic_week',await fixture({semantic:Object.fromEntries(recipes.map(r=>[r.id,r.role]))}));
const near=await fixture({semantic:Object.fromEntries(recipes.map(r=>[r.id,r.role==='lunch'?r.id:r.role]))});await fail('editorial_near_duplicate_week',{...near,verifyIndependentAdmission:async()=>({...near.evidence,semanticMinChangedByMeals:{3:8,4:7}})});
await fail('noncontiguous_lane_rank',await fixture({rv:{...review0,rankByPackId:{A:0,B:2}}}));
await fail('coverage_declaration_mismatch',await fixture({target:{...targets,basic:{classic:1,healthy:8}}}));
await fail('invalid_reviewed_index',await fixture({ps:packs.map(p=>p.id==='B'?{...p,days:p.days.map(d=>({...d,meals:d.meals.map(m=>m.role==='lunch'?{...m,recipeId:'missing'}:m)}))}:p)}));
console.log(JSON.stringify({assertions:n,syntheticOnly:true,activationAllowed:false}));
