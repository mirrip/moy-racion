/* Shared account UI for the website and Telegram Mini App. Secrets never enter URLs. */
(() => {
'use strict';
const STORE='moy-racion-account-v1',PENDING='moy-racion-login-v1';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=k=>{try{return JSON.parse(localStorage.getItem(k)||'null');}catch{return null;}};
const write=(k,v)=>{try{v?localStorage.setItem(k,JSON.stringify(v)):localStorage.removeItem(k);}catch{throw Error('Разрешите сохранение данных сайта для входа.');}};
const fmt=s=>s?new Date(s).toLocaleString('ru-RU'):'не назначен';
const messages={session_expired:'Сессия истекла. Войдите через Telegram ещё раз.',login_expired:'Запрос входа истёк или отменён. Начните вход заново.',telegram_expired:'Откройте кабинет заново через кнопку в боте.',invalid_telegram:'Telegram не подтвердил вход. Откройте кабинет из бота.',invalid_name:'Введите имя до 80 символов.',invalid_age:'Возраст — целое число от 1 до 120.',invalid_email:'Проверьте адрес электронной почты.',forbidden:'Этот раздел доступен только владельцу.',consent_required:'Ознакомьтесь с актуальными документами и подтвердите согласие.',stale_expiry:'Срок уже изменён. Обновите профиль и повторите.',too_many_logins:'Слишком много запросов входа. Дождитесь окончания предыдущих.',account_unavailable:'Доступ требует проверки администратора.',registration_required:'Сначала заполните профиль.'};
let state=read(STORE),pending=read(PENDING),config=null,root=null,options=null,error='',busy=false,timer=null,editing=false,adminMode=false,list=null,query='',page=0,proposal=null,ready=false,initializing=false,lastRefresh=0;
const token=()=>state?.session?.token||'';
const notify=()=>options?.onChange?.(state?.account||null);
async function api(path,body={},auth=true){
 const base=options.endpoint.replace(/\/$/,''),relay=/^https:\/\/script\.google(usercontent)?\.com\/macros\//.test(base);
 const payload={...body,device:options.device,...(auth?{session:token()}:{})};
 let r,j;try{r=await fetch(relay?base+'?p='+encodeURIComponent('/v1/account/'+path):base+'/v1/account/'+path,{method:'POST',...(relay?{}:{headers:{'Content-Type':'application/json'}}),body:JSON.stringify(payload),signal:AbortSignal.timeout(20000)});j=await r.json();}catch{throw Error('Не удалось связаться с сервером. Проверьте подключение и повторите.');}
 if(!j.ok){const e=new Error(messages[j.error]||'Не удалось выполнить действие. Повторите ещё раз.');e.code=j.error;throw e;}return j;
}
function save(s){write(STORE,s);state=s;}
function accept(j){save({session:j.session,account:j.account});notify();}
const button=(id,label,primary=false)=>`<button type="button" class="account-btn${primary?' account-primary':''}" id="${id}"${busy?' disabled':''}>${label}</button>`;
function profile(a){
 const sub=a.subscription,status={active:'Доступ открыт',expired:'Срок закончился',blocked:'Доступ заблокирован',unregistered:'Завершите регистрацию'}[sub.status];
 return `<div class="account-summary"><span class="account-kicker">${sub.kind==='trial'?'Пробный период':'Мой рацион'}</span><h2>${esc(a.name||'Ваш аккаунт')}</h2><p class="account-status">${esc(status)}</p><p>До <strong>${esc(fmt(sub.expires_at))}</strong></p><dl><div><dt>Telegram ID</dt><dd>${esc(a.telegram_id)}</dd></div><div><dt>Регистрация</dt><dd>${esc(fmt(a.registered_at||a.created_at))}</dd></div></dl></div>`;
}
function form(){
 const a=state.account,c=config||{},legal=c.legal_ready?`<label class="account-check"><input name="offer" type="checkbox" required> <span>Принимаю <a href="${esc(c.offer_url)}" target="_blank" rel="noopener">публичную оферту</a></span></label><label class="account-check"><input name="privacy" type="checkbox" required> <span>Соглашаюсь на обработку данных согласно <a href="${esc(c.privacy_url)}" target="_blank" rel="noopener">политике</a></span></label>`:'';
 return `<form id="account-form" class="account-form"><h2>${a.registered_at?'Профиль':'Давайте познакомимся'}</h2><p>${a.registered_at?'Измените данные аккаунта. Срок доступа сохранится.':'Укажите имя для профиля. 14 пробных дней начнутся после регистрации — один раз на Telegram-аккаунт.'}</p><label>Имя или псевдоним<input name="name" autocomplete="nickname" maxlength="80" value="${esc(a.name)}" required></label><label>Возраст <span class="account-muted">необязательно</span><input name="age" type="number" inputmode="numeric" min="1" max="120" value="${esc(a.age??'')}"></label><label>Электронная почта <span class="account-muted">необязательно</span><input name="email" type="email" autocomplete="email" maxlength="254" value="${esc(a.email)}"></label><p class="account-muted">Почта пригодится для чеков после подключения оплаты. Сейчас списаний и отправки чеков нет. Номер телефона не требуется.</p>${legal}<button class="account-btn account-primary"${busy?' disabled':''}>${busy?'Сохраняем…':a.registered_at?'Сохранить профиль':'Зарегистрироваться · 14 дней'}</button>${a.registered_at?button('account-back','Назад'):''}</form>`;
}
function render(){
 if(!root?.isConnected)return;
 let body='';
 if(!ready)body='<p role="status">Подключаем личный кабинет…</p>';
 else if(!state?.session){
  body=`<span class="account-kicker">Вход без пароля</span><h2>Ваш рацион — с вами</h2><p>Войдите через Telegram. Новому аккаунту — 14 пробных дней. Повторный вход сохранит ваш срок.</p>`;
  if(pending)body+=`<div class="account-code"><small>Сверьте этот код в боте</small><strong>${esc(pending.code)}</strong></div><a class="account-btn account-primary" href="${esc(pending.bot_url)}" target="_blank" rel="noopener">Открыть Telegram и подтвердить</a><p class="account-muted" role="status">После подтверждения вернитесь сюда. Не отправляйте ссылку другим людям.</p>${button('account-poll','Я подтвердил — проверить')}${button('account-cancel','Отменить вход')}`;
  else body+=button('account-login','Войти / зарегистрироваться через Telegram',true);
 }else if(adminMode&&state.account.role==='owner'){
  body=`<span class="account-kicker">Панель владельца</span><h2>Пользователи и подписки</h2><form id="account-search" class="account-search"><label>Имя, Telegram ID или номер профиля<input name="query" value="${esc(query)}" autocomplete="off"></label><button class="account-btn">Найти</button></form>`;
  if(proposal){const a=proposal.account;body+=`<section class="account-person"><h3>Подтвердите продление</h3><p><strong>${esc(a.name||'Без имени')}</strong> · Telegram ID ${esc(a.telegram_id)}</p><p>Было: ${esc(fmt(proposal.expected))}<br>Будет: <strong>${esc(fmt(proposal.expires_at))}</strong></p>${a.subscription.status==='blocked'?'<p>Блокировка останется включённой.</p>':''}${button('account-apply','Подтвердить продление',true)}${button('account-dismiss','Отмена')}</section>`;}
  if(list){body+=`<p class="account-muted">Всего: ${list.total} · Обновлено ${esc(fmt(new Date().toISOString()))}</p>`+list.accounts.map(a=>`<section class="account-person"><div class="account-person-head"><h3>${esc(a.name||'Профиль не заполнен')}</h3>${a.renewal_pending?'<span class="account-badge">Просит продлить</span>':''}</div><dl><div><dt>Telegram ID</dt><dd>${esc(a.telegram_id)}</dd></div><div><dt>Профиль</dt><dd class="account-id">${esc(a.id)}</dd></div><div><dt>Регистрация</dt><dd>${esc(fmt(a.registered_at||a.created_at))}</dd></div><div><dt>Доступ до</dt><dd><strong>${esc(fmt(a.subscription.expires_at))}</strong></dd></div><div><dt>Статус</dt><dd>${esc(({active:'Действует',expired:'Истёк',blocked:'Заблокирован',unregistered:'Профиль не заполнен'})[a.subscription.status]||a.subscription.status)}</dd></div>${a.email?`<div><dt>Почта</dt><dd>${esc(a.email)}</dd></div>`:''}${a.age?`<div><dt>Возраст</dt><dd>${a.age}</dd></div>`:''}</dl>${a.username?`<a href="https://t.me/${encodeURIComponent(a.username)}" target="_blank" rel="noopener">Открыть Telegram-профиль</a>`:''}${a.key?`<details><summary>Технический ключ</summary><code>${esc(a.key)}</code></details><div class="account-terms">${[7,14,30,90,365].map(d=>`<button type="button" class="account-btn" data-extend="${esc(a.id)}" data-days="${d}"${busy?' disabled':''}>＋${d} дн.</button>`).join('')}</div>`:'<p>Пробный период ещё не начат.</p>'}</section>`).join('');body+=`<div class="account-row">${page>0?button('account-prev','Назад'):''}${(page+1)*20<list.total?button('account-next','Далее'):''}</div>`;}
  body+=button('account-refresh','Обновить список')+button('account-home','Мой профиль');
 }else if(editing||!state.account.registered_at)body=form()+button('account-logout','Выйти из аккаунта')+(state.account.role==='owner'?button('account-admin','Пользователи и подписки'):'');
 else body=profile(state.account)+`<div class="account-row">${button('account-edit','Изменить профиль')}${button('account-me','Обновить')}</div>`+button('account-renew','Запросить продление',true)+(state.account.role==='owner'?button('account-admin','Пользователи и подписки'):'')+button('account-logout','Выйти из аккаунта');
 root.innerHTML=`<div class="account-widget">${error?`<p class="account-error" role="alert">${esc(error)}</p>`:''}${body}</div>`;bind();
}
async function run(fn){if(busy)return;busy=true;error='';render();try{await fn();}catch(e){error=e.message;if(e.code==='session_expired'){save(null);notify();}}finally{busy=false;render();}}
function schedule(){clearTimeout(timer);if(pending)timer=setTimeout(()=>poll().catch(()=>{}),document.hidden?12000:4000);}
async function poll(){
 if(!pending)return;if(Date.parse(pending.expires_at)<=Date.now()){write(PENDING,null);pending=null;error=messages.login_expired;render();return;}
 try{const j=await api('poll',pending,false);if(j.status==='approved'){write(PENDING,null);pending=null;accept(j);editing=false;error='';render();}else schedule();}
 catch(e){if(e.code==='login_expired'){write(PENDING,null);pending=null;error=e.message;render();}else{error=e.message;render();schedule();}}
}
async function loadList(){list=await api('admin-list',{page,search:query});}
function bind(){
 const on=(id,fn)=>{const el=root.querySelector('#'+id);if(el)el.onclick=()=>run(fn);};
 on('account-login',async()=>{const j=await api('start',{},false);write(PENDING,j);pending=j;schedule();});
 on('account-poll',poll);on('account-cancel',async()=>{await api('cancel',pending,false);pending=null;write(PENDING,null);clearTimeout(timer);});
 on('account-logout',async()=>{await api('logout');save(null);list=null;adminMode=false;editing=false;notify();});
 on('account-edit',async()=>{editing=true;});on('account-back',async()=>{editing=false;});
 on('account-me',async()=>{const j=await api('me');save({...state,account:j.account});notify();});
 on('account-renew',async()=>{await api('renew');error='Запрос отправлен администратору. Продление появится после его подтверждения.';});
 on('account-admin',async()=>{adminMode=true;await loadList();});on('account-home',async()=>{adminMode=false;proposal=null;});
 on('account-refresh',loadList);on('account-prev',async()=>{page--;await loadList();});on('account-next',async()=>{page++;await loadList();});
 on('account-dismiss',async()=>{proposal=null;});
 on('account-apply',async()=>{const p=proposal;if(!p)return;await api('admin-term',{account_id:p.account.id,days:p.days,expected:p.expected,expires_at:p.expires_at,request_id:p.request_id});proposal=null;await loadList();});
 root.querySelectorAll('[data-extend]').forEach(el=>el.onclick=()=>run(async()=>{const a=list.accounts.find(a=>a.id===el.dataset.extend),days=Number(el.dataset.days),expected=a.subscription.expires_at;proposal={account:a,days,expected,expires_at:new Date(Math.max(Date.now(),Date.parse(expected)||0)+days*86400000).toISOString(),request_id:crypto.randomUUID()};root.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}));
 const search=root.querySelector('#account-search');if(search)search.onsubmit=e=>{e.preventDefault();const value=new FormData(search).get('query');run(async()=>{query=String(value);page=0;proposal=null;await loadList();});};
 const f=root.querySelector('#account-form');if(f)f.onsubmit=e=>{
  e.preventDefault();const values=Object.fromEntries(new FormData(f));
  run(async()=>{const j=await api('profile',{name:values.name,age:values.age,email:values.email,offer_accepted:values.offer==='on',privacy_accepted:values.privacy==='on',offer_version:config.offer_version,privacy_version:config.privacy_version});save({...state,account:j.account});editing=false;notify();});
 };
}
async function mount(el,opts){
 const moved=root!==el;root=el;options=opts;render();if(ready||initializing){render();if(ready&&moved&&!busy&&state?.session&&Date.now()-lastRefresh>10000){lastRefresh=Date.now();run(async()=>{const j=await api('me');save({...state,account:j.account});});}return;}initializing=true;
 try{
  config=await api('config',{},false);
  if(opts.mini&&window.Telegram?.WebApp?.initData){save(null);const j=await api('telegram',{init_data:window.Telegram.WebApp.initData},false);pending=null;write(PENDING,null);clearTimeout(timer);accept(j);}
  else if(state?.session){try{const j=await api('me');save({...state,account:j.account});}catch(e){if(e.code==='session_expired')save(null);else throw e;}}
  ready=true;
  if(opts.mini){const params=new URLSearchParams(location.search);adminMode=!!(params.has('admin')||params.has('user'))&&state?.account.role==='owner';query=params.get('user')||'';if(adminMode)await loadList();}
  render();if(pending)poll();
 }catch(e){ready=true;error=e.message;render();}finally{initializing=false;}
}
window.RacionAccount={mount,token:()=>token(),account:()=>state?.account||null};
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;if(pending)poll();else if(root?.isConnected&&state?.session&&!busy&&Date.now()-lastRefresh>10000){lastRefresh=Date.now();run(async()=>{const j=await api('me');save({...state,account:j.account});});}});
})();
