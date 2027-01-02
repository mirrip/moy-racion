// Isolated V8 manual identity list fixture. No real approved release, API, stock conversion or persistence.
import {canonicalSourceJSON,sourceDigest} from './r3-source-provenance-adapter-r3.1.mjs';
const KEY='selectionV8ManualStock',SCHEMA='racion-v8-manual-stock-v1',PREFIX='racion-ingredient-identity-v8-';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),token=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=512,hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),pid=x=>token(x)&&/^v8_[a-z0-9_-]+$/.test(x),amount=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1e9,exact=(x,k)=>obj(x)&&Object.keys(x).length===k.length&&k.every(a=>Object.hasOwn(x,a)),same=(a,b)=>canonicalSourceJSON(a)===canonicalSourceJSON(b),copy=x=>JSON.parse(canonicalSourceJSON(x)),assert=(ok,code)=>{if(!ok)throw Error(code)},version=x=>typeof x==='string'&&x.startsWith(PREFIX)&&hex(x.slice(PREFIX.length)),norm=x=>x.normalize('NFKC').toLocaleLowerCase('ru').replace(/ё/g,'е').trim().replace(/\s+/gu,' ');
function freeze(x){if(obj(x)||Array.isArray(x)){for(const v of Object.values(x))freeze(v);Object.freeze(x)}return x}
const keyOf=r=>r.identityVersion+'|'+r.productId;
function ledgerFrom(state){
 assert(obj(state),'v8_manual_state');
 if(!Object.hasOwn(state,KEY))return {schema:SCHEMA,revision:0,rows:[]};
 const l=state[KEY];
 assert(exact(l,['schema','revision','rows'])&&l.schema===SCHEMA&&Number.isSafeInteger(l.revision)&&l.revision>=0&&Array.isArray(l.rows)&&l.rows.length<=10000,'v8_manual_ledger');
 assert(l.rows.every(r=>exact(r,['identityVersion','productId','identityDigest','name','unit','grams','addedByRelease'])&&version(r.identityVersion)&&pid(r.productId)&&hex(r.identityDigest)&&token(r.name)&&r.unit==='g'&&amount(r.grams)&&r.grams>0&&token(r.addedByRelease))&&new Set(l.rows.map(keyOf)).size===l.rows.length,'v8_manual_ledger_rows');
 return l;
}
// Read old physical rows as historical raw records; no V8 lookup, legacy alias or migration.
function legacyView(state,legacyIndex){
 assert(Array.isArray(state.fridge?.items),'v8_manual_legacy_rows');
 return state.fridge.items.map((row,index)=>{
  const p=typeof row?.id==='string'&&legacyIndex?.byId?.get(row.id),known=!!p&&!pid(row.id)&&p.id===row.id&&['g','ml','pcs'].includes(row.unit)&&['g','ml','pcs'].includes(p.unit)&&(row.unit==='ml')===(p.unit==='ml');
  const valid=amount(row?.amount);
  return {index,origin:'legacy',id:typeof row?.id==='string'?row.id:null,name:typeof row?.name==='string'?row.name:'Неуточнённый продукт',unit:typeof row?.unit==='string'?row.unit:null,amount:valid?row.amount:null,resolution:known&&valid?'legacy-known':'legacy-unresolved',editableHere:false};
 });
}
// A synthetic factory only. Future production adapter must receive the already cached *branded*
// independently pinned V8 release registry from the approved provider, never a new endpoint or old index.
export async function createV8ManualIdentityFixture({releaseRef,verifyPinnedFixtureRelease,loadFixtureRegistry,legacyIndex}={}){
 const ref=freeze(copy(releaseRef));
 assert(exact(ref,['releaseId','identityVersion','registryDigest','approvalRef'])&&token(ref.releaseId)&&version(ref.identityVersion)&&hex(ref.registryDigest)&&ref.identityVersion===PREFIX+ref.registryDigest&&token(ref.approvalRef)&&typeof verifyPinnedFixtureRelease==='function'&&typeof loadFixtureRegistry==='function','v8_manual_release_ref');
 const approval=freeze(copy(await verifyPinnedFixtureRelease()));assert(exact(approval,['status','syntheticOnly','activationAllowed','ref'])&&approval.status==='synthetic_fixture'&&approval.syntheticOnly===true&&approval.activationAllowed===false&&same(approval.ref,ref),'v8_manual_fixture_only');
 const registry=freeze(copy(await loadFixtureRegistry()));assert(registry?.schema==='racion-fresh-ingredient-identity-v1'&&registry.namespace==='ingredient-v8'&&Array.isArray(registry.products)&&registry.products.length>0&&await sourceDigest(registry)===ref.registryDigest,'v8_manual_registry_digest');
 const rows=new Map(),options=new WeakMap();
 for(const p of registry.products){assert(pid(p.id)&&!rows.has(p.id)&&token(p.displayName)&&token(p.foodForm)&&token(p.reviewId)&&p.measurement?.canonicalUnit==='g'&&p.measurement?.basis==='edible_input'&&Array.isArray(p.measurement.conversions)&&p.measurement.conversions.some(c=>c.unit==='g'&&c.gramsPerUnit===1&&c.basis==='edible_input'&&c.source===null)&&Array.isArray(p.aliases)&&p.aliases.every(a=>token(a.name)&&['ru','en'].includes(a.locale)),'v8_manual_identity');
  const choice=freeze({identityVersion:ref.identityVersion,productId:p.id,identityDigest:await sourceDigest(p),name:p.displayName,unit:'g',foodForm:p.foodForm});
  rows.set(p.id,{choice,search:[p.displayName,...p.aliases.map(a=>a.name)].map(norm)});options.set(choice,p.id);
 }
 function qualify(l){
  for(const r of l.rows){if(r.identityVersion!==ref.identityVersion)continue;const x=rows.get(r.productId)?.choice;assert(x&&x.identityDigest===r.identityDigest&&x.name===r.name&&x.unit===r.unit,'v8_manual_identity_mismatch')}
  return l;
 }
 const fail=e=>freeze({ok:false,code:String(e?.message||'v8_manual_failed').slice(0,160),activationAllowed:false,canPersist:false});
 return Object.freeze({syntheticOnly:true,activationAllowed:false,canPersist:false,
  search(query='',limit=18){
   assert(typeof query==='string'&&query.length<=100&&Number.isInteger(limit)&&limit>=1&&limit<=30,'v8_manual_search');
   const q=norm(query);return freeze([...rows.values()].map(x=>({x,rank:q===norm(x.choice.name)?0:x.search.some(n=>n===q)?1:x.search.some(n=>n.startsWith(q))?2:x.search.some(n=>n.includes(q))?3:Infinity})).filter(x=>!q||x.rank<Infinity).sort((a,b)=>a.rank-b.rank||a.x.choice.name.localeCompare(b.x.choice.name,'ru')||a.x.choice.productId.localeCompare(b.x.choice.productId)).slice(0,limit).map(x=>x.x.choice));
  },
  view(state){
   try{const l=ledgerFrom(state),legacy=legacyView(state,legacyIndex),viewRows=l.rows.map(r=>{const current=r.identityVersion===ref.identityVersion,c=rows.get(r.productId)?.choice,matched=current&&c&&c.identityDigest===r.identityDigest&&c.name===r.name&&c.unit===r.unit;return {...r,origin:'v8-manual',resolution:matched?'current':current?'unresolved':'prior-identity-review-required',editableHere:!!matched}});return freeze({ok:true,revision:l.revision,writeHold:viewRows.some(r=>r.resolution==='unresolved'),rows:viewRows,legacyRows:legacy,syntheticOnly:true,activationAllowed:false,canPersist:false})}catch(e){let legacyRows=[];try{legacyRows=legacyView(state,legacyIndex)}catch{}return freeze({...fail(e),legacyRows})}
  },
  async previewPut(state,{choice,grams,expectedRevision}={}){
   try{
    const id=options.get(choice);assert(id&&rows.get(id)?.choice===choice,'v8_manual_choice_unverified');
    assert(amount(grams)&&Number.isSafeInteger(expectedRevision)&&expectedRevision>=0,'v8_manual_quantity');
    const before=qualify(ledgerFrom(state));assert(before.revision===expectedRevision&&before.revision<Number.MAX_SAFE_INTEGER,'v8_manual_stale_revision');
    // Bind exact source ledger, including absent-vs-present. No state/fridge mutation.
    const exists=Object.hasOwn(state,KEY),snapshot=copy(before),sourceDigestBefore=await sourceDigest({exists,ledger:snapshot});
    assert(Object.hasOwn(state,KEY)===exists&&same(ledgerFrom(state),snapshot),'v8_manual_stale_revision');
    const k=keyOf(choice),at=snapshot.rows.findIndex(r=>keyOf(r)===k),old=at>=0?snapshot.rows[at]:null;
    const changed=!(old?old.grams===grams:grams===0);
    const nextRows=changed?(grams===0?snapshot.rows.filter((_,i)=>i!==at):old?snapshot.rows.map((r,i)=>i===at?{...r,grams}:r):[...snapshot.rows,{identityVersion:choice.identityVersion,productId:id,identityDigest:choice.identityDigest,name:choice.name,unit:'g',grams,addedByRelease:ref.releaseId}]):snapshot.rows;
    const nextLedger={schema:SCHEMA,revision:snapshot.revision+(changed?1:0),rows:nextRows};qualify(ledgerFrom({[KEY]:nextLedger}));
    const binding={releaseRef:ref,sourceDigestBefore,sourceRevision:snapshot.revision,choice:{identityVersion:choice.identityVersion,productId:id,identityDigest:choice.identityDigest},grams};
    const bindingDigest=await sourceDigest(binding);assert(Object.hasOwn(state,KEY)===exists&&same(ledgerFrom(state),snapshot),'v8_manual_stale_revision');
    // Future integration must CAS owner + revision + sourceDigestBefore in verifiedMutation,
    // persist only this top-level field, never physical fridge or receipts. This fixture cannot commit.
    return freeze({ok:true,kind:'v8-manual-stock-preview-fixture-v1',changed,binding,bindingDigest,nextLedger,syntheticOnly:true,activationAllowed:false,canPersist:false});
   }catch(e){return fail(e)}
  }
 });
}
