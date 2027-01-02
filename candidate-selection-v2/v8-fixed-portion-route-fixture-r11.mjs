// Candidate-only compile adapter: isolated synthetic provider, exact V8 raw member portions.
// Never install as selectionV2NativeInstall provider, never return plan or persistence capability.
import {createV8PortionTableFixture} from './v8-offline-portion-table-fixture-r11.mjs';
import {canonicalSourceJSON,sourceDigest} from './r3-source-provenance-adapter-r3.1.mjs';
const same=(a,b)=>canonicalSourceJSON(a)===canonicalSourceJSON(b),copy=x=>JSON.parse(canonicalSourceJSON(x)),freeze=x=>{if(x&&typeof x==='object'){for(const v of Object.values(x))freeze(v);Object.freeze(x)}return x;},ok=(a,c)=>{if(!a)throw Error(c)},own=(x,k)=>Object.hasOwn(x,k),scope=q=>q&&typeof q==='object'&&!Array.isArray(q)&&Object.keys(q).length===6&&['version','meals','tier','allergen','allergenIds','style'].every(k=>own(q,k))&&q.version===2&&[3,4].includes(q.meals)&&['economy','basic','premium','vip'].includes(q.tier)&&q.allergen==='none'&&Array.isArray(q.allergenIds)&&q.allergenIds.length===0&&['classic','healthy'].includes(q.style),token=x=>typeof x==='string'&&x.length>0&&x.length<=16000;
const brands=new WeakMap();
export async function createV8PortionRouteFixture({fixtureOptions,prepareFixture}={}){
 ok(typeof prepareFixture==='function','portion_route_fixture_contract');
 const releaseRef=freeze(copy(fixtureOptions.releaseRef));let manifest;
 const compiled=await createV8PortionTableFixture({...fixtureOptions,loadFixtureBundle:async()=>{const b=copy(await fixtureOptions.loadFixtureBundle());manifest=freeze(copy(b.manifest));return b;}});
 ok(compiled.syntheticOnly===true&&compiled.activationAllowed===false&&compiled.canPersist===false,'portion_route_fixture_only');
 const requests=new Set();
 return Object.freeze({syntheticOnly:true,activationAllowed:false,canPersist:false,async preview({ticket,request,localState,deriveNativePeople,profileSignature,start,isCurrent}={}){
  try{
   ok(token(ticket)&&!requests.has(ticket)&&scope(request)&&typeof isCurrent==='function'&&isCurrent()===true&&typeof deriveNativePeople==='function'&&typeof profileSignature==='function','portion_route_stale');
   const q=freeze(copy(request)),snapshot=copy(localState),nativePeople=freeze(copy(deriveNativePeople(localState))),signature=profileSignature(localState);
   ok(token(signature)&&!snapshot.plan&&!snapshot.weeklyForecast&&!snapshot.feed?.active,'portion_route_occupied');
   const live=()=>isCurrent()===true&&same(localState,snapshot)&&same(deriveNativePeople(localState),nativePeople)&&profileSignature(localState)===signature;
   requests.add(ticket);ok(live(),'portion_route_stale');
   // Exactly one candidate lane preparation; local member/profile/stock/history never sent.
   const prepared=freeze(copy(await prepareFixture({ticket,request:q})));
   ok(live(),'portion_route_stale');
   ok(prepared&&Object.keys(prepared).length===5&&['ticket','request','packId','releaseRef','status'].every(k=>own(prepared,k))&&prepared.status==='synthetic_fixture'&&prepared.ticket===ticket&&same(prepared.request,q)&&same(prepared.releaseRef,releaseRef),'portion_route_provider_binding');
   const pack=manifest.packs.find(p=>p.id===prepared.packId);
   ok(pack&&pack.mealsPerDay===q.meals&&pack.allergy===q.allergen&&pack.tier===q.tier&&pack.style===q.style,'portion_route_pack_scope');
   const result=await compiled.preview({packId:pack.id,expectedNativePeople:nativePeople,deriveNativePeople,localState,start});
   ok(live(),'portion_route_stale');if(!result.ok)return result;
   ok(result.syntheticOnly===true&&result.activationAllowed===false&&result.canPersist===false&&!own(result,'plan'),'portion_route_fixture_only');
   const recipeIndex=new Map(manifest.recipes.map(r=>[r.id,r]));
   const calendar=result.calendar.map(d=>({date:d.date,slots:d.slots.map(s=>{
     const recipe=recipeIndex.get(s.recipeId);ok(recipe,'portion_route_recipe');
     return {role:s.role,recipeId:s.recipeId,title:recipe.title,steps:copy(recipe.steps),memberRows:s.memberRows,familyIngredients:s.familyIngredients};
   })}));
   const binding={ticket,request:q,profileSignatureDigest:await sourceDigest(signature),nativeBindingDigest:result.bindingDigest,calendarDigest:await sourceDigest(calendar)},bindingDigest=await sourceDigest(binding);
   ok(live(),'portion_route_stale');
   const projection=freeze({ok:true,kind:'v8-fixed-portion-native-draft-preview-fixture-v1',binding,bindingDigest,calendar,shopping:result.shopping,analytics:{plannedDays:result.daily,aggregates:result.aggregates},syntheticOnly:true,activationAllowed:false,canPersist:false});
   brands.set(projection,{live});return projection;
  }catch(e){return freeze({ok:false,code:String(e?.message||'portion_route_failed').slice(0,160),syntheticOnly:true,activationAllowed:false,canPersist:false});}
 }});
}
export function readV8PortionDraftFixture(draft,section){
 const owner=brands.get(draft);if(!owner||!owner.live())return null;
 if(section==='ration')return draft.calendar;
 if(section==='shopping')return draft.shopping;
 if(section==='analytics')return draft.analytics;
 return null;
}
