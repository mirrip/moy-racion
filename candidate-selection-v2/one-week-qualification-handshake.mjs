// V8 one-week provider qualification handshake. Source-only, no network/endpoint, real activation denied.
// Existing authorization and one bounded lane read are injected interfaces. This factory is synthetic-test only.
import {canonicalSourceJSON,sourceDigest} from './r3-source-provenance-adapter-r3.1.mjs';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const exact=(x,k)=>obj(x)&&Object.keys(x).length===k.length&&k.every(a=>Object.hasOwn(x,a));
const tok=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=512;
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const same=(a,b)=>canonicalSourceJSON(a)===canonicalSourceJSON(b);
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x)}return x};
const snap=x=>freeze(JSON.parse(canonicalSourceJSON(x)));
const fail=code=>{throw Object.assign(new Error(code),{code})};
const groups={none:[],milk:['milk'],egg:['eggs'],nuts:['nuts','peanut'],fish:['fish','seafood']},roles=['breakfast','lunch','dinner','snack'];
const selector=q=>exact(q,['version','meals','tier','allergen','allergenIds','style'])&&q.version===2&&[3,4].includes(q.meals)&&['economy','basic','premium','vip'].includes(q.tier)&&['classic','healthy'].includes(q.style)&&Object.hasOwn(groups,q.allergen)&&same(q.allergenIds,groups[q.allergen]);
const releaseKeys=['releaseId','identityVersion','registryDigest','catalogVersion','canonicalCatalogDigest','recipeManifestDigest','reviewDigest','portionPolicyDigest','normPolicyDigest','pairingManifestDigest','qualificationRef','capability','group'];
const releaseOk=r=>exact(r,releaseKeys)&&tok(r.releaseId)&&tok(r.catalogVersion)&&tok(r.qualificationRef)&&/^racion-ingredient-identity-v8-[a-f0-9]{64}$/.test(r.identityVersion)&&r.identityVersion.endsWith(r.registryDigest)&&releaseKeys.filter(k=>k.endsWith('Digest')).every(k=>sha(r[k]))&&((r.group==='none'&&r.capability==='general-composition-v1')||(r.group!=='none'&&Object.hasOwn(groups,r.group)&&r.capability==='group-label-reviewed-v1'));
const sameScope=(p,q)=>p.tier===q.tier&&p.style===q.style&&p.mealsPerDay===q.meals&&p.allergy===q.allergen;
function validPack(p,q){
 return exact(p,['id','tier','style','mealsPerDay','allergy','days'])&&/^fresh_[a-z0-9_]+$/.test(p.id)&&sameScope(p,q)&&Array.isArray(p.days)&&p.days.length===7&&p.days.every((d,i)=>exact(d,['day','meals'])&&d.day===i+1&&Array.isArray(d.meals)&&d.meals.length===q.meals&&d.meals.every((m,j)=>exact(m,['role','recipeId'])&&m.role===roles[j]&&/^fresh_[a-z0-9_]+$/.test(m.recipeId)));
}
export async function makeOneWeekQualificationFixture({fixture,pin,verifyPinnedFixture,authorizeExisting,readLaneOnce,verifyLocalQualification,isCurrent}={}){
 ({fixture,pin}=snap({fixture,pin}));
 if(!exact(fixture,['schema','status','release','selector','pack','packDigest','nativeProofDigest','portionPolicyDigest','normPolicyDigest','declaredComplete','activationAllowed'])||fixture.schema!=='racion-v8-one-week-qualification-v1'||fixture.status!=='prequalified_synthetic_fixture'||fixture.declaredComplete!==false||fixture.activationAllowed!==false||!releaseOk(fixture.release)||!selector(fixture.selector)||fixture.release.group!==fixture.selector.allergen||!validPack(fixture.pack,fixture.selector)||!sha(fixture.packDigest)||await sourceDigest(fixture.pack)!==fixture.packDigest||!sha(fixture.nativeProofDigest)||fixture.portionPolicyDigest!==fixture.release.portionPolicyDigest||fixture.normPolicyDigest!==fixture.release.normPolicyDigest)fail('qualification_fixture_shape');
 if(!exact(pin,['mode','fixtureDigest','releaseDigest','qualificationRef'])||pin.mode!=='synthetic_test_only'||pin.qualificationRef!==fixture.release.qualificationRef||!sha(pin.fixtureDigest)||!sha(pin.releaseDigest)||await sourceDigest(fixture)!==pin.fixtureDigest||await sourceDigest(fixture.release)!==pin.releaseDigest||![verifyPinnedFixture,authorizeExisting,readLaneOnce,verifyLocalQualification,isCurrent].every(f=>typeof f==='function'))fail('qualification_pin');
 const qproof=snap(await verifyPinnedFixture());
 if(!exact(qproof,['status','pin','fixtureDigest','nativeProofDigest','declaredComplete','activationAllowed'])||qproof.status!=='independent_synthetic_fixture_review'||!same(qproof.pin,pin)||qproof.fixtureDigest!==pin.fixtureDigest||qproof.nativeProofDigest!==fixture.nativeProofDigest||qproof.declaredComplete!==false||qproof.activationAllowed!==false)fail('qualification_proof');
 const requestDigest=await sourceDigest(fixture.selector);
 let used=false; // One synthetic qualification operation per factory; no hidden retry.
 return Object.freeze({mode:'synthetic_test_only',activationAllowed:false,async qualify({ticket,request,localProfileRef}={}){
  ({ticket,request,localProfileRef}=snap({ticket,request,localProfileRef}));
  if(used)fail('qualification_one_shot_used');
  if(!tok(ticket)||!tok(localProfileRef)||!selector(request)||!same(request,fixture.selector)||isCurrent({ticket,localProfileRef})!==true)fail('qualification_stale_or_scope');
  used=true;
  const auth=snap(await authorizeExisting(freeze({ticket,requestDigest,releaseDigest:pin.releaseDigest})));
  if(!exact(auth,['status','authorized','ticket','requestDigest','releaseDigest','opaqueGrant'])||auth.status!=='synthetic_existing_auth'||auth.authorized!==true||auth.ticket!==ticket||auth.requestDigest!==requestDigest||auth.releaseDigest!==pin.releaseDigest||!tok(auth.opaqueGrant)||isCurrent({ticket,localProfileRef})!==true)fail('qualification_auth');
  // No local profile, roster, history, inventory or ingredients cross this boundary.
  const row=snap(await readLaneOnce(freeze({ticket,opaqueGrant:auth.opaqueGrant,releaseId:fixture.release.releaseId,releaseDigest:pin.releaseDigest,selector:request})));
  if(!exact(row,['schema','releaseDigest','selectorDigest','rows'])||row.schema!=='racion-v8-qualified-lane-mock-v1'||row.releaseDigest!==pin.releaseDigest||row.selectorDigest!==requestDigest||!Array.isArray(row.rows)||row.rows.length!==1||!exact(row.rows[0],['packId','packDigest','recipeManifestDigest','reviewDigest','identityVersion','canonicalCatalogDigest'])||row.rows[0].packId!==fixture.pack.id||row.rows[0].packDigest!==fixture.packDigest||row.rows[0].recipeManifestDigest!==fixture.release.recipeManifestDigest||row.rows[0].reviewDigest!==fixture.release.reviewDigest||row.rows[0].identityVersion!==fixture.release.identityVersion||row.rows[0].canonicalCatalogDigest!==fixture.release.canonicalCatalogDigest||isCurrent({ticket,localProfileRef})!==true)fail('qualification_lane');
  const native=snap(await verifyLocalQualification(freeze({ticket,localProfileRef,request,release:fixture.release,pack:fixture.pack,packDigest:fixture.packDigest})));
  if(!exact(native,['status','ticket','localProfileRef','packDigest','nativeProofDigest','portionPolicyDigest','normPolicyDigest','verified','activationAllowed','canPersist'])||native.status!=='synthetic_native_qualification'||native.ticket!==ticket||native.localProfileRef!==localProfileRef||native.packDigest!==fixture.packDigest||native.nativeProofDigest!==fixture.nativeProofDigest||native.portionPolicyDigest!==fixture.portionPolicyDigest||native.normPolicyDigest!==fixture.normPolicyDigest||native.verified!==true||native.activationAllowed!==false||native.canPersist!==false||isCurrent({ticket,localProfileRef})!==true)fail('qualification_native');
  return freeze({ok:true,status:'synthetic_one_week_qualified',ticket,packId:fixture.pack.id,packDigest:fixture.packDigest,releaseDigest:pin.releaseDigest,declaredComplete:false,activationAllowed:false,canPersist:false,laneReads:1});
 }});
}
// Deliberately refuse real bootstrapping until actual independently qualified release exists.
export function makeRealOneWeekProvider(){fail('qualification_real_binding_unavailable')}
