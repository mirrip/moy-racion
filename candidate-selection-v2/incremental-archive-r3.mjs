// Candidate-only pure incremental V2 archive. Not wired to durable storage.
import {archiveSHA256} from './archive-codec-v1.mjs';
const FORMAT='racion-v2-incremental-archive-1',KEY='selectionV2CompactArchive';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const copy=x=>JSON.parse(JSON.stringify(x));
const str=JSON.stringify;
const req=(x,m)=>{if(!x)throw Error(m)};
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const text=x=>typeof x==='string'&&x.length>0&&x.length<16384;
const err=e=>({ok:false,code:String(e?.message||'archive_failed').slice(0,160)});
const eq=(a,b)=>str(a)===str(b);
const own=(o,k)=>Object.hasOwn(o,k);
const iso=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const date=(x,i)=>new Date(Date.parse(x+'T00:00:00Z')+86400000*i).toISOString().slice(0,10);
function immutable(x){if(obj(x)||Array.isArray(x)){if(Object.isFrozen(x))return x;for(const v of Object.values(x))immutable(v);Object.freeze(x);}return x;}
function entries(x){req(Array.isArray(x)&&x.every(e=>Array.isArray(e)&&e.length===2&&typeof e[0]==='string')&&new Set(x.map(e=>e[0])).size===x.length,'invalid_record_entries');return x;}
function pairs(x){return Object.fromEntries(entries(x));}
function plainArchive(store){
 return obj(store)&&store.format===FORMAT&&Number.isSafeInteger(store.generation)&&store.generation>=0&&hex(store.head)&&Array.isArray(store.order)&&store.order.length===store.generation&&new Set(store.order).size===store.order.length&&store.order.every(text)&&obj(store.entries)&&Object.keys(store.entries).length===store.order.length&&obj(store.records)&&obj(store.records.ingredient)&&obj(store.records.recipe);
}
export function createIncrementalV2Archive({validatePlan,sealPlan,closeNative,digest=archiveSHA256}={}){
 req(typeof validatePlan==='function'&&typeof sealPlan==='function'&&typeof digest==='function','native_validation_required');
 const branded=new WeakSet;
 const hash=async(domain,x)=>{const h=await digest(domain+'\\0'+str(x));req(hex(h),'invalid_digest');return h;};
 const root=()=>hash('genesis',FORMAT);
 const step=(prev,gen,id,entryHash)=>hash('head',[prev,gen,id,entryHash]);
 const register=store=>{branded.add(immutable(store));return store;};
 const expected=(store,e)=>{req(branded.has(store),'unverified_archive_handle');req(e?.generation===store.generation&&e?.head===store.head,'stale_generation');};
 const guarded=p=>{req(obj(p)&&p.selectionVersion===2&&text(p.selectionId)&&validatePlan(p)==='safe'&&typeof p.selectionSeal==='string'&&p.selectionSeal===sealPlan(p),'unverified_archived_plan');};
 const checkClosedMetadata=p=>{
  req(iso(p.start)&&p.len===7&&p.days.length===7,'invalid_closed_week');
  for(let di=0;di<7;di++){const d=p.days[di],m=d.closedSelectionV2,counts={eaten:0,skipped:0,unconfirmed:0};
   for(const sl of d.slots){const k=sl.status==='eaten'?'eaten':sl.status==='skipped'?'skipped':'unconfirmed';counts[k]++;req(k==='unconfirmed'?sl.closureStatus==='unconfirmed':sl.closureStatus===undefined,'invalid_closure_status');}
   req(m?.selectionId===p.selectionId&&m.date===date(p.start,di)&&iso(m.closedOn)&&m.closedOn>=date(p.start,7)&&m.planned===p.meals&&Object.keys(counts).every(k=>m[k]===counts[k]),'invalid_closure_metadata');
  }
 };
 const guardClosed=p=>{guarded(p);checkClosedMetadata(p);};
 const metadata=store=>({generation:store.generation,head:store.head});
 async function create(){try{return {ok:true,store:register({format:FORMAT,generation:0,head:await root(),order:[],entries:{},records:{ingredient:{},recipe:{}}})};}catch(e){return err(e);}}
 function validateRefShape(kind,rec){
  entries(rec);
  if(kind==='ingredient')req(rec.some(([k,v])=>k==='g'&&v===null),'invalid_ingredient_record');
  else {req(rec.some(([k,v])=>k==='selectionV2Factors'&&v===null),'invalid_factors_placeholder');const ing=rec.find(([k])=>k==='ing')?.[1];req(Array.isArray(ing)&&ing.length&&ing.every(p=>Array.isArray(p)&&p.length===2&&hex(p[0])&&Number.isFinite(p[1])&&p[1]>0),'invalid_ingredient_refs');}
 }
 function compactRefs(payload){
  req(obj(payload)&&payload.selectionVersion===2&&text(payload.selectionId)&&obj(payload.selectionSeal)&&hex(payload.selectionSeal.derivedHash)&&Array.isArray(payload.days)&&payload.days.length===7,'invalid_payload');
  return payload.days.flatMap(d=>{req(Array.isArray(d?.slots)&&d.slots.length===payload.meals,'invalid_slots');return d.slots.map(sl=>{const x=sl?.dish;req(obj(x)&&Object.keys(x).length===2&&hex(x.recipe)&&obj(x.factors),'invalid_dish_ref');return x.recipe;});});
 }
 async function open(raw){
  try{
   req(plainArchive(raw),'invalid_archive');
   // Copy only compact state; no full-plan reconstruction on open.
   const store=copy(raw), usedRecipe=new Set,usedIngredient=new Set;
   for(const kind of ['ingredient','recipe'])for(const [id,rec] of Object.entries(store.records[kind])){req(hex(id),'invalid_record_id');validateRefShape(kind,rec);req(await hash(kind,rec)===id,'record_integrity');}
   let head=await root();
   for(let i=0;i<store.order.length;i++){
    const id=store.order[i],e=store.entries[id];req(own(store.entries,id)&&obj(e)&&Object.keys(e).length===2&&hex(e.digest)&&obj(e.body),'invalid_entry');
    const b=e.body;req(b.id===id&&b.generation===i+1&&b.previousHead===head&&hex(b.sourceHash)&&Number.isSafeInteger(b.sourceChars)&&b.sourceChars>0&&b.payload?.selectionId===id,'entry_chain');
    req(await hash('entry',b)===e.digest,'entry_integrity');
    const refs=compactRefs(b.payload);checkClosedMetadata(b.payload);for(const ref of refs){req(own(store.records.recipe,ref),'missing_recipe');usedRecipe.add(ref);const rows=store.records.recipe[ref].find(([k])=>k==='ing')[1];for(const [item] of rows){req(own(store.records.ingredient,item),'missing_ingredient');usedIngredient.add(item);}}
    head=await step(head,i+1,id,e.digest);
   }
   req(head===store.head&&usedRecipe.size===Object.keys(store.records.recipe).length&&usedIngredient.size===Object.keys(store.records.ingredient).length,'archive_chain_or_unused_records');
   return {ok:true,store:register(store)};
  }catch(e){return err(e);}
 }
 async function openState(state){
  try{
   req(obj(state),'invalid_state');
   // V1 reference format has a separate exact decoder; never fall back to empty.
   req(!own(state,'selectionV2ArchiveCodec1'),'legacy_codec_requires_reader');
   req(!Object.keys(state).some(k=>k.startsWith('selectionV2CompactArchive')&&k!==KEY),'unknown_codec_marker');
   const raw=state.selectionV2Archive;
   if(raw!==undefined){req(obj(raw),'invalid_raw_archive');for(const [id,p] of Object.entries(raw)){req(p?.selectionId===id,'raw_archive_key');guardClosed(p);}}
   req(!(obj(state.lastWeek)&&own(state.lastWeek,'archiveRef')),'missing_codec_or_compact_last_week');
   const q=own(state,KEY)?await open(state[KEY]):await create();req(q.ok,q.code);
   const archive=raw||{},has=id=>text(id)&&(own(archive,id)||own(q.store.entries,id)),planFor=id=>archive[id]||q.store.entries[id]?.body?.payload;
   const history=state.closedSelectionV2History||{},closedDays=state.analytics?.closedSelectionV2Days||{};
   req(obj(history)&&obj(closedDays),'invalid_history_index');
   // Cheap index contract. No full historic recipe hydration here. The caller
   // must obtain state from the existing verified IDB whole-state SHA/readback;
   // these local consistency checks are not authenticity of old nutrient rows.
   for(const [id,h] of Object.entries(history)){
    const p=planFor(id);req(has(id)&&h?.selectionId===id&&p?.start===h.start&&h.end===date(p.start,6),'missing_history_archive');
    checkClosedMetadata(p);
    const b=p.selectionBinding,first=p.days[0].closedSelectionV2,totals={planned:0,eaten:0,skipped:0,unconfirmed:0};
    req(h.packId===b.packId&&h.fingerprint===b.fingerprint&&h.repeatClass===b.repeatClass&&h.closedOn===first.closedOn,'closed_history_identity');
    for(let i=0;i<7;i++){
     const d=date(p.start,i),meta=p.days[i].closedSelectionV2,planned=state.analytics?.plannedDays?.[d],actual=state.analytics?.days?.[d];
     req(meta.closedOn===first.closedOn&&eq(meta,closedDays[d]),'closed_day_index_mismatch');
     req(planned?.selectionId===id&&planned.historyKind==='planned'&&planned.date===d&&Object.keys(planned.people||{}).length===b.people.length&&b.people.every(m=>planned.people?.[m.id]?.filled===meta.planned),'planned_index_mismatch');
     req(meta.eaten>0?actual?.selectionId===id&&actual.historyKind==='confirmed_consumed'&&actual.date===d&&Object.keys(actual.people||{}).length===b.people.length&&b.people.every(m=>actual.people?.[m.id]?.filled===meta.eaten):actual===undefined,'actual_index_mismatch');
     for(const k of Object.keys(totals))totals[k]+=meta[k];
    }
    req(Object.keys(totals).every(k=>h[k]===totals[k]),'closed_history_totals');
   }
   for(const [d,m] of Object.entries(closedDays)){const p=planFor(m?.selectionId);req(has(m?.selectionId)&&own(history,m.selectionId)&&iso(d)&&m.date===d&&d>=p.start&&d<=date(p.start,6),'missing_closed_day_archive');const i=Math.round((Date.parse(d+'T00:00:00Z')-Date.parse(p.start+'T00:00:00Z'))/86400000);req(eq(m,p.days[i].closedSelectionV2),'closed_day_index_mismatch');}
   if(state.lastWeek?.selectionVersion===2){guardClosed(state.lastWeek);req(has(state.lastWeek.selectionId),'missing_last_week_archive');}
   for(const id of q.store.order)req(own(history,id),'missing_compact_history_index');
   for(const [id,p] of Object.entries(archive))if(own(q.store.entries,id)){const h=await hydrate(q.store,id);req(h.ok&&h.raw===str(p),'duplicate_archive_mismatch');}
   if(state.lastWeek?.selectionVersion===2){const id=state.lastWeek.selectionId;if(own(archive,id))req(eq(archive[id],state.lastWeek),'last_week_mismatch');else{const h=await hydrate(q.store,id);req(h.ok&&h.raw===str(state.lastWeek),'last_week_mismatch');}}
   // No persistence write here. Caller must verify native storage generation
   // before accepting this opened immutable handle in its running state.
   return {ok:true,store:q.store,state:{...state,[KEY]:q.store}};
  }catch(e){return err(e);}
 }
 async function hydrate(store,id){
  try{
   req(branded.has(store)&&own(store.entries,id),'unknown_archive_entry');
   const b=store.entries[id].body,p=copy(b.payload),hashSeal=p.selectionSeal.derivedHash;
   for(const day of p.days)for(const slot of day.slots){
    const ref=slot.dish,rec=store.records.recipe[ref.recipe],out=[];
    req(rec,'missing_recipe');validateRefShape('recipe',rec);
    for(const [k,v] of rec){
     if(k==='selectionV2Factors'){out.push([k,copy(ref.factors)]);continue;}
     if(k!=='ing'){out.push([k,copy(v)]);continue;}
     const list=[];
     for(const [ingredient,grams] of v){const base=store.records.ingredient[ingredient];req(base,'missing_ingredient');validateRefShape('ingredient',base);list.push(pairs(base.map(([k,v])=>[k,k==='g'?grams:copy(v)])));}
     out.push([k,list]);
    }
    slot.dish=pairs(out);
   }
   const seal=sealPlan(p);req(await hash('seal',seal)===hashSeal,'seal_integrity');p.selectionSeal=seal;guardClosed(p);
   const raw=str(p);req(raw.length===b.sourceChars&&await hash('plan',p)===b.sourceHash,'source_integrity');
   return {ok:true,plan:p,raw};
  }catch(e){return err(e);}
 }
 async function append(store,plan,expect){
  try{
   expected(store,expect);guardClosed(plan);
   const id=plan.selectionId;req(!own(store.entries,id),'duplicate_archive_id');
   const added={ingredient:Object.create(null),recipe:Object.create(null)},cache={ingredient:new Map,recipe:new Map};
   async function intern(kind,record){
    validateRefShape(kind,record);
    const raw=str(record),cached=cache[kind].get(raw);if(cached)return cached;
    const h=await hash(kind,record);const existing=store.records[kind][h]??added[kind][h];
    if(existing!==undefined)req(eq(existing,record),'record_hash_collision');else added[kind][h]=immutable(record);
    cache[kind].set(raw,h);return h;
   }
   const payload=copy(plan);
   for(let di=0;di<plan.days.length;di++)for(let si=0;si<plan.days[di].slots.length;si++){
    const d=plan.days[di].slots[si].dish,refs=[];
    for(const i of d.ing){req(obj(i)&&Number.isFinite(i.g)&&i.g>0,'invalid_ingredient');const template=Object.entries(i).map(([k,v])=>[k,k==='g'?null:copy(v)]);refs.push([await intern('ingredient',template),i.g]);}
    const recipe=Object.entries(d).map(([k,v])=>[k,k==='ing'?refs:k==='selectionV2Factors'?null:copy(v)]);
    payload.days[di].slots[si].dish={recipe:await intern('recipe',recipe),factors:copy(d.selectionV2Factors)};
   }
   payload.selectionSeal={derivedHash:await hash('seal',plan.selectionSeal)};
   const generation=store.generation+1,source=str(plan),body=immutable({id,generation,previousHead:store.head,sourceChars:source.length,sourceHash:await hash('plan',plan),payload}),e=immutable({body,digest:await hash('entry',body)});
   const next=register({format:FORMAT,generation,head:await step(store.head,generation,id,e.digest),order:[...store.order,id],entries:{...store.entries,[id]:e},records:{ingredient:{...store.records.ingredient,...added.ingredient},recipe:{...store.records.recipe,...added.recipe}}});
   const restored=await hydrate(next,id);req(restored.ok&&restored.raw===source,'selected_roundtrip_failed');
   return {ok:true,store:next,expected:metadata(store),current:metadata(next),added:{ingredient:Object.keys(added.ingredient).length,recipe:Object.keys(added.recipe).length}};
  }catch(e){return err(e);}
 }
 function checkOutside(before,after,dates,label){
  req(obj(before||{})&&obj(after||{}),label);
  const a=Object.fromEntries(Object.entries(before||{}).filter(([k])=>!dates.has(k))),b=Object.fromEntries(Object.entries(after||{}).filter(([k])=>!dates.has(k)));
  req(eq(a,b),label);
 }
 // Existing native close performs all status/analytics logic. Here we only
 // compact its one newly added archive record after exact qualification.
 async function appendClosedState(previous,closed,store,expect){
  try{
   expected(store,expect);
   req(obj(previous)&&obj(closed)&&previous.plan?.selectionVersion===2&&closed.plan===null,'native_close_required');
   guarded(previous.plan);const id=previous.plan.selectionId,p=closed.selectionV2Archive?.[id];guardClosed(p);
   req(eq(closed.lastWeek,p)&&p.start===previous.plan.start&&p.selectionSeal===previous.plan.selectionSeal,'closed_plan_identity');
   req(p.days.every((d,i)=>d.slots.every((sl,j)=>sl.status===previous.plan.days[i].slots[j].status)),'closed_status_drift');
   req(eq(previous.fridge,closed.fridge)&&eq(previous.shop,closed.shop),'physical_state_drift');
   const oldRaw=previous.selectionV2Archive||{},newRaw=closed.selectionV2Archive;
   req(obj(oldRaw)&&obj(newRaw)&&!own(oldRaw,id)&&Object.keys(newRaw).length===Object.keys(oldRaw).length+1&&Object.entries(oldRaw).every(([k,v])=>own(newRaw,k)&&eq(newRaw[k],v)),'prior_archive_drift');
   const oldLegacy=previous.selectionV2LegacyHistory||[],newLegacy=closed.selectionV2LegacyHistory||[];
   const expectedLegacy=previous.lastWeek&&previous.lastWeek.selectionVersion!==2?[...oldLegacy,previous.lastWeek]:oldLegacy;
   req(Array.isArray(oldLegacy)&&Array.isArray(newLegacy)&&eq(newLegacy,expectedLegacy),'legacy_archive_drift');
   const before=previous[KEY];req(before===store&&closed[KEY]===store,'state_archive_cas');
   req(typeof closeNative==='function','trusted_native_close_required');
   const today=p.days[0]?.closedSelectionV2?.closedOn;
   req(iso(today)&&p.days.every(d=>d.closedSelectionV2?.closedOn===today),'inconsistent_close_date');
   const expectedClose=closeNative(previous,today);req(expectedClose?.ok===true&&expectedClose.state?.[KEY]===store,'native_close_recheck_failed');
   const withoutHandle=x=>Object.fromEntries(Object.entries(x).filter(([k])=>k!==KEY));
   req(eq(withoutHandle(expectedClose.state),withoutHandle(closed)),'native_close_result_mismatch');
   const mutable=new Set(['plan','lastWeek','analytics','closedSelectionV2History','selectionV2Archive','selectionV2LegacyHistory','ui',KEY]);
   req(eq(Object.fromEntries(Object.entries(previous).filter(([k])=>!mutable.has(k))),Object.fromEntries(Object.entries(closed).filter(([k])=>!mutable.has(k)))),'unrelated_state_drift');
   req(iso(p.start)&&p.len===7,'invalid_week');
   const dates=new Set(Array.from({length:7},(_,i)=>date(p.start,i)));
   const ledgerKeys=['days','plannedDays','closedSelectionV2Days','closedWeeklyDays'];for(const k of ledgerKeys)checkOutside(previous.analytics?.[k],closed.analytics?.[k],dates,'prior_analytics_drift:'+k);
   req(eq(Object.fromEntries(Object.entries(previous.analytics||{}).filter(([k])=>!ledgerKeys.includes(k))),Object.fromEntries(Object.entries(closed.analytics||{}).filter(([k])=>!ledgerKeys.includes(k)))),'analytics_metadata_drift');
   req(Object.keys(closed.closedSelectionV2History||{}).length===Object.keys(previous.closedSelectionV2History||{}).length+1&&Object.entries(previous.closedSelectionV2History||{}).every(([k,v])=>eq(v,closed.closedSelectionV2History?.[k])),'prior_closed_history_drift');
   const h=closed.closedSelectionV2History?.[id];req(h?.selectionId===id,'closed_history_missing');
   for(let i=0;i<7;i++){
    const day=p.days[i],d=date(p.start,i),meta=day.closedSelectionV2,actual=closed.analytics?.days?.[d],planned=closed.analytics?.plannedDays?.[d];
    const ate=day.slots.filter(sl=>sl.status==='eaten').length;
    req(meta?.selectionId===id&&meta.eaten===ate&&eq(meta,closed.analytics?.closedSelectionV2Days?.[d])&&planned?.selectionId===id&&planned.historyKind==='planned','planned_history_missing');
    req(ate>0?actual?.selectionId===id&&actual.historyKind==='confirmed_consumed'&&Object.values(actual.people||{}).length>0&&Object.values(actual.people).every(x=>x.filled===ate):actual===undefined,'actual_history_mismatch');
   }
   const appended=await append(store,p,expect);req(appended.ok,appended.code);
   // Preserve the full recent plan for existing date ribbon; old raw archive
   // remains exact, new one is removed from raw map only after exact hydration.
   const raw={...newRaw};delete raw[id];
   const state={...closed,selectionV2Archive:raw,[KEY]:appended.store};
   return {ok:true,state,store:appended.store,expected:appended.expected,current:appended.current};
  }catch(e){return err(e);}
 }
 async function resolveHistory(state,store,id){
  try{
   req(branded.has(store)&&state?.[KEY]===store,'unverified_state_archive_handle');
   const raw=state?.selectionV2Archive?.[id],has=own(store.entries,id);
   if(raw){guardClosed(raw);if(has){const q=await hydrate(store,id);req(q.ok&&q.raw===str(raw),'duplicate_archive_mismatch');}return {ok:true,plan:copy(raw),raw:str(raw),origin:'raw'};}
   if(has){const q=await hydrate(store,id);req(q.ok,q.code);return {...q,origin:'compact'};}
   return {ok:false,code:'unknown_archive_entry'};
  }catch(e){return err(e);}
 }
 // Explicit migration proposal; returns compact copy and original raw unchanged.
 // Caller must ship reader first and use durable CAS/verified commit, then check
 // full recovery roundtrip before replacing raw legacy V2 archive.
 async function proposeMigration(rawArchive,store,expect){
  try{
   expected(store,expect);req(obj(rawArchive),'invalid_raw_archive');
   const original=str(rawArchive),mapping=[];let next=store;
   for(const [id,p] of Object.entries(rawArchive)){req(p?.selectionId===id,'archive_key_mismatch');guardClosed(p);
    if(own(next.entries,id)){const h=await hydrate(next,id);req(h.ok&&h.raw===str(p),'existing_archive_mismatch');}
    else {const q=await append(next,p,metadata(next));req(q.ok,q.code);next=q.store;}mapping.push(id);
   }
   req(str(rawArchive)===original,'raw_archive_changed');
   return {ok:true,store:next,expected:metadata(store),current:metadata(next),mapping,originalHash:await hash('raw-archive',rawArchive),rawRetained:true};
  }catch(e){return err(e);}
 }
 return Object.freeze({create,open,openState,append,hydrate,appendClosedState,resolveHistory,proposeMigration,metadata,KEY,FORMAT});
}
