/* Binary pack photos are kept by the page in IndexedDB, never by the service worker. */
const RacionPackPhotos=(()=>{
 'use strict';
 const PHOTO=/^https:\/\/moy-racion-photos\.web\.app\/images\/\d{3}\/\d{3}__[a-z0-9_]{2,40}\.avif$/;
 const DB='moy-racion-pack-photos-v1', liveImages=new WeakMap(), blobs=new WeakMap();
 let connection, persistAsked=false;
 const supported=url=>typeof url==='string'&&PHOTO.test(url);
 const same=(a,b)=>a?.id===b.id&&Array.isArray(a.urls)&&a.urls.length===b.urls.length&&a.urls.every((u,i)=>u===b.urls[i]);
 function database(){
  if(!connection)connection=new Promise((ok,no)=>{
   const q=indexedDB.open(DB,1);
   q.onupgradeneeded=()=>{q.result.createObjectStore('photos');q.result.createObjectStore('state');};
   q.onblocked=()=>no(Error('Хранилище занято другой вкладкой.'));
   q.onerror=()=>no(q.error);
   q.onsuccess=()=>{const d=q.result;d.onversionchange=()=>{d.close();connection=null;};ok(d);};
  }).catch(e=>{connection=null;throw e;});
  return connection;
 }
 async function transaction(mode,start){
  const db=await database();
  return new Promise((ok,no)=>{
   const tx=db.transaction(['photos','state'],mode);
   let result;tx.oncomplete=()=>ok(result);tx.onabort=()=>no(tx.error||Error('Не удалось сохранить фото.'));
   start(tx.objectStore('photos'),tx.objectStore('state'),v=>{result=v;});
  });
 }
 function reads(list,done){
  let n=list.length;for(const q of list)q.onsuccess=()=>{if(--n===0)done(...list.map(x=>x.result));};
 }
 function begin(target){
  return transaction('readwrite',(photos,state,done)=>reads([state.get('active'),state.get('pending'),photos.getAllKeys()],(active,pending,keys)=>{
   const have=new Set(keys),missing=target.urls.filter(u=>!have.has(u));
   if(!missing.length&&same(active,target)){done({missing,ready:true});return;}
   const work=same(pending,target)?pending:{...target,token:crypto.randomUUID()};
   state.put(work,'pending');
   // Keep the entire old pack and any already fetched photos for the new one.
   const retain=new Set([...(active?.urls||[]),...target.urls]);for(const k of keys)if(!retain.has(k))photos.delete(k);
   done({missing,token:work.token});
  }));
 }
 function write(token,files){
  return transaction('readwrite',(photos,state,done)=>reads([state.get('pending')],pending=>{
   if(pending?.token!==token){done(false);return;}
   for(const [url,blob] of files)photos.put(blob,url);done(true);
  }));
 }
 function activate(target,token){
  return transaction('readwrite',(photos,state,done)=>reads([state.get('pending'),state.get('active'),photos.getAllKeys()],(pending,active,keys)=>{
   const have=new Set(keys),keep=new Set(target.urls);
   if(target.urls.some(u=>!have.has(u))){done(false);return;}
   if(pending?.token!==token){done(same(active,target));return;}
   state.put({id:target.id,urls:target.urls},'active');state.delete('pending');
   for(const k of keys)if(!keep.has(k))photos.delete(k);
   done(true);
  }));
 }
 function get(url){
  return transaction('readonly',(photos,_state,done)=>reads([photos.get(url)],done));
 }
 async function decode(data){
  if(typeof data!=='string'||data.length>26668)return null;
  try{
   const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
   if(bytes.length<16||bytes.length>20000||String.fromCharCode(...bytes.slice(4,12))!=='ftypavif')return null;
   return new Blob([bytes],{type:'image/avif'});
  }catch{return null;}
 }
 async function prepare({id,urls,download,current=()=>true,progress=()=>{},batchSize=20}){
  urls=[...new Set(urls)];
  if(urls.length!==200||!urls.every(supported))throw Error('Для офлайн-пачки нужны все 200 корректных ссылок.');
  const target={id,urls};if(!current())return false;
  const {missing,token,ready}=await begin(target);
  let count=urls.length-missing.length;progress(count,ready===true);
  if(ready)return true;
  const size=batchSize===50?50:20,batches=[];for(let i=0;i<missing.length;i+=size)batches.push(missing.slice(i,i+size));
  const lane=async()=>{
   while(batches.length&&current()){
    const batch=batches.shift(),asked=new Set(batch);
    let response;try{response=await download(batch);}catch{continue;}
    const files=new Map();
    for(const entry of Array.isArray(response)?response:[]){
     if(!asked.has(entry?.url)||files.has(entry.url))continue;
     const blob=await decode(entry.data);if(blob)files.set(entry.url,blob);
    }
    if(!current())return;
    if(!await write(token,files))return;
    count+=files.size;progress(count,false);
   }
  };
  await Promise.all([lane(),lane()]);
  if(!current())return false;
  if(!await activate(target,token))throw Error('Не все фото загрузились. Сохранённые фото остались на устройстве.');
  progress(200,true);refresh(document,true);return true;
 }
 function release(img){
  liveImages.delete(img);
  const old=blobs.get(img);if(old){URL.revokeObjectURL(old);blobs.delete(img);}
 }
 function assign(img,onlyCached){
  const url=img.dataset.offlinePhoto;if(!supported(url)||(!onlyCached&&liveImages.get(img)===url)||blobs.has(img))return;
  liveImages.set(img,url);
  get(url).catch(()=>null).then(blob=>{
   if(!img.isConnected||img.dataset.offlinePhoto!==url||blobs.has(img))return;
   if(blob){const src=URL.createObjectURL(blob);blobs.set(img,src);img.src=src;}
   else if(!onlyCached&&!img.hasAttribute('src'))img.src=url;
  });
 }
 function refresh(root,onlyCached=false){
  if(root?.matches?.('img[data-offline-photo]'))assign(root,onlyCached);
  for(const img of root?.querySelectorAll?.('img[data-offline-photo]')||[])assign(img,onlyCached);
 }
 function observe(){
  const o=new MutationObserver(records=>{for(const r of records){
   for(const node of r.removedNodes){if(node.isConnected)continue;if(node.matches?.('img[data-offline-photo]'))release(node);
    for(const img of node.querySelectorAll?.('img[data-offline-photo]')||[])release(img);}
   for(const node of r.addedNodes)refresh(node);
  }});
  o.observe(document.documentElement,{subtree:true,childList:true});refresh(document);
 }
 async function persist(){
  if(!navigator.storage?.persisted)return false;
  try{
   if(await navigator.storage.persisted())return true;
   if(persistAsked)return false;persistAsked=true;return !!await navigator.storage.persist?.();
  }catch{return false;}
 }
 return Object.freeze({prepare,supported,observe,persist});
})();
