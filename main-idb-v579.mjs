// Real-world local durable storage, one ration state per browser origin and key.
// Does not use any simulated time, remote checkpoint, auth API or user data transfer.
const CHARS=524288,MAX_CHARS=200000000,FORMAT='moy-racion-main-idb-v1';
const HEAD='head',MARKER='verified-migration',ERASE='explicit-erase';
const ERASE_PENDING=()=>fault('storage_erase_pending','Ранее подтверждённое удаление данных не завершилось. Завершите его отдельно; история не будет перезаписана.');
const own=(o,k)=>Object.hasOwn(o,k);
export class StorageFault extends Error{
 constructor(code,message,cause){super(message,{cause});this.name='StorageFault';this.code=code;}
}
const fault=(code,message,cause)=>new StorageFault(code,message,cause);
const conflict=()=>fault('storage_conflict','Данные изменились в другой вкладке. Ничего не перезаписано. Перезагрузите страницу.');
const uncertain=e=>fault('storage_commit_uncertain','Не удалось подтвердить запись. Не повторяйте действие до перезагрузки. Сохранённые данные не удалены.',e);
function validateRaw(raw,preflightState=null){if(raw===null)return null;if(typeof raw!=='string'||raw.length>MAX_CHARS)throw fault('storage_state_limit','Размер локальной истории превышает поддерживаемый предел. Данные не удалены.');let x;try{x=JSON.parse(raw);if(!x||typeof x!=='object'||Array.isArray(x))throw Error('state_not_object');}catch(e){throw fault('storage_invalid_json','Сохранённая история повреждена. Исходная копия не изменена.',e);}if(preflightState!==null&&preflightState(x)!==true)throw fault('storage_raw_v8_reader_required','Для этой истории требуется совместимая версия приложения. Данные не изменены.');return raw;}
const LITTLE_ENDIAN=new Uint8Array(new Uint16Array([0x00ff]).buffer)[0]===0xff;
function utf16(s){const out=new Uint8Array(s.length*2);if(LITTLE_ENDIAN){const units=new Uint16Array(out.buffer);for(let i=0;i<s.length;i++)units[i]=s.charCodeAt(i);}else{const view=new DataView(out.buffer);for(let i=0;i<s.length;i++)view.setUint16(2*i,s.charCodeAt(i),true);}return out;}
function from16(bytes,chars){if(!(bytes instanceof Uint8Array)||bytes.length!==chars*2)throw fault('storage_chunk_length','Повреждён фрагмент истории.');const parts=[];if(LITTLE_ENDIAN&&bytes.byteOffset%2===0){const view=new Uint16Array(bytes.buffer,bytes.byteOffset,chars);for(let i=0;i<chars;i+=8192)parts.push(String.fromCharCode(...view.subarray(i,Math.min(chars,i+8192))));}else{const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);for(let i=0;i<chars;i+=8192)parts.push(String.fromCharCode(...Array.from({length:Math.min(8192,chars-i)},(_,k)=>view.getUint16(2*(i+k),true))));}return parts.join('');}
const newId=()=>{if(typeof globalThis.crypto?.randomUUID==='function')return crypto.randomUUID();if(!globalThis.crypto?.getRandomValues)throw fault('storage_crypto','Надёжное локальное хранилище недоступно.');return [...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('');};
async function hash(raw){if(raw===null)return null;if(!globalThis.crypto?.subtle)throw fault('storage_crypto','Проверка целостности локальной истории недоступна.');return [...new Uint8Array(await crypto.subtle.digest('SHA-256',utf16(raw)))].map(x=>x.toString(16).padStart(2,'0')).join('');}
const chunkKey=(id,i)=>'state:'+id+':'+i;
function validRef(x){return !!x&&x.format===FORMAT&&Number.isSafeInteger(x.rev)&&x.rev>0&&typeof x.id==='string'&&/^[a-f0-9-]{32,36}$/.test(x.id)&&typeof x.present==='boolean'&&Number.isSafeInteger(x.chars)&&x.chars>=0&&x.chars<=MAX_CHARS&&Number.isSafeInteger(x.count)&&x.count===Math.ceil(x.chars/CHARS)&&[null,'raw','gzip-utf16'].includes(x.encoding)&&(x.present?(x.chars>0&&x.encoding!==null&&typeof x.hash==='string'&&/^[a-f0-9]{64}$/.test(x.hash)):(x.chars===0&&x.hash===null&&x.encoding===null));}
const ref=h=>h?(({previous,...x})=>x)(h):null;
function validateHead(x){if(x===null)return null;if(!validRef(x)||!own(x,'previous')||(x.previous!==null&&(!validRef(x.previous)||x.previous.rev!==x.rev-1||x.previous.id===x.id)))throw fault('storage_head_invalid','Повреждена запись истории. Автоматическое восстановление остановлено.');return x;}
function sameRef(a,b){if(a===null||b===null)return a===b;return ['format','rev','id','present','chars','count','encoding','hash'].every(k=>a[k]===b[k]);}
function sameHead(a,b){return sameRef(a,b)&&(!a||sameRef(a.previous,b.previous));}
function validateMarker(x){return x!==null&&x?.format===FORMAT&&x.verified===true&&typeof x.legacyPresent==='boolean'&&(x.legacyPresent?typeof x.legacyHash==='string'&&/^[a-f0-9]{64}$/.test(x.legacyHash):x.legacyHash===null);}
function validErase(x,h,m){return !!x&&x.format===FORMAT&&x.confirmed===true&&typeof x.token==='string'&&/^[a-f0-9-]{32,36}$/.test(x.token)&&Number.isSafeInteger(x.headRev)&&x.headRev===h?.rev&&x.headId===h?.id&&validateMarker(m)&&x.legacyPresent===m.legacyPresent&&x.legacyHash===m.legacyHash;}
function sameErase(a,b){return !!a&&!!b&&['format','confirmed','token','headRev','headId','legacyPresent','legacyHash'].every(k=>a[k]===b[k]);}
function sameMarker(a,b){return a===null||b===null?a===b:validateMarker(a)&&validateMarker(b)&&a.legacyHash===b.legacyHash&&a.legacyPresent===b.legacyPresent;}
async function gzip(raw){const bytes=utf16(raw),stream=new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));return new Uint8Array(await new Response(stream).arrayBuffer());}
async function gunzip(payload,chars){if(!(payload instanceof Uint8Array)||payload.length===0||payload.length>CHARS*3)throw fault('storage_chunk_invalid','Повреждён фрагмент истории.');const reader=new Blob([payload]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();let total=0;const bytes=new Uint8Array(chars*2);try{for(;;){const x=await reader.read();if(x.done)break;if(total+x.value.length>bytes.length)throw fault('storage_chunk_length','Повреждён фрагмент истории.');bytes.set(x.value,total);total+=x.value.length;}}catch(e){try{await reader.cancel()}catch{}throw e;}if(total!==bytes.length)throw fault('storage_chunk_length','Повреждён фрагмент истории.');return from16(bytes,chars);}
async function prepare(raw,old){validateRaw(raw);const useGzip=raw!==null&&raw.length>8*1024*1024&&typeof CompressionStream==='function'&&typeof DecompressionStream==='function';const id=newId(),count=Math.ceil((raw?.length||0)/CHARS),head={format:FORMAT,rev:(old?.rev||0)+1,id,present:raw!==null,chars:raw?.length||0,count,encoding:raw===null?null:useGzip?'gzip-utf16':'raw',hash:await hash(raw),savedAt:Date.now(),previous:ref(old)},chunks=[];for(let i=0;i<count;i+=4){const batch=Array.from({length:Math.min(4,count-i)},(_,j)=>raw.slice((i+j)*CHARS,(i+j+1)*CHARS));chunks.push(...(useGzip?await Promise.all(batch.map(gzip)):batch));}return {head,chunks};}
async function decode(head,chunks,preflightState=null){if(head===null){if(chunks.length)throw fault('storage_chunk_invalid','Повреждена запись истории.');return null;}if(!validRef(head)||chunks.length!==head.count)throw fault('storage_chunk_invalid','Повреждена запись истории.');if(!head.present)return null;let parts=[];for(let i=0;i<head.count;i+=4){const batch=await Promise.all(Array.from({length:Math.min(4,head.count-i)},async(_,j)=>{const k=i+j,n=Math.min(CHARS,head.chars-k*CHARS),data=chunks[k];const p=head.encoding==='gzip-utf16'?await gunzip(data,n):data;if(typeof p!=='string'||p.length!==n)throw fault('storage_chunk_length','Повреждён фрагмент истории.');return p;}));parts.push(...batch);}const raw=parts.join('');if(raw.length!==head.chars||await hash(raw)!==head.hash)throw fault('storage_hash_mismatch','Нарушена целостность истории. Ничего не перезаписано.');return validateRaw(raw,preflightState);}

export async function openMainIDBBackend({indexedDB=globalThis.indexedDB,dbName='moy-racion-local-v1'}={}){
 if(!indexedDB)throw fault('indexeddb_unavailable','IndexedDB недоступна. Исходная копия не изменена.');
 const db=await new Promise((ok,no)=>{const r=indexedDB.open(dbName,1);let settled=false;r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('kv'))r.result.createObjectStore('kv');};r.onsuccess=()=>{if(settled){r.result.close();return;}settled=true;ok(r.result);};r.onerror=()=>{settled=true;no(r.error||fault('indexeddb_open','Не удалось открыть хранилище.'));};r.onblocked=()=>{settled=true;no(fault('indexeddb_blocked','Закройте другую вкладку приложения.'));};});
 db.onversionchange=()=>db.close();
 const txWrite=()=>{try{return db.transaction('kv','readwrite',{durability:'strict'});}catch{return db.transaction('kv','readwrite');}};
 function read({previous=false,auditChunks=false}={}){return new Promise((ok,no)=>{let tx;try{tx=db.transaction('kv','readonly');}catch(e){no(e);return;}const st=tx.objectStore('kv'),a=st.get(HEAD),b=st.get(MARKER),c=st.get(ERASE);let out={head:null,marker:null,erase:null,chunks:[],selected:null,chunkCount:null},error=null;if(auditChunks){const keys=st.getAllKeys();keys.onsuccess=()=>{out.chunkCount=keys.result.filter(k=>typeof k==='string'&&k.startsWith('state:')).length;};}a.onsuccess=()=>{try{out.head=validateHead(a.result??null);out.selected=previous?out.head?.previous??null:out.head;for(let i=0;i<(out.selected?.count||0);i++){const r=st.get(chunkKey(out.selected.id,i));r.onsuccess=()=>{out.chunks[i]=r.result;};}}catch(e){error=e;tx.abort();}};b.onsuccess=()=>{out.marker=b.result??null;};c.onsuccess=()=>{out.erase=c.result??null;};tx.oncomplete=()=>ok(out);tx.onerror=tx.onabort=()=>no(error||tx.error||fault('indexeddb_read','Не удалось прочитать историю.'));});}
 function mutate({expectedHead,expectedMarker,next=null,seal=null,eraseStart=null,eraseFinish=null}){return new Promise((ok,no)=>{let tx;try{tx=txWrite();}catch(e){no(e);return;}const st=tx.objectStore('kv'),a=st.get(HEAD),b=st.get(MARKER),c=st.get(ERASE);let seenA=false,seenB=false,seenC=false,error=null;
  const apply=()=>{if(!seenA||!seenB||!seenC)return;try{const h=validateHead(a.result??null),m=b.result??null,e=c.result??null;if(!sameHead(h,expectedHead)||!sameMarker(m,expectedMarker))throw conflict();
   if(eraseStart){if(e!==null||next||seal||eraseFinish||!validErase(eraseStart,h,m))throw Error('storage_erase_start_invalid');st.put(eraseStart,ERASE);return;}
   if(eraseFinish){if(next||seal||!validErase(e,h,m)||!sameErase(e,eraseFinish.intent)||!validRef(eraseFinish.emptyHead)||eraseFinish.emptyHead.present||eraseFinish.emptyHead.previous!==null||eraseFinish.emptyHead.rev!==h.rev+1||!validateMarker(eraseFinish.emptyMarker)||eraseFinish.emptyMarker.legacyPresent)throw Error('storage_erase_finish_invalid');
    const keys=st.getAllKeys();keys.onsuccess=()=>{try{for(const k of keys.result)if(typeof k==='string'&&k.startsWith('state:'))st.delete(k);st.put(eraseFinish.emptyHead,HEAD);st.put(eraseFinish.emptyMarker,MARKER);st.delete(ERASE);}catch(x){error=x;tx.abort();}};return;}
   if(e!==null)throw ERASE_PENDING();
   if(next){if(!validRef(next.head)||next.chunks.length!==next.head.count||!sameRef(next.head.previous,ref(h))||next.head.rev!==(h?.rev||0)+1)throw Error('storage_next_invalid');for(let i=0;i<next.chunks.length;i++)st.put(next.chunks[i],chunkKey(next.head.id,i));st.put(next.head,HEAD);
    // Keep preceding verified state as previous. Only remove the generation
    // older than it; no legacy localStorage key is ever removed or rewritten.
    if(h?.previous)for(let i=0;i<h.previous.count;i++)st.delete(chunkKey(h.previous.id,i));
   }
   if(seal){if(!validateMarker(seal)||m!==null||next!==null||h===null||h.rev!==1)throw Error('storage_marker_seal_invalid');st.put(seal,MARKER);}
  }catch(e){error=e;tx.abort();}};
  a.onsuccess=()=>{seenA=true;apply();};b.onsuccess=()=>{seenB=true;apply();};c.onsuccess=()=>{seenC=true;apply();};tx.oncomplete=()=>ok();tx.onerror=tx.onabort=()=>no(error||tx.error||fault('indexeddb_write','Не удалось сохранить историю.'));
 });}
 return {read,mutate,close:()=>db.close()};
}

// Cross-tab exclusive owner when Web Locks are available. When absent, CAS
// inside the IndexedDB transaction still prevents an older tab overwriting newer.
export async function acquireMainStorageLock({locks=globalThis.navigator?.locks,name='moy-racion:main-history',events=globalThis.window}={}){
 if(!locks)return {exclusive:false,release:()=>{}};
 let release=()=>{},released=false;
 await new Promise((ok,no)=>{locks.request(name,{ifAvailable:true,mode:'exclusive'},async lock=>{if(!lock){no(fault('storage_tab_busy','История открыта в другой вкладке. Закройте её и обновите страницу.'));return;}let resolve;const held=new Promise(r=>resolve=r);release=()=>{if(!released){released=true;resolve();}};events?.addEventListener?.('pagehide',release,{once:true});ok();await held;}).catch(no);});
 return {exclusive:true,release};
}

export async function createMainDurableStore({backend,legacy,stateKey='moy-racion-v1',onError=()=>{},preflightState=null}){
 if(!backend?.read||!backend?.mutate||!legacy?.getItem||preflightState!==null&&typeof preflightState!=='function')throw fault('storage_config','Не удалось настроить локальное хранилище.');
 const legacyRaw=validateRaw(legacy.getItem(stateKey),preflightState);const legacyMarker={format:FORMAT,verified:true,legacyPresent:legacyRaw!==null,legacyHash:await hash(legacyRaw)};
 function guardLegacy(){if(legacy.getItem(stateKey)!==legacyRaw)throw conflict();}
 let current=await backend.read();if(current.erase!==null&&current.erase!==undefined)throw ERASE_PENDING();let raw=await decode(current.head,current.chunks,preflightState);
 if(current.marker===null){
  if(current.head===null){guardLegacy();const prepared=await prepare(legacyRaw,null);guardLegacy();await backend.mutate({expectedHead:null,expectedMarker:null,next:prepared});current=await backend.read();raw=await decode(current.head,current.chunks,preflightState);if(!sameHead(current.head,prepared.head)||raw!==legacyRaw||current.marker!==null)throw uncertain();}
  else if(current.head.rev!==1||current.head.previous!==null||raw!==legacyRaw)throw conflict();
  guardLegacy();
  await backend.mutate({expectedHead:current.head,expectedMarker:null,seal:legacyMarker});
  const readback=await backend.read(),copied=await decode(readback.head,readback.chunks,preflightState);if(!sameHead(readback.head,current.head)||!sameMarker(readback.marker,legacyMarker)||copied!==legacyRaw)throw uncertain();
  current=readback;raw=copied;
 }else if(!validateMarker(current.marker)||!sameMarker(current.marker,legacyMarker)||current.head===null)throw conflict();
 guardLegacy();
 let head=current.head,marker=current.marker,durable=raw,memory=raw,dirty=null,seq=0,tail=Promise.resolve(),inflight=0,critical=false,fatal=null,lastError=null,scheduled=false,closed=false;
 function ensure(){if(closed)throw fault('storage_closed','Хранилище закрыто. Обновите страницу.');if(fatal)throw fatal;}
 function report(e){lastError=e;try{onError(e);}catch{}}
 function fail(e){if(e?.code==='storage_conflict'||e?.code==='storage_commit_uncertain'||e?.code==='storage_head_invalid'||e?.code==='storage_hash_mismatch'||e?.code==='storage_erase_pending')fatal=e;report(e);return e;}
 async function commitOne(value){ensure();guardLegacy();if(value===durable)return {ok:true,unchanged:true,rev:head.rev};const prepared=await prepare(value,head);guardLegacy();await backend.mutate({expectedHead:head,expectedMarker:marker,next:prepared});let check,copy;
  try{check=await backend.read();copy=await decode(check.head,check.chunks,preflightState);if((check.erase!==null&&check.erase!==undefined)||!sameHead(check.head,prepared.head)||!sameMarker(check.marker,marker)||copy!==value)throw Error('storage_exact_readback');guardLegacy();}
  catch(e){throw uncertain(e);}
  head=check.head;durable=copy;lastError=null;return {ok:true,rev:head.rev};
 }
 async function drain(){ensure();inflight++;try{while(dirty){const x=dirty;await commitOne(x.value);if(dirty?.seq===x.seq)dirty=null;}lastError=null;return {ok:true,rev:head.rev};}catch(e){throw fail(e);}finally{inflight--;}}
 function flush(){const p=tail.catch(()=>{}).then(drain);tail=p;return p;}
 function requestFlush(){if(scheduled||closed)return;scheduled=true;queueMicrotask(()=>{scheduled=false;if(!critical)flush().catch(()=>{});});}
 const checkKey=k=>{if(k!==stateKey)throw fault('storage_key_scope','Попытка записи за пределами истории приложения.');};
 function setItem(k,v){checkKey(k);ensure();if(critical)throw fault('storage_busy','Подождите подтверждения сохранения.');const raw=validateRaw(String(v),preflightState);if(memory===raw)return;memory=raw;dirty={value:raw,seq:++seq};requestFlush();}
 async function commitVerified(k,value){checkKey(k);ensure();if(critical)throw fault('storage_busy','Подождите подтверждения сохранения.');const candidate=validateRaw(value,preflightState);critical=true;
  const p=tail.catch(()=>{}).then(async()=>{await drain();inflight++;try{const r=await commitOne(candidate);memory=candidate;return r;}catch(e){throw fail(e);}finally{inflight--;}});
  tail=p;try{return await p;}finally{critical=false;if(dirty&&!fatal)requestFlush();}
 }
 async function eraseVerified(k,{confirmed=false}={}){checkKey(k);ensure();if(confirmed!==true)throw fault('storage_erase_confirm','Подтвердите удаление всех данных.');if(critical)throw fault('storage_busy','Подождите подтверждения сохранения.');
  critical=true;let intentWritten=false;
  const p=tail.catch(()=>{}).then(async()=>{ensure();guardLegacy();const intent={format:FORMAT,confirmed:true,token:newId(),headRev:head.rev,headId:head.id,legacyPresent:marker.legacyPresent,legacyHash:marker.legacyHash,savedAt:Date.now()};
   await backend.mutate({expectedHead:head,expectedMarker:marker,eraseStart:intent});intentWritten=true;
   const check=await backend.read();if(!sameErase(check.erase,intent)||!sameHead(check.head,head)||!sameMarker(check.marker,marker))throw uncertain();
   await resumeMainErase({backend,legacy,stateKey,confirmed:true});dirty=null;durable=memory=null;lastError=null;closed=true;backend.close?.();return {ok:true,erased:true};});
  tail=p;try{return await p;}catch(e){if(intentWritten){fatal=ERASE_PENDING();report(fatal);throw fatal;}throw fail(e);}finally{critical=false;}
 }
 return Object.freeze({getItem(k){checkKey(k);return memory;},setItem,flush,requestFlush,commitVerified,eraseVerified,status(){return {durable:!dirty&&!inflight&&!critical&&!lastError&&!fatal,pending:!!dirty||inflight>0||critical,critical,rev:head.rev,error:lastError?.code||lastError?.name||null,fatal:!!fatal,chars:memory?.length||0};},getDurableRaw(){return durable;},getPendingRaw(){return memory;},checkLegacy(){try{ensure();guardLegacy();return true;}catch(e){fail(e);return false;}},close(){closed=true;backend.close?.();}});
}

// Recovery is read-only. An unreadable current generation is never silently
// replaced by an older one. A caller may offer verified snapshots as downloads.
export async function readMainRecovery(backend,previous=false){
 const x=await backend.read({previous});if(previous&&!x.selected)return null;return decode(x.selected??x.head,x.chunks);
}

// Completing an interrupted explicit erase requires a fresh deliberate click.
// No migration/reload automatically deletes the original localStorage copy.
export async function resumeMainErase({backend,legacy,stateKey='moy-racion-v1',confirmed=false}){
 if(confirmed!==true)throw fault('storage_erase_confirm','Подтвердите удаление всех данных.');
 const x=await backend.read();if(!validErase(x.erase,x.head,x.marker))throw ERASE_PENDING();
 const raw=legacy.getItem(stateKey);if(raw!==null&&(x.erase.legacyPresent!==true||await hash(validateRaw(raw))!==x.erase.legacyHash))throw conflict();
 if(raw!==null)legacy.removeItem(stateKey);
 if(legacy.getItem(stateKey)!==null)throw uncertain();
 const emptyHead={...(await prepare(null,null)).head,rev:x.head.rev+1,previous:null},emptyMarker={format:FORMAT,verified:true,legacyPresent:false,legacyHash:null};
 await backend.mutate({expectedHead:x.head,expectedMarker:x.marker,eraseFinish:{intent:x.erase,emptyHead,emptyMarker}});
 const check=await backend.read({auditChunks:true});
 if(check.erase!==null||!sameHead(check.head,emptyHead)||check.head.previous!==null||check.head.present||check.chunkCount!==0||!sameMarker(check.marker,emptyMarker)||legacy.getItem(stateKey)!==null)throw uncertain();
 return {ok:true,erased:true};
}

