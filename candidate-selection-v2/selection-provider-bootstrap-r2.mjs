// Candidate-only provider bootstrap. No real endpoint, credential issuance, fetch, or native state writes.
// The release binding must be a locally reviewed/authorized composition root.
const REF_KEYS=['releaseId','catalogVersion','catalogHash','recipeManifestHash','reviewManifestHash'];
const SELECTOR_KEYS=['version','meals','tier','allergen','allergenIds','style'];
const DOC_KEYS=['catalogBytes','recipeManifestBytes','reviewManifestBytes'];
const ADMISSION_MODE='strict-r3.3',BUNDLE_KEYS=['conversionDigest','manifestDigest','sourceRegistryDigest'];
const DRESSING_KEYS=['dressingPolicy','dressingGroups','dressingVariantRecipes','verifyTrustedPolicy'];
const TIERS=['economy','basic','premium','vip'];
const GROUPS=Object.freeze({none:[],milk:['milk'],egg:['eggs'],nuts:['nuts','peanut'],fish:['fish','seafood']});
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const exact=(x,keys)=>plain(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const token=(x,max=512)=>typeof x==='string'&&x.trim().length>0&&x.length<=max;
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const copy=x=>JSON.parse(JSON.stringify(x));
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const req=(x,m)=>{if(!x)throw Error(m)};
const membersOk=a=>Array.isArray(a)&&a.length>0&&a.length<=5&&a.every(x=>token(x))&&new Set(a).size===a.length;
const refOk=r=>exact(r,REF_KEYS)&&token(r.releaseId)&&token(r.catalogVersion)&&REF_KEYS.slice(2).every(k=>sha(r[k]));
const sameRef=(a,b)=>refOk(a)&&refOk(b)&&REF_KEYS.every(k=>a[k]===b[k]);
const selectorOk=q=>exact(q,SELECTOR_KEYS)&&q.version===2&&[3,4].includes(q.meals)&&TIERS.includes(q.tier)&&['classic','healthy'].includes(q.style)&&Object.hasOwn(GROUPS,q.allergen)&&equal(q.allergenIds,GROUPS[q.allergen]);
const failure=e=>({ok:false,code:String(e?.message||'provider_setup_failed').slice(0,160)});
function immutableJSON(x){if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const v of Object.values(x))immutableJSON(v);Object.freeze(x);}return x;}
function selectorCopy(q){req(selectorOk(q),'invalid_selector');return immutableJSON(copy(q));}
function bytesCopy(docs){
 req(exact(docs,DOC_KEYS),'manifest_bundle_shape');const out={};const max=[32*1024*1024,32*1024*1024,8*1024*1024];
 DOC_KEYS.forEach((k,i)=>{const b=docs[k];req(b instanceof Uint8Array&&b.byteLength>0&&b.byteLength<=max[i],'manifest_bundle_bytes');out[k]=new Uint8Array(b);});return out;
}
async function shaBytes(b){req(globalThis.crypto?.subtle,'crypto_unavailable');return [...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('');}
function safeEstimateContext(x){
 req(exact(x,['familySize','meals','allergen','style','energyTargets'])&&Number.isInteger(x.familySize)&&x.familySize>=1&&x.familySize<=5&&[3,4].includes(x.meals)&&Object.hasOwn(GROUPS,x.allergen)&&['classic','healthy'].includes(x.style)&&Array.isArray(x.energyTargets)&&x.energyTargets.length===x.familySize&&x.energyTargets.every(v=>Number.isFinite(v)&&v>0),'invalid_estimate_context');
 return immutableJSON(copy(x));
}
/* Dependencies are injected by a locally reviewed static binding module.
 * No global/window/user supplied source; no guessed key route.
 * binding.verifyAccess is the authorized local credential verifier; actual
 * transport adds credentials itself, receives only the exact selector.
 */
export async function createSelectionV2Provider(options={}){return createProvider(options,false);}
// Deliberate separate source-test entry. App never imports/calls this factory.
export async function createSyntheticSelectionV2ProviderForTests(options={}){return createProvider(options,true);}
async function createProvider({enabled,dressingEnabled=false,binding,client,expectedNutrientDefs,now=()=>Date.now()}={},synthetic=false){
 if(enabled!==true)return {ok:false,code:'disabled'};
 try{
  req(plain(binding)&&binding.version===1&&binding.approved===true&&binding.admissionMode===ADMISSION_MODE&&token(binding.approvalReviewId)&&token(binding.activationAuthorizationRef)&&refOk(binding.releaseRef)&&exact(binding.nativeBundleRef,BUNDLE_KEYS)&&BUNDLE_KEYS.every(k=>sha(binding.nativeBundleRef[k])),'approved_binding_required');
  req(synthetic?binding.releaseKind==='synthetic-fixture'&&binding.syntheticOnly===true&&binding.activationAllowed===false&&binding.certified===false:binding.releaseKind==='approved-release'&&binding.syntheticOnly!==true&&binding.activationAllowed===true&&binding.certified===true,'activation_binding_required');
  for(const k of ['verifyPinnedRelease','verifyAccess','isAccessCurrent','loadApprovedBundle','verifyNativeBundle','loadTrustedProfile','verifyNativeProfile','readLane'])req(typeof binding[k]==='function','missing_binding_dependency:'+k);
  req(typeof client?.createSelectionV2Prepare==='function'&&typeof client?.getPreparedReleaseRef==='function'&&typeof now==='function','verified_client_required');
  req(Array.isArray(expectedNutrientDefs)&&expectedNutrientDefs.length===67&&new Set(expectedNutrientDefs.map(n=>n.id)).size===67&&expectedNutrientDefs.every(n=>token(n.id)&&token(n.unit)),'exact_nutrient_schema_required');
  // Copy pins and methods once; never accept an arbitrary server-provided pin.
  const pin=immutableJSON(copy(binding.releaseRef)),approval=binding.approvalReviewId,bundlePin=immutableJSON(copy(binding.nativeBundleRef)),activationRef=binding.activationAuthorizationRef;
  const defs=immutableJSON(expectedNutrientDefs.map(n=>({id:n.id,unit:n.unit})));
  const activationProof=p=>plain(p)&&p.ok===true&&p.approved===true&&p.activationAuthorizationRef===activationRef&&(synthetic?p.syntheticOnly===true&&p.activationAllowed===false&&p.certified===false:p.syntheticOnly!==true&&p.activationAllowed===true&&p.certified===true);
  const verifyPinnedRelease=binding.verifyPinnedRelease,verifyAccess=binding.verifyAccess,isAccessCurrent=binding.isAccessCurrent,loadApprovedBundle=binding.loadApprovedBundle,verifyNativeBundle=binding.verifyNativeBundle,loadTrustedProfile=binding.loadTrustedProfile,verifyNativeProfile=binding.verifyNativeProfile,readLane=binding.readLane;
  const dressingPrepare=binding.prepareDressing,estimate=binding.tierEstimates,verifyTier=binding.verifyTierEstimates;
  if(dressingEnabled===true&&dressingPrepare!==undefined)req(typeof dressingPrepare==='function','invalid_dressing_binding');
  const approvalResult=await verifyPinnedRelease(pin,approval,activationRef);
  req(activationProof(approvalResult)&&approvalResult.approvalReviewId===approval&&sameRef(approvalResult.releaseRef,pin),'release_activation_approval_required');
  let active=null,bundle=null,closed=false;const seenTickets=new Set;
  function accessLive(session){
   try{return !closed&&active===session&&session?.proof?.ok===true&&Number.isFinite(session.proof.expiresAt)&&session.proof.expiresAt>now()&&isAccessCurrent(session.proof)===true;}catch{return false;}
  }
  async function approvedDocs(refs){
   req(sameRef(refs,pin),'release_not_pinned');
   if(!bundle){
    bundle=(async()=>{const docs=bytesCopy(await loadApprovedBundle(pin,approval));const hashes=await Promise.all(DOC_KEYS.map(k=>shaBytes(docs[k])));
     req(equal(hashes,[pin.catalogHash,pin.recipeManifestHash,pin.reviewManifestHash]),'approved_bundle_digest_mismatch');
     // R3 guard and independent release approval must both be bound here before selection.
     // A source-only guard returning activationAllowed=false is NOT an approval.
     const proof=await verifyNativeBundle({releaseRef:pin,approvalReviewId:approval,nativeBundleRef:bundlePin,activationAuthorizationRef:activationRef,docs:bytesCopy(docs),expectedNutrientDefs:defs});
     req(activationProof(proof)&&proof.admissionMode===ADMISSION_MODE&&proof.approvalReviewId===approval&&sameRef(proof.releaseRef,pin)&&exact(proof.nativeBundleRef,BUNDLE_KEYS)&&BUNDLE_KEYS.every(k=>proof.nativeBundleRef[k]===bundlePin[k]),'native_bundle_not_approved');return docs;})();
   }
   // The cache belongs to one pinned release, byte-copy for client hash race safety.
   const pending=bundle;try{return bytesCopy(await pending);}catch(e){if(bundle===pending)bundle=null;throw e;}
  }
  function currentTicket({ticket,request,nativePeople}){
   const session=active;
   return accessLive(session)&&session.ticket===ticket&&equal(session.request,request)&&(!nativePeople||equal(nativePeople.map(p=>p.id),session.memberIds))&&session.stage==='preparing';
  }
  const prepareCore=client.createSelectionV2Prepare({
   async readLane(selector){
    const session=active;req(accessLive(session)&&session.stage==='preparing'&&equal(selector,session.request)&&session.reads===0,'weekly_single_request_guard');
    // Prove the pinned, approved local bundle before spending a weekly request.
    await approvedDocs(pin);req(accessLive(session)&&session.stage==='preparing'&&session.reads===0,'stale_ticket_before_lane');session.reads++;
    // Exactly the selector, no ticket, profile, history, member IDs or auth proof passed.
    return readLane(selectorCopy(selector));
   },
   async verifyTrustedRelease(refs){const session=active;req(accessLive(session)&&session.stage==='preparing'&&sameRef(refs,pin),'release_not_pinned');return pin;},
   loadTrustedRelease:approvedDocs,
   async loadTrustedProfile(args){req(currentTicket(args),'stale_ticket');const request=selectorCopy(args.request),nativePeople=immutableJSON(copy(args.nativePeople));
    const profile=immutableJSON(copy(await loadTrustedProfile({ticket:args.ticket,request,nativePeople})));req(currentTicket(args),'stale_ticket');
    const proof=await verifyNativeProfile({ticket:args.ticket,request,nativePeople,profile,releaseRef:pin,approvalReviewId:approval,activationAuthorizationRef:activationRef});
    req(currentTicket(args)&&activationProof(proof)&&proof.admissionMode===ADMISSION_MODE&&proof.approvalReviewId===approval&&sameRef(proof.releaseRef,pin)&&token(proof.normReviewId)&&sha(proof.normDigest)&&proof.profileAllergy===request.allergen&&equal(proof.memberIds,nativePeople.map(p=>p.id)),'native_profile_not_approved');return profile;},
   isCurrentTicket:currentTicket,
   expectedNutrientDefs:defs
  });
  const provider=Object.freeze({
   async authorize({ticket,request,memberIds}={}){
    let session=null;
    try{
     req(!closed&&token(ticket)&&selectorOk(request)&&membersOk(memberIds)&&!seenTickets.has(ticket)&&seenTickets.size<2048,'invalid_or_replayed_authorization_request');seenTickets.add(ticket);
     // Replacing a ticket invalidates earlier work, even if its approval arrives later.
     session={ticket,request:selectorCopy(request),memberIds:immutableJSON(copy(memberIds)),proof:null,stage:'authorizing',reads:0};active=session;
     const proof=await verifyAccess({ticket,request:session.request,memberIds:session.memberIds});
     req(active===session&&!closed&&exact(proof,['ok','ticket','releaseId','scope','accessEpoch','expiresAt'])&&proof.ok===true&&proof.ticket===ticket&&proof.releaseId===pin.releaseId&&proof.scope==='weekly-selection'&&token(proof.accessEpoch)&&Number.isFinite(proof.expiresAt)&&proof.expiresAt>now(),'access_proof_missing');
     session.proof=immutableJSON(copy(proof));session.stage='authorized';req(accessLive(session),'access_proof_stale');
     return {ok:true,ticket};
    }catch(e){if(active===session)active=null;return {ok:false,ticket,code:String(e?.message||'access_unverified').slice(0,160)};}
   },
   async prepare({ticket,request,nativePeople,history}={}){
    const session=active;
    if(!accessLive(session)||session.stage!=='authorized'||session.ticket!==ticket||!selectorOk(request)||!equal(session.request,request)||!Array.isArray(nativePeople)||!equal(nativePeople.map(p=>p.id),session.memberIds)||!Array.isArray(history)){if(session?.ticket===ticket)active=null;throw Error('stale_or_replayed_ticket');}
    session.stage='preparing';
    try{
     const prepared=await prepareCore({ticket,request:session.request,nativePeople,history});
     req(currentTicket({ticket,request:session.request,nativePeople})&&session.reads===1&&prepared?.ticket===ticket&&sameRef(client.getPreparedReleaseRef(prepared),pin),'prepared_release_or_ticket_mismatch');
     let result=prepared;
     if(dressingEnabled===true&&typeof dressingPrepare==='function'){
      // Exact optional extension is separately verified by the pinned release
      // provider and receives the original branded prepared result, not a clone.
      const extension=await dressingPrepare({prepared,releaseRef:pin,approvalReviewId:approval});
      req(currentTicket({ticket,request:session.request,nativePeople}),'stale_ticket');
      if(extension!==undefined){
       req(exact(extension,DRESSING_KEYS)&&DRESSING_KEYS.every(k=>extension[k]!==null&&extension[k]!==undefined)&&typeof extension.verifyTrustedPolicy==='function','dressing_extension_invalid');
       result=Object.freeze({...prepared,...extension});
      }
     }
     // Disabled mode must wholly omit extension even if client returns unexpected fields.
     if(dressingEnabled!==true)req(!DRESSING_KEYS.some(k=>k in result),'dressing_extension_disabled');
     session.stage='consumed';return result;
    }finally{if(active===session)active=null;}
   },
   tierEstimates(context){
    // Local, pre-reviewed family-week anchor source only; never network or guesses.
    if(closed||typeof estimate!=='function'||typeof verifyTier!=='function')return null;
    try{
     const c=safeEstimateContext(context),q=estimate(c);
     req(plain(q)&&q.kind==='reviewed-family-week-anchors'&&q.currency==='RUB'&&sameRef(q.releaseRef,pin)&&token(q.reviewId)&&exact(q.amounts,TIERS),'tier_estimates_unverified');
     const nums=TIERS.map(k=>q.amounts[k]);req(nums.every((v,i)=>Number.isFinite(v)&&v>0&&(i===0||v>nums[i-1]))&&verifyTier(q,c,pin,approval)===true,'tier_estimates_unverified');
     return copy(q.amounts);
    }catch{return null;}
   },
   close(){closed=true;active=null;bundle=null;}
  });
  return {ok:true,provider,releaseRef:pin,syntheticOnly:synthetic,activationAllowed:!synthetic};
 }catch(e){return failure(e);}
}
