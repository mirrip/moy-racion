import assert from 'node:assert/strict';
import {createSelectionV2Prepare,getPreparedReleaseRef} from './candidate-client-lane.mjs';
import {createLaneHandler,LANE_PATH} from './candidate-worker-lane.mjs';
import {adaptReviewedCatalog,createPackIndex} from './pack-selector.mjs';
const definitions=[{"id":"kcal","unit":"kcal"},{"id":"p","unit":"g"},{"id":"f","unit":"g"},{"id":"c","unit":"g"},{"id":"fib","unit":"g"},{"id":"water","unit":"g"},{"id":"sugars","unit":"g"},{"id":"sugar_add","unit":"g"},{"id":"starch","unit":"g"},{"id":"sfa","unit":"g"},{"id":"mufa","unit":"g"},{"id":"pufa","unit":"g"},{"id":"n3","unit":"g"},{"id":"n6","unit":"g"},{"id":"trans","unit":"g"},{"id":"chol","unit":"mg"},{"id":"salt","unit":"g"},{"id":"ret","unit":"mcg"},{"id":"car","unit":"mcg"},{"id":"va","unit":"mcg"},{"id":"vd","unit":"mcg"},{"id":"ve","unit":"mg"},{"id":"vk","unit":"mcg"},{"id":"vc","unit":"mg"},{"id":"b1","unit":"mg"},{"id":"b2","unit":"mg"},{"id":"b3","unit":"mg"},{"id":"b5","unit":"mg"},{"id":"b6","unit":"mg"},{"id":"b7","unit":"mcg"},{"id":"fol","unit":"mcg"},{"id":"b12","unit":"mcg"},{"id":"choline","unit":"mg"},{"id":"ca","unit":"mg"},{"id":"ph","unit":"mg"},{"id":"mg","unit":"mg"},{"id":"k","unit":"mg"},{"id":"na","unit":"mg"},{"id":"cl","unit":"mg"},{"id":"s","unit":"mg"},{"id":"fe","unit":"mg"},{"id":"zn","unit":"mg"},{"id":"cu","unit":"mg"},{"id":"mn","unit":"mg"},{"id":"se","unit":"mcg"},{"id":"iod","unit":"mcg"},{"id":"fl","unit":"mcg"},{"id":"cr","unit":"mcg"},{"id":"mo","unit":"mcg"},{"id":"trp","unit":"g"},{"id":"thr","unit":"g"},{"id":"ile","unit":"g"},{"id":"leu","unit":"g"},{"id":"lys","unit":"g"},{"id":"met","unit":"g"},{"id":"cys","unit":"g"},{"id":"phe","unit":"g"},{"id":"tyr","unit":"g"},{"id":"val","unit":"g"},{"id":"his","unit":"g"},{"id":"arg","unit":"g"},{"id":"ala","unit":"g"},{"id":"asp","unit":"g"},{"id":"glu","unit":"g"},{"id":"gly","unit":"g"},{"id":"pro","unit":"g"},{"id":"ser","unit":"g"}];
const encode=x=>new TextEncoder().encode(JSON.stringify(x));
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b))).map(x=>x.toString(16).padStart(2,'0')).join('');
const src='SYNTHETIC_ONLY',roles=['breakfast','lunch','dinner'],origin='https://mirrip.github.io',url='https://fixture.invalid'+LANE_PATH;
const catalog0={version:'fixture-catalog',nutrients:definitions,products:[{id:'p0',name:'Fixture',allergenReview:'verified',allergenSource:src,allergens:0,pricePerKg:100,priceSource:src,priceRegion:'fixture',priceDate:'2027-01-02',nutrientSource:src,values:Object.fromEntries(definitions.map(n=>[n.id,({kcal:100,p:10,f:5,c:20})[n.id]??0]))}]};
const recipes0=['A','B'].flatMap(id=>roles.map(role=>({id:id+'-'+role,title:'Fixture '+id+role,role,activeMinutes:10,totalMinutes:20,servingGrams:100,ingredients:[{productId:'p0',grams:100}],steps:['Fixture only']})));
const packs0=['A','B'].map(id=>({id,tier:'basic',mealsPerDay:3,allergy:'none',style:'classic',days:Array.from({length:7},(_,i)=>({day:i+1,meals:roles.map(role=>({role,recipeId:id+'-'+role}))}))}));
const review0={schema:'racion-verified-review-manifest-v2',releaseId:'fixture-release',catalogVersion:catalog0.version,approvalRef:src,ownerSampleApprovalRef:src,independentEditorialReviewRef:src,
 reviewByProductId:{p0:{allergensComplete:true,evidence:src,nutrientSources:{}}},
 reviewByRecipeId:Object.fromEntries(recipes0.map(r=>[r.id,{approved:true,catalog:'standard',id:src+'-'+r.id,editorialReviewRef:src,portionScale:{min:.5,max:2}}])),
 reviewByPackId:Object.fromEntries(packs0.map(p=>[p.id,{approved:true,id:src+'-'+p.id}])),
 classReviewRefsByPackId:{A:['fixture-class-A'],B:['fixture-class-B']},rankByPackId:{A:0,B:1}};
const selector={version:2,meals:3,tier:'basic',allergen:'none',allergenIds:[],style:'classic'};
const nativePeople=[{id:'m1',name:'Fixture only',targets:{kcal:300},limits:{}}];
const profile={mealsPerDay:3,allergy:'none',style:'classic',eligibilityReviewed:true,legacyRestrictions:[],requiresSpecialDiet:false,members:[{id:'m1',requirementsComplete:true,requiresSpecialDiet:false,allergyGroups:[],requirementsSource:src,energyTargetKcal:300,energyTargetSource:src,limits:[{period:'day',id:'kcal',unit:'kcal',min:250,max:350},{period:'day',id:'p',unit:'g',min:25,max:40},{period:'day',id:'f',unit:'g',min:12,max:20},{period:'week',id:'c',unit:'g',min:400,max:600}]}]};
async function fixture({catalog=catalog0,recipes=recipes0,packs=packs0,review=review0}={}){
 const catalogBytes=encode(catalog),recipeManifestBytes=encode({schema:'racion-verified-recipe-manifest-v2',releaseId:'fixture-release',catalogVersion:catalog.version,recipes,packs}),catalogHash=await digest(catalogBytes),recipeManifestHash=await digest(recipeManifestBytes);
 const reviewManifestBytes=encode({...review,catalogHash,recipeManifestHash}),reviewManifestHash=await digest(reviewManifestBytes);
 const refs={releaseId:'fixture-release',catalogVersion:catalog.version,catalogHash,recipeManifestHash,reviewManifestHash}, docs={catalogBytes,recipeManifestBytes,reviewManifestBytes};
 // Use base reviewed index for row refs, even when testing corrupt manifests: adapter should reject them before use.
 const data=adaptReviewedCatalog({catalog:catalog0,recipes:recipes0,packs:packs0,reviewByRecipeId:review0.reviewByRecipeId,reviewByPackId:review0.reviewByPackId,reviewByProductId:review0.reviewByProductId});
 const idx=createPackIndex(data), rows=idx.getLane('basic',3,'none').map(e=>({release_id:refs.releaseId,catalog_version:refs.catalogVersion,catalog_hash:refs.catalogHash,recipe_manifest_hash:refs.recipeManifestHash,review_manifest_hash:refs.reviewManifestHash,pack_id:e.pack.id,tier:e.pack.tier,meals:e.pack.mealsPerDay,allergy:e.pack.allergy,style:e.pack.style,rank:review0.rankByPackId[e.pack.id],week_review_id:e.pack.weekReviewId,fingerprint:e.fingerprint,repeat_class:e.repeatClass,slots_json:JSON.stringify(e.pack.days.flatMap(d=>d.meals.map(m=>({day:d.day,role:m.role,recipeId:m.recipeId})))),class_review_refs_json:JSON.stringify(review0.classReviewRefsByPackId[e.pack.id])}));
 return {refs,docs,rows};
}
let f=await fixture(),current=true,reads=[],sqlCalls=0,authCalls=0,trust=true,afterRead=false,alterResponse=null,alterDocs=null,profileNow=profile;
const db={prepare(){return {bind(...args){assert.deepEqual(args,['basic',3,'none','classic']);return {all:async()=>{sqlCalls++;return {success:true,results:f.rows,meta:{rows_read:f.rows.length+2,rows_written:0}}}}}}}};
const route=createLaneHandler({db,authorizeSelection:async({credentials})=>{authCalls++;assert.deepEqual(credentials,{key:'FIXTURE_KEY',device:'FIXTURE_DEVICE'});return {ok:true,weeklyEnabled:true}},allowedOrigins:[origin],allowOriginless:()=>false});
const readLane=async request=>{reads.push(request);let res=await route(new Request(url,{method:'POST',headers:{Origin:origin,'Content-Type':'text/plain'},body:JSON.stringify({...request,key:'FIXTURE_KEY',device:'FIXTURE_DEVICE'})}));let bytes=new Uint8Array(await res.arrayBuffer());if(afterRead)current=false;if(alterResponse)return alterResponse(bytes);return bytes};
const prepare=createSelectionV2Prepare({readLane,verifyTrustedRelease:async()=>trust?f.refs:null,loadTrustedRelease:async()=>alterDocs?alterDocs(f.docs):f.docs,loadTrustedProfile:async()=>profileNow,isCurrentTicket:()=>current,expectedNutrientDefs:definitions});
const input={ticket:'fixture-ticket',request:selector,nativePeople,history:[]};
let n=0;function eq(a,b){assert.equal(a,b);n++}async function rejected(code,change={}){await assert.rejects(prepare({...input,...change}),e=>e.code===code);n++}
let r=await prepare(input);eq(r.ticket,input.ticket);eq(r.selection.ok,true);eq(r.selection.packId,'A');eq(r.catalog.version,catalog0.version);eq(r.profile.members[0].energyTargetKcal,300);eq(Object.isFrozen(r.catalog),true);eq(getPreparedReleaseRef(r).releaseId,f.refs.releaseId);eq(getPreparedReleaseRef({...r}),null);
assert.deepEqual(reads[0],selector);n++;eq(sqlCalls,1);eq(authCalls,1);eq(r.selection.people[0].weekNutrients.find(n=>n.id==='kcal').value,2100);
r=await prepare({...input,history:[{packId:'A'}]});eq(r.selection.packId,'B');
const before=reads.length;current=false;await rejected('stale_ticket');eq(reads.length,before);current=true;afterRead=true;await rejected('stale_ticket');afterRead=false;current=true;
await rejected('invalid_prepare_request',{request:{...selector,stock:{}}});await rejected('invalid_prepare_request',{request:{...selector,allergenIds:['milk']}});await rejected('unsupported_member_scope',{nativePeople:[{...nativePeople[0],targets:{kcal:301}}]});
profileNow={...profile,legacyRestrictions:['gluten']};await rejected('unsupported_member_scope');profileNow=profile;
trust=false;await rejected('release_not_trusted');trust=true;
alterDocs=d=>({...d,catalogBytes:encode({...catalog0,version:'tampered'})});await rejected('manifest_digest_mismatch');alterDocs=null;
alterResponse=b=>encode({...JSON.parse(new TextDecoder().decode(b)),stock:{}});await rejected('invalid_lane_response');
alterResponse=b=>{let x=JSON.parse(new TextDecoder().decode(b));x.packs[1].packId=x.packs[0].packId;return encode(x)};await rejected('duplicate_lane_pack');
alterResponse=b=>{let x=JSON.parse(new TextDecoder().decode(b));x.packs[0].classReviewRefs=['forged'];return encode(x)};await rejected('lane_manifest_mismatch');
alterResponse=b=>{let x=JSON.parse(new TextDecoder().decode(b));x.packs.pop();return encode(x)};await rejected('lane_manifest_mismatch');
alterResponse=b=>{let x=JSON.parse(new TextDecoder().decode(b));x.packs[0].days[0].meals[0].recipeId='forged';return encode(x)};await rejected('lane_manifest_mismatch');
alterResponse=b=>new TextEncoder().encode(new TextDecoder().decode(b).slice(0,-1)+',"version":2}');await rejected('duplicate_manifest_key');alterResponse=null;
f=await fixture({review:{...review0,reviewByRecipeId:{...review0.reviewByRecipeId,'A-breakfast':{...review0.reviewByRecipeId['A-breakfast'],approved:false}}}});await rejected('unreviewed_or_unsupported_recipe');
f=await fixture({recipes:recipes0.map(r=>r.id==='A-breakfast'?{...r,dressingOptions:[]}:r)});await rejected('unreviewed_or_unsupported_recipe');
f=await fixture({recipes:recipes0.map(r=>r.id==='A-breakfast'?{...r,choiceGroup:{id:'hidden'}}:r)});await rejected('unreviewed_or_unsupported_recipe');
f=await fixture({recipes:recipes0.map(r=>r.id==='A-breakfast'?{...r,choices:[]}:r)});await rejected('unreviewed_or_unsupported_recipe');
f=await fixture({recipes:recipes0.map(r=>r.id==='A-breakfast'?{...r,ingredients:[{...r.ingredients[0],choices:[]}]}:r)});await rejected('unreviewed_or_unsupported_recipe');
f=await fixture({catalog:{...catalog0,products:[{...catalog0.products[0],values:{...catalog0.products[0].values,kcal:null}}]}});await rejected('no_safe_adapted_pack');
f=await fixture({catalog:{...catalog0,products:[{...catalog0.products[0],allergenReview:'unverified'}]}});await rejected('unreviewed_product');
f=await fixture({catalog:{...catalog0,products:[{...catalog0.products[0],values:{...catalog0.products[0].values,extra:0}}]}});await rejected('unreviewed_product');
f=await fixture({review:{...review0,rankByPackId:{A:1,B:0}}});await rejected('lane_manifest_mismatch');f=await fixture();
let start=performance.now();for(let i=0;i<30;i++){const x=await prepare(input);assert.equal(x.selection.ok,true)}let elapsed=performance.now()-start;
console.log(JSON.stringify({assertions:n,calls30ElapsedMs:elapsed,avgMs:elapsed/30,realNetwork:false,realAuth:false,fixtureOnly:true}));
