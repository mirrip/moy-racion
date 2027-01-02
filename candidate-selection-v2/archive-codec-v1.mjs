// Candidate-only lossless V2 archive codec. Not installed in the app/store.
// Uses native store's SHA-256 over UTF-16LE and retains full legacy state.
const FORMAT='racion-v2-archive-dictionary-1',KEY='selectionV2ArchiveCodec1';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const copy=x=>JSON.parse(JSON.stringify(x));
const stringify=x=>JSON.stringify(x);
const req=(x,msg)=>{if(!x)throw Error(msg)};
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export async function archiveSHA256(raw){
 req(typeof raw==='string'&&globalThis.crypto?.subtle,'crypto_unavailable');
 const bytes=new Uint8Array(raw.length*2);
 for(let i=0;i<raw.length;i++){const c=raw.charCodeAt(i);bytes[i*2]=c&255;bytes[i*2+1]=c>>>8}
 return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
}
function context({validatePlan,sealPlan,digest=archiveSHA256}={}){
 req(typeof validatePlan==='function'&&typeof sealPlan==='function'&&typeof digest==='function','native_validation_required');
 return {validatePlan,sealPlan,digest};
}
function ordered(entries){
 req(Array.isArray(entries)&&entries.every(x=>Array.isArray(x)&&x.length===2&&typeof x[0]==='string')&&new Set(entries.map(x=>x[0])).size===entries.length,'invalid_record_entries');
 return Object.fromEntries(entries);
}
function requirePlan(p,id,ctx){
 req(obj(p)&&p.selectionVersion===2&&p.selectionId===id&&ctx.validatePlan(p)==='safe'&&typeof p.selectionSeal==='string'&&p.selectionSeal===ctx.sealPlan(p),'unverified_archived_plan');
}
export async function encodeV2ArchiveState(state,options){
 try{
  const c=context(options);
  req(obj(state)&&!Object.hasOwn(state,KEY),'already_encoded_or_invalid_state');
  const raw=stringify(state),out=copy(state),archive=state.selectionV2Archive;
  if(archive===undefined||obj(archive)&&Object.keys(archive).length===0)return {ok:true,changed:false,state:out,raw};
  req(obj(archive),'invalid_archive');
  const records={ingredient:Object.create(null),recipe:Object.create(null)},cache={ingredient:new Map,recipe:new Map};
  async function intern(kind,record){
   const raw=stringify(record),prior=cache[kind].get(raw);if(prior)return prior;
   const hash=await c.digest(kind+'\\0'+raw);req(hex(hash),'invalid_digest');
   req(!Object.hasOwn(records[kind],hash)||stringify(records[kind][hash])===raw,'record_hash_collision');
   records[kind][hash]=record;cache[kind].set(raw,hash);return hash;
  }
  async function writeDish(dish){
   req(obj(dish)&&Array.isArray(dish.ing)&&obj(dish.selectionV2Factors),'invalid_dish');
   const ingredients=[];
   for(const i of dish.ing){
    req(obj(i)&&Object.hasOwn(i,'g')&&Number.isFinite(i.g)&&i.g>0,'invalid_ingredient');
    const template=Object.entries(i).map(([k,v])=>[k,k==='g'?null:copy(v)]);
    ingredients.push([await intern('ingredient',template),i.g]);
   }
   const recipe=Object.entries(dish).map(([k,v])=>[k,k==='ing'?ingredients:k==='selectionV2Factors'?null:copy(v)]);
   return {recipe:await intern('recipe',recipe),factors:copy(dish.selectionV2Factors)};
  }
  for(const [id,p] of Object.entries(archive)){
   requirePlan(p,id,c);
   const compact=copy(p);
   for(let di=0;di<p.days.length;di++)for(let si=0;si<p.days[di].slots.length;si++)compact.days[di].slots[si].dish=await writeDish(p.days[di].slots[si].dish);
   compact.selectionSeal={derivedHash:await c.digest('seal\\0'+p.selectionSeal)};
   req(hex(compact.selectionSeal.derivedHash),'invalid_seal_digest');
   out.selectionV2Archive[id]=compact;
  }
  const last=state.lastWeek;
  if(last?.selectionVersion===2&&Object.hasOwn(archive,last.selectionId)&&stringify(last)===stringify(archive[last.selectionId]))out.lastWeek={archiveRef:last.selectionId};
  const sourceHash=await c.digest('state\\0'+raw);req(hex(sourceHash),'invalid_source_digest');
  out[KEY]={format:FORMAT,sourceHash,sourceChars:raw.length,records};
  // Prove exact restoration before offering any compact state for persistence.
  const restored=await decodeV2ArchiveState(out,options);
  req(restored.ok&&restored.raw===raw,'lossless_roundtrip_failed');
  const packed=stringify(out);
  if(packed.length>=raw.length)return {ok:true,changed:false,state:copy(state),raw};
  return {ok:true,changed:true,state:out,raw:packed,sourceChars:raw.length,packedChars:packed.length,recordCounts:{ingredient:Object.keys(records.ingredient).length,recipe:Object.keys(records.recipe).length}};
 }catch(e){return {ok:false,code:String(e?.message||'encode_failed').slice(0,160)};}
}
export async function decodeV2ArchiveState(encoded,options){
 try{
  const c=context(options);req(obj(encoded),'invalid_encoded_state');
  if(!Object.hasOwn(encoded,KEY))return {ok:true,changed:false,state:copy(encoded),raw:stringify(encoded)};
  const meta=encoded[KEY],archive=encoded.selectionV2Archive;
  req(obj(meta)&&meta.format===FORMAT&&hex(meta.sourceHash)&&Number.isSafeInteger(meta.sourceChars)&&meta.sourceChars>=0&&obj(meta.records)&&obj(meta.records.ingredient)&&obj(meta.records.recipe)&&obj(archive),'invalid_codec_metadata');
  const records=meta.records,verified={ingredient:new Set,recipe:new Set},used={ingredient:new Set,recipe:new Set};
  async function lookup(kind,id){
   req(hex(id)&&Object.hasOwn(records[kind],id),'missing_or_invalid_record');
   const rec=records[kind][id];if(!verified[kind].has(id)){req(await c.digest(kind+'\\0'+stringify(rec))===id,'record_integrity');verified[kind].add(id);}
   used[kind].add(id);return rec;
  }
  async function readDish(d){
   req(obj(d)&&Object.keys(d).length===2&&obj(d.factors),'invalid_dish_ref');
   const recipe=await lookup('recipe',d.recipe);ordered(recipe);req(recipe.some(([k,v])=>k==='selectionV2Factors'&&v===null)&&recipe.some(([k,v])=>k==='ing'&&Array.isArray(v)),'invalid_recipe_record');
   const entries=[];
   for(const [k,v] of recipe){
    if(k==='selectionV2Factors'){entries.push([k,copy(d.factors)]);continue;}
    if(k!=='ing'){entries.push([k,copy(v)]);continue;}
    const ingredients=[];
    for(const pair of v){
     req(Array.isArray(pair)&&pair.length===2&&Number.isFinite(pair[1])&&pair[1]>0,'invalid_ingredient_ref');
     const rec=await lookup('ingredient',pair[0]);ordered(rec);req(rec.some(([k,v])=>k==='g'&&v===null),'invalid_ingredient_record');
     ingredients.push(ordered(rec.map(([k,v])=>[k,k==='g'?pair[1]:copy(v)])));
    }
    entries.push([k,ingredients]);
   }
   return ordered(entries);
  }
  const out=copy(encoded);
  for(const [id,p] of Object.entries(archive)){
   const plan=out.selectionV2Archive[id];req(obj(plan)&&plan.selectionId===id&&Array.isArray(plan.days)&&obj(plan.selectionSeal)&&hex(plan.selectionSeal.derivedHash),'invalid_archive_ref');
   const hash=plan.selectionSeal.derivedHash;
   for(const day of plan.days){req(Array.isArray(day.slots),'invalid_slots');for(const slot of day.slots){req(obj(slot),'invalid_slot');slot.dish=await readDish(slot.dish);}}
   const seal=c.sealPlan(plan);req(await c.digest('seal\\0'+seal)===hash,'seal_integrity');
   plan.selectionSeal=seal;requirePlan(plan,id,c);
  }
  for(const kind of ['ingredient','recipe'])req(used[kind].size===Object.keys(records[kind]).length,'unused_dictionary_record');
  if(obj(out.lastWeek)&&Object.keys(out.lastWeek).length===1&&typeof out.lastWeek.archiveRef==='string'){
   req(Object.hasOwn(out.selectionV2Archive,out.lastWeek.archiveRef),'missing_last_week');out.lastWeek=copy(out.selectionV2Archive[out.lastWeek.archiveRef]);
  }
  delete out[KEY];const raw=stringify(out);
  req(raw.length===meta.sourceChars&&await c.digest('state\\0'+raw)===meta.sourceHash,'state_integrity');
  return {ok:true,changed:true,state:out,raw};
 }catch(e){return {ok:false,code:String(e?.message||'decode_failed').slice(0,160)};}
}
