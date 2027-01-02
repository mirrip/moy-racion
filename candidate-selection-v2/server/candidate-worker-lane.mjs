// Candidate-only read route. Dependency injection required: verified existing auth and origin config.
// Never deploy this file as standalone unauthenticated Worker. No key issuance, D1 mutation, logs, or user profile.
export const LANE_PATH='/v2/packs/lane';
export const LANE_SQL=`SELECT r.release_id,r.catalog_version,r.catalog_hash,r.recipe_manifest_hash,r.review_manifest_hash,p.pack_id,p.tier,p.meals,p.allergy,p.style,p.rank,p.week_review_id,p.fingerprint,p.repeat_class,p.slots_json,p.class_review_refs_json FROM v2_active a JOIN v2_release r ON r.release_id=a.release_id AND r.sealed=1 JOIN v2_week_pack p ON p.release_id=r.release_id WHERE a.slot=1 AND p.tier=? AND p.meals=? AND p.allergy=? AND p.style=? ORDER BY p.rank LIMIT 8`;
const ACTIVE_SQL='SELECT r.release_id FROM v2_active a JOIN v2_release r ON r.release_id=a.release_id AND r.sealed=1 WHERE a.slot=1 LIMIT 1';
const MAX_BODY=8192,MAX_RESPONSE=128*1024,MAX_SLOTS_JSON=16000,MAX_CLASSES_JSON=4000;
const TIERS=['economy','basic','premium','vip'],STYLES=['classic','healthy'],ROLES=['breakfast','lunch','dinner','snack'];
const GROUPS=Object.freeze({none:[],milk:['milk'],egg:['eggs'],nuts:['nuts','peanut'],fish:['fish','seafood']});
const SELECTOR=['version','meals','tier','allergen','allergenIds','style'];
const own=(o,k)=>Object.hasOwn(o,k);
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const token=(x,max=256)=>typeof x==='string'&&x.length>0&&x.length<=max;
const hexDigest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const exactHTTPSOrigin=o=>{try{return typeof o==='string'&&new URL(o).protocol==='https:'&&new URL(o).origin===o&&!o.includes('*')}catch{return false}};
function fail(code,status){return {status,body:{ok:false,error:code}}}
function uniqueTopLevelKeys(source){
 const seen=new Set();let depth=0;
 for(let i=0;i<source.length;i++){
  const c=source[i];if(c==='{'||c==='['){depth++;continue}if(c==='}'||c===']'){depth--;continue}
  if(c!=='"')continue;const start=i;for(i++;i<source.length;i++){if(source[i]==='\\'){i++;continue}if(source[i]==='"')break}
  let next=i+1;while(next<source.length&&/\s/.test(source[next]))next++;
  if(depth===1&&source[next]===':'){const key=JSON.parse(source.slice(start,i+1));if(seen.has(key))return false;seen.add(key)}
 }
 return true;
}
async function boundedJSON(request){
 const len=request.headers.get('content-length');if(len!==null&&(!/^\d+$/.test(len)||Number(len)>MAX_BODY))throw new Error('body_size');
 const type=(request.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
 if(type!=='application/json'&&type!=='text/plain')throw new Error('body_type');
 if(!request.body)throw new Error('bad_request');
 const reader=request.body.getReader(),chunks=[];let total=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX_BODY){await reader.cancel();throw new Error('body_size');}chunks.push(value);}}
 finally{try{reader.releaseLock()}catch{}}
 const combined=new Uint8Array(total);let at=0;for(const c of chunks){combined.set(c,at);at+=c.length;}
 try{const source=new TextDecoder('utf-8',{fatal:true}).decode(combined);const parsed=JSON.parse(source);if(!uniqueTopLevelKeys(source))throw new Error('duplicate key');return parsed;}catch{throw new Error('bad_request');}
}
function separate(body){
 if(!plain(body))return null;
 const auth=own(body,'miniapp_session')?['miniapp_session']:['key','device'];
 const expected=[...SELECTOR,...auth];if(Object.keys(body).length!==expected.length||!expected.every(k=>own(body,k)))return null;
 if(!auth.every(k=>token(body[k],MAX_BODY)))return null;
 if(body.version!==2||![3,4].includes(body.meals)||!TIERS.includes(body.tier)||!STYLES.includes(body.style)||typeof body.allergen!=='string'||!own(GROUPS,body.allergen))return null;
 const list=GROUPS[body.allergen];if(!Array.isArray(body.allergenIds)||body.allergenIds.length!==list.length||body.allergenIds.some((x,i)=>x!==list[i]))return null;
 return {selector:Object.fromEntries(SELECTOR.map(k=>[k,body[k]])),credentials:Object.fromEntries(auth.map(k=>[k,body[k]]))};
}
function headerSet(origin){
 const h=new Headers({'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Origin','X-Content-Type-Options':'nosniff'});
 if(origin!==null)h.set('Access-Control-Allow-Origin',origin);
 return h;
}
function jsonResponse(result,origin){
 const payload=JSON.stringify(result.body);
 if(new TextEncoder().encode(payload).length>MAX_RESPONSE)return new Response(JSON.stringify({ok:false,error:'catalog_invalid'}),{status:503,headers:headerSet(origin)});
 return new Response(payload,{status:result.status,headers:headerSet(origin)});
}
function decodeRows(rows,selector){
 if(!Array.isArray(rows)||rows.length>8||rows.length===0)throw new Error('catalog_invalid');
 const refKeys=['release_id','catalog_version','catalog_hash','recipe_manifest_hash','review_manifest_hash'],first=rows[0];
 if(!plain(first)||!refKeys.slice(0,2).every(k=>token(first[k],512))||!refKeys.slice(2).every(k=>hexDigest(first[k])))throw new Error('catalog_invalid');
 const packs=[],ids=new Set(),ranks=new Set(),fps=new Set(),classes=new Set(),roles=ROLES.slice(0,selector.meals);
 for(const r of rows){
  if(!plain(r)||!refKeys.every(k=>r[k]===first[k])||r.tier!==selector.tier||r.meals!==selector.meals||r.allergy!==selector.allergen||r.style!==selector.style||!Number.isInteger(r.rank)||r.rank<0||r.rank>7||ranks.has(r.rank)||!token(r.pack_id)||ids.has(r.pack_id)||!token(r.week_review_id)||!token(r.fingerprint,8192)||fps.has(r.fingerprint)||!token(r.repeat_class,8192)||classes.has(r.repeat_class))throw new Error('catalog_invalid');
  if(!token(r.slots_json,MAX_SLOTS_JSON)||!token(r.class_review_refs_json,MAX_CLASSES_JSON))throw new Error('catalog_invalid');
  let slots,refs;try{slots=JSON.parse(r.slots_json);refs=JSON.parse(r.class_review_refs_json);}catch{throw new Error('catalog_invalid');}
  if(!Array.isArray(slots)||slots.length!==7*selector.meals||!Array.isArray(refs)||!refs.length||refs.length>16||refs.some(x=>!token(x))||new Set(refs).size!==refs.length)throw new Error('catalog_invalid');
  const days=Array.from({length:7},(_,i)=>({day:i+1,meals:[]})),seen=new Set();
  for(const s of slots){if(!plain(s)||Object.keys(s).length!==3||!['day','role','recipeId'].every(k=>own(s,k))||!Number.isInteger(s.day)||s.day<1||s.day>7||!roles.includes(s.role)||!token(s.recipeId)||seen.has(s.day+':'+s.role))throw new Error('catalog_invalid');
  seen.add(s.day+':'+s.role);days[s.day-1].meals.push({role:s.role,recipeId:s.recipeId});}
  if(days.some(d=>d.meals.length!==roles.length))throw new Error('catalog_invalid');
  for(const d of days)d.meals.sort((a,b)=>roles.indexOf(a.role)-roles.indexOf(b.role));
  ids.add(r.pack_id);ranks.add(r.rank);fps.add(r.fingerprint);classes.add(r.repeat_class);
  packs.push({packId:r.pack_id,weekReviewId:r.week_review_id,tier:r.tier,mealsPerDay:r.meals,allergy:r.allergy,style:r.style,rank:r.rank,fingerprint:r.fingerprint,repeatClass:r.repeat_class,days,classReviewRefs:refs});
 }
 packs.sort((a,b)=>a.rank-b.rank);
 return {ok:true,version:2,releaseId:first.release_id,catalogVersion:first.catalog_version,catalogHash:first.catalog_hash,recipeManifestHash:first.recipe_manifest_hash,reviewManifestHash:first.review_manifest_hash,packs};
}
export function createLaneHandler({db,authorizeSelection,allowedOrigins,allowOriginless,reportUsage}={}){
 if(!db||typeof db.prepare!=='function'||typeof authorizeSelection!=='function'||!Array.isArray(allowedOrigins)||allowedOrigins.some(o=>!exactHTTPSOrigin(o))||new Set(allowedOrigins).size!==allowedOrigins.length||typeof allowOriginless!=='function')throw new TypeError('verified dependencies required');
 const origins=new Set(allowedOrigins);
 const usage=async meta=>{if(typeof reportUsage==='function'){try{await reportUsage({rowsRead:Number.isInteger(meta?.rows_read)&&meta.rows_read>=0?meta.rows_read:null,rowsWritten:Number.isInteger(meta?.rows_written)&&meta.rows_written>=0?meta.rows_written:null});}catch{}}};
 async function query(sql,args=[]){const stmt=db.prepare(sql);const out=await (args.length?stmt.bind(...args):stmt).all();if(out?.success!==true||!Array.isArray(out.results)||Number.isInteger(out.meta?.rows_written)&&out.meta.rows_written>0)throw new Error('catalog_unavailable');await usage(out.meta);return out.results;}
 return async function lane(request){
  const origin=request.headers.get('origin');const allowed=origin!==null?origins.has(origin):await Promise.resolve().then(()=>allowOriginless(request)).catch(()=>false)===true;
  // No reflected CORS on rejected origins, including literal "null".
  if(!allowed)return jsonResponse(fail('origin_forbidden',403),null);
  if(new URL(request.url).pathname!==LANE_PATH||new URL(request.url).search!=='')return jsonResponse(fail('not_found',404),origin);
  if(request.method==='OPTIONS'){
   if(origin===null||request.headers.get('access-control-request-method')!=='POST'||(request.headers.get('access-control-request-headers')||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean).some(h=>h!=='content-type'))return jsonResponse(fail('preflight_forbidden',403),origin);
   const h=headerSet(origin);h.set('Access-Control-Allow-Methods','POST, OPTIONS');h.set('Access-Control-Allow-Headers','Content-Type');h.set('Access-Control-Max-Age','600');return new Response(null,{status:204,headers:h});
  }
  if(request.method!=='POST')return jsonResponse(fail('method_not_allowed',405),origin);
  let body;try{body=await boundedJSON(request)}catch(e){return jsonResponse(fail(e?.message==='body_size'?'request_too_large':e?.message==='body_type'?'unsupported_content_type':'bad_request',e?.message==='body_size'?413:e?.message==='body_type'?415:400),origin);}
  const parsed=separate(body);if(!parsed)return jsonResponse(fail('bad_request',400),origin);
  // Existing auth adapter must verify the access credential/session, device binding, subscription and route capability.
  // Never authorize from caller-supplied profile or a key string alone. No credentials in SQL, metrics, errors or responses.
  let auth;try{auth=await authorizeSelection({request,credentials:parsed.credentials});}catch{return jsonResponse(fail('auth_unavailable',503),origin);}
  if(auth?.ok!==true)return jsonResponse(fail('unauthorized',401),origin);
  if(auth.weeklyEnabled!==true)return jsonResponse(fail('selection_unavailable',403),origin);
  try{
   const t=parsed.selector,rows=await query(LANE_SQL,[t.tier,t.meals,t.allergen,t.style]);
   if(!rows.length){const active=await query(ACTIVE_SQL);return jsonResponse(active.length===1?fail('lane_unavailable',422):fail('catalog_unavailable',503),origin);}
   return jsonResponse({status:200,body:decodeRows(rows,t)},origin);
  }catch{return jsonResponse(fail('catalog_unavailable',503),origin);}
 };
}
