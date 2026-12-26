import {openMainIDBBackend,createMainDurableStore,acquireMainStorageLock,readMainRecovery,resumeMainErase} from './main-idb-v579.mjs';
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
try{
 if(!appSrc||!['moy-racion-v1','moy-racion-v578-preview'].includes(stateKey))throw Error('Неверные параметры локальной истории.');
 const legacy=window.localStorage;
 lease=await acquireMainStorageLock({name:'moy-racion:'+stateKey+':exclusive-tab'});
 backend=await openMainIDBBackend({dbName});
 store=await createMainDurableStore({backend,legacy,stateKey,onError:failure});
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

