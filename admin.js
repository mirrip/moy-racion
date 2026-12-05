(()=>{'use strict';
const root=document.getElementById('admin-root'),web=window.Telegram?.WebApp,proof=web?.initData||'';
const ENDPOINT='https://script.google.com/macros/s/AKfycbwZx4KZgOHezPo9cGluuBVqmeVmaI21Qqt-Z235x_6pH7KphwKHVbpgNgQj15NcLTfPNw/exec';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const iso=s=>s&&s.includes(' ')?s.replace(' ','T')+'Z':s;
const date=s=>s?new Date(iso(s)).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})+' МСК':'Не назначен';
const status=k=>k.plan==='blocked'?'Заблокирован':k.expires_at&&Date.parse(k.expires_at)>Date.now()?'Действует':'Истёк';
const errorText={invalid_telegram:'Откройте админ-панель кнопкой в Telegram-боте.',telegram_expired:'Проверка Telegram устарела. Закройте окно и откройте его заново из бота.',forbidden:'Доступ разрешён только назначенным администраторам.',stale_expiry:'Срок уже изменён. Обновите карточку и повторите.',stale_plan:'Статус уже изменён. Обновите карточку.',invalid_expiry:'Укажите будущую дату в пределах 10 лет.',invalid_name:'Введите имя от 1 до 80 символов.'};
let data=null,selected=null,proposal=null,form=null,page=0,search=new URLSearchParams(location.search).get('tg')||'',error='',busy=false;
async function api(action,body={}){if(!proof)throw Error(errorText.invalid_telegram);const r=await fetch(ENDPOINT+'?p='+encodeURIComponent('/v1/bot-admin/'+action),{method:'POST',body:JSON.stringify({init_data:proof,...body}),signal:AbortSignal.timeout(25000)});const j=await r.json();if(!j.ok)throw Error(errorText[j.error]||'Действие не выполнено. Обновите данные и повторите.');return j;}
const btn=(id,text,cls='')=>`<button type="button" id="${id}" class="${cls}"${busy?' disabled':''}>${text}</button>`;
function render(){
 if(web?.BackButton){if(selected||proposal||form)web.BackButton.show();else web.BackButton.hide();}
 let html=`<header class="hero"><p class="eyebrow">Мой рацион · администратор</p><h1>Ключи и подписки</h1><p>Доступ проверяется по вашему Telegram ID.</p></header>`;
 if(error)html+=`<p class="error" role="alert">${esc(error)}</p>`;
 if(!data){root.innerHTML=html+'<p class="status" role="status">'+(busy?'Загружаем данные…':'Откройте это окно из администраторского меню бота.')+'</p>';return;}
 if(proposal){
  html+=`<section class="panel"><h2>Подтвердите изменение</h2><p><strong>${esc(selected.name||'Без имени')}</strong><br>Telegram ID: ${esc(selected.telegram_id||'не указан')}<br>Ключ: …${esc(selected.key.slice(-8))}</p><p class="notice">${proposal.description}</p>${btn('apply','Подтвердить','primary')}${btn('cancel','Отмена')}</section>`;
 }else if(form){
  html+=`<section class="panel"><h2>${form==='name'?'Имя пользователя':'Дата окончания'}</h2><form id="edit-form"><label>${form==='name'?'Имя или подпись':'Дата и время по Москве'}<input name="value" id="edit-value" type="${form==='name'?'text':'datetime-local'}" value="${esc(form==='name'?selected.name:new Date((Date.parse(selected.expires_at)||Date.now())+10800000).toISOString().slice(0,16))}" ${form==='name'?'maxlength="80"':''} required></label><button class="primary"${busy?' disabled':''}>Продолжить</button></form>${btn('cancel','Назад')}</section>`;
 }else if(selected){
  html+=`<div class="top">${btn('back','‹ К списку')}${btn('refresh-key','Обновить')}</div><section class="panel"><h2>${esc(selected.name||'Без имени')}</h2><span class="badge${status(selected)==='Действует'?'':' bad'}">${status(selected)}</span><dl><div><dt>Telegram ID</dt><dd>${esc(selected.telegram_id||'Не указан')}</dd></div><div><dt>Ключ выдан</dt><dd>${esc(date(selected.created_at))}</dd></div><div><dt>Первый вход</dt><dd>${esc(date(selected.first_used_at))}</dd></div><div><dt>Доступ до</dt><dd><strong>${esc(date(selected.expires_at))}</strong></dd></div></dl><details><summary>Посмотреть ключ</summary><code>${esc(selected.key)}</code>${btn('copy','Скопировать ключ')}</details>${btn('name','Изменить имя')}<h3>Добавить дни</h3><div class="row">${[7,14,30,90,365].map(d=>`<button type="button" data-days="${d}"${busy?' disabled':''}>＋${d}</button>`).join('')}</div>${btn('date','Указать точную дату / сократить срок')}<p class="hint">Продление считается от текущего окончания, а для истёкшего ключа — от настоящего момента. Блокировку изменение срока не снимает.</p>${btn('block',selected.plan==='blocked'?'Снять блокировку':'Заблокировать','danger')}${!selected.portable?btn('device','Отвязать старое устройство'):''}</section>`;
 }else{
  html+=`<section class="panel"><form id="search-form"><label>Имя, Telegram ID или ключ<input name="query" value="${esc(search)}" autocomplete="off"></label><button${busy?' disabled':''}>Найти</button></form><div class="row">${btn('reload','Обновить')}${search?btn('clear','Все ключи'):''}</div><p class="hint">Всего: ${data.total} · Страница ${page+1}<br>Обновлено: ${esc(date(data.updated_at))}</p></section><div class="list">${data.keys.map((k,i)=>`<button class="key-row" type="button" data-row="${i}"${busy?' disabled':''}><span class="number">${k.number}</span><span><strong>${esc(k.name||'Без имени')}</strong><small>Telegram ID: ${esc(k.telegram_id||'не указан')}<br>До ${esc(date(k.expires_at))}</small></span><span class="badge${status(k)==='Действует'?'':' bad'}">${status(k)}</span></button>`).join('')||'<p class="panel">Ключи не найдены.</p>'}</div><div class="top">${page>0?btn('prev','‹ Назад'):''}${(page+1)*20<data.total?btn('next','Далее ›'):''}</div>`;
 }
 root.innerHTML=html;bind();
}
async function run(fn){if(busy)return;busy=true;error='';render();try{await fn();}catch(e){error=e.message;}finally{busy=false;render();}}
async function load(){data=await api('list',{page,search});}
function propose(payload,description){proposal={...payload,description,request_id:crypto.randomUUID()};}
function bind(){
 const on=(id,fn)=>{const e=document.getElementById(id);if(e)e.onclick=()=>run(fn);};
 on('reload',load);on('clear',async()=>{search='';page=0;await load();});on('prev',async()=>{page--;await load();});on('next',async()=>{page++;await load();});
 on('back',async()=>{selected=null;await load();});on('cancel',async()=>{proposal=null;form=null;});
 on('refresh-key',async()=>{const j=await api('list',{search:selected.key,page:0});if(j.keys[0])selected=j.keys[0];});
 on('name',async()=>{form='name';});on('date',async()=>{form='date';});
 on('copy',async()=>{try{await navigator.clipboard.writeText(selected.key);}catch{error='Выделите ключ в открытом блоке и скопируйте вручную.';}});
 on('block',async()=>{const block=selected.plan!=='blocked';propose({action:block?'block':'unblock',expected_plan:selected.plan},block?'Заблокировать доступ по этому ключу?':'Снять блокировку? Дата окончания останется прежней.');});
 on('device',async()=>propose({action:'device'},'Отвязать прежний браузер? Срок останется прежним.'));
 on('apply',async()=>{const j=await api('change',{...proposal,key:selected.key});selected=j.key;proposal=null;form=null;});
 document.querySelectorAll('[data-row]').forEach(e=>e.onclick=()=>run(async()=>{selected=data.keys[Number(e.dataset.row)];}));
 document.querySelectorAll('[data-days]').forEach(e=>e.onclick=()=>run(async()=>{const expires=new Date(Math.max(Date.now(),Date.parse(selected.expires_at)||0)+Number(e.dataset.days)*86400000).toISOString();propose({action:'term',expected:selected.expires_at,expires_at:expires},'Было: '+esc(date(selected.expires_at))+'<br>Будет: <strong>'+esc(date(expires))+'</strong>');}));
 const sf=document.getElementById('search-form');if(sf)sf.onsubmit=e=>{e.preventDefault();const q=new FormData(sf).get('query');run(async()=>{search=String(q);page=0;await load();});};
 const ef=document.getElementById('edit-form');if(ef)ef.onsubmit=e=>{e.preventDefault();const value=String(new FormData(ef).get('value'));run(async()=>{if(form==='name')propose({action:'name',name:value},'Новое имя: <strong>'+esc(value)+'</strong>');else{const expires=new Date(value+':00+03:00').toISOString();propose({action:'term',expected:selected.expires_at,expires_at:expires},'Новый срок: <strong>'+esc(date(expires))+'</strong>');}});};
}
web?.BackButton?.onClick(()=>run(async()=>{if(proposal||form){proposal=null;form=null;}else if(selected){selected=null;await load();}}));
web?.ready();web?.expand();run(async()=>{await load();if(search&&data.keys.length===1)selected=data.keys[0];});
})();
