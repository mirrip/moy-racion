import {openMainIDBBackend,createMainDurableStore,acquireMainStorageLock,readMainRecovery,resumeMainErase} from './main-idb-v579.mjs';
import {prepareSelectionArchiveReader} from './candidate-selection-v2/archive-reader-bridge.mjs';
import {legacyStateAllowsWithoutV8RawReader} from './candidate-selection-v2/v8-raw-reader-guard.mjs';
// This module runs after the original app's normal script dependencies.
// Preview uses its own key; production explicitly sets moy-racion-v1.
const tag=document.querySelector('script[data-racion-main-bootstrap]');
const stateKey=tag?.dataset.stateKey||'moy-racion-v1';
const appSrc=tag?.dataset.appSrc;
const dbName='moy-racion-local-v1:'+stateKey;
let backend,lease,store;
function download(raw,name){
 if(typeof raw!=='string')return;
 const url=URL.createObjectURL(new Blob([raw],{type:'application/json'})),a=document.createElement('a');
 a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
function button(box,label,raw,name){
 if(typeof raw!=='string')return;const b=document.createElement('button');b.type='button';b.className='btn ghost wide';b.textContent=label;b.onclick=()=>download(raw,name);box.appendChild(b);
}
function alertBox(message,root){
 let x=document.querySelector('#local-history-alert');if(!x){x=document.createElement('section');x.id='local-history-alert';x.className='panel warn';x.setAttribute('role','alert');root.prepend(x);}
 x.replaceChildren();const h=document.createElement('h3');h.textContent='Локальная история не подтверждена';const p=document.createElement('p');p.textContent=message;x.append(h,p);return x;
}
function failure(e){
 const x=alertBox(e?.message||'Не удалось сохранить данные. Проверьте свободное место и обновите страницу.',document.querySelector('#app')||document.body);
 // Recovery exports stay on this device. No upload or background sync.
 button(x,'Скачать последнюю подтверждённую копию',store?.getDurableRaw(),'moy-racion-confirmed.json');
 const pending=store?.getPendingRaw();if(pending!==store?.getDurableRaw())button(x,'Скачать неподтверждённые изменения',pending,'moy-racion-pending.json');
}
// Classic analytics dependencies precede this module, but a failed script fetch
// does not stop HTML parsing. Never open the writable store or inject app.js
// until the exact local analytics dependency is ready.
const analyticsReloadKey='moy-racion:analytics-reload:'+String(appSrc||'');
const requiredAnalyticsMethods=['aggregate','assess','daily','dish','displayAggregate612','displayAmount612','displayForDate612','formatDisplay612','history','limits','makeDay','makeDisplayDay612','ordered','overlayMissing612','targets'];
function analyticsDependencyState(){
 try{if(typeof NUTRITION_DATA==='undefined')return 'nutrition_missing';if(!Array.isArray(NUTRITION_DATA?.nutrients)||!NUTRITION_DATA.nutrients.length)return 'nutrition_invalid';}
 catch{return 'nutrition_initialization';}
 try{if(typeof RacionAnalytics==='undefined')return 'analytics_missing';if(!Array.isArray(RacionAnalytics?.data?.nutrients)||!RacionAnalytics.data.nutrients.length||requiredAnalyticsMethods.some(k=>typeof RacionAnalytics[k]!=='function'))return 'analytics_invalid';}
 catch{return 'analytics_initialization';}
 return 'ready';
}
function clearAnalyticsReloadMarker(){try{window.sessionStorage.removeItem(analyticsReloadKey);}catch{}}
function reloadAnalyticsOnce(){
 try{const tab=window.sessionStorage;if(tab.getItem(analyticsReloadKey)==='1')return false;tab.setItem(analyticsReloadKey,'1');location.reload();return true;}catch{return false;}
}
function analyticsScriptUrl(){
 try{
  const expected=new URL('analytics.js',document.baseURI);
  const tags=Array.from(document.querySelectorAll('script[src]')).filter(s=>{try{const u=new URL(s.getAttribute('src'),document.baseURI);return u.origin===location.origin&&u.pathname===expected.pathname&&!u.username&&!u.password&&!u.hash&&/^\?v=\d{8}-v\d{1,6}(?:-[a-z0-9-]+)?$/i.test(u.search)&&(!s.type||['text/javascript','application/javascript'].includes(s.type));}catch{return false;}});
  return tags.length===1?new URL(tags[0].getAttribute('src'),document.baseURI).href:null;
 }catch{return null;}
}
async function retryMissingAnalytics(){
 const src=analyticsScriptUrl();if(!src)return false;
 return new Promise(resolve=>{
  const retry=document.createElement('script');let complete=false,timer=null;
  const finish=ok=>{if(complete)return;complete=true;clearTimeout(timer);retry.onload=null;retry.onerror=null;retry.remove();resolve(ok);};
  retry.onload=()=>finish(true);retry.onerror=()=>finish(false);retry.async=true;retry.src=src;timer=setTimeout(()=>finish(false),6500);
  try{document.head.appendChild(retry);}catch{finish(false);}
 });
}
function analyticsDependencyFailure(){
 const root=document.querySelector('#view')||document.body,box=document.createElement('section'),title=document.createElement('h3'),p=document.createElement('p'),retry=document.createElement('button');
 box.className='panel warn';box.setAttribute('role','alert');title.textContent='Не загрузились данные приложения';p.textContent='Сохранённые данные не изменены.';retry.type='button';retry.className='btn primary wide';retry.textContent='Повторить';retry.onclick=()=>{retry.disabled=true;location.reload();};
 box.append(title,p,retry);root.replaceChildren(box);const nav=document.querySelector('#nav');if(nav)nav.hidden=true;
}
async function prepareAnalyticsBootstrap(){
 const initial=analyticsDependencyState();
 if(initial==='ready'){clearAnalyticsReloadMarker();return true;}
 if(initial==='analytics_missing'){
  // A genuinely absent classic const can be loaded once; a TDZ binding cannot
  // be redeclared safely. Re-check actual shape even on a load event.
  try{await retryMissingAnalytics();}catch{}
  if(analyticsDependencyState()==='ready'){clearAnalyticsReloadMarker();return true;}
 }else if(reloadAnalyticsOnce())return false; // fresh document, once per tab/release
 analyticsDependencyFailure();return false;
}
if(await prepareAnalyticsBootstrap())try{
 if(!appSrc||!['moy-racion-v1','moy-racion-v578-preview'].includes(stateKey))throw Error('Неверные параметры локальной истории.');
 const legacy=window.localStorage;
 lease=await acquireMainStorageLock({name:'moy-racion:'+stateKey+':exclusive-tab'});
 backend=await openMainIDBBackend({dbName});
 store=await createMainDurableStore({backend,legacy,stateKey,onError:failure,preflightState:legacyStateAllowsWithoutV8RawReader});
 // Read and qualify any archive format before injecting app.js or enabling its startup save.
 const archiveReader=await prepareSelectionArchiveReader({store,stateKey,analytics:RacionAnalytics});
 Object.defineProperty(window,'RacionV2ArchiveReader',{value:archiveReader,writable:false,configurable:false});
 Object.defineProperty(window,'RacionMainDurableStore',{value:store,writable:false,configurable:false});
 window.addEventListener('storage',e=>{if(e.storageArea===legacy&&(e.key===stateKey||e.key===null))store.checkLegacy();});
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
 window.addEventListener('beforeunload',e=>{if(store.status().pending){e.preventDefault();e.returnValue='';}});
 const app=document.createElement('script');app.src=appSrc;app.onerror=()=>failure(Error('Приложение не загрузилось. Сохранённая история не удалена.'));document.body.appendChild(app);
}catch(e){
 // A stale localStorage fallback must never become writable after migration.
 // Offer recovery copies only, keeping both storage systems unchanged.
 const view=document.querySelector('#view')||document.body;
 const x=alertBox((e?.message||'Локальная история недоступна.')+' Приложение остановлено, чтобы не потерять данные.',view);
 if(e?.code==='storage_erase_pending'&&backend){
  const done=document.createElement('button');done.type='button';done.className='btn primary wide';done.textContent='Подтвердить завершение удаления всех данных';
  done.onclick=async()=>{if(!window.confirm('Окончательно удалить историю приложения на этом устройстве?'))return;done.disabled=true;try{await resumeMainErase({backend,legacy:window.localStorage,stateKey,confirmed:true});backend.close();lease?.release();location.reload();}catch(err){const p=document.createElement('p');p.setAttribute('role','alert');p.textContent=err?.message||'Удаление не подтверждено.';x.appendChild(p);done.disabled=false;}};x.appendChild(done);
 }else{
  lease?.release();let legacyRaw=null;try{legacyRaw=window.localStorage.getItem(stateKey);}catch{}
  button(x,'Скачать исходную копию (если есть)',legacyRaw,'moy-racion-original.json');
  if(backend){try{button(x,'Скачать подтверждённую историю',await readMainRecovery(backend),'moy-racion-confirmed.json');}catch{}
   try{button(x,'Скачать предыдущую историю',await readMainRecovery(backend,true),'moy-racion-previous.json');}catch{}backend.close();}
 }
}

