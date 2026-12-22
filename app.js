/* «Мой рацион» — MVP. Все данные хранятся в браузере. */
(() => {
'use strict';
// The bot links to the normal website while Telegram sign-in is suspended.
const MINI_APP=false;
const ON_MEALS={b:'Завтрак',l:'Обед',d:'Ужин',s:'Перекус'};
const onDemandMode=()=>['snapshot-v3','snapshot-v3-list'].includes(S.access?.pack_delivery);
function onDemandSettings(){
 const q=S.settings.onDemand||{};
 const allowed=(values,x)=>values.includes(x)?x:null;
 const time=Object.fromEntries(Object.keys(ON_MEALS).map(k=>[k,allowed([15,30,60,null],q.time?.[k])]));
 const allergies=new Set(S.settings.allergens||[]);
 return {time,price:allowed([60,100,150,220,350,null],q.price),difficulty:allowed([2,5,7,null],q.difficulty),
  density:['light','medium','dense','any'].includes(q.density)?q.density:'any',
  stove:(S.settings.equipment||['stove']).includes('stove'),oven:(S.settings.equipment||['stove']).includes('oven'),
  preference:S.settings.foodPreference||'balanced',allergens:ALLERGENS.reduce((m,[k],i)=>m|(allergies.has(k)?1<<i:0),0),diet:DIET_API[S.settings.diet]||'all',
  forbid:[...new Set((S.settings.forbidden||[]).map(x=>x.trim()).filter(Boolean))].sort(),variant:Number.isInteger(q.variant)&&q.variant>=0&&q.variant<=9?q.variant:0};
}
// The server still receives one existing price ceiling, never family data.
function normalizedFamilyBudget(weekly,equivalent,shares,selected){
 const limit=Number.isFinite(weekly)&&weekly>0&&Number.isFinite(equivalent)&&equivalent>0;
 const weights=shares.map(x=>Math.max(0,Number(x)||0)),sum=weights.reduce((a,b)=>a+b,0)||1;
 const daily=limit?weekly/7:null,perEquivalent=limit?daily/equivalent:null;
 const byMeal=weights.map(w=>limit?perEquivalent*w/sum:null);
 // Use the smallest existing enclosing price band for the most expensive meal.
 // The enclosing band generates candidates; the local exact day check stays strict.
 const requested=limit?[100,150,220,350].find(x=>x+1e-8>=Math.max(...byMeal))??null:null;
 const price=selected==null?requested:requested==null?selected:Math.min(selected,requested);
 return {daily,equivalent,perEquivalent,byMeal,price,selected};
}
function familyBudgetProfile(){
 const pat=pattern(),weights=pat.map(m=>BUDGET_SHARE[pat.length]?.[m[0]]??m[2]);
 return normalizedFamilyBudget(Number(weeklyBudget()),famK(),weights,onDemandSettings().price);
}
function onDemandRequestSettings(){
 const f=onDemandSettings();
 return {...f,price:familyBudgetProfile().price};
}
function familyBudgetHint(){
 const b=familyBudgetProfile();if(b.daily==null)return 'Семейный бюджет без ограничения.';
 const cap=b.price==null?'без потолка':('до '+b.price+' ₽');
 return 'На семью в день ≈ '+r0(b.daily)+' ₽; расчёт на '+r1(b.equivalent)+' условных порций. Подбор: '+cap+' за обычную порцию. Сумма дня проверяется по фактическим порциям.';
}
function onDemandControls() {
 const f=onDemandSettings(), sel=(id,desc,options,v)=>`<label class="field"><span><em>${desc}</em><select data-ondemand="${id}">${options.map(([x,t])=>`<option value="${x===null?'':x}"${x===v?' selected':''}>${t}</option>`).join('')}</select></span></label>`;
 const times=[[15,'До 15 минут'],[30,'До 30 минут'],[60,'До 60 минут'],[null,'Без лимита']];
 return Object.entries(ON_MEALS).map(([m,t])=>sel('time-'+m,t,times,f.time[m])).join('')+
 sel('difficulty','Сложность',[[2,'Только простое'],[5,'До средней'],[7,'До высокой'],[null,'Любая']],f.difficulty)+
 sel('price','Цена обычной порции',[...(f.price===60?[[60,'До 60 ₽ (прежний лимит)']]:[]),[100,'До 100 ₽'],[150,'До 150 ₽'],[220,'До 220 ₽'],[350,'До 350 ₽'],[null,'Без лимита']],f.price)+
 '<p class="hint" id="family-budget-hint">'+esc(familyBudgetHint())+'</p>'+
 sel('density','Калорийность на 100 г',[['any','Любая'],['light','Лёгкие'],['medium','Средние'],['dense','Сытные']],f.density)+sel('variant','Вариант пачки',Array.from({length:10},(_,i)=>[i,'Вариант '+(i+1)]),f.variant);
}

let KEY = MINI_APP?'moy-racion-tg-pending':'moy-racion-v1', telegramSession=null, telegramGate='loading';
const hasAccessCredential=()=>MINI_APP?!!telegramSession:!!S.settings.accessKey;
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Переходник Google Apps Script → moy-racion.mirokearos.workers.dev: из РФ *.workers.dev в браузере не открывается (ECH и обрыв соединений после ~16 КБ)
const DEFAULT_SERVER = 'https://script.google.com/macros/s/AKfycbwZx4KZgOHezPo9cGluuBVqmeVmaI21Qqt-Z235x_6pH7KphwKHVbpgNgQj15NcLTfPNw/exec', OLD_SERVER = 'https://moy-racion.mirokearos.workers.dev';
const r0 = n => Math.round(n), r1 = n => Math.round(n * 10) / 10, r2 = n => Math.round(n * 100) / 100;

/* ---------- Нормы (из отчёта) ---------- */
const PAL = [[1.4,'Очень низкая — сидячая работа'],[1.6,'Низкая — 2–3 тренировки в неделю'],[1.75,'Средняя — на ногах, 4–5 тренировок'],[1.9,'Высокая — физический труд'],[2.2,'Очень высокая — спорт дважды в день']];
const GOALS = {keep:['Поддержание',0,1.2],loss:['Снижение веса',-0.2,1.8],gain:['Набор мышц',0.1,1.8]};
const PATTERNS = {
  3:[['b','Завтрак',30,33.3],['l','Обед',40,33.4],['d','Ужин',30,33.3]],
  4:[['b','Завтрак',25,30],['l','Обед',35,30],['s','Перекус',10,10],['d','Ужин',30,30]],
  5:[['b','Завтрак',25,27],['s','Перекус',10,10],['l','Обед',30,26],['s','Перекус',10,10],['d','Ужин',25,27]]
};
const MICRO = {vc:['Витамин C','мг'],va:['Витамин A','мкг'],ca:['Кальций','мг'],fe:['Железо','мг'],mg:['Магний','мг'],k:['Калий','мг'],b12:['Витамин B12','мкг'],d:['Витамин D','мкг'],fol:['Фолаты','мкг'],n3:['Омега-3','г']};
function microNorm(p, profile) {
  const m = p.sex === 'm', old = p.age > 50, ru = profile === 'RU';
  return {
    vc: ru ? 100 : (m ? 90 : 75), va: ru ? (m ? 900 : 800) : (m ? 900 : 700),
    ca: (!m && old) || p.age > 70 ? 1200 : 1000,
    fe: ru ? (m ? 10 : (old ? 10 : 18)) : (m || old ? 8 : 18),
    mg: ru ? 420 : (m ? 410 : 315), k: ru ? 3500 : (m ? 3400 : 2600),
    b12: 2.4, d: p.age > 70 ? 20 : 15, fol: 400, n3: m ? 1.6 : 1.1
  };
}
const bmiOf = (h, w) => h > 0 && w > 0 ? w / Math.pow(h / 100, 2) : null;
const lossOk = (h, w) => { const b = bmiOf(h, w); return b == null || b > 20; }; // защита цели: при ИМТ ≤ 20 снижение недоступно
const gainOk = (h, w) => { const b = bmiOf(h, w); return b == null || b < 25; }; // при ИМТ ≥ 25 набор недоступен
const safeGoal = (p, g) => (g === 'loss' && !lossOk(p.height, p.weight)) || (g === 'gain' && !gainOk(p.height, p.weight)) ? 'keep' : g;
const WEIGHT_STALE = 42 * 864e5, WEIGHT_ASK = 14 * 864e5;
const effGoal = p => { const g = safeGoal(p, p.goal); return g !== 'keep' && p.wAt && Date.now() - p.wAt > WEIGHT_STALE ? 'keep' : g; }; // вес не обновляли > 6 недель — цель на паузе
const WORK = {sit: [1.3, 'Сидячая'], stand: [1.5, 'На ногах'], phys: [1.7, 'Физическая']};
const SPORT = {light: [4, 'Лёгкий — ходьба, йога'], mid: [6, 'Средний — бег трусцой, плавание, игровые'], hard: [9, 'Интенсивный — силовые, единоборства, интервальные']};
function activeE(p, bmr) { // BMR × работа + тренировки (MET − 1) × вес × часы в неделю / 7; не выше 2,4 × BMR
  if (!p.work) return bmr * (+p.activity || 1.6);
  const hrs = Math.max(0, +p.trN || 0) * Math.max(0, +p.trMin || 0) / 60, met = (SPORT[p.sport] || SPORT.light)[0];
  return Math.min(2.4 * bmr, bmr * (WORK[p.work] || WORK.sit)[0] + (met - 1) * p.weight * hrs / 7);
}
function personTargets(p, goal) {
  const bmr = 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === 'm' ? 5 : -161);
  const gk = goal ? safeGoal(p, goal) : effGoal(p), g = GOALS[gk] || GOALS.keep;
  let E = activeE(p, bmr);
  if (gk === 'loss') E -= Math.min(0.2 * E, 11 * p.weight); // темп ≤ 1 % веса в неделю
  if (gk === 'gain') E += Math.min(0.1 * E, 5.5 * p.weight); // темп ≤ 0,5 % веса в неделю
  E = Math.max(E, p.sex === 'm' ? 1500 : 1200);
  const bmi = p.weight / Math.pow(p.height / 100, 2);
  const W = bmi >= 30 ? 25 * Math.pow(p.height / 100, 2) : p.weight;
  let pk = g[2]; if (p.age >= 65 && pk < 1.3) pk = 1.3;
  let P = W * pk; if (P * 4 > 0.35 * E) P = 0.35 * E / 4;
  let F = 0.30 * E / 9, C = (E - 4 * P - 9 * F) / 4;
  if (C < 130) { F = 0.25 * E / 9; C = (E - 4 * P - 9 * F) / 4; }
  const fib = Math.max(25, 14 * E / 1000);
  return {E, P, F, C, fib, W, pk, sat: 0.1 * E / 9, sugar: 0.1 * E / 4};
}

/* ---------- Состояние ---------- */
let nutrientCache=null; // Only during a monthly auto-build; discarded before edits/price changes.
const defaults = () => ({
  theme: 'garden', themeV: 0, accent: 'gold', onboarded: false,
  people: [],
  settings: {meals: 4, mealsAuto: false, planLen: 7, norms: 'NASEM', diet: 'all', equipment: ['stove'], forbidden: [], allergens: [], medical: {}, accessKey: '', serverUrl: DEFAULT_SERVER, botUrl: 'https://t.me/Moy_racionnbot'},
  marks: {like: [], notes: {}, recent: {}},
  collect: {budget: 6000, sections: [0, 1], sectionsBySlot: {}, homeOn: true, home: [], cook2: false, otherCuisines: false},
  analytics: {v: 1, days: {}},
  fridge: {v:2,items:[],packs:{},receipts:[],revision:0},
  priceSources: {selected:'catalog',stores:[],prices:{}},
  lib: {}, banned: {ids: [], names: []}, cool: {}, seenEver: [], dishStore: {}, imports: [], taste: {w: {}, mode: 'self', done: false}, aiTimes: [], firstCollect: null,
  plan: null, feed: null, lastWeek: null, access: null, fbq: [], apiLog: null, pricesAt: 0, pool: null,
  shop: {checked: {}, group: false, range: 'all', bought: {}, lastBought: null},
  ui: {tab: 'plan', day: 0, off: 0, open: {}, set: null}
});
let S;
function loadState(){try{return Object.assign(defaults(),JSON.parse(localStorage.getItem(KEY)||'{}'));}catch{return defaults();}}
S=MINI_APP?defaults():loadState();
function migrate() { // переход со старых версий: недостающие поля, старые пометки
  const d = defaults();
  ['settings', 'collect', 'marks', 'banned', 'taste', 'shop', 'ui'].forEach(k => { S[k] = Object.assign({}, d[k], S[k] || {}); });
  if (Array.isArray(S.marks.allergy) && S.marks.allergy.length) { S.settings.forbidden = [...new Set([...S.settings.forbidden, ...S.marks.allergy])]; }
  delete S.marks.allergy; delete S.marks.dislike;
  (S.people || []).forEach(p => { p.goal = safeGoal(p, p.goal); if (!p.wAt) p.wAt = Date.now();
    if (!p.work) { const a = +p.activity || 1.6; Object.assign(p, a < 1.5 ? {work: 'sit', trN: 0} : a < 1.7 ? {work: 'sit', trN: 3, trMin: 45, sport: 'mid'} : a < 1.85 ? {work: 'stand', trN: 4, trMin: 45, sport: 'mid'} : a < 2 ? {work: 'phys', trN: 0} : {work: 'phys', trN: 5, trMin: 60, sport: 'hard'}); } });
  S.rareLog = S.rareLog || [];
  S.analytics = S.analytics && S.analytics.v === 1 ? S.analytics : {v: 1, days: {}};
  S.analytics.days = S.analytics.days || {};
  S.collect.sectionsBySlot = S.collect.sectionsBySlot || {};
  let savedFridge; try { savedFridge=JSON.parse(localStorage.getItem(KEY) || '{}').fridge; } catch {}
  if(savedFridge?.v!==2)S.collect.homeOn=true;
  S.fridge=RacionPantry.create(savedFridge,S.collect.home || [],Object.values(ING));
  S.priceSources=Object.assign({selected:'catalog',stores:[],prices:{},channel:'store',region:'spb',market:null},S.priceSources||{});
  if(S.priceSources.selected==='seven')S.priceSources.selected='semishagoff';
  S.shop.itemPurchases=S.shop.itemPurchases||{};
  if(!Array.isArray(S.priceSources.stores))S.priceSources.stores=[];
  if(S.feed)S.feed.exhausted=false;
  S.ui.wishDates = [];
  delete S.ui.autoProgress;
  if (!S.srvDefault) { if (!S.settings.serverUrl) S.settings.serverUrl = DEFAULT_SERVER; S.srvDefault = 1; } // 0.8.4: адрес сервера по умолчанию (один раз)
  if ((S.themeV || 0) < 3) { S.previousTheme = S.theme; S.theme = 'garden'; S.themeV = 3; }
  if(!S.settings.botUrl)S.settings.botUrl='https://t.me/Moy_racionnbot';
  if(!MINI_APP)try{localStorage.removeItem('moy-racion-account-v1');localStorage.removeItem('moy-racion-login-v1');}catch{}
  S.marks.recent = S.marks.recent || {};
  if (S.srvDefault < 2) { if (S.settings.serverUrl.trim().replace(/\/$/, '') === OLD_SERVER) S.settings.serverUrl = DEFAULT_SERVER; S.srvDefault = 2; } // 0.9.2: старый адрес → переходник
  if (!Array.isArray(S.collect.sections) || !S.collect.sections.length) S.collect.sections = typeof S.collect.section === 'number' ? Array.from({length: S.collect.section + 1}, (_, i) => i) : [0, 1];
  delete S.collect.section; delete S.collect.cuisine;
  Object.keys(S.lib || {}).forEach(k => { if (!k.startsWith('any|')) delete S.lib[k]; }); // круги по кухням больше не нужны
  if (S.feed && S.feed.seen && !S.feed.v4) S.feed = null;
  delete S.settings.apiKey; delete S.lastSync; delete S.srvQueue;
}
migrate();
// при каждом открытии выбран сегодняшний день
S.ui.off = 0; if (S.plan) S.ui.day = Math.max(0, Math.min(S.plan.len - 1, Math.round((new Date(new Date().setHours(12, 0, 0, 0)) - new Date(S.plan.start + 'T12:00:00')) / 864e5)));
const save = () => {
  syncAnalytics();
  if(MINI_APP&&!telegramSession)return;
  let written=true;try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { written=false;if (!save.warned) { save.warned = true; toast('Не удалось сохранить данные на устройстве. Проверьте свободное место в браузере.'); } }
  schedulePool();return written;
};

/* ---------- Даты ---------- */
const DOW = ['Вс','Пн','Вт','Ср','Чт','Пт','Сб'];
const MON = ['янв','фев','мар','апр','мая','июн','июл','авг','сен','окт','ноя','дек'];
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; // локальная дата
const menuToday = (stamp=Date.now()) => new Date(Number(stamp)+2*3600e3).toISOString().slice(0,10); // День рациона: 01:00 МСК (UTC+3), независимо от часового пояса устройства
const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
function cycleStart(len) { // рацион начинается с сегодняшнего дня
  return menuToday();
}
const todayIdx = () => S.plan ? Math.round((new Date(menuToday() + 'T12:00:00') - new Date(S.plan.start + 'T12:00:00')) / 864e5) : 0;

/* ---------- Расчёт блюда ---------- */
function resolveDish(d) {
  return {id: d.id, name: d.name, types: d.types, time: d.time, diff: d.diff, cuisine: d.cuisine, rare: !!d.rare, steps: d.steps, salt: d.salt || 0, src: d.src || 'base',
    ing: d.ing.map(([id, g]) => Object.assign({}, ING[id], {g}))};
}
function nut(dish, factor = 1) {
  const cached=nutrientCache?.get(dish);if(cached)return Object.fromEntries(Object.entries(cached).map(([k,v])=>[k,v*factor]));
  const scale=nutrientCache?1:factor;
  const t = {kcal:0,p:0,f:0,c:0,fib:0,na:0,g:0,price:0};
  Object.keys(MICRO).forEach(k => t[k] = 0);
  dish.ing.forEach(i => {
    const q = i.g * scale / 100;
    ['kcal','p','f','c','fib','na', ...Object.keys(MICRO)].forEach(k => t[k] += (i[k] || 0) * q);
    t.g += i.g * scale; t.price += (i.price || 0) * i.g * scale / 1000;
  });
  if(nutrientCache){nutrientCache.set(dish,t);return Object.fromEntries(Object.entries(t).map(([k,v])=>[k,v*factor]));}
  return t;
}
/* ---------- Справочники v4: кухни, разделы сложности, аллергены ---------- */
const CUISINES = ['Русская', 'Средиземноморская', 'Европейская', 'Азиатская', 'Восточная'];
const SEC_TIME = [['15', 'минут'], ['30', 'минут'], ['60', 'минут'], ['∞', 'без лимита']]; // подписи на кнопках сложности
const SECTIONS = [['Простое', 'до 15 мин'], ['Среднее', 'до 30 мин'], ['Сложное', 'до часа'], ['Шедевр', 'любое время']];
// Reviewed recipe waits. Positive numbers are a lower bound, not an exact total; -1 means overnight.
const RECIPE_WAIT_MIN = Object.freeze({"adzhika_domashnyaya_2344":60,"baklazhan_bolgarski_4837":120,"barley_mushroom_veg_7713":120,"bean_pomegranate_salad_4832":360,"beans_carrot_stew_3030":360,"beans_mushroom_tomato_7788":360,"beans_on_toast_8822":-1,"beans_rice_corn_4847":-1,"beans_sesame_s2_8809":240,"beans_sweet_potato_2552":360,"berry_jelly_honey_3266":180,"berry_oat_almond_2062":10,"bf_pearl_barley_mushroom_bake_1892":120,"black_beans_pepper_4834":-1,"cabbage_beans_paprika_4869":360,"chia_mango_3611":120,"chia_pudding_berries_5817":120,"chia_puding_s_malinoj_15646":120,"chickpea_mash_4193":240,"chili_beans_corn_4845":-1,"chili_colorado_beef_7713":360,"chili_con_carne_5162":360,"corn_bean_lime_2845":240,"couscous_veg_maroc_5011":-1,"dried_fruit_bar_2964":30,"egyptian_tamiya_7114":480,"enchiladas_chicken_beans_4848":360,"fasol_griby_4855":-1,"ful_medames_1507":-1,"ful_medames_5513":480,"gigantes_beans_7714":-1,"gigantes_plaki_1496":-1,"gigantes_plaki_7041":480,"gigantes_plaki_7302":-1,"gigantes_plaki_9438":-1,"hrvatska_fasol_7744":480,"idli_chutney_7218":480,"kapusta_fasol_4851":-1,"kassule_s_utkoy_7732":360,"korean_carrot_7201":60,"koulslo_yogurt_2042":15,"kurica_fasol_tomat_2947":-1,"lobio_oreh_1234":-1,"lobio_red_beans_2203":-1,"lobio_walnut_cilantro_4850":360,"mango_yogurt_honey_9426":10,"marin_mushrooms_7481":120,"marinated_zucchini_6042":30,"mexican_breakfast_8816":-1,"mexican_corn_soup_2404":-1,"mexican_peppers_3374":240,"mexico_eggs_4824":480,"minestrone_italian_9145":360,"mushrooms_beans_tomato_8088":-1,"mushrooms_marinated_7052":120,"oat_apricot_balls_2073":20,"oat_energy_balls_6207":20,"overnight_ovsyanka_5572":360,"pea_puree_onion_5510":120,"pearl_barley_prunes_carrot_5523":120,"peas_stew_onion_7812":240,"perlovka_veshenki_7734":60,"persimmon_smoothie_7302":360,"pkhali_green_beans_7391":30,"plov_beans_pumpkin_7724":360,"polezniy_zavtrak_7323":-1,"pollock_beans_4848":-1,"pollock_pea_stew_3748":240,"porotos_granados_5520":360,"puding_iz_semjan_chia_s_grushej_3149":120,"pumpkin_barley_mush_7229":120,"quesadilla_beans_cheese_5283":-1,"s1_milk_banana_cinnamon_7422":10,"sardine_bean_toast_8815":-1,"shampinyony_marin_7766":30,"skyr_bran_berries_5505":10,"spicy_beans_spinach_5848":-1,"sup_fasol_4832":-1,"svekolnik_6033":20,"turkey_beans_tomato_8422":-1,"turkey_chili_beans_4849":360,"tushenaya_indeika_fasol_2938":-1,"veg_bean_ragout_7719":360,"veg_chili_6612":360,"white_bean_smoky_soup_4863":360});
const recipeWait = d => Object.hasOwn(RECIPE_WAIT_MIN,d.id) ? RECIPE_WAIT_MIN[d.id] : null;
const knownTimeBound = d => recipeWait(d)===-1?Infinity:Math.max(d.time,recipeWait(d)??0);
const durationSection = (t, diff) => t <= 15 && diff <= 2 ? 0 : t <= 30 && diff <= 5 ? 1 : t <= 60 && diff <= 7 ? 2 : 3;
const sectionOf = d => Math.max(d.section ?? durationSection(d.time,d.diff),durationSection(knownTimeBound(d),d.diff));
const recipeTimeText = d => recipeWait(d)===-1?'Замочить или оставить на ночь':recipeWait(d)?'Ожидание от '+recipeWait(d)+' мин':d.time+' мин';
const recipeTimeFact = d => '<div><em>'+(recipeWait(d)!=null?'Подготовка':'Готовка')+'</em><b>'+recipeTimeText(d)+'</b></div>';

// Проверяем и раздел сервера, и реальные пределы: ошибочная метка «15 минут» не пропустит 25-минутное блюдо.
const SELECTION_ARCHIVE = new Set(["adzhika_domashnyaya_2344","baklazhan_bolgarski_4837","barley_mushroom_veg_7713","bean_pomegranate_salad_4832","beans_carrot_stew_3030","beans_mushroom_tomato_7788","beans_on_toast_8822","beans_rice_corn_4847","beans_sesame_s2_8809","beans_sweet_potato_2552","berry_jelly_honey_3266","berry_oat_almond_2062","bf_pearl_barley_mushroom_bake_1892","black_beans_pepper_4834","cabbage_beans_paprika_4869","chia_mango_3611","chia_pudding_berries_5817","chia_puding_s_malinoj_15646","chickpea_mash_4193","chili_beans_corn_4845","chili_colorado_beef_7713","chili_con_carne_5162","corn_bean_lime_2845","couscous_veg_maroc_5011","dried_fruit_bar_2964","egyptian_tamiya_7114","enchiladas_chicken_beans_4848","fasol_griby_4855","ful_medames_1507","ful_medames_5513","gigantes_beans_7714","gigantes_plaki_1496","gigantes_plaki_7041","gigantes_plaki_7302","gigantes_plaki_9438","hrvatska_fasol_7744","idli_chutney_7218","kapusta_fasol_4851","kassule_s_utkoy_7732","korean_carrot_7201","koulslo_yogurt_2042","kurica_fasol_tomat_2947","lobio_oreh_1234","lobio_red_beans_2203","lobio_walnut_cilantro_4850","mango_yogurt_honey_9426","marin_mushrooms_7481","marinated_zucchini_6042","mexican_breakfast_8816","mexican_corn_soup_2404","mexican_peppers_3374","mexico_eggs_4824","minestrone_italian_9145","mushrooms_beans_tomato_8088","mushrooms_marinated_7052","oat_apricot_balls_2073","oat_energy_balls_6207","overnight_ovsyanka_5572","pea_puree_onion_5510","pearl_barley_prunes_carrot_5523","peas_stew_onion_7812","perlovka_veshenki_7734","persimmon_smoothie_7302","pkhali_green_beans_7391","plov_beans_pumpkin_7724","polezniy_zavtrak_7323","pollock_beans_4848","pollock_pea_stew_3748","porotos_granados_5520","puding_iz_semjan_chia_s_grushej_3149","pumpkin_barley_mush_7229","quesadilla_beans_cheese_5283","s1_milk_banana_cinnamon_7422","sardine_bean_toast_8815","shampinyony_marin_7766","skyr_bran_berries_5505","spicy_beans_spinach_5848","sup_fasol_4832","svekolnik_6033","turkey_beans_tomato_8422","turkey_chili_beans_4849","tushenaya_indeika_fasol_2938","veg_bean_ragout_7719","veg_chili_6612","white_bean_smoky_soup_4863"]);
const PRIMARY_HEAT = Object.freeze([['stove','Нет плиты'],['oven','Нет духовки']]);
const heatAvailable = equipment => PRIMARY_HEAT.some(([k])=>(equipment||['stove']).includes(k));
function cookingFits(d, slot) {
  if(!heatAvailable(S.settings.equipment)||SELECTION_ARCHIVE.has(d.id))return false;
  if(Number.isInteger(d.equipmentMask)){
    const mask=(S.settings.equipment||['stove']).reduce((n,k)=>n|(({stove:1,oven:2,microwave:4,multicooker:8,steamer:16,blender:32,toaster:64})[k]||0),0);
    if((mask&d.equipmentMask)!==d.equipmentMask)return false;
  }
  if(onDemandMode()) {
    const f=onDemandSettings(),m=pattern()[slot]?.[0],t=f.time[m];
    return f.stove&&Number.isFinite(d.time)&&d.time>=0&&(t==null||knownTimeBound(d)<=t)&&Number.isFinite(d.diff)&&d.diff>=0&&(f.difficulty==null||d.diff<=f.difficulty);
  }
  const selected = secs(slot), section = sectionOf(d), limits = [[15, 2], [30, 5], [60, 7], [Infinity, Infinity]];
  if (!selected.includes(section) || !limits[section]) return false;
  const [time, diff] = limits[section];
  return Number.isFinite(d.time) && d.time >= 0 && knownTimeBound(d) <= time && Number.isFinite(d.diff) && d.diff >= 0 && d.diff <= diff;
}
const ALLERGENS = [['milk', 'Молоко (белок)'], ['lactose', 'Лактоза'], ['eggs', 'Яйца'], ['nuts', 'Орехи'], ['peanut', 'Арахис'], ['fish', 'Рыба'], ['seafood', 'Морепродукты'], ['gluten', 'Глютен'], ['soy', 'Соя'], ['sesame', 'Кунжут'], ['citrus', 'Цитрусы']];
const ALG_ING = {milk: ['cottage', 'yogurt', 'kefir', 'milk', 'cheese', 'sourcream', 'butter'], lactose: ['cottage', 'yogurt', 'kefir', 'milk', 'sourcream'], eggs: ['eggs'], nuts: ['walnuts', 'almonds'], fish: ['salmon', 'mackerel', 'cod', 'tuna'], gluten: ['oat', 'bulgur', 'pasta', 'bread', 'lavash'], soy: ['tofu'], citrus: ['lemon', 'orange']};
const ALG_RX = {milk: /молок|творог|йогурт|кефир|сыр|сметан|сливк|сливочн/i, lactose: /молок|творог|йогурт|кефир|сметан|сливк/i, eggs: /яйц|яич/i, nuts: /орех|миндал|фундук|кешью|фисташ|пекан/i, peanut: /арахис/i,
  fish: /рыб|лосос|сёмг|семг|скумбр|треск|тунец|судак|минтай|сельд|форел|горбуш/i, seafood: /кревет|кальмар|мидии|краб|морепрод|гребеш/i, gluten: /пшен|мука|хлеб|макарон|паста|булгур|лаваш|манк|ячмен|ржан|овсян|кускус/i,
  soy: /соя|соев|тофу/i, sesame: /кунжут|тахин/i, citrus: /лимон|апельсин|мандарин|грейпфрут|лайм/i};
const hasAllergen = (d, a) => Array.isArray(d.allergens) ? d.allergens.includes(a) || d.ing.some(i => (i.allergens || []).includes(a)) : d.ing.some(i => (ALG_ING[a] || []).includes(i.id) || ALG_RX[a].test(i.name));
const nameKey = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^а-яa-z0-9]/g, '');
const isBanned = d => S.banned.ids.includes(d.id) || S.banned.names.includes(nameKey(d.name));
const dishFlags = d => d.ing.map(i => i.flags || '').join('');
function allowedByDiet(d) {
  if (hasRisky(d)) return false;
  const fl = dishFlags(d), diet = S.settings.diet, txt = d.ing.map(i => i.name).join(' ');
  if (diet === 'veg' && (/[mf]/.test(fl) || /куриц|говяд|свин|индейк|рыб/i.test(txt))) return false;
  if (diet === 'vegan' && (/[mfdeh]/.test(fl) || /куриц|говяд|свин|индейк|рыб|молок|сыр|яйц|мёд/i.test(txt))) return false;
  if (diet === 'pesc' && (/m/.test(fl) || /куриц|говяд|свин|индейк/i.test(txt))) return false;
  if(diet==='nofish'&&/f/.test(fl))return false;
  if(diet==='nodairy'&&/d/.test(fl))return false;
  if(diet==='noeggs'&&/e/.test(fl))return false;
  if (diet === 'nopork' && (/p/.test(fl) || /свин|бекон|ветчин|сало/i.test(txt))) return false;
  if ((S.settings.allergens || []).some(a => hasAllergen(d, a))) return false;
  const bad = S.settings.forbidden.map(forbidRx).filter(Boolean);
  if (bad.some(rx => rx === 'spicy' ? d.spicy >= 2 || d.ing.some(i => /чили|острый перец|халапеньо/i.test(i.name)) : rx.test(d.name) || d.ing.some(i => rx.test(i.name)))) return false;
  return true;
}
// «не люблю»: слово без окончания и синонимы («грибы» — и «с грибами», и «шампиньоны»)
const FORBID_SYN = {'грибы': 'гриб|шампинь|вёшенк|вешенк|опят|лисичк', 'лук': 'лук(?!ов)', 'оливки': 'оливк|маслин', 'баклажаны': 'баклаж', 'кинза': 'кинз', 'печень': 'печен', 'свинина': 'свин|бекон|сало|ветчин', 'тофу': 'тофу', 'чеснок': 'чеснок', 'острое': 'spicy'};
function forbidRx(s) {
  const w = String(s || '').toLowerCase().trim().replace(/ё/g, 'е'); if (!w) return null;
  const syn = FORBID_SYN[w]; if (syn === 'spicy') return 'spicy';
  const stem = w.length > 4 ? w.replace(/(ами|ями|ы|и|а|я|ов|ей|ь)$/, '') : w;
  return new RegExp(syn || stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/е/g, '[её]'), 'i');
}

/* ---------- Безопасность питания (docs/NUTRITION_SAFETY.md): всё считается по главному едоку ---------- */
const SAFE = {na_meal: {b: 400, l: 400, d: 400, s: 150}, na_day: 1000, na_day_big: 1300, ret_day: 3000, sugar_meal: 10, d_day: 100, fe_day: 45, vc_day: 2000}; // натрий — только из продуктов, соль по вкусу (14.10)
const RISKY_ING = ['liver']; // печень — убрана из подбора (С1.1)
const ANIMAL = /[mfde]/;
const caDay = () => S.people.some(p => p.age > 50) ? 2000 : 2500;
function mainEaterIdx() { let k = 0, e = -1; S.people.forEach((p, i) => { const x = personTargets(p).E; if (x > e) { e = x; k = i; } }); return k; }
const mainEater = () => S.people[mainEaterIdx()];
const naDayE = E => Math.max(SAFE.na_day, 0.5 * E), feDayE = E => Math.max(SAFE.fe_day, 15 * E / 1000); // пределы растут с калориями (решения 15.10 (3))
const naDay = () => naDayE(personTargets(mainEater()).E);
const naMeal = type => { const b = SAFE.na_meal[type] || 400; return Math.max(b, b * personTargets(mainEater()).E / 2000); };
const eaterFactor = (dish, slotIdx) => portionScale(nut(dish), pattern()[slotIdx][0], personTargets(mainEater()).E * pattern()[slotIdx][2] / 100);
const stepsOf = d => { const st = (d.steps || []).slice(); if ((d.salt || d.saltOrig) && !st.some(t => /по вкусу/i.test(t))) st.push('Посолите по вкусу.'); return st; };
const hasRisky = d => d.ing.some(i => RISKY_ING.includes(i.id));
function perBase(d) { // вещества с пределом на одну базовую порцию (соль отдельно)
  if (d._pb && d._pb.salt === d.salt) return d._pb;
  const b = d.base || {}, t = {naIng: 0, ret: 0, sugar: 0, d: 0, ca: 0, fe: 0, vc: 0, sfa: +b.sfa || 0, noNa: false};
  d.ing.forEach(i => { const q = i.g / 100; if (i.na == null) t.noNa = true; t.naIng += (i.na || 0) * q; if (ANIMAL.test(i.flags || '')) t.ret += (i.va || 0) * q;
    if (i.id === 'honey' || /h/.test(i.flags || '')) t.sugar += (i.c || 0) * q; t.d += (i.d || 0) * q; t.ca += (i.ca || 0) * q; t.fe += (i.fe || 0) * q; t.vc += (i.vc || 0) * q; });
  if (b.na != null) { t.naIng = b.na; t.noNa = false; } // данные сервера — главнее (соль = 0, по вкусу)
  if (b.ret != null) t.ret = b.ret; if (b.sugar_add != null) t.sugar = b.sugar_add;
  Object.defineProperty(d, '_pb', {value: Object.assign(t, {salt: d.salt}), enumerable: false, configurable: true, writable: true});
  return t;
}
function eaterIntake(d, slotIdx) { const f = eaterFactor(d, slotIdx), b = perBase(d), n = nut(d); return {na: b.naIng * f, ret: b.ret * f, sugar: b.sugar * f, d: b.d * f, ca: b.ca * f, fe: b.fe * f, vc: b.vc * f, sfa: b.sfa * f, p: n.p * f, fib: n.fib * f}; }
function eaterDay(day, except) { // что главный едок уже получает за день (пропущенные приёмы не вычитаются — запас)
  const t = {na: 0, ret: 0, sugar: 0, d: 0, ca: 0, fe: 0, vc: 0, sfa: 0, p: 0, fib: 0};
  S.plan.days[day].slots.forEach((sl, i) => { if (!sl || i === except || sl.unsafe) return; const x = eaterIntake(sl.dish, i); Object.keys(t).forEach(k => t[k] += x[k]); });
  return t;
}
function safeFit(dish, day, slotIdx) { // Р5: можно ли поставить блюдо в этот приём; соль уменьшается до предела
  if (!dish || !S.plan || !S.plan.days[day]) return {ok: false, why: 'nodata'};
  if (hasRisky(dish)) return {ok: false, why: 'risky'};
  const b = perBase(dish); if (b.noNa) return {ok: false, why: 'nodata'};
  const type = pattern()[slotIdx][0], f = eaterFactor(dish, slotIdx), u = eaterDay(day, slotIdx);
  const naIng = b.naIng * f;
  if (naIng > naMeal(type) + 1e-6 || u.na + naIng > naDay() + 1e-6) return {ok: false, why: 'na'};
  if (u.ret + b.ret * f > SAFE.ret_day) return {ok: false, why: 'ret'};
  if (b.sugar * f > SAFE.sugar_meal) return {ok: false, why: 'sugar'};
  if (u.d + b.d * f > SAFE.d_day) return {ok: false, why: 'd'};
  if (u.ca + b.ca * f > caDay()) return {ok: false, why: 'ca'};
  if (u.fe + b.fe * f > feDayE(personTargets(mainEater()).E)) return {ok: false, why: 'fe'};
  if (u.vc + b.vc * f > SAFE.vc_day) return {ok: false, why: 'vc'};
  const E = personTargets(mainEater()).E, eMeal = E * pattern()[slotIdx][2] / 100;
  if (u.sugar + b.sugar * f > 0.1 * E / 4 + 1e-6) return {ok: false, why: 'sugar'};
  if (b.sfa * f > 0.1 * eMeal / 9 + 1e-6 || u.sfa + b.sfa * f > 0.1 * E / 9 + 1e-6) return {ok: false, why: 'sfa'};
  const w = weekLeft(day, slotIdx), m = weekMarks(dish);
  if ((m.rare && w.rare_ok < 1) || (m.fish && w.fish_left < 1) || m.egg * f > w.eggs_left * 55 + 1e-6 || m.red * f > w.redmeat_g_left + 1e-6) return {ok: false, why: 'week'};
  return {ok: true};
}
const RED_RX = /говяд|свинин|баранин|телят|ягнят/i, TUNA_RX = /тунец|тунц/i;
function weekMarks(d) { // частоты недели на базовую порцию: рыба, тунец, яйца (г), красное мясо (г)
  if (d._wm) return d._wm; const o = {fish: false, rare: !!d.rare || (Array.isArray(d.risk) && (d.risk.includes('rare') || d.risk.includes('tuna'))), egg: 0, red: 0};
  d.ing.forEach(i => { const fl = i.flags || '';
    if (/f/.test(fl) || ALG_RX.fish.test(i.name)) o.fish = true; if (i.id === 'tuna' || TUNA_RX.test(i.name) || +i.rare === 1) o.rare = true;
    if (/e/.test(fl) || i.id === 'eggs' || /яйц|яич/i.test(i.name)) o.egg += i.g; if (/p/.test(fl) || i.id === 'beef' || RED_RX.test(i.name)) o.red += i.g; });
  Object.defineProperty(d, '_wm', {value: o, enumerable: false, configurable: true, writable: true}); return o;
}
function weekLeft(day, slotIdx) { // остатки частот недели рациона у главного едока (рыба 2, тунец 1, яйца 7 шт., красное мясо 500 г)
  const w = {fish: 0, rare: 0, egg: 0, red: 0};
  S.plan.days.forEach((dd, di) => dd.slots.forEach((sl, i) => { if (!sl || (di === day && i === slotIdx) || sl.unsafe) return; const m = weekMarks(sl.dish), f = eaterFactor(sl.dish, i);
    if (m.fish) w.fish++; if (m.rare) w.rare++; w.egg += m.egg * f; w.red += m.red * f; }));
  const dd = addDays(S.plan.start, day), recent = (S.rareLog || []).some(x => Math.abs((new Date(dd + 'T12:00:00') - new Date(x + 'T12:00:00')) / 864e5) < 30);
  const rare_ok = w.rare >= 1 || recent ? 0 : 1; // редкое блюдо (и тунец) — не чаще раза в 30 дней
  return {liver_ok: 0, rare_ok, tuna_ok: rare_ok, fish_left: Math.max(0, 2 - w.fish), eggs_left: Math.max(0, 7 - w.egg / 55), redmeat_g_left: Math.max(0, 500 - w.red)};
}
function weekDeficits() { // дефициты недели по самому нуждающемуся (только внутри расчёта и в запросе к серверу)
  if (!S.plan) return [];
  const pat = pattern(), keys = ['vc', 'k', 'fe', 'ca', 'd', 'b12', 'mg', 'fol', 'n3', 'fib'], got = S.people.map(() => ({})); let share = 0;
  S.plan.days.forEach(dd => dd.slots.forEach((sl, i) => { if (!sl) return; share += pat[i][2] / 100; const n = nut(sl.dish);
    S.people.forEach((p, j) => { const q = portionScale(n,pat[i][0],personTargets(p).E * pat[i][2]/100); keys.forEach(k => got[j][k] = (got[j][k] || 0) + (n[k] || 0) * q); }); }));
  if (share < 1) return [];
  return keys.filter(k => S.people.some((p, j) => { const norm = k === 'fib' ? personTargets(p).fib : microNorm(p, S.settings.norms)[k]; return norm && got[j][k] < 0.9 * norm * share; }));
}
const ADDONS = [['kefir', 200], ['cottage', 100], ['yogurt', 150], ['tofu', 100], ['almonds', 20], ['seeds', 20], ['beans', 100]];
let addonMemo = {k: '', v: []};
function planAddons() { // И5: личные добавки — обычные продукты человеку, у которого за неделю отстают кальций или белок (без объяснений)
  if (!S.plan) return [];
  const key = JSON.stringify([S.plan.days.map(d => d.slots.map(sl => sl ? sl.dish.id + (sl.unsafe ? '!' : '') + (sl.status||'') : '')), S.people, S.settings.diet, S.settings.allergens, S.settings.forbidden, S.plan.meals, weeklyBudget(), S.priceSources?.selected, S.priceSources?.market?.version,S.priceSources?.prices]);
  if (addonMemo.k === key) return addonMemo.v;
  const pat = pattern(), list = ADDONS.map(([id, g]) => ING[id] && {id, g, d: {id: 'add_' + id, name: ING[id].name, types: 's', ing: [Object.assign({}, ING[id], {g})]}}).filter(a => a && allowedByDiet(a.d));
  const wk = S.people.map(() => ({ca: 0, p: 0, share: 0})), out = [];
  S.plan.days.forEach((dd, day) => {
    const res = []; out.push(res);let extraSpend=0;const cap=onDemandMode()&&weeklyBudget()>0?weeklyBudget()/7:Infinity;const dayBase=Number.isFinite(cap)?familyDayPrice(day):0;
    const dayT = S.people.map(() => ({na: 0, ret: 0, ca: 0, fe: 0, d: 0}));
    dd.slots.forEach((sl, i) => { if (!sl || sl.unsafe) return; const n = nut(sl.dish), b = perBase(sl.dish);
      S.people.forEach((p, j) => { const q = portionScale(n,pat[i][0],personTargets(p).E * pat[i][2]/100); wk[j].ca += n.ca * q; wk[j].p += n.p * q; wk[j].share += pat[i][2] / 100;
        dayT[j].na += b.naIng * q; dayT[j].ret += b.ret * q; dayT[j].ca += b.ca * q; dayT[j].fe += b.fe * q; dayT[j].d += b.d * q; }); });
    if (!dd.slots.every(Boolean)) return; // только для собранного дня
    S.people.forEach((p, j) => {
      const t = personTargets(p), caN = microNorm(p, S.settings.norms).ca, w = wk[j], lag = () => w.ca < 0.9 * caN * w.share || w.p < 0.9 * t.P * w.share;
      let n = 0;
      for (const a0 of list) { if (n >= 1 || !lag()) break;
        const per = (ING[a0.id].kcal || 1) / 100, step = a0.g >= 100 ? 50 : 10, g = Math.min(a0.g, Math.floor(0.05 * t.E / per / step) * step); // не больше 5 % энергии дня
        if (g < (a0.g >= 100 ? 100 : 15)) continue;
        const a = {id: a0.id, g, d: {id: a0.d.id, name: a0.d.name, types: 's', ing: [Object.assign({}, ING[a0.id], {g})]}};
        const x = nut(a.d), b = perBase(a.d), T = dayT[j],addPrice=a.d.ing.reduce((sum,i)=>sum+(storeIngredient(i).price||0)*i.g/1000,0);
        if(dayBase+extraSpend+addPrice>cap+1e-7)continue;
        if (T.na + b.naIng > naDayE(t.E) || T.ret + b.ret > SAFE.ret_day || T.ca + b.ca > caDay() || T.fe + b.fe > feDayE(t.E) || T.d + b.d > SAFE.d_day) continue;
        T.na += b.naIng; T.ret += b.ret; T.ca += b.ca; T.fe += b.fe; T.d += b.d; w.ca += x.ca; w.p += x.p;
        res.push({pid: p.id, name: p.name, ing: a.d.ing[0], g: a.g, n: x});extraSpend+=addPrice; n++; }
    });
  });
  addonMemo = {k: key, v: out}; return out;
}
const amountTxt = (i, g) => i.unit === 'ml' ? (g >= 1000 ? g / 1000 + ' л' : g + ' мл') : g + ' г';
function withSalt(d) { // соль по вкусу: старые копии с уменьшенной солью возвращаются к исходному блюду
  if (d.saltOrig == null) return d; const c = Object.assign({}, d, {salt: d.saltOrig}); delete c.saltOrig; return c;
}
function safePlace(day, slotIdx, dish, extra) { // ставит блюдо только после проверки; возвращает false и причину, если нельзя
  if(monthlyMode()&&(!monthlyHas(dish?.id)||!weekGrantValid()||day>=weekGrant.days))return {ok:false,why:'Для добавления нужен действующий ключ и дата в пределах доступа.'};
  if (!dish || !dish.types.includes(pattern()[slotIdx][0]) || !cookingFits(dish, slotIdx)) return {ok: false, why: 'Блюдо не подходит под выбранный приём, время готовки или сложность.'};
  const r = safeFit(dish, day, slotIdx); if (!r.ok) return r;
  if(!familyBudgetFits(dish,day,slotIdx))return {ok:false,why:'budget',message:'Блюдо не укладывается в оставшийся дневной бюджет семьи.'};
  S.plan.days[day].slots[slotIdx] = Object.assign({dish: withSalt(dish), status: null}, extra || {});
  return r;
}
function auditPlanSafety() { // при открытии: пересчитать соль и пометить небезопасные блюда рациона
  if (!S.plan) return;
  S.plan.days.forEach((dd, day) => dd.slots.forEach((sl, i) => { if (sl) delete sl.unsafe; }));
  S.plan.days.forEach((dd, day) => dd.slots.forEach((sl, i) => {
    if (!sl) return; sl.dish = withSalt(sl.dish);
    const r = safeFit(sl.dish, day, i); if (!r.ok) sl.unsafe = r.why;
  }));
}

/* ---------- План и цели семьи ---------- */
function mealsCount() {
  if (!S.settings.mealsAuto) return S.settings.meals;
  const avg = S.people.reduce((s, p) => s + personTargets(p).pk, 0) / Math.max(1, S.people.length);
  return avg < 1.0 ? 3 : avg <= 1.5 ? 4 : 5;
}
const pattern = () => PATTERNS[S.plan ? S.plan.meals : mealsCount()];
function familyDay() {
  const t = {E:0,P:0,F:0,C:0,fib:0,sat:0,sugar:0};
  S.people.forEach(p => { const x = personTargets(p); Object.keys(t).forEach(k => t[k] += x[k]); });
  return t;
}
function portions(slotIdx) { // доля блюда на каждого человека
  const sh = pattern()[slotIdx][2] / 100;
  return S.people.map(p => ({id: p.id, name: p.name, kcal: personTargets(p).E * sh}));
}
// Provisional limits refer to ingredient weights, not nutritional guidelines or cooked yield.
const PORTION_INPUT_CAP = Object.freeze({b:450,l:550,d:550,s:250});
const PORTION_CLASS_KCAL = Object.freeze({b:[400,550],l:[450,650],d:[400,600],s:[150,275]});
function portionScale(base, meal, targetKcal) {
  if(!(base?.kcal>0)||!(base?.g>0)||!(targetKcal>0))return 0;
  const maxScale=portionBand(base,meal)==='light'?1.35:2.5;
  return Math.min(maxScale,targetKcal/base.kcal,(PORTION_INPUT_CAP[meal]??550)/base.g);
}
function portionBand(base, meal) {
  if(!(base?.kcal>0)||!(base?.g>0)||!PORTION_CLASS_KCAL[meal])return null;
  const kcal=base.kcal*Math.min(1,PORTION_INPUT_CAP[meal]/base.g),[light,hearty]=PORTION_CLASS_KCAL[meal];
  return kcal<light?'light':kcal<hearty?'medium':'hearty';
}
const PORTION_LABEL={light:'Лёгкое',medium:'Среднее',hearty:'Сытное'};
function recipeEquipmentMarks(mask) {
  if(!Number.isInteger(mask)||mask<0||mask>127)return null;
  return [['Плита',1],['Духовка',2],['Мультиварка',8]].map(([label,bit])=>({label,required:!!(mask&bit)}));
}
function portionNeeds(base,meal,targets) {
  return targets.map(x=>{
    const target=Number.isFinite(x.kcal)&&x.kcal>0?x.kcal:0,f=portionScale(base,meal,target);
    const kcal=f?f*base.kcal:0;
    return {f,kcal,missingKcal:Math.max(0,target-kcal)};
  });
}
function individualMealPenalty(base,meal,targets) {
  if(!(base?.kcal>0)||!(base?.g>0))return 1.25;
  const active=targets.filter(x=>x.kcal>0);
  const ratios=portionNeeds(base,meal,active).map((x,i)=>x.missingKcal/active[i].kcal);
  return 1.25*(ratios.length?ratios.reduce((a,b)=>a+b,0)/ratios.length:0);
}
function slotFactor(dish, slotIdx) {
  const base=nut(dish),meal=pattern()[slotIdx][0];
  return portions(slotIdx).map(x=>portionScale(base,meal,x.kcal));
}
const famFactor = (dish, slotIdx) => slotFactor(dish, slotIdx).reduce((a, b) => a + b, 0);

function newPlan() {
  const weekly=weeklyBudget();
  const len = S.settings.planLen, meals = mealsCount();
  S.settings.weeklyBudget=weekly;S.collect.budget=weekly*len/7;
  S.plan = {start: cycleStart(len), len, meals, days: Array.from({length: len}, () => ({slots: Array(meals).fill(null)}))};
  S.feed = null; S.shop.checked = {};
}
function rollWeek() { // лента: рацион всегда на 7 дней с сегодняшнего, прошедшие дни уходят в историю
  if (!S.plan) return;
  const off = todayIdx(); if (!off) return;
  const m = S.plan.meals, empty = () => ({slots: Array(m).fill(null)});
  if (off < 0) { // рацион начинался позже сегодняшнего (старый цикл со вторника) — добавляем дни с сегодняшнего
    const add = Math.min(-off, S.plan.len); S.plan.days = Array.from({length: add}, empty).concat(S.plan.days).slice(0, S.plan.len);
    S.plan.start = menuToday(); S.feed = null; S.ui.day = 0; S.ui.off = 0; save(); return; }
  syncAnalytics();
  const past = S.plan.days.slice(0, Math.min(off, S.plan.len));
  let H = S.lastWeek;
  if (!H || H.meals !== m || !Array.isArray(H.days)) H = {start: S.plan.start, len: 0, meals: m, days: []};
  else { const gap = Math.round((new Date(S.plan.start + 'T12:00:00') - new Date(addDays(H.start, H.days.length) + 'T12:00:00')) / 864e5);
    if (gap < 0 || gap > 7) H = {start: S.plan.start, len: 0, meals: m, days: []}; else for (let k = 0; k < gap; k++) H.days.push(empty()); }
  past.forEach((d, k) => { H.days.push(d); if (d.slots.some(sl => sl && weekMarks(sl.dish).rare)) { S.rareLog = (S.rareLog || []).concat(addDays(S.plan.start, k)).filter(x => x >= addDays(S.plan.start, -40)); } });
  const extra = Math.max(0, H.days.length - 7); if (extra) { H.days = H.days.slice(extra); H.start = addDays(H.start, extra); }
  H.len = H.days.length; S.lastWeek = H;
  const keep = S.plan.days.slice(off); while (keep.length < S.plan.len) keep.push(empty());
  S.plan.days = keep; S.plan.start = menuToday();
  S.feed = null; S.ui.day = 0; S.ui.off = 0;
  const b = S.shop.bought || {}; Object.keys(b).forEach(k => { if (k < addDays(S.plan.start,-7)) delete b[k]; }); S.shop.bought = b;
  save();
}

/* ---------- Подбор блюда: цели приёма и здоровье ---------- */
function slotTarget(day, slotIdx) {
  const fam = familyDay(), pat = pattern(), dd = S.plan.days[day];
  let eatenP = 0, eatenF = 0, eatenFib = 0, eatenE = 0, remP = 0;
  pat.forEach((m, i) => { const sl = dd.slots[i];
    if (sl && i !== slotIdx) { const n = nut(sl.dish, famFactor(sl.dish, i)); eatenE += n.kcal; eatenP += n.p; eatenF += n.f; eatenFib += n.fib; }
    else remP += m[3]; });
  const sh = pat[slotIdx][2] / 100, remE = Math.max(1, fam.E - eatenE);
  const E = fam.E * sh;
  const P = Math.max(0, fam.P - eatenP) * (pat[slotIdx][3] / remP);
  const F = Math.max(0, fam.F - eatenF) * (E / remE);
  const fib = Math.max(0, fam.fib - eatenFib) * (E / remE);
  return {E, P, F, C: Math.max(0, (E - 4 * P - 9 * F) / 4), fib};
}
const allSlots = () => S.plan ? [].concat(...S.plan.days.map(d => d.slots)).filter(Boolean) : [];
const usedInPlan = id => allSlots().some(s => s.dish.id === id && !s.leftover);
function scoreDish(d, tg) {
  const n = nut(d), k = n.kcal || 1, te = tg.E || 1;
  let s = Math.abs(n.p * 4 / k - tg.P * 4 / te) * 3 + Math.abs(n.f * 9 / k - tg.F * 9 / te) * 1.5 + Math.abs(n.fib / k - tg.fib / te) * 400;
  if (!noTaste) s -= (S.taste.w[d.cuisine] || 0) * 0.2;
  if (S.marks.like.includes(d.name)) s -= 0.08;
  if (d.rare) s += 0.15;
  return s + Math.random() * 0.1;
}
/* Норма приёма (уровень 1 фильтра здоровья): натрий и белок на всю семью после подгонки порций */
function healthOk(d, slotIdx, tg) {
  const type = pattern()[slotIdx][0], n = nut(d, famFactor(d, slotIdx)), ppl = S.people.length;
  if (type !== 's' && n.p < tg.P * 0.45) return false;
  return true;
}
/* ---------- Бюджет (ARCHITECTURE §5) ---------- */
const BUDGET_SHARE = {3: {b: 28, l: 44, d: 28}, 4: {b: 25, l: 40, s: 10, d: 25}, 5: {b: 25, l: 40, s: 5, d: 25}};
const famK = () => Math.max(0.5, S.people.reduce((s, p) => s + personTargets(p).E, 0) / 2000); // число «базовых людей»
const dishCost = d => d.cost != null ? d.cost : nut(d).price; // цена базовой порции, ₽
const famCost = (d,slotIdx) => Number.isInteger(slotIdx)?nut(d,famFactor(d,slotIdx)).price:dishCost(d)*famK(); // стоимость фактических порций, если известен приём
function weeklyBudget(){return S.settings.weeklyBudget??((+S.collect.budget||0)*7/(S.plan?.len||S.settings.planLen||7));}
const baseBudget = () => (+S.collect.budget || 0) / famK(); // бюджет на базового человека на период рациона
function budgetLeft() { // остаток на базового человека: бюджет минус cost всех взятых блюд рациона
  if (!S.plan) return baseBudget();
  return baseBudget() - allSlots().reduce((s, sl) => s + dishCost(sl.dish), 0);
}
function mealsLeft() { const out = {}; if (!S.plan) return out; const pat = pattern(); S.plan.days.forEach(d => d.slots.forEach((sl, i) => { if (!sl) { const t = pat[i][0]; out[t] = (out[t] || 0) + 1; } })); return out; }
const lowBudget = () => +S.collect.budget > 0 && baseBudget() / (S.settings.planLen || 7) * 7 < 2000;
function slotBudget(slotIdx) { const t = pattern()[slotIdx][0]; return (+S.collect.budget || 0) / S.plan.len * (BUDGET_SHARE[S.plan.meals][t] || 10) / 100; }
let familyBudgetMemo=null;
function familyBudgetFrame(day,slotIdx){
 if(!onDemandMode()||!S.plan?.days[day])return {limit:Infinity,preferred:Infinity};
 const b=familyBudgetProfile();if(b.daily==null)return {limit:Infinity,preferred:Infinity};
 const slots=S.plan.days[day].slots,pat=pattern();
 const stamp=JSON.stringify([S.packBank?.id,apiIdentity(),S.people,S.settings.onDemand,S.settings.diet,S.settings.allergens,S.settings.forbidden,S.settings.equipment,S.banned,S.priceSources?.selected,S.priceSources?.market?.version,S.pricesAt,b.daily,pat.map(m=>m[0])]);
 if(!familyBudgetMemo||familyBudgetMemo.stamp!==stamp||familyBudgetMemo.priceRef!==S.priceSources?.prices){
  const dishes=monthlyDishes();
  // Reserve at least the cheapest eligible choice for each remaining meal.
  // Local nutrition and preference checks still run normally at selection.
  const minimum=pat.map((m,i)=>{
   let best=Infinity;
   for(const d of dishes)if(d.types.includes(m[0])&&!isBanned(d)&&allowedByDiet(d)&&cookingFits(d,i)){
    const c=dishPrice(d,i);if(Number.isFinite(c)&&c>=0)best=Math.min(best,c);
   }
   return Number.isFinite(best)?best:0;
  });
  familyBudgetMemo={stamp,minimum,priceRef:S.priceSources?.prices};
 }
 let used=0,reserve=0,weight=0;const share=pat.map(m=>BUDGET_SHARE[pat.length]?.[m[0]]??m[2]);
 for(let i=0;i<slots.length;i++){
  const sl=slots[i];
  if(i===slotIdx){weight+=share[i];continue;}
  if(sl&&sl.status!=='skipped'&&!sl.unsafe)used+=dishPrice(sl.dish,i);
  else if(!sl){reserve+=familyBudgetMemo.minimum[i]||0;weight+=share[i];}
 }
 const rest=b.daily-used;
 return {limit:Math.max(0,rest-reserve),preferred:Math.max(0,rest*(share[slotIdx]||0)/Math.max(1,weight)),used,reserve,daily:b.daily};
}
function familyBudgetFits(d,day,slotIdx){
 if(!onDemandMode())return true;
 const {limit}=familyBudgetFrame(day,slotIdx);
 const price=dishPrice(d,slotIdx);
 return Number.isFinite(price)&&price>=0&&price<=limit+1e-7;
}
function familyDayPrice(day){
 return (S.plan?.days[day]?.slots||[]).reduce((sum,sl,i)=>sum+(sl&&!sl.unsafe&&sl.status!=='skipped'?dishPrice(sl.dish,i):0),0);
}
function budgetPenalty(d, slotIdx,day) {
  const lim = onDemandMode()&&Number.isInteger(day)?familyBudgetFrame(day,slotIdx).preferred:slotBudget(slotIdx); if (!lim||!Number.isFinite(lim)) return 0;
  const p = famCost(d,slotIdx);
  return p > lim * 1.6 ? 99 : p > lim * 1.15 ? 0.25 : 0;
}

/* ---------- Круги: свои для каждого раздела сложности ---------- */
const secs = slot => {
  const fallback = S.collect.sections?.length ? S.collect.sections : [0, 1];
  const at = i => { const a = S.collect.sectionsBySlot?.[pattern().length + ':' + i], selected=a?.length?a:fallback;return monthlyMode()?Array.from({length:Math.max(...selected)+1},(_,n)=>n):selected; };
  return [...new Set(typeof slot === 'number' ? at(slot) : pattern().flatMap((_, i) => at(i)))].filter(i => [0, 1, 2, 3].includes(i)).sort();
};
const sysKey = sec => 'any|' + sec;
const curSystems = slot => secs(slot).map(sysKey);
const secLabel = () => secs().map(i => SECTIONS[i][0].toLowerCase()).join(', ');
function libMerged(type, which, slot) { // круги выбранных разделов, перемешанные по очереди
  const lists = curSystems(slot).map(k => lib(k, type)[which]), out = [];
  for (let i = 0; lists.some(l => i < l.length); i++) lists.forEach(l => { if (i < l.length) out.push(l[i]); });
  return out;
}
function lib(sys, type) { S.lib[sys] = S.lib[sys] || {}; return (S.lib[sys][type] = S.lib[sys][type] || {main: [], sec: []}); }
function capacity(type) { const pat = pattern(); return pat.filter(m => m[0] === type).length * (S.plan ? S.plan.len : S.settings.planLen) * 4; }
const SEC_CAP = 10;
const DBMAP = {}; DISHES.forEach(d => { DBMAP[d.id] = resolveDish(d); });
const getDish = id => DBMAP[id] || S.dishStore[id] || null;
function rememberDish(d) { if (!DBMAP[d.id]) S.dishStore[d.id] = d; }
function libTake(d, type) {
  S.marks.recent[d.id] = Date.now();
  Object.values(S.lib).forEach(sys => { const L = sys[type]; if (L) { L.main = L.main.filter(x => x !== d.id); L.sec = L.sec.filter(x => x !== d.id); } });
  const L = lib(sysKey(sectionOf(d)), type); L.main.push(d.id); while (L.main.length > capacity(type)) L.main.shift();
  rememberDish(d);
}
function libRefuse(d, type) { // первый отказ: основной круг → вторичный; второй — удаление навсегда
  const all = Object.values(S.lib).map(sys => sys[type]).filter(Boolean);
  if (all.some(L => L.main.includes(d.id))) { // во всех системах, где блюдо в основном круге, — во вторичный
    all.forEach(L => { if (L.main.includes(d.id)) { L.main = L.main.filter(x => x !== d.id); L.sec.push(d.id); while (L.sec.length > SEC_CAP) L.sec.shift(); } });
    return 'sec';
  }
  if (all.some(L => L.sec.includes(d.id))) { ban(d); return 'ban'; }
  S.cool[d.id] = Date.now() + 28 * 864e5; return 'cool';
}
function ban(d) {
  if (!S.banned.ids.includes(d.id)) feedback(d, 'dislike');
  if (!S.banned.ids.includes(d.id)) S.banned.ids.push(d.id);
  const k = nameKey(d.name); if (!S.banned.names.includes(k)) S.banned.names.push(k);
  Object.values(S.lib).forEach(sys => Object.values(sys).forEach(L => { L.main = L.main.filter(x => x !== d.id); L.sec = L.sec.filter(x => x !== d.id); }));
  rememberDish(d);
}
function unban(id) { const d = getDish(id); feedback(d, 'undislike'); S.banned.ids = S.banned.ids.filter(x => x !== id); if (d) S.banned.names = S.banned.names.filter(x => x !== nameKey(d.name)); }

/* ---------- Подбор одной карточки ---------- */
function fitsSlot(d, ctx, relaxed) {
  if(monthlyMode()&&!monthlyHas(d?.id))return false;
  if (!d || !d.types.includes(ctx.type) || isBanned(d) || !allowedByDiet(d)) return false;
  if (ctx.seen.has(d.id) || (relaxed !== 'repeat' && usedInPlan(d.id))) return false; // И2: в крайнем случае повтор блюда недели лучше пустого приёма
  if (!cookingFits(d, ctx.slot)) return false;
  if (d.src !== 'server' && budgetPenalty(d, ctx.slot,ctx.day) >= 99) return false; // цену новых блюд подбирает сервер по budget_left
  if (!safeFit(d, ctx.day, ctx.slot).ok||!familyBudgetFits(d,ctx.day,ctx.slot)) return false;
  if (!relaxed && !softOk(d, ctx.day, ctx.slot)) return false; // И9: мягкие пределы — только при обычном подборе
  return healthOk(d, ctx.slot, ctx.tg);
}
function softOk(d, day, slot) { // белок ≤ 2,0 г/кг в день, клетчатка ≤ 1,5 нормы у главного едока
  const p = mainEater(), t = personTargets(p), u = eaterDay(day, slot), x = eaterIntake(d, slot);
  return u.p + x.p <= 2.0 * p.weight + 1e-6 && u.fib + x.fib <= 1.5 * t.fib + 1e-6;
}
function homeNames() { return S.collect.homeOn ? RacionPantry.names(S.fridge) : []; }
function syncFridgeHome() { S.collect.home = RacionPantry.names(S.fridge); }
function homeBonus(d, day) { return S.collect.homeOn ? -.75 * RacionPantry.coverage(S.fridge, d) : 0; }
function achievableMealPenalty(d,ctx){
  const n=nut(d,famFactor(d,ctx.slot)),t=ctx.tg||{};
  const short=(actual,target)=>target>0?Math.max(0,1-actual/target):0;
  return individualMealPenalty(nut(d),pattern()[ctx.slot][0],portions(ctx.slot))+0.35*short(n.p,t.P);
}
const rank = (list, ctx) => list.map(d => [d, scoreDish(d, ctx.tg) + achievableMealPenalty(d,ctx) + budgetPenalty(d, ctx.slot,ctx.day) + homeBonus(d, ctx.day) + (varietyOk(d, ctx.day, ctx.slot) ? 0 : 0.5)]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
function pickCircle(which, ctx) { // сначала блюда без повтора основы дня, потом любые
  const ids = libMerged(ctx.type, which, ctx.slot);
  for (const strict of [true, false]) for (const id of ids) { const d = getDish(id); if (fitsSlot(d, ctx) && (!strict || varietyOk(d, ctx.day, ctx.slot))) return d; }
  return null;
}
/* Разнообразие дня: одна основа (крупа, гарнир, белок) — не больше одного раза за день */
const BASES = [['гречк', 'гречка'], ['(^|[^а-я])рис', 'рис'], ['овсян|овес|овёс', 'овсянка'], ['булгур', 'булгур'], ['перлов', 'перловка'], ['пшен', 'пшено'], ['киноа', 'киноа'], ['кускус', 'кускус'],
  ['макарон|спагет|лапш|паста', 'макароны'], ['картоф', 'картофель'], ['(^|[^а-я])нут', 'нут'], ['фасол', 'фасоль'], ['чечевиц', 'чечевица'], ['курин|куриц|цыпл', 'курица'], ['индейк', 'индейка'],
  ['говяд|телят', 'говядина'], ['свин', 'свинина'], ['лосос|сёмг|семг|форел|горбуш', 'красная рыба'], ['треск|минтай|хек|навага|камбал', 'белая рыба'], ['скумбр|сельд', 'жирная рыба'],
  ['тунец|тунц', 'тунец'], ['творог', 'творог'], ['яйц|яич', 'яйца'], ['тофу', 'тофу']].map(([rx, k]) => [new RegExp(rx, 'i'), k]);
function basesOf(d) {
  if (d._bs) return d._bs; const s = new Set();
  d.ing.forEach(i => { if ((i.g || 0) < 30) return; const hit = BASES.find(([rx]) => rx.test(i.name || '')); if (hit) s.add(hit[1]); });
  Object.defineProperty(d, '_bs', {value: s, enumerable: false, configurable: true, writable: true}); return s;
}
function varietyOk(d, day, slot, extra) { // extra — блюдо, которое вот-вот встанет в этот же день (текущая карточка)
  if (!d || !S.plan || !S.plan.days[day]) return true; const b = basesOf(d); if (!b.size) return true;
  const other = S.plan.days[day].slots.filter((sl, i) => sl && i !== slot).map(sl => sl.dish); if (extra) other.push(extra);
  return !other.some(x => [...basesOf(x)].some(k => b.has(k)));
}
function myCuisine(d) { // «моя» кухня: вес теста ≥ среднего (меняет только тест вкусов); «не моих» нет (веса равны) — все не «мои»
  const lv = d.lvl != null && Array.isArray(S.taste.lvl), w = lv ? S.taste.lvl : S.taste.w, keys = lv ? [0, 1, 2] : [...new Set([...CUISINES, ...Object.keys(S.taste.w)])];
  const vals = keys.map(k => w[k] || 0), m = vals.reduce((a, b) => a + b, 0) / vals.length;
  if (!vals.some(v => v < m)) return false;
  return (w[lv ? d.lvl : d.cuisine] || 0) >= m;
}
let noTaste = false; // «Другие кухни»: среди «не моих» — с равными весами
function pickNewLocal(ctx, relaxed) {
  const now = Date.now(), seenEver = new Set(S.seenEver), inLib = new Set([...libMerged(ctx.type, 'main', ctx.slot), ...libMerged(ctx.type, 'sec', ctx.slot)]);
  const imp = S.imports.filter(x => x.share > 0);
  if (imp.length && Math.random() * 100 < imp[0].share) {
    const c = rank(imp[0].ids.map(getDish).filter(d => d && !inLib.has(d.id) && fitsSlot(d, ctx, true)), ctx); if (c[0]) return c[0];
  }
  const pool = [...Object.values(DBMAP), ...Object.values(S.dishStore).filter(d => d.src === 'server')].filter(d => !inLib.has(d.id) && !(S.cool[d.id] > now) && (relaxed || !seenEver.has(d.id)) && !(S.collect.otherCuisines && !relaxed && myCuisine(d)) && fitsSlot(d, ctx, relaxed));
  noTaste = !!(S.collect.otherCuisines && !relaxed); try { return rank(pool, ctx)[0] || null; } finally { noTaste = false; }
}
async function pickNew(ctx) { // запас с сервера — мгновенно; пуст — один запрос к серверу
  const cached = (Server.on() && poolPick(ctx, !!S.feed?.accessPending)) || pickNewLocal(ctx) || pickNewLocal(ctx, true) || pickNewLocal(ctx, 'section') || pickNewLocal(ctx, 'repeat');
  if (cached) return cached;
  if (Server.on() && !S.feed?.accessPending) return await serverNew(ctx);
  return null;
}
const feedCtx = (day, slot) => { const F = S.feed, key = day + '-' + slot; return {day, slot, type: pattern()[slot][0], tg: slotTarget(day, slot), seen: new Set(F.seen[key] || [])}; };
async function nextCard() {
  const F = S.feed, key = F.day + '-' + F.slot;
  F.seen[key] = F.seen[key] || [];
  const ctx = feedCtx(F.day, F.slot);
  F.counter = (F.counter || 0) + 1;
  let dish = null, src = 'new';
  const hq = (F.homeQueue || []).findIndex(x => F.day <= 1 && fitsSlot(x, ctx, 'repeat'));
  const pk = readyPeek(F.peek,ctx); // карточка, которая уже лежала под текущей
  F.peek = null;
  if (pk) { dish=pk;src='new';F.homeQueue=(F.homeQueue||[]).filter(d=>d.id!==pk.id); }
  else if (hq >= 0) { dish = F.homeQueue.splice(hq, 1)[0]; src = 'home'; }
  else if (F.counter % 5 === 0) { dish = await pickNew(ctx); src = 'new'; }
  else {
    const full = libMerged(ctx.type, 'main', ctx.slot).length >= capacity(ctx.type);
    const order = full ? ['main', 'main', 'main', 'sec'] : ['main', 'sec', 'new'];
    const start = (F.rr = (F.rr || 0) + 1) % order.length;
    const seq = [...order.slice(start), ...order.slice(0, start), 'main', 'sec', 'new'];
    for (const s of seq) { dish = s === 'new' ? await pickNew(ctx) : pickCircle(s, ctx); if (dish) { src = s; break; } }
  }
  if (!dish) { dish = rank([...Object.values(DBMAP), ...Object.values(S.dishStore).filter(d => d.src === 'server')].filter(d => fitsSlot(d, ctx, 'repeat')), ctx)[0] || null; src = 'main'; } // И2: повтор блюда (в т. ч. из кругов) лучше пустого приёма
  if (!dish) { dish=cachedCandidate({...ctx,seen:new Set()},null,true); }
  if (!dish && Server.on() && !F.accessPending) { dish = await serverLast(ctx); src = 'new'; } // пустой приём недопустим: последний шанс — сервер
  if (S.feed !== F || !F.active) return;
  F.card = dish ? {dish, src} : null;
  if (dish) { if (!F.accessPending && !F.seen[key].includes(dish.id)) F.seen[key].push(dish.id); rememberDish(dish); peekNext(dish); }
  if (S.feed === F && F.active) save();
}
function nextEmptyAfter(day, slot) { // приём, на который перейдёт подбор после «Взять»
  for (let k = 0; k < S.plan.len; k++) { const d = (day + k) % S.plan.len; for (let i = 0; i < S.plan.meals; i++) if (!S.plan.days[d].slots[i] && !(d === day && i === slot)) return [d, i]; }
  return null;
}
function cachedCandidate(ctx,exclude=null,recycle=false) {
  const all=[...Object.values(DBMAP),...Object.values(S.dishStore),...(S.feed?.homeQueue||[])],unique=[...new Map(all.map(d=>[d.id,d])).values()];
  let options=unique.filter(d=>d.id!==exclude && !(S.cool[d.id]>Date.now()) && fitsSlot(d,ctx,'repeat'));
  if(!options.length)options=unique.filter(d=>d.id!==exclude && fitsSlot(d,ctx,'repeat'));
  if(!options.length && recycle){const again={...ctx,seen:new Set(exclude?[exclude]:[])};options=unique.filter(d=>d.id!==exclude && fitsSlot(d,again,'repeat'));}
  return rank(options,ctx)[0]||null;
}
function readyPeek(peek,ctx) {
  if(!peek || peek.day!==ctx.day || peek.slot!==ctx.slot)return null;
  const d=getDish(peek.id);const checked=peek.recycle?{...ctx,seen:new Set([...ctx.seen].filter(id=>id!==peek.id))}:ctx;if(!d || !fitsSlot(d,checked,'repeat'))return null;
  if(Server.on()){const P=poolState(),q=P.q[ctx.type]||[];if(q.includes(d.id)){const before=poolSize(P);P.q[ctx.type]=q.filter(id=>id!==d.id);poolLow(P,before);}}return d;
}
function peekNext(cur) {
  const F=S.feed;if(!F?.active)return;
  const ctx=feedCtx(F.day,F.slot);ctx.seen.add(cur.id);
  const skip=cachedCandidate(ctx,cur.id,true)||cachedCandidate({...ctx,seen:new Set()},null,true);F.peek=skip?{day:F.day,slot:F.slot,id:skip.id,recycle:ctx.seen.has(skip.id)}:null;
  F.takePeek=null;
  const nx=nextEmptyAfter(F.day,F.slot);if(nx){const day=S.plan.days[F.day],old=day.slots[F.slot];
    try{day.slots[F.slot]={dish:cur,status:null};const next=feedCtx(nx[0],nx[1]);const d=cachedCandidate(next,cur.id,true);if(d)F.takePeek={day:nx[0],slot:nx[1],id:d.id};}
    finally{day.slots[F.slot]=old;}
  }
  for(const preview of [F.peek,F.takePeek])if(preview){const photo=dishPhoto(getDish(preview.id));if(photo && typeof Image!=='undefined')new Image().src=photo;}
}
function selectFeedPreview(action) {
  const F=S.feed,peek=action==='take'?F.takePeek:F.peek;if(!peek)return;
  const current=$('#deck .under'),d=getDish(peek.id);if(!current||!d||current.dataset.previewId===d.id)return;
  const t=document.createElement('div');t.innerHTML=cardHtml(d,pattern()[peek.slot],peek.slot,true);const card=t.firstElementChild;card.dataset.previewId=d.id;current.replaceWith(card);
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function withLoading(fn) { // скелет — только если карточка не нашлась мгновенно
  const F = S.feed, t = setTimeout(() => { F.loading = true; render(); }, 150);
  try { await fn(); } finally { clearTimeout(t); F.loading = false; render(); }
}

/* ---------- Сервер /v1 (API.md, с правками §9) ---------- */
const DEV_KEY = 'moy-racion-device';
function deviceId() { // id устройства: создаётся один раз и хранится отдельно от данных приложения
  let id = null; try { id = localStorage.getItem(DEV_KEY); } catch (e) {}
  if (!id) { id = (crypto.randomUUID ? crypto.randomUUID() : 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2)); try { localStorage.setItem(DEV_KEY, id); } catch (e) {} }
  return id;
}
const API_MSG = {
  no_key: 'Введите ключ доступа из Telegram-бота.',
  key_not_found: 'Ключ не найден. Проверьте его или получите новый в Telegram-боте.',
  expired: 'Подписка закончилась. Продлите её в Telegram-боте — собранный рацион остаётся с вами.',
  device_mismatch: 'Ключ привязан к другому устройству. Отвяжите его в Telegram-боте командой /device и повторите.',
  blocked: 'Ключ заблокирован. Напишите в Telegram-бот.',
  exhausted: 'Подходящие блюда закончились — добавьте другое время готовки или смягчите запреты.',
  ai_invalid: 'Не удалось составить блюдо. Попробуйте сформулировать иначе.',
  ai_limit: 'Новые блюда пока из базы — загляните позже.',
  rate_limited: 'Слишком много запросов. Подождите немного.',
  ai_unavailable: 'Сервер сейчас недоступен, попробуйте позже.',
  server_error: 'Ошибка сервера. Попробуйте позже.',
  bad_request: 'Ошибка приложения: сервер не понял запрос.',
  not_found: 'Ошибка приложения: неизвестный запрос.',
  net: 'Нет связи с сервером. Проверьте интернет.'
  ,pack_unavailable:'Для этих настроек пока нет полной пачки. Проверьте технику и время приготовления; аллергии менять не нужно.'
  ,pack_invalid:'Пачка изменилась на сервере. Текущий рацион сохранён; попробуйте позже.'
  ,packs_disabled:'Выдача пачек временно недоступна. Сохранённые рецепты остаются доступны.'
};
const KEY_ERRORS = ['no_key', 'key_not_found', 'expired', 'device_mismatch', 'blocked'];
class ApiError extends Error { constructor(code, msg, data) { super(msg || API_MSG[code] || API_MSG.server_error); this.code = code; this.data = data || {}; } }
const apiIdentity = () => MINI_APP?'telegram:'+ (telegramSession?.telegram_id||''): S.settings.serverUrl.trim()+'\n'+S.settings.accessKey;
const staleRequest = () => new ApiError('stale_response','Параметры запроса изменились');
const TRANSPORT_KEY='moy-racion-transport-v1';
const READ_RETRY_ROUTES=new Set(['/v1/key','/v1/products','/v1/market/catalog','/v1/ondemand/pack','/v1/ondemand/list','/v1/ondemand/authorize','/v1/plan/check','/v1/pack/photos']);
function transportChoice(){
 try{const t=JSON.parse(localStorage.getItem(TRANSPORT_KEY)||'null');return t&&t.until>Date.now()&&['direct','relay'].includes(t.mode)?t.mode:null;}catch{return null;}
}
function rememberTransport(mode){
 try{localStorage.setItem(TRANSPORT_KEY,JSON.stringify({mode,until:Date.now()+(mode==='relay'?12:24)*3600000}));}catch{}
}
const Server = {
  on: () => MINI_APP||!!S.settings.serverUrl,
  base: () => MINI_APP?DEFAULT_SERVER:S.settings.serverUrl.trim().replace(/\/$/, ''),
  relay: () => /^https:\/\/script\.google(usercontent)?\.com\/macros\//.test(Server.base()),
  async call(path, body, opts = {}) {
    const keyed=opts.keyed!==false,t0=performance.now(),owner=S,identity=apiIdentity(),current=()=>S===owner&&apiIdentity()===identity;
    if(keyed&&MINI_APP&&!telegramSession)throw new ApiError('miniapp_session_expired','Откройте приложение заново из Telegram.');
    const req=keyed?Object.assign({},body||{},MINI_APP?{miniapp_session:telegramSession.token}:{key:S.settings.accessKey,device:deviceId()}):body;
    const preferred=!MINI_APP&&this.base()===DEFAULT_SERVER;
    const cached=preferred?transportChoice():null,safe=READ_RETRY_ROUTES.has(path)||opts.get===true;
    const direct=preferred&&(cached==='direct'||(cached===null&&safe));
    const request=async(mode,timeout)=>{
      const to=mode==='direct'?OLD_SERVER:this.base(),relay=mode!=='direct'&&this.relay();
      const url=relay?to+'?p='+encodeURIComponent(path):to+path;
      const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),timeout);
      try{
        // text/plain JSON is a simple cross-origin POST on our known Worker, without a separate preflight.
        const init=opts.get?{method:'GET',signal:ac.signal}:relay||mode==='direct'?{method:'POST',body:JSON.stringify(req),signal:ac.signal}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(req),signal:ac.signal};
        const res=await fetch(url,init);let j;
        try{j=await res.json();if(mode==='direct'&&typeof j?.ok!=='boolean')throw Error('direct_non_api');}catch{if(mode==='direct')throw Error('direct_non_json');j={ok:false,error:'server_error'};}
        return {res,j};
      }finally{clearTimeout(tm);}
    };
    let res,j;
    try{
      if(direct){
        try{const out=await request('direct',cached==='direct'?(opts.timeout||30000):Math.min(opts.timeout||30000,path==='/v1/key'?6500:12000));res=out.res;j=out.j;rememberTransport('direct');}
        catch(e){if(!current())throw staleRequest();rememberTransport('relay');if(!safe)throw e;const out=await request('relay',opts.timeout||30000);res=out.res;j=out.j;}
      }else{const out=await request('relay',opts.timeout||30000);res=out.res;j=out.j;}
    }catch(e){if(!current())throw staleRequest();if(!opts.quiet)logApi(path,req,{ok:false,error:'net',message:e.message},t0);throw new ApiError('net');}
    if(!current())throw staleRequest();
    if(!opts.quiet)logApi(path, req, j, t0, res.status);
    if (j && j.ok) return j;
    const code = (j && j.error) || 'server_error';
    if (code === 'rate_limited' && !opts.retried) { await sleep(Math.min(10, +j.retry_after || 2) * 1000); if(!current())throw staleRequest();return this.call(path, body, Object.assign({}, opts, {retried: true})); }
    if (code === 'server_error' && (res.status >= 500 || this.relay()) && safe && !opts.retried) return this.call(path, body, Object.assign({}, opts, {retried: true})); // разовый сбой сети между Cloudflare и сервером
    if (KEY_ERRORS.includes(code)) S.access = Object.assign({}, S.access || {}, {error: code, until: j.until || (S.access && S.access.until), checkedAt: Date.now()});
    if(MINI_APP&&['miniapp_session_expired','miniapp_paid_required','expired','blocked'].includes(code)){telegramGate=code;telegramSession=null;}
    throw new ApiError(code, (code in API_MSG && !['bad_request', 'not_found', 'server_error'].includes(code)) ? API_MSG[code] : (j && j.message) || API_MSG[code], j);
  }
};
function logApi(path, req, res, t0, status) { // последний запрос и ответ — для страницы «Системный» (без ключа)
  const r = Object.assign({}, req || {}); if (r.key) r.key = '••••' + String(r.key).slice(-4);
  delete r.miniapp_session;delete r.init_data;
  const cut = JSON.stringify(res || {}); S.apiLog = {at: Date.now(), path, status: status || 0, ms: r0(performance.now() - t0), req: r, res: cut.length > 6000 ? JSON.parse(JSON.stringify(res, (k, v) => Array.isArray(v) && v.length > 3 ? v.slice(0, 3).concat(['…']) : v)) : res};
}
function feedback(d, action) { // отзывы копятся и уходят вместе со следующим пополнением запаса (/v1/pool) // только блюда общей базы сервера
  if (!d || DBMAP[d.id] || d.src !== 'server') return;
  S.fbq.push({dish: d.id, action}); if (S.fbq.length > 500) S.fbq.splice(0, S.fbq.length - 500);
}
async function checkKey(silent) { // POST /v1/key — при вводе ключа и перед сбором
  if (!hasAccessCredential()) { S.access = {error: 'no_key', checkedAt: Date.now()}; save(); throw new ApiError('no_key'); }
  const identity=apiIdentity(),j = await Server.call('/v1/key', {});if(apiIdentity()!==identity)throw staleRequest();
  poolFill.deniedSig=null;packBackgroundError=null;
  S.access = {pack_delivery:j.pack_delivery||null,packs_enabled:!!j.packs_enabled,pack_period:j.pack_period||null,market_epoch:j.market_epoch||null,plan: j.plan, until: j.until, days_left: j.days_left, expires_at: j.expires_at || null, portable:!!j.portable, display_name:j.display_name||'', ai_left: j.ai_limit === null ? null : j.ai_left_today, bound_now: !!j.bound_now, checkedAt: Date.now()};
  if (j.tastes && Array.isArray(j.tastes.w) && !S.taste.pendingLvl) S.taste.lvl = j.tastes.w; // неотправленные вкусы уйдут с запасом
  save();
  if(j.market_epoch)loadMarketCatalog();
  if (!silent && j.packs_enabled && !onDemandMode()) {
    try { const catalog=await loadProductCatalog({refresh:true}); if(apiIdentity()!==identity)throw staleRequest(); S.productCatalog=catalog; save(); }
    catch (e) { if (e.code==='stale_response'||KEY_ERRORS.includes(e.code)) throw e; toast('Ключ действует. Справочник продуктов загрузится при сборе.'); }
  }
  if (!silent && j.bound_now) toast(j.portable?'Ключ подключён':'Ключ привязан к этому устройству');
  return j;
}
const LEVELS = ['Классика', 'Необычное', 'Экзотика'];
const CUISINE_LVL = {'Русская': 0, 'Европейская': 0, 'Средиземноморская': 1, 'Восточная': 1, 'Азиатская': 2}; // встроенные блюда → уровни кухни сервера
const DIET_API = {all: 'all', nopork: 'no_pork', pesc: 'pescatarian', veg: 'vegetarian', vegan: 'vegan', nofish:'no_fish', nodairy:'no_dairy', noeggs:'no_eggs'};
const MICRO_KEYS = ['vc', 'va', 'ca', 'fe', 'mg', 'k', 'b12', 'd', 'fol', 'n3', 'na'];
function fromApi(o) { // блюдо API.md §4 → внутренний формат (хранится в кэше целиком)
  if (!o || !o.id || !o.name || !Array.isArray(o.ing) || !o.ing.length) throw new ApiError('bad_request', 'Неполное блюдо от сервера');
  return {id: String(o.id), num: o.num, section: o.section, cuisine: LEVELS[o.cuisine] || '', lvl: o.cuisine, name: String(o.name), types: o.types || '', time: +o.time || 30, diff: +o.diff || 3, salt: +o.salt || 0,
    imageUrl: safeDishImage(o.image_url || o.photo_url || o.image?.url || o.image), tips: o.tips || '', servings: o.servings, equipmentMask: Number.isInteger(o.equipment_required_mask)?o.equipment_required_mask:null, cuisineTag: o.cuisine_tag, nutrientsFromProducts:o.ing.every(x=>x.nutrients&&typeof x.nutrients==='object'), nutr: o.ing.every(x=>x.nutrients&&typeof x.nutrients==='object')?null:(o.nutr||null), nutritionMissing:o.nutrition_missing||[], strengths: o.strengths || [], steps: (o.steps || []).map(String), allergens: o.allergens || [], flags: o.flags || '', cost: o.base ? +o.base.cost : undefined, pclass: o.pclass, base: o.base, src: 'server', priceAt: Date.now(), rare: !!o.rare, risk: Array.isArray(o.risk) ? o.risk : [],
    ing: o.ing.map(x => { const m = Array.isArray(x.micro) ? x.micro : []; const r = {id: x.id, name: x.name, cat: x.cat, nutrients: x.nutrients || null, role: x.role || '', prep: x.prep || '', unit: x.unit || 'g', pcs_g: x.pcs_g, price: +x.price || 0, kcal: +x.kcal || 0, p: +x.p || 0, f: +x.f || 0, c: +x.c || 0, fib: +x.fib || 0, flags: x.flags || '', allergens: x.allergens || [], g: +x.g || 0, rare: +x.rare || 0};
      MICRO_KEYS.forEach((k,i)=>{const nk=k==='d'?'vd':k;const v=x.nutrients&&Object.hasOwn(x.nutrients,nk)?x.nutrients[nk]:m[i];r[k]=Number.isFinite(v)?v:0;}); return r; })};
}
function eaterReq(day, slot) { // API §3 `eater`: главный едок — цели дня и что уже съел сегодня (без веса, возраста, пола, имён)
  const p = mainEater(), t = personTargets(p), cl = (v, a, b) => Math.max(a, Math.min(b, v)), u = S.plan && S.plan.days[day] ? eaterDay(day, slot) : {};
  const kcal = r0(cl(t.E, 1200, 4500)), used = {};
  [['na', 'na'], ['ret', 'ret'], ['sugar_add', 'sugar'], ['sfa', 'sfa'], ['d', 'd'], ['ca', 'ca'], ['fe', 'fe'], ['vc', 'vc'], ['p', 'p'], ['fib', 'fib']].forEach(([k, x]) => used[k] = r1(u[x] || 0));
  return {f: cl(Math.ceil(kcal / 2 + 0.5) / 1000, 0.6, 2.5), kcal, p: r0(cl(t.P, 40, 250)), fat: r0(cl(t.F, 30, 180)), c: r0(cl(t.C, 130, 700)), fib: r0(cl(t.fib, 20, 60)),
    p_max: r0(cl(0.6 * p.weight, 20, 80)), used, ca2000: S.people.some(x => x.age > 50), pregnant: false};
}
function dishRequest(ctx, extra = {}) { // тело /v1/dish: только нормы и параметры, без имён и личных данных
  const pat = pattern(), st = S.settings, ex = new Set();
  allSlots().forEach(sl => ex.add(sl.dish.id)); (ctx.seen || []).forEach(id => ex.add(id));
  const request=Object.assign({meal: pat[ctx.slot][0], sections: secs(ctx.slot), count: 1, eater: eaterReq(ctx.day, ctx.slot), week: S.plan ? (w => Object.assign(w, {eggs_left: Math.floor(w.eggs_left * 10) / 10, redmeat_g_left: Math.floor(w.redmeat_g_left)}))(weekLeft(ctx.day, ctx.slot)) : undefined, deficits: weekDeficits(),
    meal_share: pat[ctx.slot][2] / 100, budget_left: Math.max(0, r0(budgetLeft())), meals_left: mealsLeft(), meals_per_day: S.plan.meals,
    allergies: st.allergens || [], diet: DIET_API[st.diet] || 'all', forbid: st.forbidden, exclude: [...ex].filter(id => !DBMAP[id]).slice(-300), other_cuisines: !!S.collect.otherCuisines}, extra);
  request.count=Math.max(1,Math.min(5,Math.floor(+request.count)||1));return request;
}
async function fetchDishes(ctx, extra) {
  if(monthlyMode()){
    await poolFill();const wish=extra?.wish?nameKey(extra.wish):'';
    return monthlyDishes().filter(d=>fitsSlot(d,{...ctx,type:ctx.type||pattern()[ctx.slot][0]},'repeat')&&(!wish||nameKey(d.name).includes(wish))).slice(0,Math.min(5,extra?.count||3));
  }
  const identity=poolSig(),t0 = performance.now(), j = await Server.call('/v1/dish', dishRequest(ctx, extra));if(poolSig()!==identity)throw staleRequest();
  if ((j.source || []).includes('ai')) { S.aiTimes.push(performance.now() - t0); S.aiTimes = S.aiTimes.slice(-20); }
  if (S.access) S.access.ai_left = j.ai_limit === null || j.ai_left_today == null ? null : j.ai_left_today; // лимит на ключе (API §14): null — «осталось N» не показываем
  const list = (j.dishes || []).map(fromApi); list.forEach(rememberDish);
  if (j.short && S.feed && !S.feed.shortWarned) { S.feed.shortWarned = true; if (j.short === 'ai_limit') toast(API_MSG.ai_limit); }
  return list;
}
async function serverNew(ctx) { // в запасе нет подходящего: сначала ждём пополнения запаса, и только потом — отдельный запрос под нормы дня
  if(monthlyMode()){await poolFill();return poolPick(ctx)||monthlyDishes().find(d=>fitsSlot(d,ctx,'repeat'))||null;}
  const P = poolState();
  if (!P.done[ctx.type]) { await poolFill(); const d = poolPick(ctx); if (d) return d; }
  try { const list = await fetchDishes(ctx, {count: 3}), q = P.q[ctx.type] = P.q[ctx.type] || [];
    list.forEach(d => { if (!q.includes(d.id)) q.push(d.id); }); }
  catch (e) { noteServerError(e); }
  return poolPick(ctx);
}
async function serverLast(ctx) { // в кругах и базе пусто: одно блюдо прямо с сервера (он закрывает приём нейросетью)
  if(monthlyMode())return monthlyDishes().find(d=>fitsSlot(d,ctx,'repeat'))||null;
  try { const l = await fetchDishes(ctx, {count: 1}); return l.find(d => fitsSlot(d, ctx, 'repeat')) || null; }
  catch (e) { noteServerError(e); return null; }
}
function noteServerError(e) {
  if(e.code==='stale_response')return;
  const F = S.feed; if (F && F.errWarned === e.code) return; if (F) F.errWarned = e.code;
  toast(String(e.message || '').replace(/[.!]?\s*$/, '.') + (KEY_ERRORS.includes(e.code) ? '' : ' Беру блюда из ваших кругов.'));
}

/* ---------- Запас блюд с сервера: карточки берутся мгновенно, докачка идёт в фоне ----------
   Запас — очередь на 200 блюд, поделённая между приёмами по их числу в дне. Использованные блюда уходят из очереди
   (в круги или насовсем), оставшиеся стоят первыми; когда в запасе меньше 100 — один запрос /v1/pool добирает
   до 200, новые встают в конец. С тем же запросом уходят отзывы, вкусы и раз в неделю — цены кругов.
   Смена вкусов, аллергий, типа питания, разделов, бюджета или людей — запас очищается и качается заново. */
const POOL_TOTAL = 200, POOL_LOW = 100;
function monthlyMode(){return !!S.access?.packs_enabled;}
function monthlyRequest(){
 if(S.settings.packDailyBudget==null)S.settings.packDailyBudget=Math.round(weeklyBudget()/famK()/7);
 const pat=pattern(),sections={};
 for(const m of ['b','l','d','s']){const lists=pat.flatMap((p,i)=>p[0]===m?[secs(i)]:[]);sections[m]=lists.length?lists.reduce((a,b)=>a.filter(x=>b.includes(x))):[0,1,2,3];}
 return {budget_per_day:onDemandMode()?Math.floor(familyBudgetProfile().perEquivalent||0):S.settings.packDailyBudget||0,preference:S.settings.foodPreference||'balanced',diet:DIET_API[S.settings.diet]||'all',equipment:S.settings.equipment||['stove'],allergies:S.settings.allergens||[],forbid:S.settings.forbidden||[],sections_by_meal:sections,...(onDemandMode()?{snapshot_filters:onDemandRequestSettings()}:null)};
}
function monthlyBankCurrent(){return typeof RacionPacks!=='undefined'&&S.packBank?.owner===apiIdentity()&&RacionPacks.current(S.packBank,monthlyRequest(),S.access?.pack_period);}
function monthlyHas(id){return monthlyBankCurrent()&&S.packBank.ids.includes(id);}
function monthlyDishes(){return monthlyBankCurrent()?S.packBank.ids.map(getDish).filter(Boolean):[];}
let weekGrant=null;
function weekGrantValid(){return !S.access?.error&&!!weekGrant&&weekGrant.identity===apiIdentity()&&weekGrant.plan===S.plan&&weekGrant.sig===poolSig()&&weekGrant.until>Date.now()&&weekGrant.start===S.plan.start&&weekGrant.planLength===S.plan.len;}
async function authorizeWeek(){
 weekGrant=null;
 if(!heatAvailable(S.settings.equipment)){const e=new ApiError('equipment_missing');e.message='В настройках рациона укажите, что у вас есть: плита или духовка.';throw e;}
 if(!Server.on()){if(monthlyMode())throw new ApiError('net');return;}
 const plan=S.plan,identity=apiIdentity();const access=await checkKey(true);
 if(!monthlyMode())return;
 const sig=poolSig();
 const expiry=access.expires_at?Date.parse(access.expires_at):Date.parse(access.until+'T00:00:00Z')+864e5;
 const lastDay=new Date(expiry+2*3600000-1).toISOString().slice(0,10),days=Math.min(plan.len,Math.floor((Date.parse(lastDay+'T00:00:00Z')-Date.parse(plan.start+'T00:00:00Z'))/864e5)+1);
 if(days<1)throw new ApiError('expired');
 const j=await Server.call('/v1/plan/check',{start:plan.start,days});
 if(S.plan!==plan||apiIdentity()!==identity||poolSig()!==sig)throw staleRequest();
 weekGrant={identity,plan,sig,start:plan.start,days,planLength:plan.len,until:Math.min(Date.now()+15*60000,Date.parse(j.expires_at))};
}
async function loadProductCatalog({expectedVersion,refresh=false}={}){
 const previous=S.productCatalog, valid=c=>!!c&&typeof c.version==='string'&&Array.isArray(c.products)&&c.products.length>0;
 if(!refresh&&valid(previous)&&previous.version===expectedVersion)return previous;
 const response=await Server.call('/v1/products',refresh&&valid(previous)?{version:previous.version}:{},{timeout:refresh?10000:45000});
 const catalog=response.unchanged&&valid(previous)&&response.version===previous.version?previous:
   {version:response.version,products:response.products};
 if(!valid(catalog)||(expectedVersion&&catalog.version!==expectedVersion))throw new ApiError('server_error','Справочник продуктов не совпадает с пачкой.');
 return catalog;
}
let photoWork=null,photoProgress=null,photoPersistent=null;
function requestPersistentPhotos(){RacionPackPhotos.persist().then(v=>{photoPersistent=v;paintPackPhotos();});}
function paintPackPhotos(){
 const panel=$('#pack-photos-status');if(!panel)return;
 const s=photoProgress?.bank===S.packBank?photoProgress:null;
 panel.hidden=!s;if(!s)return;
 $('#pack-photos-text').textContent=s.error?'Фото: '+s.count+' из 200. '+s.error:s.ready?'200 из 200 фото доступны офлайн.'+(photoPersistent===false?' Браузер может очистить хранилище.':''):'Сохраняем фото офлайн: '+s.count+' из 200.';
 const action=$('#pack-photos-retry');action.hidden=!s.error;action.onclick=()=>warmPackPhotos(true,true);
}
function warmPackPhotos(persist=false,retry=false){
 if(typeof RacionPackPhotos==='undefined')return;
 if(persist)requestPersistentPhotos();
 const bank=S.packBank,owner=S,identity=apiIdentity();
 if(!bank||bank.owner!==identity||!Array.isArray(bank.ids)||bank.ids.length!==200)return;
 if(photoWork?.bank===bank)return photoWork.promise;
 if(photoProgress?.bank===bank&&(photoProgress.ready||photoProgress.error&&!retry))return;
 const tick={bank,count:0,ready:false};
 const valid=()=>S===owner&&apiIdentity()===identity&&S.packBank===bank;
 const update=(count,ready)=>{if(!valid())return;photoProgress={bank,count,ready,error:null};paintPackPhotos();};
 const urls=bank.ids.map(id=>dishPhoto(S.dishStore[id]||getDish(id)||{id}));
 update(0,false);
 tick.promise=RacionPackPhotos.prepare({
  id:JSON.stringify([bank.id,bank.version,bank.period]),urls,current:valid,progress:update,batchSize:bank.photoGrant?50:20,
  download:async batch=>{
   if(!valid()||navigator.onLine===false)throw new ApiError('net');
   const ids=batch.map(url=>url.match(/__([a-z0-9_]+)\.avif$/)[1]);
   let j;
   try{j=await Server.call('/v1/pack/photos',{ids,...(bank.photoGrant?{grant:bank.photoGrant}:null)},{timeout:25000,quiet:true,keyed:!bank.photoGrant});}
   catch(e){if(e.code!=='photo_grant_invalid'||!valid())throw e;
    bank.photoGrant=null;
    const groups=[];for(let i=0;i<ids.length;i+=20)groups.push(ids.slice(i,i+20));
    const files=[];for(const ids of groups){const q=await Server.call('/v1/pack/photos',{ids},{timeout:25000,quiet:true});files.push(...q.files);}
    j={files};}
   return j.files;
  }
 }).catch(e=>{if(valid()){photoProgress={bank,count:photoProgress?.count||0,ready:false,error:e?.message||'Не удалось сохранить фото. Попробуйте ещё раз.'};paintPackPhotos();}}).finally(()=>{if(photoWork===tick)photoWork=null;});
 photoWork=tick;return tick.promise;
}
async function monthlyFill(week=null){
 if(monthlyBankCurrent()){
  warmPackPhotos();
  if(week){const j=await Server.call('/v1/ondemand/authorize',{week});return j.week;}
  return;
 }
 if(monthlyFill.p){const r=await monthlyFill.p;if(week&&!r){const j=await Server.call('/v1/ondemand/authorize',{week});return j.week;}return r;}
 if(!Server.on()||!hasAccessCredential())throw new ApiError('no_key');
 const owner=S,identity=apiIdentity(),request=monthlyRequest(),sig=RacionPacks.signature(request),period=S.access.pack_period;
 monthlyFill.p=(async()=>{
  const fresh=!!request.snapshot_filters;
  const local=fresh&&S.access.pack_delivery==='snapshot-v3-list';
  let j=await Server.call(fresh?(local?'/v1/ondemand/list':'/v1/ondemand/pack'):'/v1/pack',fresh?{filters:request.snapshot_filters,catalogVersion:S.productCatalog?.version,...(week?{week}:{})}:{...request,wire:2},{timeout:45000,quiet:fresh});
  if(local){const {choose}=await import('./select.mjs');const items=choose(j.sets,request.snapshot_filters.variant);
   if(!items)throw new ApiError('pack_unavailable',API_MSG.pack_unavailable);
   const idDigest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(items)));
   const fp=[...new Uint8Array(idDigest)].slice(0,12).map(v=>v.toString(16).padStart(2,'0')).join('');
   j={ok:true,wire:2,catalog_version:j.productVersion,products:j.products,week:j.week,pack:{id:'ONL-'+j.version+'-'+fp,
     version:3,period:j.period,primary_count:120,metadata:{delivery:'on-demand',source:'local'},items:items.map(x=>({...x,dish:j.cards[x.id]}))}};
  }
  let catalog=S.productCatalog;
  if(j.wire===2){catalog=Array.isArray(j.products)?{version:j.catalog_version,products:j.products}:await loadProductCatalog({expectedVersion:j.catalog_version});j=RacionPacks.hydrate(j,catalog);}
  if(S!==owner||identity!==apiIdentity()||sig!==RacionPacks.signature(monthlyRequest())||period!==S.access.pack_period)throw staleRequest();
  const accepted=RacionPacks.accept(j,request,period),dishes=accepted.dishes.map(fromApi);
  // Everything is validated/adapted before replacing the old bank or queue.
  const backup=fresh?{bank:S.packBank,pool:S.pool,history:S.packHistory,catalog:S.productCatalog,store:{...S.dishStore}}:null;
  dishes.forEach(rememberDish);delete accepted.dishes;accepted.owner=identity;if(j.photo_grant)accepted.photoGrant=j.photo_grant;
  if(j.wire===2)S.productCatalog=catalog;
  S.packBank=accepted;S.packHistory=RacionPacks.history(S.packHistory,accepted);
  S.pool={sig:poolSig(),monthly:true,q:JSON.parse(JSON.stringify(accepted.q)),done:{}};
  if(fresh)pruneStore();
  if(save()===false&&backup){
   Object.assign(S,{packBank:backup.bank,pool:backup.pool,packHistory:backup.history,productCatalog:backup.catalog,dishStore:backup.store});
   throw new ApiError('local_storage_full','Не удалось сохранить новую пачку. Предыдущий запас не изменился.');
  }
  warmPackPhotos();return j.week;
 })().finally(()=>{monthlyFill.p=null;});
 return monthlyFill.p;
}
const poolTotal = () => pattern().length === 3 ? 198 : POOL_TOTAL;
function poolTarget(type) { const pat = pattern(); return Math.round(poolTotal() * pat.filter(m => m[0] === type).length / pat.length); }
const poolSize = P => Object.values(P.q).reduce((s, q) => s + q.length, 0);
function poolSig() {
  if(monthlyMode())return JSON.stringify([apiIdentity(),S.access.pack_period,RacionPacks.signature(monthlyRequest())]);
  const st = S.settings, t = S.taste;
  return JSON.stringify([st.serverUrl, st.accessKey, st.diet, [...(st.allergens || [])].sort(), [...(st.forbidden || [])].map(s => String(s).toLowerCase().trim()).sort(), secs(), !!S.collect.otherCuisines,
    t.pendingLvl || t.lvl || t.w, S.collect.sectionsBySlot, pattern().length, S.settings.planLen, +S.collect.budget || 0, S.people.map(p => [p.sex, p.age, p.height, p.weight, effGoal(p), p.work, p.trN, p.trMin, p.sport])]);
}
function poolState() {
  const sig = poolSig();
  if (!S.pool || S.pool.sig !== sig) { S.pool = {sig, q: {}, done: {}}; if(!monthlyMode())pruneStore(); }
  return S.pool;
}
function pruneStore() { // кэш блюд не растёт бесконечно: остаётся всё, на что есть ссылки
  const keep = new Set([...Object.values(S.lib).flatMap(sys => Object.values(sys).flatMap(L => [...L.main, ...L.sec])), ...S.banned.ids, ...(S.imports || []).flatMap(x => x.ids || []),
    ...(S.packBank?.ids||[]),...allSlots().map(x=>x.dish.id),...Object.values((S.pool || {}).q || {}).flat(), ...Object.values((S.feed || {}).seen || {}).flat(),S.feed?.peek?.id,S.feed?.takePeek?.id]);
  Object.keys(S.dishStore).forEach(id => { if (!keep.has(id)) delete S.dishStore[id]; });
}
function poolWant(P) { // сколько добрать по приёмам; пусто — запас полон или база кончилась
  if(monthlyMode())return null;
  const types = [...new Set(pattern().map(m => m[0]))], want = {};
  if (poolSize(P) >= POOL_LOW && types.every(t => (P.q[t] || []).length || P.done[t])) return null;
  types.forEach(t => { const n = P.done[t] ? 0 : poolTarget(t) - (P.q[t] || []).length; if (n > 0) want[t] = n; });
  return Object.keys(want).length ? want : null;
}
function poolReq(P, want) { // блюда «вообще»: нормы главного едока без учёта съеденного, бюджет на всю неделю
  const st = S.settings, pat = pattern(), left = {}, shares = {}, days = S.plan ? S.plan.len : S.settings.planLen || 7;
  pat.forEach(m => { left[m[0]] = (left[m[0]] || 0) + days; shares[m[0]] = m[2] / 100; });
  const ex = new Set([...Object.values(P.q).flat(), ...allSlots().map(sl => sl.dish.id), ...S.banned.ids, ...Object.values(S.feed?.seen||{}).flat()]);
  const r = {want, sections: secs(), eater: eaterReq(-1, -1), deficits: [], meal_shares: shares,
    budget_left: Math.max(0, r0(baseBudget())), meals_left: left, meals_per_day: pat.length, allergies: st.allergens || [], diet: DIET_API[st.diet] || 'all',
    forbid: st.forbidden, exclude: [...ex].filter(id => !DBMAP[id]).slice(-300), other_cuisines: !!S.collect.otherCuisines};
  if (S.fbq.length) r.feedback = S.fbq.slice(0, 500);
  if (S.taste.pendingLvl) r.tastes = S.taste.pendingLvl;
  if (Date.now() - (S.pricesAt || 0) >= 7 * 864e5) r.prices = priceIds();
  return r;
}
async function poolFill() { // один запрос на пополнение; параллельные вызовы ждут тот же запрос
  if(!heatAvailable(S.settings.equipment))return;
  if(monthlyMode())return monthlyFill();
  if (poolFill.p) return poolFill.p;
  if (!Server.on() || !hasAccessCredential() || !S.people.length || !S.onboarded) return;
  const P = poolState(), want = poolWant(P); if (!want || poolFill.deniedSig===P.sig) return;
  poolFill.p = (async () => {
    const req = poolReq(P, want); let j;
    try { j = await Server.call('/v1/pool', req, {timeout: 45000}); }
    catch (e) { if(P.sig!==poolSig()){schedulePool();return;}if(KEY_ERRORS.includes(e.code))poolFill.deniedSig=P.sig; if (!KEY_ERRORS.includes(e.code)) { poolFill.fails = (poolFill.fails || 0) + 1; setTimeout(poolFill, Math.min(60000, 5000 * poolFill.fails)); } return; }
    if(S.pool!==P||P.sig!==poolSig()){schedulePool();return;}
    poolFill.fails = 0;
    if (req.feedback) S.fbq.splice(0, req.feedback.length);
    if (req.tastes && S.taste.pendingLvl === req.tastes) { S.taste.lvl = req.tastes; delete S.taste.pendingLvl; }
    if (req.prices) { applyPrices(req.prices, j.cost || {}); S.pricesAt = Date.now(); }
    if (S.pool === P) {                                                          // настройки не сменились во время запроса
      Object.entries(j.dishes || {}).forEach(([t, list]) => { const q = P.q[t] = P.q[t] || [];
        list.map(fromApi).filter(d => d.types.includes(t) && allowedByDiet(d) && !isBanned(d)).forEach(d => { rememberDish(d); if (!q.includes(d.id)) q.push(d.id); }); });
      Object.keys(want).forEach(t => { if (j.short && j.short[t]) P.done[t] = true; });   // база приёма кончилась — до следующего пополнения не просим
    }
    save();
  })().finally(() => { poolFill.p = null; });
  return poolFill.p;
}
let packBackgroundError=null;
function backgroundPool(){
 if(!S.onboarded||!hasAccessCredential())return;
 const sig=poolSig();
 if(packBackgroundError?.sig===sig&&['pack_unavailable','bad_request','equipment_missing',...KEY_ERRORS].includes(packBackgroundError.code))return;
 return Promise.resolve(poolFill()).then(()=>{if(packBackgroundError?.sig===sig)packBackgroundError=null;}).catch(e=>{if(sig===poolSig())packBackgroundError={sig,code:e.code||'net'};});
}
function schedulePool() { clearTimeout(schedulePool.t); schedulePool.t = setTimeout(() => { if (S.pool && S.pool.sig === poolSig() && !poolWant(S.pool)) return; backgroundPool(); }, 1200); }
function poolPick(ctx, peek) { // первое подходящее блюдо запаса: сначала без повтора основы дня
  const P = poolState(), q = (P.q[ctx.type] || []).filter(id => getDish(id));
  for (const strict of [true, false]) for (const id of q) {
    const d = getDish(id); if (!fitsSlot(d, ctx, true) || (strict && !varietyOk(d, ctx.day, ctx.slot, ctx.extra))) continue;
    if (!peek) { const before = poolSize(P); P.q[ctx.type] = q.filter(x => x !== id); poolLow(P, before); }
    return d;
  }
  return null;
}
function poolTake(id, ctx) { // заранее выбранная карточка — только если всё ещё подходит дню
  const P = poolState(), d = getDish(id); if (!d || !(P.q[ctx.type] || []).includes(id) || !fitsSlot(d, ctx, true) || !varietyOk(d, ctx.day, ctx.slot)) return null;
  const before = poolSize(P); P.q[ctx.type] = P.q[ctx.type].filter(x => x !== id); poolLow(P, before); return d;
}
function poolLow(P, before) { // запас опустился ниже 100 — приёмы, где база «кончилась», пробуем снова (один раз на переход порога)
  if(monthlyMode())return;
  if (before >= POOL_LOW && poolSize(P) < POOL_LOW) P.done = {};
  schedulePool();
}
// Раз в неделю актуальные цены блюд кругов — вместе с пополнением запаса
const priceIds = () => [...new Set(Object.values(S.lib).flatMap(sys => Object.values(sys).flatMap(L => [...L.main, ...L.sec])))].filter(id => S.dishStore[id] && S.dishStore[id].src === 'server').slice(0, 300);
function applyPrices(ids, cost) {
  const upd = d => { const c = cost[d.id]; if (c == null || !d.cost) return; const k = c / d.cost; d.ing.forEach(i => i.price = r1(i.price * k)); d.cost = c; d.priceAt = Date.now(); };
  ids.forEach(id => S.dishStore[id] && upd(S.dishStore[id])); allSlots().forEach(sl => upd(sl.dish));
}


/* ---------- Unified app history: root, screens, selection and dialogs ---------- */
let navReady=false,navRestoring=false,navIndex=0,navPendingRoot=false,navQueued=null,navInitialOverlays=[],navRestoreId=null;
let navSheetIds=[];const navSheets=new Map();let navSerial=0;
const navRoot=()=>({tab:'plan',set:null,personId:null,personReturn:null,lifeReturn:null,fridgeReturn:null,prevTab:'plan',day:0,feedId:null,overlays:[]});
function navSnapshot(){return {tab:S.ui.tab,set:S.ui.set||null,personId:S.ui.personId||null,personReturn:S.ui.personReturn||null,lifeReturn:S.ui.lifeReturn||null,fridgeReturn:S.ui.fridgeReturn||null,prevTab:S.ui.prevTab||'plan',day:S.ui.day||0,feedId:S.feed?.active?S.feed.navId:null,overlays:navSheetIds.map(id=>({id,route:navSheets.get(id)?.opts.route||null}))};}
const navBase=r=>[r.tab,r.set,r.personId&&(r.set==='person'||r.set==='life-person')?r.personId:null,r.feedId].join('|');
const navSignature=r=>navBase(r)+'|'+(r.overlays||[]).map(x=>x.id).join(',');
const navIsRoot=r=>r.tab==='plan'&&!r.set&&!r.feedId&&!(r.overlays||[]).length;
function navUrl(r){let hash=r.feedId?r.tab+'/selection':r.tab+(r.set?'/'+r.set:'')+((r.set==='person'||r.set==='life-person')&&r.personId?'/'+encodeURIComponent(r.personId):'');const top=r.overlays?.at(-1);if(top)hash+=top.route?.type==='meal'?'/meal/'+top.route.day+'/'+top.route.slot:'/dialog/'+top.id;return '#'+hash;}
function navSaveScroll(){const current=history.state?.racionNav;if(current){const sc=$('#scroller');history.replaceState({...history.state,racionNav:{...current,scroll:sc?.scrollTop||0}},'');}const top=navSheets.get(navSheetIds.at(-1));if(top)top.scroll=$('#sheet-body')?.scrollTop||0;}
function navRecord(route,replace=false){if(!navReady||navRestoring)return;if(navPendingRoot){navQueued=route;return;}if(!replace)navSaveScroll();const same=history.state?.racionNav&&navSignature(history.state.racionNav.route)===navSignature(route);if(!replace&&!same)navIndex++;history[replace||same?'replaceState':'pushState']({racionNav:{v:1,index:navIndex,route,scroll:replace||same?history.state?.racionNav?.scroll||0:0}},'',navUrl(route));}
function navParents(target){const root=navRoot(),list=[root],add=r=>{if(navSignature(list.at(-1))!==navSignature(r))list.push(r);};const screen=tab=>({...root,tab});
 if(target.tab==='settings'){add(screen('settings'));if(target.set==='person'||target.set==='life-person'){
  if(target.set==='life-person'&&target.lifeReturn!=='person')add({...screen('settings'),set:'life'});
  else {if(target.personReturn!=='root')add({...screen('settings'),set:target.personReturn||'family'});if(target.set==='life-person')add({...target,set:'person',feedId:null,overlays:[]});}
 }else if(target.set)add({...screen('settings'),set:target.set});}
 else if(target.tab==='fridge')add(screen(target.fridgeReturn||'shop'));
 else if(['prices','shopping-list'].includes(target.tab))add(screen('shop'));
 if(target.feedId)add({...target,feedId:null,overlays:[]});add(target);return list;
}
function navInit(){if(navReady||typeof history==='undefined'||!S.onboarded||!S.people.length)return;
 if(S.feed?.active&&!S.feed.navId)S.feed.navId='feed_'+crypto.randomUUID();
 let desired=navSnapshot(),stored=history.state?.racionNav;navReady=true;
 if(stored?.v===1){navIndex=stored.index;if(navBase(stored.route)===navBase(desired)){navInitialOverlays=stored.route.overlays||[];history.replaceState({racionNav:{...stored,route:{...desired,overlays:navInitialOverlays}}},'',navUrl({...desired,overlays:navInitialOverlays}));}else if(navIndex===0&&!navIsRoot(desired))navRecord(desired);else navRecord(desired,true);return;}
 const hash=location.hash.slice(1).split('/');if(['plan','stream','shop','analytics','collect','settings','fridge','prices','shopping-list'].includes(hash[0])){desired={...desired,tab:hash[0],set:hash[0]==='settings'?(hash[1]||null):null,personId:hash[2]?decodeURIComponent(hash[2]):desired.personId,feedId:null};Object.assign(S.ui,desired);delete S.ui.overlays;delete S.ui.feedId;}
 const path=navParents(desired);navIndex=0;history.replaceState({racionNav:{v:1,index:0,route:path[0],scroll:0}},'',navUrl(path[0]));for(const route of path.slice(1))navRecord(route);
}
function navHideSheet(){const el=$('#sheet');if(el)el.hidden=true;document.body.classList.remove('sheeted');const sc=$('#scroller'),nav=$('#nav');if(sc)sc.inert=false;if(nav)nav.inert=false;closeSheet.after=null;sheet.returnFocus=null;}
function navSync(){if(typeof history==='undefined')return true;if(!navReady){navInit();if(!navReady)return true;}if(navRestoring||navInitialOverlays.length)return true;
 const previous=history.state?.racionNav?.route;let current=navSnapshot();
 if(previous&&navBase(previous)!==navBase(current)&&navSheetIds.length){navSheetIds=[];navHideSheet();current=navSnapshot();}
 if(navPendingRoot){navQueued=current;return false;}if(navIsRoot(current)&&navIndex>0){navGoRoot();return false;}
 if(!previous||navSignature(previous)!==navSignature(current))navRecord(current);else navRecord(current,true);return true;
}
function navGoRoot(){if(!navReady){S.ui.tab='plan';S.ui.set=null;if(S.feed)S.feed.active=false;save();render();return;}if(navIndex>0){if(!navPendingRoot){navPendingRoot=true;navQueued=null;history.go(-navIndex);}return;}navApply({index:0,route:navRoot(),scroll:0});}
function appBack(){if(!navReady){if(!$('#sheet').hidden){closeSheet();return;}S.ui.set=null;S.ui.tab='plan';if(S.feed)S.feed.active=false;save();render();return;}if(navIndex>0){history.back();return;}navGoRoot();}
function navOpenSheet(html,onMount,opts){if(!navReady)return;let id=navRestoreId;const top=navSheets.get(navSheetIds.at(-1));const same=opts.navKey&&top?.opts.navKey===opts.navKey;if(!id)id=same?navSheetIds.at(-1):'s'+(++navSerial)+'_'+Date.now().toString(36);const opener=top&&same?top.opener:document.activeElement;
 navSheets.set(id,{html,onMount,opts,opener,scroll:same?top.scroll:0});if(navRestoring)return;
 if(!same)navSheetIds.push(id);navRecord(navSnapshot(),!!same);
}
function navDismissSheets(){if(!navReady||navRestoring)return;navSheetIds=[];navRecord(navSnapshot(),true);}
function navRestoreSheets(entries){navRestoring=true;navSheetIds=entries.map(e=>e.id);let entry=entries.at(-1);if(entry){const cached=navSheets.get(entry.id);navRestoreId=entry.id;
 if(entry.route?.type==='completed'){completedMealsPage(entry.route.day);}else if(cached){sheet(cached.html,cached.onMount,cached.opts);sheet.returnFocus=cached.opener;$('#sheet-body').scrollTop=cached.scroll||0;}
 else if(entry.route?.type==='meal')mealPage(entry.route.day,entry.route.slot);

 else {navSheetIds=[];navHideSheet();}
 navRestoreId=null;}else navHideSheet();navRestoring=false;navInitialOverlays=[];
}
function navApply(state){const old=navSnapshot(),oldTop=navSheets.get(navSheetIds.at(-1)),route=state.route;if(oldTop)oldTop.scroll=$('#sheet-body')?.scrollTop||0;navIndex=state.index;navRestoring=true;
 const changed=navBase(old)!==navBase(route)||S.ui.day!==route.day||$('#view')?.dataset.page!==(route.feedId?'feed':route.tab);
 Object.assign(S.ui,{tab:route.tab,set:route.set,personId:route.personId,personReturn:route.personReturn,lifeReturn:route.lifeReturn,fridgeReturn:route.fridgeReturn,prevTab:route.prevTab,day:route.day||0});
 if(S.feed)S.feed.active=!!(route.feedId&&S.feed.navId===route.feedId&&!S.feed.completed&&S.feed.card);
 if(route.feedId&&!S.feed?.active)S.ui.tab='collect';
 navSheetIds=[];if(changed){navHideSheet();render();}save();navRestoring=false;
 if(!route.overlays?.length){navHideSheet();if(oldTop?.opener?.isConnected)oldTop.opener.focus({preventScroll:true});oldTop?.opts.onClose?.();}
 else navRestoreSheets(route.overlays);
 const sc=$('#scroller');if(sc)sc.scrollTop=state.scroll||0;
 if(!route.overlays?.length&&changed)focusSettingsHeading();navRecord(navSnapshot(),true);
}
function navPop(state){const dest=state?.racionNav;if(!dest||dest.v!==1){if(state?.racionRoute&&navIndex===0)history.back();return;}
 if(navPendingRoot){const queued=navQueued;navPendingRoot=false;navQueued=null;navIndex=dest.index;if(queued&&!navIsRoot(queued)){navRecord(queued);navApply({index:navIndex,route:queued,scroll:0});return;}}
 if(navIsRoot(dest.route)&&dest.index>0){navIndex=dest.index;navGoRoot();return;}
 if(navSignature(dest.route)===navSignature(navSnapshot())&&dest.index>0){navIndex=dest.index;history.back();return;}
 navApply(dest);
}

/* ---------- UI: общие ---------- */
function toast(t) { const el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, 2600); }
function sheet(html, onMount, opts = {}) {
  navOpenSheet(html,onMount,opts);
  closeSheet.after = opts.onClose || null;
  const el = $('#sheet'), card = $('.sheet-card');
  if (el.hidden) sheet.returnFocus = document.activeElement;
  el.classList.toggle('full', !!opts.full); el.classList.remove('pulling'); card.style.transform = '';
  $('#sheet-body').innerHTML = html; el.hidden = false; $('#sheet-body').scrollTop = 0; document.body.classList.add('sheeted'); onMount && onMount($('#sheet-body'));
  $('#scroller').inert = true; $('#nav').inert = true;
  const title = $('#sheet-body h2, #sheet-body h3');
  card.removeAttribute('aria-label'); card.removeAttribute('aria-labelledby');
  if (title) { title.id = title.id || 'sheet-heading'; card.setAttribute('aria-labelledby', title.id); }
  else card.setAttribute('aria-label', 'Мой рацион');
  if (!card.contains(document.activeElement)) card.focus({preventScroll: true});
  const notice = $('#toast'); if (notice) notice.hidden = true;
}
const closeSheet = () => {
  if ($('#sheet').hidden) return;
  navDismissSheets();
  const after = closeSheet.after, opener = sheet.returnFocus;
  closeSheet.after = null; sheet.returnFocus = null; $('#sheet').hidden = true; document.body.classList.remove('sheeted');
  $('#scroller').inert = false; $('#nav').inert = false;
  if (opener?.isConnected) opener.focus({preventScroll: true});
  if (after) after();
};
document.addEventListener('click', e => {
  if (e.target.closest('.analytics-filter')) return;
  document.querySelectorAll('.filter-menu').forEach(menu => { menu.hidden = true; document.querySelector(`[aria-controls="${menu.id}"]`)?.setAttribute('aria-expanded','false'); });
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Tab' || $('#sheet').hidden) return;
  const card = $('.sheet-card'), items = [...card.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')].filter(el => el.getClientRects().length);
  const first = items[0], last = items[items.length - 1];
  if (!first) { e.preventDefault(); card.focus(); return; }
  if (e.shiftKey && (document.activeElement === first || document.activeElement === card)) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && (document.activeElement === last || document.activeElement === card)) { e.preventDefault(); first.focus(); }
});
(function pullToClose() { // полноэкранное окно: потянуть вниз от верха — закрыть
  const body = $('#sheet-body'), card = $('.sheet-card'); let y0 = null, dy = 0;
  body.addEventListener('touchstart', e => { y0 = body.scrollTop <= 0 ? e.touches[0].clientY : null; dy = 0; }, {passive: true});
  body.addEventListener('touchmove', e => { if (y0 == null) return; dy = e.touches[0].clientY - y0; if (dy <= 0) { card.style.transform = ''; return; } card.style.transition = 'none'; card.style.transform = `translateY(${110 * (1 - Math.exp(-dy / 110))}px)`; }, {passive: true});
  body.addEventListener('touchend', () => { if (y0 == null) return; y0 = null; card.style.transition = ''; card.style.transform = ''; if (dy > 90) appBack(); });
})();
function applyTheme() {
  const r = document.documentElement;
  if (S.theme === 'system') r.removeAttribute('data-theme'); else r.setAttribute('data-theme', S.theme);
  r.setAttribute('data-accent', S.accent || 'gold');
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.content = getComputedStyle(r).getPropertyValue('--bg').trim();
}
/* Lucide SVG subset (ISC/MIT) plus original navigation glyphs; see site/licenses/lucide.txt. */
const IC = {"plan":"<rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"4\" fill=\"currentColor\" fill-opacity=\".09\"/><path d=\"M7 3v4m10-4v4M3 10h18\"/><path d=\"m8 15 2.5 2.5L16 12\"/>","stream":"<path d=\"M15 18h-5\" /><path d=\"M18 14h-8\" /><path d=\"M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0v-9a2 2 0 0 1 2-2h2\" /><rect width=\"8\" height=\"4\" x=\"10\" y=\"6\" rx=\"1\" />","shop":"<path d=\"M4 9h16l-1.5 10a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2z\" fill=\"currentColor\" fill-opacity=\".1\"/><path d=\"M8 9V6a4 4 0 0 1 8 0v3M9 14h6\"/>","collect":"<path d=\"M5 10h14v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z\" fill=\"currentColor\" fill-opacity=\".1\"/><path d=\"M3 10h18M2 13h3m14 0h3M9 7c-2-2 2-3 0-5m6 5c-2-2 2-3 0-5\"/>","analytics":"<path d=\"M4 20h16M6 16v-4m6 4V8m6 8V4\"/><circle cx=\"6\" cy=\"9\" r=\"1\" fill=\"currentColor\"/><circle cx=\"12\" cy=\"5\" r=\"1\" fill=\"currentColor\"/><circle cx=\"18\" cy=\"2\" r=\"1\" fill=\"currentColor\"/>","gear":"<path d=\"M14 17H5\" />\n  <path d=\"M19 7h-9\" />\n  <circle cx=\"17\" cy=\"17\" r=\"3\" />\n  <circle cx=\"7\" cy=\"7\" r=\"3\" />","look":"<path d=\"M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z\" /><circle cx=\"13.5\" cy=\"6.5\" r=\".5\" fill=\"currentColor\" /><circle cx=\"17.5\" cy=\"10.5\" r=\".5\" fill=\"currentColor\" /><circle cx=\"6.5\" cy=\"12.5\" r=\".5\" fill=\"currentColor\" /><circle cx=\"8.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\" />","family":"<path d=\"M18 21a8 8 0 0 0-16 0\" /><circle cx=\"10\" cy=\"8\" r=\"5\" /><path d=\"M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3\" />","dish":"<path d=\"m16 2-2.3 2.3a3 3 0 0 0 0 4.2l1.8 1.8a3 3 0 0 0 4.2 0L22 8\" /><path d=\"M15 15 3.3 3.3a4.2 4.2 0 0 0 0 6l7.3 7.3c.7.7 2 .7 2.8 0L15 15Zm0 0 7 7\" /><path d=\"m2.1 21.8 6.4-6.3\" /><path d=\"m19 5-7 7\" />","heart":"<path d=\"M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5\" />","shield":"<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\" /><path d=\"M9 12h6\" /><path d=\"M12 9v6\" />","key":"<path d=\"M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z\" /><circle cx=\"16.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\" />","history":"<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\" /><path d=\"M3 3v5h5\" />","data":"<ellipse cx=\"12\" cy=\"5\" rx=\"9\" ry=\"3\" /><path d=\"M3 5V19A9 3 0 0 0 21 19V5\" /><path d=\"M3 12A9 3 0 0 0 21 12\" />","code":"<path d=\"m18 16 4-4-4-4\" /><path d=\"m6 8-4 4 4 4\" /><path d=\"m14.5 4-5 16\" />","chev":"<path d=\"m9 18 6-6-6-6\" />","back":"<path d=\"m15 18-6-6 6-6\" />","leaf":"<path d=\"M11 20a10 10 0 0010-10 25.9 25.9 0 00-1.04-7.281 1 1 0 00-1.755-.325C15.833 5.5 13 5.5 9.8 6.1A7 7 0 0011 20\" /><path d=\"M2 21a5 5 0 012.911-4.544C7.613 15.212 8.351 15.24 11 13\" />","plus":"<path d=\"M5 12h14\" /><path d=\"M12 5v14\" />","down":"<path d=\"m6 9 6 6 6-6\" />","fridge":"<path d=\"M5 6a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6Z\" /><path d=\"M5 10h14\" /><path d=\"M15 7v6\" />"};
if(typeof RacionAtelier!=='undefined')Object.assign(IC,RacionAtelier.icons);
const ic = (n, cls = '') => typeof RacionAtelier!=='undefined'?RacionAtelier.art(n,cls):`<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]||IC.leaf}</svg>`;
function appbar(title, sub, opts = {}) {
  return `<header class="appbar${opts.back?' appbar-simple':''}">${opts.back ? `<button class="iconbtn" data-back aria-label="Назад">${ic('back')}</button>` : ''}<div class="ab-t"><p class="eyebrow">${ic(({plan:'plan',analytics:'analytics',collect:'collect',stream:'stream',shop:'shop',fridge:'fridge',prices:'price','shopping-list':'shop',settings:'gear'})[S.ui.tab]||'leaf','section-mark')}${sub || 'Мой рацион'}</p><h1 class="gt">${title}</h1></div>${opts.back ? '' : `<button class="iconbtn" data-gear aria-label="Настройки">${ic('gear')}</button>`}</header>`;
}
const kbju = n => `<span class="k"><b>${r0(n.kcal)}</b> ккал</span><span>Б ${r0(n.p)}</span><span>Ж ${r0(n.f)}</span><span>У ${r0(n.c)}</span>`;
function bindSurfaceLight() {
  const header = $('#view .appbar');
  if (!header || S.theme !== 'garden') return;
  let frame = 0, point;
  const reset = () => {
    cancelAnimationFrame(frame); frame = 0;
    ['--light-x','--light-y','--orb-x','--orb-y'].forEach(k => header.style.removeProperty(k));
  };
  header.onpointermove = e => {
    if (e.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { reset(); return; }
    point = {x: e.clientX, y: e.clientY};
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0; if (!header.isConnected) return;
      const r = header.getBoundingClientRect(), x = Math.max(0, Math.min(1, (point.x - r.left) / r.width)), y = Math.max(0, Math.min(1, (point.y - r.top) / r.height));
      header.style.setProperty('--light-x', Math.round(x * 100) + '%'); header.style.setProperty('--light-y', Math.round(y * 100) + '%');
      header.style.setProperty('--orb-x', ((x - .5) * 12).toFixed(1) + 'px'); header.style.setProperty('--orb-y', ((y - .5) * 8).toFixed(1) + 'px');
    });
  };
  header.onpointerleave = reset;
}

function preservePreparedCard(oldDeck,newDeck) {
  const fresh=newDeck.querySelector('#card');if(!fresh)return;
  const id=fresh.dataset.dishId,prepared=oldDeck.querySelector('.under');
  const source=prepared?.dataset.previewId===id?prepared:oldDeck.querySelector('#card[data-dish-id]');
  if(!source||((source.dataset.previewId||source.dataset.dishId)!==id))return;
  const previousPhoto=source.querySelector('.feed-photo'),nextPhoto=fresh.querySelector('.feed-photo');
  if(previousPhoto&&nextPhoto&&(previousPhoto.querySelector('img')?.getAttribute('src')||'')===(nextPhoto.querySelector('img')?.getAttribute('src')||''))nextPhoto.replaceWith(previousPhoto);
  if(source===prepared){
    source.replaceChildren(...fresh.childNodes);
    for(const attr of [...source.attributes])source.removeAttribute(attr.name);
    for(const attr of fresh.attributes)source.setAttribute(attr.name,attr.value);
    fresh.replaceWith(source);return source;
  }
}
let lastView = '';
function render() {
  if(!['shop','shopping-list','prices'].includes(S.ui.tab))marketVisit=false;
  if(!navSync())return;
  if(MINI_APP&&telegramSession&&Date.parse(telegramSession.expires_at)<=Date.now()){telegramSession=null;telegramGate='miniapp_session_expired';}
  if(MINI_APP&&!telegramSession){
    const waiting=telegramGate==='loading',paid=telegramGate==='miniapp_paid_required'||telegramGate==='expired';
    $('#nav').hidden=true;$('#view').innerHTML=`<section class="onb"><h1 class="gt">Мой рацион</h1><p class="lead">${waiting?'Проверяем подписку Telegram…':paid?'Для входа нужен действующий оплаченный доступ.':'Откройте приложение из Telegram-бота, чтобы подтвердить вход.'}</p>${waiting?'':`<a class="btn primary wide" href="https://t.me/Moy_racionnbot" rel="noopener">Открыть бота</a>`}</section>`;return;
  }
  applyTheme(); rollWeek();
  const vk = (S.feed && S.feed.active) ? 'feed' : S.ui.tab + (S.ui.set || ''); const changed = vk !== lastView; if (changed) { if(vk==='analytics')S.ui.analyticsTrendOffset=0; const sc = $('#scroller'); if (sc) sc.scrollTop = 0; window.scrollTo(0, 0); lastView = vk; }
  document.querySelectorAll('.tab').forEach(b => { b.setAttribute('aria-current', b.dataset.tab === S.ui.tab ? 'page' : 'false'); b.disabled = !!autoRun; });
  const v = $('#view');
  v.dataset.page = S.feed?.active ? 'feed' : !S.onboarded ? 'onboarding' : S.ui.tab;
  if (!S.onboarded || !S.people.length) { v.innerHTML = viewOnboard(); bindOnboard(); $('#nav').hidden = true; return; }
  $('#nav').hidden = false;
  const feeding = !!(S.feed && S.feed.active); document.body.classList.toggle('feeding', feeding);
  if (feeding) { const old = $('#feedwrap');
    if (old) { const t = document.createElement('div'); t.innerHTML = viewFeed(); const nw = t.firstElementChild; ['.ftop', '.deck'].forEach(q => { const a = old.querySelector(q), b = nw.querySelector(q); if (a && b) { const promoted=q==='.deck'?preservePreparedCard(a,b):null;a.replaceWith(b);if(promoted&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches)promoted.animate([{transform:'translateY(11px)'},{transform:'translateY(0)'}],{duration:260,easing:'cubic-bezier(.2,.7,.25,1)'}); } }); }
    else v.innerHTML = viewFeed();
    bindFeed(); $('#nav').hidden = true; return; }
  if (['settings','fridge','prices','shopping-list'].includes(S.ui.tab)) $('#nav').hidden = true;
  document.body.classList.remove('empty-stream');
  ({plan: viewPlan, stream: viewStream, analytics: viewAnalytics, collect: viewCollect, shop: viewShop, 'shopping-list':viewShoppingList, fridge: viewFridge, prices: viewPrices, settings: viewSettings}[S.ui.tab] || viewPlan)();
  bindSurfaceLight();
}

/* ---------- Онбординг / форма человека ---------- */
function personForm(p = {}) {
  return `<div class="form">
  <label>Имя<input id="pf-name" value="${esc(p.name || '')}" placeholder="Например, Ярослав"></label>
  <div class="row2"><label>Пол<select id="pf-sex"><option value="m"${p.sex === 'm' ? ' selected' : ''}>Мужской</option><option value="f"${p.sex === 'f' ? ' selected' : ''}>Женский</option></select></label>
  <label><span class="form-label-art">${ic('age')}Возраст</span><input id="pf-age" type="number" inputmode="numeric" min="1" max="100" value="${p.age || 30}"></label></div>
  <div class="row2"><label><span class="form-label-art">${ic('height')}Рост, см</span><input id="pf-height" type="number" inputmode="numeric" min="20" max="230" value="${p.height || 175}"></label>
  <label><span class="form-label-art">${ic('weight')}Вес, кг</span><input id="pf-weight" type="number" inputmode="decimal" min="1" max="250" value="${p.weight || 75}"></label></div>
  </div>`;
}
function readPerson(id) {
  const age = +$('#pf-age').value;
  if (!$('#pf-name').value.trim()) { toast('Введите имя'); return null; }
  if (!Number.isInteger(age) || age < 1 || age > 100) { toast('Укажите возраст от 1 до 100 лет'); return null; }
  if (!(+$('#pf-height').value>=20 && +$('#pf-height').value<=230 && +$('#pf-weight').value>=1 && +$('#pf-weight').value<=250)) { toast('Проверьте рост и вес'); return null; }
  return {id: id || 'p' + Date.now(), name: $('#pf-name').value.trim(), sex: $('#pf-sex').value, age, height: +$('#pf-height').value, weight: +$('#pf-weight').value, wAt: Date.now()};
}
const NEW_LIFE = {work: 'sit', trN: 0, trMin: 45, sport: 'light', goal: 'keep'};
function readPersonMerged(p) { // данные человека + сохранённый образ жизни; вес изменился — отметка времени обновляется
  const np = readPerson(p && p.id); if (!np) return null;
  const r = Object.assign({}, NEW_LIFE, p || {}, np); if (p && p.weight === np.weight && p.wAt) r.wAt = p.wAt; r.goal = safeGoal(r, r.goal); return r;
}
function lifeHtml(people) { // «Образ жизни»: работа, тренировки, цель — у каждого человека своя
  const opt = (arr, cur) => arr.map(([v, t, dis]) => `<option value="${v}"${String(cur) === String(v) ? ' selected' : ''}${dis ? ' disabled' : ''}>${t}</option>`).join('');
  return people.map(p => `${people.length > 1 ? `<h4>${esc(p.name)}</h4>` : ''}<div class="panel" data-life="${p.id}">
    <label class="field"><span><em class="field-label-art">${ic('work')}Работа</em><select data-k="work">${opt(Object.entries(WORK).map(([k, v]) => [k, v[1]]), p.work)}</select></span></label>
    <label class="field"><span><em class="field-label-art">${ic('training')}Тренировок в неделю</em><select data-k="trN">${opt(Array.from({length: 15}, (_, i) => [i, i ? String(i) : 'Нет']), p.trN || 0)}</select></span></label>
    ${+p.trN ? `<label class="field"><span><em class="field-label-art">${ic('time')}Длительность, мин</em><select data-k="trMin">${opt([20, 30, 45, 60, 75, 90, 120, 150, 180].map(m => [m, String(m)]), p.trMin || 45)}</select></span></label>
    <label class="field"><span><em class="field-label-art">${ic('training')}Вид спорта</em><select data-k="sport">${opt(Object.entries(SPORT).map(([k, v]) => [k, v[1]]), p.sport || 'light')}</select></span></label>` : ''}
    <label class="field"><span><em class="field-label-art">${ic('goal')}Цель</em><select data-k="goal">${opt([['gain', 'Набор', !gainOk(p.height, p.weight)], ['keep', 'Поддержание'], ['loss', 'Снижение', !lossOk(p.height, p.weight)]], safeGoal(p, p.goal))}</select></span></label>
    <p class="hint energy-note">${ic('energy')}${r0(personTargets(p).E)} ккал в день</p></div>`).join('') + '<p class="hint">Указывайте честно: иначе расчёт даст недобор или перебор, это может навредить.</p>';
}
function bindLife(root, after) {
  root.querySelectorAll('[data-life] select').forEach(sel => sel.onchange = () => {
    const p = S.people.find(x => x.id === sel.closest('[data-life]').dataset.life), k = sel.dataset.k;
    p[k] = k === 'trN' || k === 'trMin' ? +sel.value : sel.value; if (k === 'trN' && p.trN && !p.trMin) p.trMin = 45; p.goal = safeGoal(p, p.goal); save(); after(); });
}
/* ---------- Онбординг: 6 шагов (S.ui.onb: 0 — приветствие) ---------- */
const ONB_DISLIKE = ['Грибы', 'Лук', 'Чеснок', 'Оливки', 'Баклажаны', 'Кинза', 'Острое', 'Печень', 'Свинина', 'Тофу'];
const DIET_LABELS = [['all', 'Обычное'], ['nopork', 'Без свинины'], ['pesc', 'Без мяса с рыбой'], ['veg', 'Вегетарианское'], ['vegan', 'Веганское']];
function onbStyle() {
  if (document.getElementById('onb-style')) return;
  const s = document.createElement('style'); s.id = 'onb-style';
  s.textContent = `.onb-top{display:flex;align-items:center;justify-content:space-between;gap:10px}
.onb-sec{display:grid;gap:8px}.onb-sec h4{margin:6px 0 0}
.onb-err{color:#d4574f}.onb-muted{background:var(--surface2);border:1px solid var(--line);border-radius:var(--r);padding:12px 14px;display:grid;gap:8px}
.onb-kcal{font-family:var(--display);font-size:3.4rem;line-height:1;color:var(--gold);text-align:center}
.onb-kcal small{display:block;font-family:inherit;font-size:1rem;color:var(--muted);margin-top:6px}
.onb-pills{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.onb-pill{background:var(--surface);border:1px solid var(--good);border-radius:var(--r);padding:10px 6px;text-align:center;color:var(--fg)}
.onb-pill b{display:block;font-size:1.15rem;color:var(--good)}.onb-pill span{font-size:.8rem;color:var(--muted)}
.onb-add{display:flex;gap:8px}.onb-add input{flex:1;min-width:0}`;
  document.head.appendChild(s);
}
function viewOnboard() {
  onbStyle();
  let n = +S.ui.onb || 0; if (n > 2 && !S.people.length) n = 2; if (n < 0 || n > 6) n = 0; S.ui.onb = n;
  const top = k => `<div class="onb-top"><p class="eyebrow">Шаг ${k} из 6</p><button class="btn ghost sm" id="onb-back">Назад</button></div>`;
  const next = (id, t = 'Далее') => `<button class="btn primary wide" id="${id}">${t}</button>`;
  if (n === 0) return `<section class="onb"><div class="crest">${ic('leaf')}</div><p class="eyebrow">Мой рацион</p><h1 class="gt">Рацион на неделю под вашу семью</h1>
  <p class="lead">Ответьте на несколько вопросов — соберём меню под ваши вкусы, нормы и бюджет.</p>${next('onb-start', 'Настроить рацион')}</section>`;
  if (n === 1) {
    const st = S.settings, low = st.forbidden.map(w => String(w).toLowerCase()), custom = st.forbidden.filter(w => !ONB_DISLIKE.some(d => d.toLowerCase() === String(w).toLowerCase()));
    return `<section class="onb">${top(1)}<h1 class="gt">Что исключить?</h1>
  <div class="onb-sec"><h4>Тип питания</h4><div class="chips">${DIET_LABELS.map(([k, t]) => `<button class="chip${st.diet === k ? ' on' : ''}" data-diet="${k}">${t}</button>`).join('')}</div></div>
  <div class="onb-sec"><h4>Аллергии</h4><div class="chips">${ALLERGENS.map(([k, t]) => `<button class="chip${st.allergens.includes(k) ? ' on' : ''}" data-all="${k}">${esc(t)}</button>`).join('')}</div></div>
  <div class="onb-sec"><h4>Не люблю</h4><div class="chips">${ONB_DISLIKE.map(w => `<button class="chip${low.includes(w.toLowerCase()) ? ' on' : ''}" data-dis="${esc(w)}">${w}</button>`).join('')}</div>
  <div class="onb-add"><input id="onb-forb" placeholder="Свой продукт, например, кабачки" enterkeyhint="done"><button class="btn ghost sm" id="onb-forb-add">Добавить</button></div>
  ${custom.length ? `<div class="chips">${custom.map(w => `<button class="chip x" data-rmforb="${esc(w)}">${esc(w)}</button>`).join('')}</div>` : ''}</div>
  ${next('onb-next')}</section>`;
  }
  if (n === 2) return `<section class="onb">${top(2)}<h1 class="gt">О вас</h1><p class="lead">По этим данным рассчитаем калории, белки, жиры и углеводы.</p>
  ${personForm(S.people[0] || {sex: 'm'})}${next('onb-next')}</section>`;
  if (n === 3) return `<section class="onb">${top(3)}<h1 class="gt">Тест вкусов</h1><p class="lead">Около 24 блюд: вправо — нравится, влево — нет, вниз — никогда. По ответам поймём, что вам предлагать. Займёт минуту.</p>
  ${next('onb-tt', 'Пройти тест')}<button class="btn ghost wide" id="onb-ttskip">Пропустить</button></section>`;
  if (n === 4) return `<section class="onb">${top(4)}<h1 class="gt">Образ жизни</h1>
  <p class="lead">По работе и тренировкам приложение рассчитает калории — в том числе для спортсменов.</p>${lifeHtml(S.people)}${next('onb-next')}</section>`;
  if(n===6&&MINI_APP)return `<section class="onb">${top(6)}<h1 class="gt">Подписка подтверждена</h1><p class="lead">Ключ вводить не нужно.</p>${next('onb-mini-start','Начать')}</section>`;
  if (n === 6) return `<section class="onb">${top(6)}<h1 class="gt">Ключ доступа</h1><p class="lead">Последний шаг. Вставьте ключ — приложение подключится к базе блюд.</p><label class="field col"><em>Имя для подписки · необязательно</em><input id="onb-sub-name" maxlength="80" value="${esc(S.people[0]?.name||'')}" placeholder="Имя или псевдоним"></label><p class="hint">Это имя будет видно администратору вашей подписки. Email не требуется.</p>
  <label class="field col"><input id="onb-key" type="password" autocomplete="off" placeholder="Ключ доступа" value="${esc(S.settings.accessKey || '')}"></label><p class="hint onb-err err" id="onb-kerr" hidden></p>
  ${next('onb-keygo', 'Подключить')}
  <div class="onb-muted"><span class="hint">Нажмите /start в Telegram-боте, скопируйте ключ и вставьте сюда. Новому пользователю — 14 дней один раз.</span><a class="btn ghost sm" href="${esc(S.settings.botUrl || 'https://t.me/Moy_racionnbot')}" target="_blank" rel="noopener">Открыть Telegram-бота</a></div></section>`;
  const t = personTargets(S.people[0]);
  return `<section class="onb">${top(5)}<h1 class="gt">Ваша дневная норма</h1>
  <div class="onb-kcal">${r0(t.E)}<small>ккал в день</small></div>
  <div class="onb-pills"><div class="onb-pill"><b>${r0(t.P)} г</b><span>Белки</span></div><div class="onb-pill"><b>${r0(t.F)} г</b><span>Жиры</span></div><div class="onb-pill"><b>${r0(t.C)} г</b><span>Углеводы</span></div></div>
  <p class="hint" style="text-align:center">Клетчатка: ${r0(t.fib)} г</p>
  <p class="hint">Норма рассчитана по рекомендациям NASEM. Изменить данные можно в настройках.</p>${next('onb-next', 'Всё верно')}</section>`;
}
function bindOnboard() {
  const n = +S.ui.onb || 0, go = k => { S.ui.onb = k; save(); render(); window.scrollTo(0, 0); }, keep = () => { const sc = window.scrollY; render(); window.scrollTo(0, sc); }, on = (id, f) => { const e = $('#' + id); if (e) e.onclick = f; };
  on('onb-back', () => go(Math.max(0, n - 1)));
  on('onb-start', () => go(1));
  if(n===6&&MINI_APP)on('onb-mini-start',()=>{S.onboarded=true;delete S.ui.onb;save();render();});
  if (n === 6 && !MINI_APP) {
    const inp = $('#onb-key'), err = $('#onb-kerr'), btn = $('#onb-keygo');
    const run = async () => {
      if (!inp || btn.disabled) return; S.settings.accessKey = inp.value.trim(); save(); err.hidden = true; btn.disabled = true; btn.textContent = 'Проверяю…';
      try { await checkKey(false); const n=$('#onb-sub-name')?.value.trim();if(n)try{const p=await Server.call('/v1/key/profile',{name:n,request_id:crypto.randomUUID()});S.access.display_name=p.display_name;}catch{toast('Ключ действует. Имя можно сохранить позже в настройках.');}toast('Ключ действует'); S.onboarded = true; delete S.ui.onb; save(); render(); toast('Готово! Можно собирать рацион'); }
      catch (e) { btn.disabled = false; btn.textContent = 'Подключить'; err.textContent = (e && e.message) || 'Не удалось проверить ключ'; err.hidden = false; }
    };
    if (btn) btn.onclick = run; if (inp) inp.onkeydown = e => { if (e.key === 'Enter') run(); };
  }
  on('onb-tt', () => { tasteTest('self', () => go(4)); });
  on('onb-ttskip', () => go(4));
  if (n === 1) {
    const st = S.settings, view = $('#view');
    view.querySelectorAll('[data-diet]').forEach(b => b.onclick = () => { st.diet = b.dataset.diet; save(); keep(); });
    view.querySelectorAll('[data-all]').forEach(b => b.onclick = () => { const k = b.dataset.all; st.allergens = st.allergens.includes(k) ? st.allergens.filter(x => x !== k) : [...st.allergens, k]; save(); keep(); });
    view.querySelectorAll('[data-dis]').forEach(b => b.onclick = () => { const w = b.dataset.dis, lw = w.toLowerCase(), has = st.forbidden.some(x => String(x).toLowerCase() === lw); st.forbidden = has ? st.forbidden.filter(x => String(x).toLowerCase() !== lw) : [...st.forbidden, w]; save(); keep(); });
    view.querySelectorAll('[data-rmforb]').forEach(b => b.onclick = () => { st.forbidden = st.forbidden.filter(x => x !== b.dataset.rmforb); save(); keep(); });
    const add = () => { const i = $('#onb-forb'), w = i ? i.value.trim() : ''; if (!w) return; if (!st.forbidden.some(x => String(x).toLowerCase() === w.toLowerCase())) { st.forbidden = [...st.forbidden, w]; save(); } keep(); };
    on('onb-forb-add', add); const fi = $('#onb-forb'); if (fi) fi.onkeydown = e => { if (e.key === 'Enter') add(); };
    on('onb-next', () => go(2));
  }
  if (n === 2) on('onb-next', () => { const p = readPersonMerged(S.people[0] || null); if (!p) return; S.people[0] = p; go(3); });
  if (n === 4) { bindLife($('#view'), keep); on('onb-next', () => go(5)); }
  if (n === 5) on('onb-next', () => go(6));
}
function offerTasteTest() { // после онбординга: тест вкусов, можно пропустить
  sheet(`<p class="eyebrow">Тест вкусов</p><h3>Что вам по вкусу?</h3><p class="hint">1 минута: около 24 блюд — свайпните вправо то, что нравится. Пройти позже можно в настройках, «Мои вкусы».</p><div class="actions two"><button class="btn ghost" id="tt-skip">Пропустить</button><button class="btn primary" id="tt-go">Пройти</button></div>`, b => { $('#tt-skip', b).onclick = closeSheet; $('#tt-go', b).onclick = () => tasteTest('self'); });
}

/* ---------- Рацион ---------- */
function pastDay(j) { // j < 0: прошедший день из истории (до 7 дней назад)
  const H = S.lastWeek; if (!H || !H.days) return null;
  const ds = addDays(menuToday(), j), k = Math.round((new Date(ds + 'T12:00:00') - new Date(H.start + 'T12:00:00')) / 864e5);
  return k >= 0 && k < H.days.length ? {d: H.days[k], pat: PATTERNS[H.meals] || pattern()} : null;
}
let stripKeep = null; // положение ленты дней между перерисовками
function viewPlan() {
  const v = $('#view'), ti = todayIdx(), off = Math.max(-7, Math.min(6, S.ui.off || 0));
  const inPlan = k => S.plan && k >= 0 && k < S.plan.len;
  const past = []; for (let j = -7; j < 0; j++) { const p = pastDay(j); if (p && p.d.slots.some(Boolean)) { past.push(j); } else if (past.length) past.push(j); }
  const chip = j => { const ds = addDays(menuToday(), j), dt = new Date(ds + 'T12:00:00');
    const d = j < 0 ? (pastDay(j) || {}).d : inPlan(ti + j) ? S.plan.days[ti + j] : null, filled = d ? d.slots.filter(Boolean).length : 0;
    const ready=!!d&&d.slots.length>0&&d.slots.every(sl=>sl&&!sl.unsafe&&sl.status!=='skipped'),bought=!!S.shop.bought[ds];
    const state=filled?(bought?'ready':'shopping'):'unplanned',stateLabel=filled?(bought?'Покупки отмечены':'Есть блюда, покупки не отмечены'):'Меню не собрано';
    const cls = (j === off ? ' on' : '') + (j === 0 ? ' today' : '') + (j < 0 ? ' past' : '')+' day-'+state;
    return `<button class="daychip${cls}" data-off="${j}" aria-pressed="${j===off}" aria-label="${DOW[dt.getDay()]} ${dt.getDate()} ${MON[dt.getMonth()]}: ${stateLabel}"><span>${DOW[dt.getDay()]}</span><b>${dt.getDate()}</b><i class="day-state" aria-hidden="true">${filled&&bought?ic('shield'):filled?ic('shop'):'<span></span>'}</i></button>`; };
  const completed=S.plan?.days[ti]?.slots.some(sl=>sl&&['eaten','skipped'].includes(sl.status)),today=new Date(menuToday()+'T12:00:00');
  const finishedChip=completed?`<button class="daychip day-archive" data-completed="${ti}" aria-label="Завершённые блюда за ${today.getDate()} ${MON[today.getMonth()]}"><span>${DOW[today.getDay()]}</span><b>${today.getDate()}</b><i class="day-state">${ic('history')}</i></button>`:'';
  const strip = past.map(chip).join('')+finishedChip+[0,1,2,3,4,5,6].map(chip).join('');
  const placeStrip = () => { const st = v.querySelector('.strip'); if (!st) return;
    if (stripKeep != null) st.scrollLeft = stripKeep; else { const t = st.querySelector('.daychip.today'); if (t) st.scrollLeft = t.offsetLeft - st.offsetLeft - 3; }
    stripKeep = null; };
  const bindStrip = () => { placeStrip();v.querySelectorAll('[data-completed]').forEach(b=>b.onclick=()=>completedMealsPage(+b.dataset.completed)); v.querySelectorAll('.daychip[data-off]').forEach(b => b.onclick = () => { const j = +b.dataset.off, k = ti + j;
    if (j >= 0 && j === off && inPlan(k) && S.plan.days[k].slots.some(Boolean)) return dayPassport(k);
    stripKeep = v.querySelector('.strip').scrollLeft; S.ui.off = j; if (inPlan(k)) S.ui.day = k; save(); render(); }); };
  const sdt = new Date(addDays(menuToday(), off) + 'T12:00:00'), dlabel = `${DOW[sdt.getDay()]}, ${sdt.getDate()} ${MON[sdt.getMonth()]}`;
  const goCollect = () => { S.ui.tab = 'collect'; save(); render(); };
  if (off < 0) { // прошедший день — только просмотр
    const p = pastDay(off), d = p && p.d;
    const meals = d && d.slots.some(Boolean) ? p.pat.map((m, i) => { const sl = d.slots[i]; if (!sl) return `<article class="meal empty-meal past"><p class="mtype">${m[1]}</p><p>Не выбрано</p></article>`;
      const n = nut(sl.dish); return `<article class="meal past"><div class="mhead"><span class="mtype">${m[1]}${sl.status === 'eaten' ? ' · съедено' : sl.status === 'skipped' ? ' · пропущено' : ''}</span><span class="mname">${esc(sl.dish.name)}</span><span class="macro">${kbju(n)}</span></div>${!sl.unsafe?`<div class="meal-status-actions"><button data-past-status="${addDays(menuToday(),off)}:${i}:skipped" aria-pressed="${sl.status==='skipped'}">${ic('skip')}Пропущено</button><button data-past-status="${addDays(menuToday(),off)}:${i}:eaten" aria-pressed="${sl.status==='eaten'}">${ic('take')}Съедено</button></div>`:''}</article>`; }).join('')
      : `<div class="empty"><h3>В этот день блюд не было</h3><p>Прошедшие дни показываются только для просмотра.</p></div>`;
    v.innerHTML = `${appbar('Рацион', 'Прошедший день')}<nav class="strip" aria-label="Дни рациона, смена дня в 01:00 МСК">${strip}</nav><p class="dayhint">${dlabel} · прошедший день</p><div class="meals">${meals}</div>`;
    bindStrip();v.querySelectorAll('[data-past-status]').forEach(b=>b.onclick=()=>markPastMeal(...b.dataset.pastStatus.split(':')));return; }
  if (!S.plan) { v.innerHTML = `${appbar('Рацион', 'С сегодняшнего дня')}${weightCard()}${b12Card()}<nav class="strip" aria-label="Дни рациона, смена дня в 01:00 МСК">${strip}</nav><div class="empty"><p class="eyebrow">Рацион не собран</p><h3>Рацион на 7 дней с сегодняшнего</h3><p>Соберите рацион — блюда появятся здесь по дням, а список покупок — в «Продуктах».</p><button class="btn primary wide" id="go-collect">Собрать рацион</button></div>`; bindStrip(); bindNotes(v); $('#go-collect').onclick = goCollect; return; }
  const day = ti + off, has = inPlan(day), pat = pattern();
  const filled = has && S.plan.days[day].slots.some(Boolean);
  const meals = filled ? (pat.map((m,i)=>({m,i})).filter(({i})=>{const sl=S.plan.days[day].slots[i];return sl&&!['eaten','skipped'].includes(sl.status);}).map(({m,i})=>mealCard(day,i,m)).join('')||'<section class="empty"><h3>Всё отмечено</h3><p>Завершённые блюда — в дне с отметкой истории слева.</p></section>') : `<div class="empty"><h3>На этот день блюд нет</h3><p>${has ? 'Соберите рацион, чтобы заполнить день.' : 'Этот день не входит в текущий рацион — он появится в следующем сборе.'}</p><button class="btn primary wide" id="go-collect">Собрать рацион</button></div>`;
  const end = new Date(addDays(S.plan.start, S.plan.len - 1) + 'T12:00:00');
  v.innerHTML = `${appbar('Рацион', `${S.plan.len} дн. · по ${end.getDate()} ${MON[end.getMonth()]}`)}${weightCard()}${b12Card()}
  <nav class="strip" aria-label="Дни рациона, смена дня в 01:00 МСК">${strip}</nav>
  <p class="dayhint">${dlabel}${off === 0 ? ' · сегодня' : ''}</p>
  <div class="meals">${meals}${filled ? addonCard(day) : ''}</div>`;
  bindStrip(); bindNotes(v);bindMealStatus(v);
  const gc = $('#go-collect'); if (gc) gc.onclick = goCollect;
  v.querySelectorAll('[data-meal]').forEach(b => b.onclick = () => { const [d, i] = b.dataset.meal.split(':').map(Number); mealPage(d, i); });
  v.querySelectorAll('[data-replace]').forEach(b => b.onclick = () => { const [d, i] = b.dataset.replace.split(':').map(Number); replaceSlot(d, i); });
}
function weightCard() { // раз в 2 недели: «Обновите вес» — сразу для всей семьи
  if (!S.people.some(p => Date.now() - (p.wAt || 0) > WEIGHT_ASK) || (S.ui.wLater || 0) > Date.now()) return '';
  return `<section class="panel note" id="wcard"><p class="eyebrow">Обновите вес</p>${S.people.map(p => `<label class="field"><span><em>${esc(p.name)}, кг</em><input type="number" inputmode="decimal" min="1" max="250" step="0.1" data-w="${p.id}" value="${p.weight}"></span></label>`).join('')}
   <div class="actions two"><button class="btn ghost" id="w-later">Позже</button><button class="btn primary" id="w-save">Сохранить</button></div></section>`;
}
function b12Card() { // единственная пометка о питании: веганам и вегетарианцам — раз в неделю
  if (!['veg', 'vegan'].includes(S.settings.diet) || S.ui.b12Off || Date.now() - (S.ui.b12At || 0) < 7 * 864e5) return '';
  return `<section class="panel note" id="b12card"><p>Витамин B12 при вашем типе питания едой не набрать — его нужно получать дополнительно.</p>
   <label class="field check"><input type="checkbox" id="b12-off"><span>Больше не показывать</span></label><button class="btn ghost wide" id="b12-ok">Понятно</button></section>`;
}
function bindNotes(v) {
  const ws = $('#w-save', v); if (ws) { ws.onclick = () => { let bad = false;
      v.querySelectorAll('[data-w]').forEach(i => { const w = +i.value, p = S.people.find(x => x.id === i.dataset.w); if (!(w >= 35 && w <= 250)) { bad = true; return; } p.weight = r1(w); p.wAt = Date.now(); p.goal = safeGoal(p, p.goal); });
      if (bad) { toast('Проверьте вес: от 35 до 250 кг'); return; } save(); render(); toast('Вес обновлён'); };
    $('#w-later', v).onclick = () => { S.ui.wLater = Date.now() + 3 * 864e5; save(); render(); }; }
  const bo = $('#b12-ok', v); if (bo) bo.onclick = () => { S.ui.b12At = Date.now(); if ($('#b12-off', v).checked) S.ui.b12Off = true; save(); render(); };
}
function addonCard(day) { // личные добавки — как обычные продукты, без объяснений
  const a = (planAddons()[day] || []); if (!a.length) return '';
  return `<article class="meal extra"><p class="mtype">Дополнительно</p><ul class="ing">${a.map(x => `<li><span>${S.people.length > 1 ? esc(x.name) + ' · ' : ''}${esc(x.ing.name)}</span><b>${amountTxt(x.ing, x.g)}</b></li>`).join('')}</ul></article>`;
}
function mealCard(day, i, m) {
  const sl = S.plan.days[day].slots[i];
  if (!sl) return `<article class="meal empty-meal"><p class="mtype">${m[1]}</p><p>Не выбрано</p><button class="btn ghost" data-replace="${day}:${i}">Подобрать</button></article>`;
  const d = sl.dish, ff = famFactor(d, i), n = nut(d, ff);
  if (sl.unsafe) return `<article class="meal unsafe"><p class="mtype">${m[1]}</p><p class="mname">${esc(d.name)}</p><p class="hint">Это блюдо нужно заменить</p><button class="btn primary" data-replace="${day}:${i}">Заменить блюдо</button></article>`;
  return `<article class="meal${sl.status ? ' st-' + sl.status : ''}">
   <button class="mhead" data-meal="${day}:${i}" aria-haspopup="dialog"><span class="mgo" aria-hidden="true">›</span>
     ${dishVisual(d, 'meal-photo')}
     <span class="mtype">${m[1]}${sl.status === 'eaten' ? ' · съедено' : sl.status === 'skipped' ? ' · пропущено' : ''}</span>
     <span class="mname">${esc(d.name)}</span>
     <span class="meal-facts"><span class="meal-time">${typeof RacionAtelier!=='undefined'?RacionAtelier.art('rest'):''}<b>${recipeWait(d)!=null?esc(recipeTimeText(d)):d.time}</b><small>${recipeWait(d)==null?'мин':''}</small></span><span>${r0(n.kcal)}<small>ккал${S.people.length>1?' на всех':''}</small></span><span>${d.diff}/10<small>сложность</small></span></span>
   </button>
   ${day<=todayIdx()?`<div class="meal-status-actions"><button data-meal-status="${day}:${i}:skipped" aria-pressed="${sl.status==='skipped'}">${ic('skip')}<span>Пропущено</span></button><button data-meal-status="${day}:${i}:eaten" aria-pressed="${sl.status==='eaten'}">${ic('take')}<span>Съедено</span></button></div>`:''}
  </article>`;
}
function bindMealStatus(root,after){root.querySelectorAll('[data-meal-status]').forEach(b=>b.onclick=()=>{const [day,slot,status]=b.dataset.mealStatus.split(':'),sl=S.plan?.days[+day]?.slots[+slot];if(!sl||sl.unsafe||+day>todayIdx()||!['eaten','skipped'].includes(status))return;sl.status=sl.status===status?null:status;save();render();if(after)after();});}
function markPastMeal(date,slot,status){
 const H=S.lastWeek,i=H?Math.round((new Date(date+'T12:00:00')-new Date(H.start+'T12:00:00'))/864e5):-1,sl=H?.days[i]?.slots[+slot];
 if(!sl||sl.unsafe||date>=menuToday()||!['eaten','skipped'].includes(status))return;
 const previous=S.analytics.days[date],before=analyticsSnapshot(H,H.days[i],i,false,previous);
 sl.status=sl.status===status?null:status;
 const after=analyticsSnapshot(H,H.days[i],i,false,previous);
 if(previous){for(const [pid,row]of Object.entries(previous.people||{})){row.missing=row.missing||{};const x=before.people[pid],y=after.people[pid];if(!x||!y)continue;for(const k of Object.keys({...x.values,...y.values}))row.values[k]=Math.max(0,(row.values[k]||0)+(y.values[k]||0)-(x.values[k]||0));row.filled=Math.max(0,(row.filled||0)+y.filled-x.filled);for(const k of Object.keys(y.missing))if(y.missing[k])row.missing[k]=true;}}else S.analytics.days[date]=after;
 save();render();
}
function completedMealsPage(day){
 if(!S.plan?.days[day])return;const date=dayDate(day),pat=pattern(),slots=S.plan.days[day].slots;
 const content=slots.map((sl,i)=>sl&&['eaten','skipped'].includes(sl.status)?mealCard(day,i,pat[i]):'').join('');
 sheet(`<p class="eyebrow">${esc(date)} · завершённое</p><h2>История дня</h2><div class="meals completed-meals">${content||'<p class="hint">Завершённых блюд больше нет.</p>'}</div>`,b=>{bindMealStatus(b,()=>completedMealsPage(day));b.querySelectorAll('[data-meal]').forEach(el=>el.onclick=()=>{const [d,i]=el.dataset.meal.split(':').map(Number);mealPage(d,i);});},{full:true,navKey:'completed:'+day,route:{type:'completed',day}});
}
function recipeStep(text){return typeof RacionAtelier!=='undefined'?RacionAtelier.cookingStep(text):esc(text);}
function replaceSlot(day, i) {
  const sl = S.plan.days[day].slots[i];
  if (!sl) { startFeed(day, i, true); return; }
  const d = sl.dish, type = pattern()[i][0];
  sheet(`<p class="eyebrow">Замена блюда</p><h3>${esc(d.name)}</h3><p class="hint">Почему меняем? От этого зависит, вернётся ли блюдо в ваши круги.</p>
   <div class="actions"><button class="btn ghost" id="rp-today">Не сегодня</button><button class="btn ghost" id="rp-dis">Не нравится — убрать навсегда</button></div>`, b => {
    const go = async hard => { if(Server.on()||monthlyMode())try{await authorizeWeek();await poolFill();}catch(e){accessSheet(e.code,()=>replaceSlot(day,i),e.message);return;} if(S.plan.days[day].slots[i]!==sl)return; if (hard) ban(d); else { feedback(d, 'skip'); libRefuse(d, type); } S.plan.days[day].slots[i] = null; if (sl.leftover === undefined && S.plan.days[day + 1] && S.plan.days[day + 1].slots[i] && S.plan.days[day + 1].slots[i].leftover && S.plan.days[day + 1].slots[i].dish.id === d.id) S.plan.days[day + 1].slots[i] = null; save(); closeSheet(); startFeed(day, i, true); };
    $('#rp-today', b).onclick = () => go(false); $('#rp-dis', b).onclick = () => go(true);
  });
}
function fmtAmt(i, g) {
  const pcs=RacionPantry.wholePieces(i,g);
  if (pcs!==null) return pcs + ' шт';
  if (i.unit === 'ml') return r0(g) + ' мл';
  return r0(g) + ' г';
}
function portionSheet(day, i) {
  const d = S.plan.days[day].slots[i].dish, fs = slotFactor(d, i), tot = fs.reduce((a, b) => a + b, 0), base = nut(d);
  sheet(`<h3>Порции: ${esc(d.name)}</h3><p class="hint">Блюдо одно на всех, порции рассчитаны по нормам каждого.</p>
  <ul class="ing">${S.people.map((p, k) => `<li><span>${esc(p.name)}</span><b>${r0(fs[k] / tot * 100)}% · ${r0(base.g * fs[k])} г · ${r0(base.kcal * fs[k])} ккал</b></li>`).join('')}</ul>`);
}
function mealPage(day, i) { // блюдо — отдельное полноэкранное окно
  const sl = S.plan.days[day].slots[i]; if (!sl) return;
  const d = sl.dish, m = pattern()[i], ff = famFactor(d, i), n = nut(d, ff), ti = todayIdx();
  const dt = new Date(addDays(S.plan.start, day) + 'T12:00:00'), fs = slotFactor(d, i), tot = fs.reduce((a, b) => a + b, 0), base = nut(d);
  const equip=recipeEquipmentMarks(d.equipmentMask), band=PORTION_LABEL[portionBand(base,m[0])];
  const gaps=sl.status==='skipped'?[]:portionNeeds(base,m[0],portions(i)).map((x,k)=>({...x,name:S.people[k].name})).filter(x=>x.missingKcal>=50);
  sheet(`<p class="eyebrow">${m[1]} · ${DOW[dt.getDay()]}, ${dt.getDate()} ${MON[dt.getMonth()]}${sl.status === 'eaten' ? ' · съедено' : sl.status === 'skipped' ? ' · пропущено' : ''}</p>
   <section class="recipe-hero">${dishVisual(d, 'recipe-photo')}<h2 class="pg-title">${esc(d.name)}</h2></section>
   <div class="grid4"><div><b>${r0(n.kcal)}</b><span>ккал</span></div><div><b>${r0(n.p)}</b><span>белки, грамм</span></div><div><b>${r0(n.f)}</b><span>жиры, грамм</span></div><div><b>${r0(n.c)}</b><span>углеводы, грамм</span></div></div>
   <div class="facts">${recipeTimeFact(d)}<div><em>Стоимость</em><b>≈ ${r0(dishPrice(d,i))} ₽</b></div></div>
   ${band?`<p class="hint">Обычная порция: <b>${band}</b></p>`:''}
   ${equip?`<p class="hint" aria-label="Техника по рецепту">${equip.map(x=>x.label+': '+(x.required?'нужна':'не нужна')).join(' · ')}</p>`:'<p class="hint">Для этого сохранённого рецепта требования к технике не указаны.</p>'}
   ${gaps.length?`<p class="hint">До ориентира этого приёма: ${gaps.map(x=>esc(x.name)+' · '+r0(x.missingKcal)+' ккал').join('; ')}. Можно выбрать более сытное блюдо или дополнение отдельно.</p>`:''}
   ${S.marks.notes[d.id] ? `<p class="note">${ic('heart', 'sm')} ${esc(S.marks.notes[d.id])}</p>` : ''}
   ${d.nutritionMissing?.length?'<p class="hint">Для части ингредиентов состав указан не полностью. Соответствующие показатели аналитики помечены как неполные.</p>':''}<section class="recipe-block recipe-ingredients"><h4>${ic('pantry')}Ингредиенты на всех · ${r0(n.g)} г до готовки</h4><ul class="ing">${d.ing.map(x => `<li><span>${esc(x.name)}</span><b>${fmtAmt(x, x.g * ff)}</b></li>`).join('')}${d.salt || d.saltOrig ? '<li><span>Соль</span><b>по вкусу</b></li>' : ''}</ul></section>
   ${stepsOf(d).length ? `<section class="recipe-block recipe-method"><h4>${ic('cooking')}Как готовить</h4>${RacionAtelier.cookingGuide(stepsOf(d))}</section>` : ''}
   ${S.people.length > 1 ? `<h4>Порции по людям</h4><ul class="ing">${S.people.map((p, k) => `<li><span>${esc(p.name)}</span><b>${r0(base.g * fs[k])} г · ${r0(base.kcal * fs[k])} ккал</b></li>`).join('')}</ul>` : ''}
   ${day <= ti ? `<div class="actions two"><button class="btn${sl.status === 'skipped' ? ' primary' : ' ghost'}" data-st="skipped">${ic('skip')} Пропущено</button><button class="btn${sl.status === 'eaten' ? ' primary' : ' ghost'}" data-st="eaten">${ic('take')} Съедено</button></div>` : ''}
   <button class="btn ghost wide" id="mp-replace"${sl.status||S.shop.bought[dayDate(day)]?' disabled':''}>Заменить блюдо</button>`, b => {
    b.querySelectorAll('[data-st]').forEach(x => x.onclick = () => { sl.status = sl.status === x.dataset.st ? null : x.dataset.st; save(); render(); mealPage(day, i); });
    $('#mp-replace', b).onclick = () => replaceSlot(day, i);
  }, {full: true,navKey:'meal:'+day+':'+i,route:{type:'meal',day,slot:i}});
}
function familyMicro() { const t = {}; Object.keys(MICRO).forEach(k => t[k] = 0); S.people.forEach(p => { const m = microNorm(p, S.settings.norms); Object.keys(t).forEach(k => t[k] += m[k]); }); return t; }
function dayTotals(day) {
  const t = nut({ing: [], salt: 0});
  S.plan.days[day].slots.forEach((sl, i) => { if (!sl || sl.status === 'skipped') return; const n = nut(sl.dish, famFactor(sl.dish, i)); Object.keys(t).forEach(k => t[k] += n[k]); });
  return t;
}
function dayPassport(day) { // только калории, БЖУ и клетчатка (решения 14.10: всё о питании — под капотом)
  const t = Object.assign({}, dayTotals(day)), fam = familyDay();
  (planAddons()[day] || []).forEach(x => ['kcal', 'p', 'f', 'c', 'fib'].forEach(k => t[k] += x.n[k]));
  const tm = dayTotals(day);
  const filled = S.plan.days[day].slots.filter(Boolean).length, all = S.plan.days[day].slots.length;
  const dt = new Date(addDays(S.plan.start, day) + 'T12:00:00');
  sheet(`<p class="eyebrow">Паспорт дня</p><h2 class="pg-title">${DOW[dt.getDay()]}, ${dt.getDate()} ${MON[dt.getMonth()]}</h2>
  <div class="grid4"><div><b>${r0(t.kcal)}</b><span>ккал</span></div><div><b>${r0(t.p)}</b><span>белки, грамм</span></div><div><b>${r0(t.f)}</b><span>жиры, грамм</span></div><div><b>${r0(t.c)}</b><span>углеводы, грамм</span></div></div>
  <p>Клетчатка ${r0(t.fib)} г на всех</p>
  ${filled===all&&fam.E-t.kcal>=50?`<p class="hint">До ориентира на день: ${r0(fam.E-t.kcal)} ккал${S.people.length>1?' на всех':''}. Можно добавить то, что вам подходит.</p>`:''}
  ${filled < all ? `<p class="hint">Собрано ${filled} из ${all} приёмов.</p>` : ''}
  <h4>Приёмы дня</h4><ul class="ing">${pattern().map((m, i) => { const sl = S.plan.days[day].slots[i]; return `<li><span>${m[1]}${sl ? ' · ' + esc(sl.dish.name) : ''}</span><b>${sl ? r0(nut(sl.dish, famFactor(sl.dish, i)).kcal) + ' ккал' : '—'}</b></li>`; }).join('')}</ul>
  ${S.people.length > 1 ? `<h4>По людям</h4><ul class="ing">${S.people.map(p => { const sh = personTargets(p).E / fam.E, ad = (planAddons()[day] || []).filter(x => x.pid === p.id).reduce((o, x) => { ['kcal', 'p', 'f', 'c'].forEach(k => o[k] += x.n[k]); return o; }, {kcal: 0, p: 0, f: 0, c: 0}); return `<li><span>${esc(p.name)}</span><b>${r0(tm.kcal * sh + ad.kcal)} ккал · Б ${r0(tm.p * sh + ad.p)} · Ж ${r0(tm.f * sh + ad.f)} · У ${r0(tm.c * sh + ad.c)}</b></li>`; }).join('')}</ul>` : ''}`, null, {full: true});
}

/* ---------- Аналитика: ежедневные снимки сохраняются дольше истории рецептов ---------- */
function analyticsSnapshot(plan, day, i, current, previous=null) {
  const pat = PATTERNS[plan.meals];
  const persons=previous?Object.entries(previous.people).map(([id,row])=>({...S.people.find(p=>p.id===id),id,name:row.name})):S.people;
  return RacionAnalytics.makeDay(day, addDays(plan.start, i), persons, {
    targets: p => previous?.people[p.id]?.targets || RacionAnalytics.targets(p, personTargets(p), microNorm(p, S.settings.norms), S.settings.norms),
    limits: p => previous?.people[p.id]?.limits || RacionAnalytics.limits(p, personTargets(p), microNorm(p, S.settings.norms), S.settings.norms),
    factors: (dish, slot) => persons.map(p => {const target=(previous?.people[p.id]?.targets?.kcal||personTargets(p).E)*pat[slot][2]/100,base=nut(dish);return current?portionScale(base,pat[slot][0],target):Math.min(2.5,Math.max(.5,target/(base.kcal||1)));}),
    addons: current ? planAddons()[i] || [] : []
  }, plan.meals);
}
function syncAnalytics() {
  if (!S.people.length || typeof RacionAnalytics === 'undefined') return;
  const today = menuToday(), ledger = S.analytics.days;
  const capture = (plan, current) => {
    if (!plan?.days || !PATTERNS[plan.meals]) return;
    plan.days.forEach((day, i) => {
      const date = addDays(plan.start, i);
      if (date > today || (date < today && ledger[date])) return;
      if (!day.slots.some(sl => sl && !sl.unsafe && sl.status !== 'skipped')) { if (date === today && current) delete ledger[date]; return; }
      ledger[date] = analyticsSnapshot(plan, day, i, current);
    });
  };
  capture(S.lastWeek, false); capture(S.plan, true);
}
function analyticsMenuDays() {
  const today = menuToday();
  const days = Object.fromEntries(Object.entries(S.analytics.days).filter(([date, day]) => date <= today && Object.values(day.people || {}).some(p => p.filled !== 0)));
  if (S.plan?.days && PATTERNS[S.plan.meals]) S.plan.days.forEach((day, i) => {
    const date = addDays(S.plan.start, i);
    if (date < today && days[date]) return;
    if (day.slots.some(sl => sl && !sl.unsafe && sl.status !== 'skipped')) days[date] = analyticsSnapshot(S.plan, day, i, true);
    else delete days[date];
  });
  return days;
}
function nutrientCalendar(id, pid = 'all') {
  const trigger = document.activeElement;
  const n = RacionAnalytics.data.nutrients.find(n => n.id === id); if (!n) return;
  const today = menuToday(), menu = analyticsMenuDays(), until = Object.keys(menu).sort().slice(-1)[0] || today;
  const currentMonth = (until > today ? until : today).slice(0, 7);
  const history = RacionAnalytics.history(menu, until, pid);
  const notes = [...new Set(Object.values(menu).flatMap(day => Object.entries(day.people || {}).filter(([key]) => pid === 'all' || key === pid).map(([,p]) => p.limits?.[id]?.note)).filter(Boolean))];
  const firstMonth = history.first?.slice(0, 7) || currentMonth;
  let month = S.ui.nutrientMonth || currentMonth;
  if (!/^\d{4}-\d{2}$/.test(month) || month < firstMonth || month > currentMonth) month = currentMonth;
  let selectedDate = null, calendar = null;
  const unit = {g: 'г', mg: 'мг', mcg: 'мкг', kcal: 'ккал'}[n.unit] || n.unit;
  const fmt = v => new Intl.NumberFormat('ru-RU', {maximumFractionDigits: v > 0 && v < 1 ? 3 : 1}).format(v);
  const dateLabel = date => new Date(date + 'T12:00:00').toLocaleDateString('ru-RU', {day: 'numeric', month: 'long', year: 'numeric'});
  const symbol = state => ({normal: '✓', low: '−', high: '+', unknown: '?', unrated: '·', empty: ''})[state];
  const who = pid === 'all' ? 'Вся семья' : S.people.find(p => p.id === pid)?.name || Object.values(S.analytics.days).find(d => d.people?.[pid])?.people[pid].name || 'Участник семьи';
  const loadMonth = () => {
    calendar = RacionAnalytics.calendar(menu, month, until > today ? until : today, pid, id);
    selectedDate = calendar.dates.filter(d => d.state !== 'empty').slice(-1)[0]?.date || (month === currentMonth ? today : month + '-01');
  };
  loadMonth();
  sheet('<div id="nutrient-calendar"></div>', body => {
    const root = $('#nutrient-calendar', body);
    const paint = () => {
      const chosen = calendar.dates.find(d => d.date === selectedDate);
      const title = new Date(month + '-01T12:00:00').toLocaleDateString('ru-RU', {month: 'long', year: 'numeric'});
      const cells = '<span class="calendar-spacer" aria-hidden="true"></span>'.repeat(calendar.offset) + calendar.dates.map(d => `<button class="calendar-day day-${d.state}${d.date === selectedDate ? ' selected' : ''}${d.date === today ? ' today' : ''}" data-calendar-date="${d.date}" aria-pressed="${d.date === selectedDate}" aria-label="${esc(dateLabel(d.date) + ': ' + d.label)}"${d.future ? ' disabled' : ''}><b>${+d.date.slice(-2)}</b><small aria-hidden="true">${symbol(d.state)}</small></button>`).join('');
      const personRow = p => {
        const bounds = [p.range.min > 0 ? `от ${fmt(p.range.min)} ${unit}` : '', p.range.max > 0 ? `до ${fmt(p.range.max)} ${unit}` : ''].filter(Boolean).join(' · ');
        return `<li><div><b>${esc(p.name)}</b><span>${fmt(p.value)} ${unit} · ${p.label}</span>${bounds ? `<small>${bounds}</small>` : ''}${Number.isInteger(p.filled) && p.meals ? `<small>Учтено приёмов: ${p.filled} из ${p.meals}</small>` : ''}</div><i class="calendar-person-dot day-${p.state}" aria-hidden="true"></i></li>`;
      };
      const detail = !chosen || chosen.state === 'empty'
        ? '<p class="calendar-no-data">За этот день нет сохранённых данных. Он не считается ни недостатком, ни нормой.</p>'
        : `<div class="calendar-day-summary"><span class="day-badge day-${chosen.state}">${chosen.label}</span><b>${chosen.missing ? 'Не менее ' : ''}${fmt(chosen.value)} ${unit}</b></div>
          <ul class="calendar-people">${chosen.cases.map(personRow).join('')}</ul>
          ${pid === 'all' ? '<p class="hint">Цвет дня учитывает каждого участника: избыток у одного или недостаток у другого не скрываются общей суммой.</p>' : ''}`;
      root.innerHTML = `<p class="eyebrow">История показателя · ${esc(who)}</p><div class="component-calendar-title">${RacionAtelier.componentArt(n)}<h2 class="pg-title">${esc(n.name)}</h2></div>
        <p class="calendar-history">${history.first ? `Записи с ${dateLabel(history.first)} · ${history.days} ${ruDays(history.days)} с данными` : 'Записей по этому участнику пока нет'}</p>
        ${history.days < 30 ? '<div class="calendar-caution">Менее 30 дней данных — только предварительная сводка, не устойчивая картина питания.</div>' : ''}
        <div class="calendar-month-head"><button class="iconbtn" id="nut-month-prev" aria-label="Предыдущий месяц"${month <= firstMonth ? ' disabled' : ''}>${ic('back')}</button><h3>${title}</h3><button class="iconbtn" id="nut-month-next" aria-label="Следующий месяц"${month >= currentMonth ? ' disabled' : ''}>${ic('chev')}</button></div>
        <div class="calendar-weekdays" aria-hidden="true">${['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(d => `<span>${d}</span>`).join('')}</div>
        <div class="nutrient-calendar-grid" aria-label="Дни месяца">${cells}</div>
        <div class="calendar-legend"><span><i class="day-normal"></i>Норма</span><span><i class="day-low"></i>Недостаток</span><span><i class="day-high"></i>Избыток</span><span><i class="day-empty"></i>Нет данных / оценки</span></div>
        <section class="calendar-detail" aria-live="polite"><h3>${dateLabel(selectedDate)}</h3>${selectedDate > today ? '<p class="hint">Запланированный рацион · будущий день</p>' : ''}${detail}</section>
        ${RacionAtelier.foodSources(n)}<details class="nutrient-notes"><summary>О показателе и границах нормы</summary><p>Ориентиры учитывают выбранного человека или каждого участника семьи. Нижняя и верхняя границы имеют разный смысл; отсутствие верхней границы не означает, что любое количество полезно.</p>${notes.map(note => `<p>${esc(note)}</p>`).join('')}<p>Ориентиры взяты из отчётов проекта. Пределы только для добавок не применяются к обычной пище; для старой истории сохраняются прежние ориентиры. Это справочная оценка меню, а не диагноз.</p></details>
        <p class="hint calendar-footnote">Это состав сохранённого меню, а не подтверждение съеденного. Серые дни — нет записей, полной информации или отдельной нормы. История хранится на этом устройстве.</p>`;
      const move = offset => {
        const date = new Date(month + '-01T12:00:00'); date.setMonth(date.getMonth() + offset); month = iso(date).slice(0, 7);
        S.ui.nutrientMonth = month; loadMonth(); paint();
        root.querySelector(`[data-calendar-date="${selectedDate}"]`)?.focus({preventScroll: true});
      };
      $('#nut-month-prev', root).onclick = () => move(-1); $('#nut-month-next', root).onclick = () => move(1);
      root.querySelectorAll('[data-calendar-date]').forEach(button => button.onclick = () => {
        selectedDate = button.dataset.calendarDate; paint();
        root.querySelector(`[data-calendar-date="${selectedDate}"]`)?.focus({preventScroll: true});
      });
    };
    paint();
    root.querySelector(`[data-calendar-date="${selectedDate}"]`)?.focus({preventScroll: true});
  }, {full: true, onClose: () => { if (trigger?.isConnected) trigger.focus({preventScroll: true}); }});
}
function openReports(){sheet(appbar('Отчёты','Разборы рациона')+RacionAtelier.reports(),root=>{const back=root.querySelector('#reports-analytics');if(back)back.onclick=closeSheet;},{full:true,navKey:'reports'});}
function viewStream(){
 const all=monthlyMode()?monthlyDishes():Object.values(S.dishStore).filter(d=>d.src==='server');
 const page=Math.max(0,Math.min(S.ui.streamPage||0,Math.max(0,Math.ceil(all.length/12)-1))),list=all.slice(page*12,page*12+12);
 $('#view').innerHTML=appbar('Лента','Ваши вкусы')+(list.length?`<p class="hint">Отмечайте блюда — ваши предпочтения учитываются при сборе.</p><div class="favorite-feed">${list.map(d=>`<article class="panel stream-dish">${dishVisual(d,'recipe-photo')}<h3>${esc(d.name)}</h3><p class="hint">${d.time} мин · ${r0(dishCost(d))} ₽ за базовую порцию</p><div class="actions two"><button class="btn ghost" data-stream-dislike="${esc(d.id)}" aria-pressed="${isBanned(d)}">${ic('skip')} Не нравится</button><button class="btn ghost" data-stream-like="${esc(d.id)}" aria-pressed="${S.marks.like.includes(d.name)}">${ic('heart')} Нравится</button></div></article>`).join('')}</div><div class="actions two"><button class="btn ghost" id="stream-prev"${page?'':' disabled'}>Назад</button><button class="btn ghost" id="stream-next"${(page+1)*12>=all.length?' disabled':''}>Дальше</button></div>`:'<section class="panel"><h2>Здесь появятся блюда вашей пачки</h2><p>Настройте питание и начните сбор рациона. Лента использует тот же запас без дополнительных запросов.</p><button class="btn primary wide" id="stream-start">Перейти к сбору</button></section>');
 const v=$('#view');v.querySelectorAll('[data-stream-like]').forEach(b=>b.onclick=()=>{toggleDishLike(getDish(b.dataset.streamLike));save();render();});
 v.querySelectorAll('[data-stream-dislike]').forEach(b=>b.onclick=()=>{const d=getDish(b.dataset.streamDislike);if(isBanned(d))unban(d.id);else ban(d);save();render();});
 const prev=$('#stream-prev'),next=$('#stream-next'),start=$('#stream-start');if(prev)prev.onclick=()=>{S.ui.streamPage=page-1;save();render();};if(next)next.onclick=()=>{S.ui.streamPage=page+1;save();render();};if(start)start.onclick=()=>{S.ui.tab='collect';save();render();};
}
function nutrientIdentity(n) {
  const groups = {vitamin:'Витамины',mineral:'Минералы',amino:'Аминокислоты',fat:'Липиды',macro:'Основные нутриенты',carb:'Углеводы',energy:'Энергия',other:'Другие компоненты'};
  const symbols = {ret:'A',va:'A',car:'β',vd:'D',ve:'E',vk:'K',vc:'C',b1:'B₁',b2:'B₂',b3:'B₃',b5:'B₅',b6:'B₆',b7:'B₇',fol:'B₉',b12:'B₁₂',choline:'Х',ca:'Ca',ph:'P',mg:'Mg',k:'K',na:'Na',cl:'Cl',s:'S',fe:'Fe',zn:'Zn',cu:'Cu',mn:'Mn',se:'Se',iod:'I',fl:'F',cr:'Cr',mo:'Mo',salt:'NaCl',n3:'ω₃',n6:'ω₆',kcal:'E',p:'Б',f:'Ж',c:'У',water:'H₂O'};
  const symbol = symbols[n.id] || (n.group === 'amino' ? 'AA' : n.group === 'fat' ? 'Ж' : 'У');
  return `<div class="nutrient-identity"><span class="component-symbol" aria-hidden="true">${RacionAtelier.componentMark(n,symbol)}</span><div class="component-name"><small>${groups[n.group] || 'Компонент'}</small><h4>${esc(n.name)}</h4></div></div>`;
}
function viewAnalytics() {
  syncAnalytics();
  const now = menuToday(), period = ['week', 'month', 'all'].includes(S.ui.analyticsPeriod) ? S.ui.analyticsPeriod : 'week';
  const menu = analyticsMenuDays();
  const people = {}; Object.values(menu).forEach(d => Object.entries(d.people || {}).forEach(([id, p]) => people[id] = p.name));
  S.people.forEach(p => people[p.id] = p.name);
  const selected = S.ui.analyticsPerson && people[S.ui.analyticsPerson] ? S.ui.analyticsPerson : 'all';
  const dates = Object.keys(menu).filter(date => selected === 'all' ? Object.values(menu[date].people || {}).some(p => p.filled !== 0) : menu[date].people?.[selected] && menu[date].people[selected].filled !== 0).sort();
  const chosenDates = period === 'all' ? dates : dates.slice(-(period === 'week' ? 7 : 30));
  const periodDays = Object.fromEntries(chosenDates.map(date => [date, menu[date]]));
  const a = RacionAnalytics.aggregate(periodDays, '0000-01-01', '9999-12-31', selected);
  const history = RacionAnalytics.history(menu, '9999-12-31', selected);
  const partial = chosenDates.filter(date => Object.entries(menu[date].people || {}).some(([id, p]) => (selected === 'all' || id === selected) && Number.isInteger(p.filled) && p.filled < menu[date].meals)).length;
  const since = history.first ? new Date(history.first + 'T12:00:00').toLocaleDateString('ru-RU', {day: 'numeric', month: 'long', year: 'numeric'}) : null;
  const unit = {g: 'г', mg: 'мг', mcg: 'мкг', kcal: 'ккал'}, fmt = n => new Intl.NumberFormat('ru-RU', {maximumFractionDigits: n < 1 && n > 0 ? 3 : 1}).format(n);
  const card = n => {
    const v = a.values[n.id] || 0, unknown = a.missing[n.id], range = a.ranges[n.id] || {};
    const r = RacionAnalytics.assess(v, range, unknown), u = unit[n.unit] || n.unit;
    const minimum = r.min == null ? 'Нижняя граница не задана' : `От ${fmt(r.min)} ${u}`;
    const maximum = r.max == null ? 'Верхняя граница не задана' : `До ${fmt(r.max)} ${u}`;
    const alert = a.excursions[n.id], above = alert?.highDays > 0;
    const title = above && r.state === 'normal' ? 'В среднем — норма' : r.label;
    const shortfall = r.state === 'low' ? `До нижней границы ${fmt(r.min - v)} ${u}.` : r.state === 'high' ? `Выше верхней границы на ${fmt(v - r.max)} ${u}.` : '';
    const names = above ? Object.values(alert.people).join(', ') : '';
    return `<article class="nutrient state-${r.state}" data-nutrient="${n.id}" role="button" tabindex="0" aria-haspopup="dialog" aria-label="${esc(n.name)}: открыть календарь"><div class="nutrient-head">${nutrientIdentity(n)}<span class="range-state">${title}</span></div>
      <div class="nutrient-amount">${unknown ? 'Не менее ' : ''}<b>${fmt(v)} ${esc(u)}</b><span> за выбранный период</span></div>
      <div class="nutrient-band" role="img" aria-label="${esc(n.name + ': ' + title + '. ' + minimum + '. ' + maximum)}">
        <span class="range-zone range-low${r.min == null ? ' unavailable' : ''}"></span><span class="range-zone range-normal${r.min == null && r.max == null ? ' unavailable' : ''}"></span><span class="range-zone range-high${r.max == null ? ' unavailable' : ''}"></span>
        ${r.position == null ? '' : `<i class="range-marker" style="left:${r.position}%" aria-hidden="true"></i>`}</div>
      <div class="range-labels" aria-hidden="true"><span>${r.min == null ? '—' : 'Недостаток'}</span><span>${r.min == null && r.max == null ? 'Нет нормы' : 'Норма'}</span><span>${r.max == null ? '—' : 'Избыток'}</span></div>
      <div class="range-bounds"><span>${minimum}</span><span>${maximum}</span></div>
      ${shortfall ? `<p class="nutrient-status">${shortfall}</p>` : ''}
      ${above ? `<p class="range-alert">Превышения дневной границы: ${Object.keys(alert.dates).length} ${ruDays(Object.keys(alert.dates).length)}${selected === 'all' ? ` · ${esc(names)}` : ''}. Они не компенсируются другими днями.</p>` : ''}
      <span class="nutrient-detail-link">Календарь и примечания ${ic('chev')}</span></article>`;
  };
  $('#view').innerHTML = `${appbar('Аналитика', 'Питание в цифрах')}<button class="btn ghost wide" id="a-reports">${ic('stream')} Отчёты по рациону</button>
    <div class="analytics-controls">
      <div class="analytics-filter"><span class="filter-caption">Кто ест</span><button class="filter-trigger" id="a-person-open" aria-expanded="false" aria-controls="a-person-menu"><span>${selected === 'all' ? 'Вся семья' : esc(people[selected])}</span>${ic('down')}</button><div id="a-person-menu" class="filter-menu" hidden role="group" aria-label="Участник семьи">${[['all','Вся семья'],...Object.entries(people)].map(([id,name]) => `<button data-analytics-person="${esc(id)}" aria-pressed="${id === selected}">${esc(name)}<span aria-hidden="true">${id === selected ? '✓' : ''}</span></button>`).join('')}</div></div>
      <div class="analytics-filter"><span class="filter-caption">Период</span><button class="filter-trigger" id="a-period-open" aria-expanded="false" aria-controls="a-period-menu"><span>${period === 'week' ? '7 дней' : period === 'month' ? '30 дней' : 'Всё время'}</span>${ic('down')}</button><div id="a-period-menu" class="filter-menu" hidden role="group" aria-label="Период аналитики">${[['week','7 дней рациона'],['month','30 дней рациона'],['all','За всё время']].map(([key,label]) => `<button data-period="${key}" aria-pressed="${period === key}">${label}<span aria-hidden="true">${period === key ? '✓' : ''}</span></button>`).join('')}</div></div>
    </div>
    ${RacionAtelier.overview(a,{dates:chosenDates,menu,selected,mode:S.ui.analyticsView||'overview',scope:S.ui.analyticsScope||'micro',trendOffset:S.ui.analyticsTrendOffset||0})}
    <div class="analytics-history"><strong>${since ? 'Меню с ' + since : 'История ещё не началась'}</strong><span>${history.days} ${ruDays(history.days)} с записями${selected === 'all' ? ' · семья' : ' · ' + esc(people[selected])}${partial ? ` · неполных: ${partial}` : ''}</span></div>
    ${history.days < 30 ? `<aside class="analytics-caution" role="note"><div class="caution-heading"><strong>${ic('bell')}Предварительная сводка</strong><span class="history-counter">${history.days} / 30 дней</span></div><p>Менее 30 дней меню — пока недостаточно для устойчивой картины питания.</p><details><summary>Подробнее об оценке</summary><p>Учтено ${history.days} ${ruDays(history.days)} собранного рациона, включая будущие даты. Это состав меню, а не подтверждение съеденного. Даже 30 дней не подтверждают фактическое потребление.</p></details></aside>` : ''}
    <details class="analytics-method"><summary>${ic('help')}Как считаются показатели</summary><p class="hint analytics-note">По дням собранного рациона, включая будущие даты и неотмеченные приёмы. Период выбирает последние 7 или 30 заполненных дат меню, а не прошедшие календарные дни. История хранится на этом устройстве; пустые дни исключены. Частично заполненный день учитывается, но его полный дневной ориентир не уменьшается — дополните меню перед оценкой. Пропущенные блюда исключены. Это состав меню, а не подтверждение съеденного. Границы суммируются за дни с данными, с учётом норм каждого человека. 100% потребности не означает верхний предел.</p></details>
    `;
  document.querySelectorAll('[data-insight-view]').forEach(b=>b.onclick=()=>{S.ui.analyticsView=b.dataset.insightView;S.ui.analyticsTrendOffset=0;save();render();});
  const openSet=(kind,value)=>{const titles={vitamin:'Витамины',mineral:'Минералы',amino:'Аминокислоты',fat:'Жирные кислоты',macro:'Энергия и БЖУ',carb:'Клетчатка и сахара',energy:'Энергия',other:'Другие показатели',normal:'В диапазоне',low:'Ниже ориентира',high:'Выше границы'};
   const ns=RacionAnalytics.data.nutrients.filter(n=>kind==='group'?(RacionAtelier.categories.find(c=>c.id===value)?.groups||[value]).includes(n.group):RacionAtelier.inScope(n,S.ui.analyticsScope||'micro')&&RacionAtelier.stateFor(a,n)===value);
   sheet(`<p class="eyebrow">Аналитика · ${a.days} дн.</p><h2>${titles[value]}</h2><div class="nutrient-category-list">${a.days?RacionAnalytics.ordered(ns,a.ranges).map(card).join(''):'<p class="hint">Нет данных за выбранный период.</p>'}${a.days&&!ns.length?'<p class="hint">Таких показателей за выбранный период нет.</p>':''}</div>`,root=>root.querySelectorAll('[data-nutrient]').forEach(el=>{el.onclick=()=>nutrientCalendar(el.dataset.nutrient,selected);el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();el.click();}};}),{full:true,navKey:'nutrient-set:'+kind+':'+value});};
  document.querySelectorAll('[data-insight-group]').forEach(b=>b.onclick=()=>openSet('group',b.dataset.insightGroup));
  document.querySelectorAll('[data-insight-scope]').forEach(b=>b.onclick=()=>{S.ui.analyticsScope=b.dataset.insightScope;S.ui.analyticsTrendOffset=0;save();render();});
  document.querySelectorAll('[data-insight-state]').forEach(b=>b.onclick=()=>openSet('state',b.dataset.insightState));
  document.querySelectorAll('[data-trend-step]').forEach(b=>b.onclick=()=>{S.ui.analyticsTrendOffset=Math.max(0,(S.ui.analyticsTrendOffset||0)+Number(b.dataset.trendStep));save();render();});
  $('#view').querySelectorAll('[data-nutrient]').forEach(el => {
    const open = () => nutrientCalendar(el.dataset.nutrient, selected);
    el.onclick = open; el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } };
  });
  $('#a-reports').onclick=openReports;
  const trend=$('.insight-trend');
  if(trend){const columns=[...trend.querySelectorAll('[data-trend-date]')],anchor=columns.filter(el=>el.dataset.trendDate<=now).at(-1)||columns.at(-1);if(anchor)trend.scrollLeft=Math.max(0,anchor.offsetLeft-trend.clientWidth+anchor.offsetWidth);}
  const filters = [['a-period-open','a-period-menu'],['a-person-open','a-person-menu']];
  filters.forEach(([triggerId,menuId]) => {
    const trigger = $('#' + triggerId), menu = $('#' + menuId);
    trigger.onclick = () => { const open = menu.hidden; filters.forEach(([t,m]) => { $('#' + m).hidden = true; $('#' + t).setAttribute('aria-expanded','false'); }); menu.hidden = !open; trigger.setAttribute('aria-expanded',String(open)); };
    trigger.onkeydown = e => { if (e.key === 'ArrowDown') { e.preventDefault(); if (menu.hidden) trigger.click(); menu.querySelector('button')?.focus(); } };
    trigger.closest('.analytics-filter').onkeydown = e => { if (e.key === 'Escape') { menu.hidden = true; trigger.setAttribute('aria-expanded','false'); trigger.focus(); e.stopPropagation(); } };
  });
  $('#view').querySelectorAll('[data-period]').forEach(button => button.onclick = () => { S.ui.analyticsPeriod = button.dataset.period; S.ui.analyticsTrendOffset=0; save(); render(); $('#a-period-open').focus({preventScroll:true}); });
  $('#view').querySelectorAll('[data-analytics-person]').forEach(button => button.onclick = () => { S.ui.analyticsPerson = button.dataset.analyticsPerson; S.ui.analyticsTrendOffset=0; save(); render(); $('#a-person-open').focus({preventScroll:true}); });
}

/* ---------- Сбор рациона ---------- */
let autoRun = null;
function cookingControls() { const pat=pattern(); return pat.map((m, slot) => `<div class="meal-difficulty"><span class="meal-difficulty-title">${ic(({b:'breakfast',l:'lunch',d:'dinner',s:'snack'})[m[0]])}<span>${m[1]}${m[0] === 's' && pat.filter(x => x[0] === 's').length > 1 ? ' ' + (pat.slice(0, slot + 1).filter(x => x[0] === 's').length) : ''}</span></span><div class="secgrid">${SECTIONS.map(([title], i) => `<button class="secbtn${Math.max(...secs(slot))===i ? ' on' : ''}" data-slot="${slot}" data-sec="${i}" aria-pressed="${Math.max(...secs(slot))===i}" aria-label="${m[1]}: ${title}"><b>${SEC_TIME[i][0]}</b><small>${SEC_TIME[i][1]}</small></button>`).join('')}</div></div>`).join(''); }
function viewCollect() {
  const c = S.collect, st = S.settings, med = Object.values(st.medical).some(Boolean), busy = !!autoRun;
  const pat = pattern(), len = S.plan ? S.plan.len : st.planLen, start = S.plan ? S.plan.start : menuToday();
  const started = S.plan && S.plan.days.some(d => d.slots.some(Boolean));
  const totalSlots=len*pat.length,filledSlots=S.plan?S.plan.days.reduce((n,d)=>n+d.slots.filter(Boolean).length,0):0;
  const wishes = allSlots().filter(sl => sl.fromDesired && !sl.leftover);
  const selectedDates = S.ui.wishDates || [];
  const mealOptions = [...new Set(pat.map(m => m[0]))].map(t => `<option value="${t}"${S.ui.wishType === t ? ' selected' : ''}>${pat.find(m => m[0] === t)[1]}</option>`).join('');
  const cooking = cookingControls();
  const dates = Array.from({length: len}, (_, i) => { const date = addDays(start, i), dt = new Date(date + 'T12:00:00'); return `<button class="wish-day${selectedDates.includes(date) ? ' on' : ''}" data-wish-date="${date}" aria-label="${dt.toLocaleDateString('ru-RU', {day:'numeric',month:'long',weekday:'long'})}" aria-pressed="${selectedDates.includes(date)}"${date < menuToday() ? ' disabled' : ''}><span>${DOW[dt.getDay()]}</span><b>${dt.getDate()}</b></button>`; }).join('');
  $('#view').innerHTML = `${appbar('Ваша неделя', 'Подбор по вашим предпочтениям')}
    <div class="collect-summary"><span><b>${len} дней</b><small>${pat.length} ${pat.length<5?'приёма':'приёмов'} в день</small></span><span class="collect-filled"><b>${filledSlots} / ${totalSlots}</b><small>блюд собрано</small></span></div>
    ${med ? '<div class="warn box collect-warning">Отмечено состояние здоровья, при котором автоматический рацион не подходит. Составьте питание вместе с врачом.</div>' : ''}
    <section class="collect-setup" aria-label="Параметры сборки"><div class="panel collect-main"><p class="eyebrow">Ваша неделя</p><h3>${new Intl.NumberFormat('ru-RU',{maximumFractionDigits:0}).format(weeklyBudget())} ₽ · ${pat.length} приёма в день</h3><p class="hint">Питание, вкусы, техника и время — в настройках подбора.</p><button class="btn ghost wide" id="c-pack-settings">Настройки подбора</button></div>
    <div class="collect-actions"><button class="btn primary wide big" id="c-auto"${med || busy ? ' disabled' : ''}>${ic('analytics')}<span>Составить неделю</span></button>
    <button class="btn ghost wide" id="c-go"${med || busy ? ' disabled' : ''}>${ic('collect')}<span>${started ? 'Продолжить вручную' : 'Собрать вручную'}</span></button></div></section>
    ${busy ? `<div class="auto-progress" role="status" aria-live="polite">${esc(S.ui.autoProgress || 'Подбираем блюда…')}<button class="linkbtn" id="c-auto-stop">Остановить</button></div>` : ''}
    ${S.ui.autoResult ? `<p class="hint auto-result" role="status">${esc(S.ui.autoResult)}</p>` : ''}
    <div class="panel gap" id="pack-photos-status" hidden><p class="hint" id="pack-photos-text" role="status"></p><button class="btn ghost sm" id="pack-photos-retry" type="button" hidden>Повторить загрузку фото</button></div>
    <details class="panel gap collect-options"${S.ui.collectAdvanced?' open':''}><summary>Дополнительные настройки ${ic('down')}</summary>
    <div class="panel gap wish-panel"><h3>Желаемое блюдо</h3><div class="wish-compose">
    <label class="wish-name-label">Название<input id="c-wish" name="desired-dish" autocomplete="off" placeholder="Борщ, плов…" value="${esc(S.ui.wishName || '')}" enterkeyhint="done" aria-label="Название блюда"></label>
    <button class="addbtn wish-favorite" id="c-wish-fav" aria-label="Избранные блюда">${ic('heart')}</button>
    <label class="wish-meal-label">Приём пищи<select id="c-wish-slot">${mealOptions}</select></label>
    <button class="addbtn" id="c-wish-add" aria-label="Добавить блюдо на выбранные даты">${ic('plus')}</button></div>
    <div class="wish-calendar-head"><span>Даты · можно несколько</span><button class="linkbtn" id="wish-clear">Ближайший день</button></div><div class="wish-calendar" aria-label="Даты желаемого блюда">${dates}</div>
    <p class="hint wish-help">${selectedDates.length ? 'Выбрано дат: ' + selectedDates.length + '. Блюдо встанет в свободный приём каждой даты.' : 'Без выбранных дат — ближайший свободный приём.'}</p>
    ${wishes.length ? `<div class="chips">${[...new Set(wishes.map(x => x.dish.name))].map(n => `<span class="chip">${esc(n)}</span>`).join('')}</div>` : ''}</div>
<div class="field switch">${ic('shop')}<span><em>Есть продукты дома</em><small>Блюда из них — в ближайшие дни</small></span><button class="tog${c.homeOn ? ' on' : ''}" id="c-home-tog" role="switch" aria-checked="${c.homeOn}" aria-label="Есть продукты дома"><i></i></button></div>
    ${c.homeOn ? `<button class="btn ghost wide" id="c-fridge">${ic('fridge')} Мой холодильник · ${homeNames().length}</button>` : ''}
    <div class="field switch">${ic('dish')}<span><em>Готовить на 2 дня</em><small>Обед и ужин — одной готовкой</small></span><button class="tog${c.cook2 ? ' on' : ''}" id="c-cook2" role="switch" aria-checked="${c.cook2}" aria-label="Готовить на 2 дня"><i></i></button></div>
    </details>`;
  const v = $('#view');
  if (busy) { v.querySelectorAll('input, select, button').forEach(b => b.disabled = b.id !== 'c-auto-stop'); $('#c-auto-stop').onclick = () => { autoRun.cancelled = true; $('#c-auto-stop').disabled = true; }; return; }
  v.querySelectorAll('[data-sec]').forEach(b => b.onclick = () => { const slot = +b.dataset.slot, sec = +b.dataset.sec, arr = secs(slot);
    if (arr.includes(sec)) { if (arr.length === 1) return toast('Оставьте хотя бы одно время готовки'); arr.splice(arr.indexOf(sec), 1); } else arr.push(sec);
    c.sectionsBySlot[pat.length + ':' + slot] = arr.sort(); save(); render(); });
  $('.collect-options').ontoggle=()=>{S.ui.collectAdvanced=$('.collect-options').open;save();};
  $('#c-wish').oninput = e => { S.ui.wishName = e.target.value; };
  $('#c-wish-slot').onchange = e => { S.ui.wishType = e.target.value; save(); };
  v.querySelectorAll('[data-wish-date]').forEach(b => b.onclick = () => { const date = b.dataset.wishDate, position = $('.wish-calendar').scrollLeft; S.ui.wishDates = selectedDates.includes(date) ? selectedDates.filter(x => x !== date) : [...selectedDates, date].sort(); save(); render(); $('.wish-calendar').scrollLeft = position; $(`[data-wish-date="${date}"]`).focus({preventScroll:true}); });
  $('#wish-clear').onclick = () => { S.ui.wishDates = []; save(); render(); };
  const wish = () => addDesired($('#c-wish').value.trim(), $('#c-wish-slot').value, S.ui.wishDates || []);
  $('#c-wish-add').onclick = wish; $('#c-wish').onkeydown = e => { if (e.key === 'Enter') wish(); };
  $('#c-wish-fav').onclick = wishFavorites;
  $('#c-go').onclick = () => {if(monthlyMode()&&typeof RacionPackPhotos!=='undefined')requestPersistentPhotos();return startCollect();}; $('#c-auto').onclick = autoCollect;
  paintPackPhotos();
  const config=$('#c-pack-settings');if(config)config.onclick=()=>{S.ui.tab='settings';S.ui.set='diet';save();render();};
  $('#c-home-tog').onclick = () => { c.homeOn = !c.homeOn; save(); render(); };
  if (c.homeOn) $('#c-fridge').onclick = () => openFridge('collect');
  $('#c-cook2').onclick = () => { c.cook2 = !c.cook2; save(); render(); };
}
function dishVisual(d, cls) {
  const fallback = localDishPhoto(d), photo = dishPhoto(d);
  const local=typeof RacionPackPhotos!=='undefined'&&RacionPackPhotos.supported(photo);
  return `<div class="dish-visual ${cls}"><span class="dish-photo-placeholder" aria-hidden="true">${ic('dish')}<small>Фото блюда</small></span>${photo ? `<img ${local?'data-offline-photo':'src'}="${esc(photo)}" data-local-photo="${esc(photo===fallback?'':fallback)}" width="800" height="600" alt="" referrerpolicy="no-referrer" decoding="async" draggable="false" loading="${cls === 'feed-photo' ? 'eager' : 'lazy'}" onerror="if(this.dataset.localPhoto){const f=this.dataset.localPhoto;delete this.dataset.localPhoto;this.src=f}else this.remove()">` : ''}</div>`;
}
function safeDishImage(value) {
  if (typeof value !== 'string' || value.length > 4096) return '';
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.href : ''; } catch { return ''; }
}
function dishPhoto(d) {
  if (!d) return '';
  const remote = safeDishImage(d.imageUrl || d.image_url || d.photo_url || d.image?.url || d.image); if (remote) return remote;
  const loc=typeof RacionDishPhotoPaths!=='undefined'&&Object.hasOwn(RacionDishPhotoPaths,d.id)?RacionDishPhotoPaths[d.id]:'';
  return loc ? 'https://moy-racion-photos.web.app/images/'+loc.slice(0,3)+'/'+loc.slice(3)+'__'+d.id+'.avif' : localDishPhoto(d);
}
function localDishPhoto(d) {
  return d && typeof TT_SET !== 'undefined' && TT_SET.some(t=>t.id===d.id) ? 'img/tt/'+d.id+'.webp' : '';
}
function favoriteDishes() {
  const taste = typeof TT_SET === 'undefined' ? [] : TT_SET, rows = new Map();
  const add = (d, at = 0, liked = false) => {
    if (!d || !Array.isArray(d.ing) || isBanned(d) || !allowedByDiet(d)) return;
    const old = rows.get(d.id);
    rows.set(d.id, {dish: d, at: Math.max(at, S.marks.recent[d.id] || 0, old?.at || 0), liked: liked || old?.liked || false, image: dishPhoto(d)});
  };
  (S.taste.profile?.liked || []).forEach((id, i) => add(getDish(id) || taste.find(d => d.id === id), (S.taste.profile.at || 0) + i, true));
  Object.values(S.lib).forEach(sys => Object.values(sys).forEach(l => [...l.sec, ...l.main].forEach(id => add(getDish(id)))));
  [S.lastWeek, S.plan].filter(Boolean).forEach(plan => plan.days.forEach((day, i) => day.slots.forEach((sl, j) => { if (sl) add(sl.dish, new Date(plan.start + 'T00:00:00').getTime() + i * plan.meals + j); })));
  Object.values(S.dishStore).filter(d => S.marks.like.includes(d.name)).forEach(d => add(d, 0, true));
  return [...rows.values()].sort((a, b) => b.at - a.at || a.dish.name.localeCompare(b.dish.name, 'ru'));
}
function wishFavorites() {
  const list = favoriteDishes();
  sheet(`<p class="eyebrow">Ваши вкусы</p><h3>Избранные блюда</h3><p class="hint">Лайки из знакомства и выбранные блюда. Сначала недавние. Нажмите на карточку, затем выберите приём и даты.</p>${list.length ? '<label class="sublabel">Поиск<input id="fav-search" placeholder="Название блюда"></label><div class="favorite-feed" id="fav-list"></div>' : '<p class="hint">Пока здесь пусто. Понравившиеся блюда из знакомства и выбранные рецепты появятся здесь.</p>'}`, b => {
    if (!list.length) return;
    const paint = () => { const q = $('#fav-search', b).value.toLocaleLowerCase('ru').trim(), matches = list.filter(r => r.dish.name.toLocaleLowerCase('ru').includes(q)); $('#fav-list', b).innerHTML = matches.map(({dish: d, liked}) => `<button class="favorite-card" data-fav="${esc(d.id)}">${dishVisual(d, 'favorite-photo')}<span class="favorite-caption"><small>${liked ? '♥ Нравится' : 'Выбирали раньше'}</small><b>${esc(d.name)}</b><span>${d.time} мин · ${SECTIONS[sectionOf(d)][0]}</span></span>${ic('plus')}</button>`).join('') || '<p class="hint">Ничего не найдено</p>';
      b.querySelectorAll('[data-fav]').forEach(x => x.onclick = () => { const d = list.find(r => r.dish.id === x.dataset.fav).dish; if (Array.isArray(d.steps) && d.steps.length) rememberDish(d); S.ui.wishName = d.name; S.ui.wishDishId = getDish(d.id) ? d.id : null; if (!d.types.includes(S.ui.wishType || 'b')) S.ui.wishType = pattern().find(m => d.types.includes(m[0]))?.[0] || pattern()[0][0]; save(); closeSheet(); render(); }); };
    $('#fav-search', b).oninput = paint; paint();
  });
}
function autoTastePenalty(d) {
  const scores = S.taste.profile?.scores || {}, levels = S.taste.pendingLvl || S.taste.lvl;
  const ids = [...new Set(d.ing.filter(i => i.g >= 20).map(i => i.id))];
  const ingredients = ids.reduce((v, id) => v + (scores['p:' + id] || scores['g:' + id] || 0), 0) / Math.max(1, ids.length);
  const cuisine = scores['c:' + d.cuisineTag] || 0;
  const level = Array.isArray(levels) && d.lvl != null ? (levels[d.lvl] || 0) / 100 : 0;
  return -.45 * ingredients - .25 * cuisine + (S.collect.otherCuisines ? (myCuisine(d) ? .5 : -.25) : -.3 * level);
}
function monthlyObjective(){
 if(!monthlyMode())return ()=>0;
 const cached=new WeakMap(),components=d=>{if(!cached.has(d))cached.set(d,RacionAnalytics.dish(d));return cached.get(d);};
 const days=S.plan.len,goals=S.people.map(p=>RacionAnalytics.targets(p,personTargets(p),microNorm(p,S.settings.norms),S.settings.norms));
 const totals=S.people.map(()=>({})),needs=new Map();
 S.plan.days.forEach((day,di)=>day.slots.forEach((sl,slot)=>{if(!sl||sl.status==='skipped'||sl.unsafe)return;const n=components(sl.dish),factors=slotFactor(sl.dish,slot);S.people.forEach((p,j)=>{for(const [id,value]of Object.entries(n.values))if(n.known[id])totals[j][id]=(totals[j][id]||0)+value*factors[j];});if(!S.shop.bought[dayDate(di)])sl.dish.ing.forEach(i=>{const key=RacionPantry.key(i);needs.set(key,(needs.get(key)||0)+i.g*famFactor(sl.dish,slot));});}));
 return (d,slot)=>{
  const n=components(d),factors=slotFactor(d,slot);let gain=0,count=0,waste=0;
  S.people.forEach((p,j)=>{for(const [id,target]of Object.entries(goals[j])){if(!(target>0)||['kcal','p','f','c','sfa','sugar_add','na'].includes(id)||!n.known[id])continue;const goal=target*days,missing=Math.max(0,goal-(totals[j][id]||0));gain+=Math.min(missing,n.values[id]*factors[j])/goal;count++;}});
  for(const i of d.ing){const key=RacionPantry.key(i),pref=S.fridge.packs[key],pack=pref?.loose?null:pref||RacionPantry.defaultPack(i);if(!pack?.size)continue;const stock=+RacionPantry.find(S.fridge,i)?.amount||0,before=Math.max(0,(needs.get(key)||0)-stock),after=Math.max(0,(needs.get(key)||0)+i.g*famFactor(d,slot)-stock),left=q=>Math.ceil(Math.max(0,q-1e-7)/pack.size)*pack.size-q;waste+=(left(after)-left(before))/pack.size;}
  return -8*gain/Math.max(1,count)+.15*waste/Math.max(1,d.ing.length)+(S.packBank.primaryIds.includes(d.id)?0:.08);
 };
}
async function autoCollect() {
  if (autoRun || autoCollect.pending || Object.values(S.settings.medical).some(Boolean)) return;
  if(monthlyMode()&&typeof RacionPackPhotos!=='undefined')requestPersistentPhotos();
  if (!S.plan) newPlan();
  if (!firstEmpty()) { S.ui.tab = 'plan'; save(); render(); return toast('Рацион уже собран'); }
  const requestedPlan = S.plan;
  if (Server.on()||monthlyMode()) {
    autoCollect.pending = true;
    try { await authorizeWeek(); } catch (e) { return accessSheet(e.code, autoCollect, e.message); }
    finally { autoCollect.pending = false; }
  }
  if (S.plan !== requestedPlan || S.feed?.active) return toast('Рацион изменился. Запустите автосбор ещё раз.');
  const job = autoRun = {cancelled: false}, plan = S.plan;
  S.firstCollect = S.firstCollect || menuToday(); S.feed = null; S.ui.autoResult = null;
  let added = 0, failure = '';
  try {
    S.ui.autoProgress = 'Загружаем подходящие блюда…'; render(); await poolFill();
    if(monthlyMode())nutrientCache=new WeakMap();
    if (homeNames().length && Server.on() && !job.cancelled) {
      for (const slot of pattern().map((_, i) => i).filter(i => 'ld'.includes(pattern()[i][0]))) {
        try { await fetchDishes({day: 0, slot, seen: new Set()}, {home: homeNames(), count: 3}); }
        catch (e) { if (KEY_ERRORS.includes(e.code)) throw e; }
      }
    }
    for (let day = 0; day < (monthlyMode()?weekGrant.days:plan.len) && !job.cancelled && S.plan === plan; day++) for (let slot = 0; slot < plan.meals && !job.cancelled; slot++) {
      if (plan.days[day].slots[slot]) continue;
      S.ui.autoProgress = `День ${day + 1} из ${plan.len} · ${pattern()[slot][1]}`; render();
      const ctx = {day, slot, type: pattern()[slot][0], tg: slotTarget(day, slot), seen: new Set()};
      const objective=monthlyObjective();
      const choose = () => {
        const all = monthlyMode()?monthlyDishes():[...Object.values(DBMAP), ...Object.values(S.dishStore)];
        for (const relaxed of [false, true, 'repeat']) {
          const list = all.filter(d => !isBanned(d) && !(S.cool[d.id] > Date.now()) && fitsSlot(d, ctx, relaxed));
          if (list.length) {
            const score = d => scoreDish(d, ctx.tg) + achievableMealPenalty(d,ctx) + autoTastePenalty(d) + budgetPenalty(d, slot,day) + homeBonus(d, day)+objective(d,slot);
            const rated = list.map(d => [d, score(d)]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
            const diverse = rated.filter(d => varietyOk(d, day, slot)); return diverse[0] || rated[0];
          }
        }
        return null;
      };
      let dish = choose();
      if (!dish && Server.on()) { await serverNew(ctx); dish = choose(); }
      if (job.cancelled || S.plan !== plan) break;
      if (!dish) continue;
      if (!safePlace(day, slot, dish, {automatic: true}).ok) continue;
      libTake(dish, ctx.type); feedback(dish, 'take'); if (!S.seenEver.includes(dish.id)) S.seenEver.push(dish.id);
      const P = S.pool; if (P) Object.keys(P.q).forEach(t => P.q[t] = P.q[t].filter(id => id !== dish.id));
      if (S.collect.cook2 && 'ld'.includes(ctx.type) && day + 1 < plan.len && !plan.days[day + 1].slots[slot]) safePlace(day + 1, slot, dish, {leftover: true, automatic: true});
      added++; save(); await sleep(0);
    }
  } catch (e) { failure = e.message || 'Сбор прерван. Уже выбранные блюда сохранены.'; }
  finally {
    nutrientCache=null;autoRun = null; delete S.ui.autoProgress;
    const empty = plan.days.slice(0,monthlyMode()?weekGrant?.days||0:plan.len).reduce((n, d) => n + d.slots.filter(x => !x).length, 0);
    S.ui.autoResult = failure || (job.cancelled ? 'Сбор остановлен. Выбранные блюда сохранены.' : empty ? `Добавлено блюд: ${added}. Осталось приёмов: ${empty}. Подходящих вариантов в выбранных условиях или бюджете не хватило. Новые блюда сверх лимита не добавлены.` : 'Рацион собран автоматически. Любое блюдо можно заменить.');
    if (!empty) S.ui.tab = 'plan'; save(); render(); toast(empty ? S.ui.autoResult : 'Рацион собран автоматически');
  }
}
function libSummary() {
  const pat = pattern(), types = [...new Set(pat.map(m => m[0]))], names = {b: 'Завтраки', l: 'Обеды', d: 'Ужины', s: 'Перекусы'};
  return `<details class="panel libsum"><summary>Ваши круги · ${secLabel()}</summary><ul class="ing">${types.map(t => `<li><span>${names[t]}</span><b>${libMerged(t, 'main').length} из ${capacity(t)} · вторичный ${libMerged(t, 'sec').length}</b></li>`).join('')}</ul><p class="hint">Основной круг — блюда за 4 недели. Отказ переносит блюдо во вторичный круг, второй отказ удаляет навсегда.</p></details>`;
}
async function addDesired(name, type, dates = []) {
  if (addDesired.busy || autoRun) return;
  if (Object.values(S.settings.medical).some(Boolean)) return toast('Автоматический подбор отключён в настройках здоровья');
  if (!name) return toast('Впишите название блюда');
  if (!S.plan) newPlan();
  const plan = S.plan, pat = pattern(), today = menuToday(), requested = [...new Set(dates)].sort();
  const find = day => { const slot = pat.findIndex((m, j) => m[0] === type && !plan.days[day].slots[j]); return slot >= 0 ? {day, slot} : null; };
  let targets = requested.map(date => { const day = Math.round((new Date(date + 'T12:00:00') - new Date(plan.start + 'T12:00:00')) / 864e5); return date >= today && day >= 0 && day < plan.len ? find(day) : null; }).filter(Boolean);
  if (!requested.length) { for (let day = Math.max(0, todayIdx()); day < plan.len; day++) { const target = find(day); if (target) { targets = [target]; break; } } }
  if (!targets.length) return toast('На выбранные даты нет свободного приёма этого типа. Замените блюдо в «Рационе».');
  addDesired.busy = true;
  const buttons = ['#c-wish-add', '#c-wish-fav', '#c-auto', '#c-go']; buttons.forEach(q => { const el = $(q); if (el) el.disabled = true; });
  let added = 0, lastError = '';
  try {
    if(Server.on()||monthlyMode()){await authorizeWeek();await poolFill();}
    const saved = S.ui.wishDishId && getDish(S.ui.wishDishId); let favorite = saved && nameKey(saved.name) === nameKey(name) ? saved : null;
    for (const {day, slot} of targets) {
      if (S.plan !== plan) break;
      const ctx = {day, slot, type, tg: slotTarget(day, slot), seen: new Set()};
      let d = favorite;
      if (!d && Server.on()) { toast('Ищу блюдо…'); try { d = (await fetchDishes(ctx, {wish: name, count: 1}))[0]; } catch (e) { lastError = e.message; if (KEY_ERRORS.includes(e.code)) { accessSheet(e.code, () => addDesired(name, type, dates)); break; } continue; } }
      if (!d && !Server.on()) d = [...Object.values(DBMAP), ...Object.values(S.dishStore)].find(x => nameKey(x.name).includes(nameKey(name)));
      if (S.plan !== plan) break;
      if (!d || !d.types.includes(type) || isBanned(d) || !allowedByDiet(d) || !cookingFits(d, slot)) { lastError = 'Блюдо не подходит под выбранный приём, время готовки или исключения.'; continue; }
      favorite = d;
      if (!safePlace(day, slot, d, {fromDesired: true}).ok) { lastError = 'Блюдо не подходит по ограничениям или бюджету этого дня.'; continue; }
      libTake(d, type); feedback(d, 'take'); if (!S.seenEver.includes(d.id)) S.seenEver.push(d.id); added++; save();
    }
  } catch(e){lastError=e.message;if(KEY_ERRORS.includes(e.code))accessSheet(e.code,()=>addDesired(name,type,dates),e.message);} finally { addDesired.busy = false; save(); render(); }
  const omitted = (requested.length || 1) - added;
  toast(added ? `«${name}»: добавлено на ${added} ${ruDays(added)}${omitted ? '. Не все выбранные даты доступны.' : ''}` : lastError || 'Такого блюда пока нет в базе.');
}
async function startCollect() {
  if(!heatAvailable(S.settings.equipment)){openSettingsPage('diet');toast('Укажите, где готовите: на плите или в духовке.');return;}
  if (S.feed?.active || autoRun || Object.values(S.settings.medical).some(Boolean)) return;
  if (!S.plan) newPlan();
  const first = firstEmpty();
  if (!first) { S.ui.tab = 'plan'; save(); render(); toast('Рацион уже собран. Заменить блюдо можно в разделе «Рацион».'); return; }
  S.firstCollect = S.firstCollect || menuToday();
  if (!Server.on()) return startFeed(first[0], first[1], false);
  const opening = startFeed(first[0], first[1], false, true);
  return authorizeFeed(S.feed, opening);
}
async function authorizeFeed(F, opening = Promise.resolve()) {
  try {
    if (Server.on()||monthlyMode()) {await authorizeWeek();if(monthlyMode())await poolFill();}
    await opening;
    if (S.feed !== F || !F.active) return;
    if(monthlyMode()&&F.day>=weekGrant.days){let target=null;for(let day=0;day<weekGrant.days&&!target;day++){const slot=S.plan.days[day].slots.findIndex(x=>!x);if(slot>=0)target=[day,slot];}if(!target){F.active=false;S.ui.tab='plan';save();render();toast('Рацион на оставшийся срок доступа уже собран');return;}[F.day,F.slot]=target;F.card=null;}
    F.accessPending = false;
    if(monthlyMode()&&F.card&&!monthlyHas(F.card.dish.id))F.card=null;
    if (!F.card) await withLoading(nextCard);
    else {
      const key = F.day + '-' + F.slot; poolTake(F.card.dish.id, feedCtx(F.day, F.slot));
      if (!F.seen[key].includes(F.card.dish.id)) F.seen[key].push(F.card.dish.id);
      peekNext(F.card.dish); render();
    }
    save(); prepareFeedBackground(F);
  } catch (e) {
    if (S.feed !== F || !F.active) return;
    F.active = false; F.accessPending = false; S.ui.tab = 'collect'; save(); render();
    if(e.code==='equipment_missing'){openSettingsPage('diet');toast(e.message);return;}
    accessSheet(KEY_ERRORS.includes(e.code) ? e.code : 'net', () => startCollect(), e.code === 'net' ? 'Нет связи с сервером. Добавление блюд доступно после проверки ключа.' : e.message);
  }
}
function accessSheet(code, retry, msg) {
  const st = S.settings, bot = st.botUrl || 'https://t.me/Moy_racionnbot';
  const title = {no_key: 'Ключ доступа', key_not_found: 'Ключ не найден', expired: 'Подписка закончилась', device_mismatch: 'Ключ на другом устройстве', blocked: 'Ключ заблокирован', net: 'Нет связи'}[code] || 'Нет доступа';
  const showInput = ['no_key', 'key_not_found', 'blocked'].includes(code);
  sheet(`<div class="keyhead"><span class="medal big">${ic('key')}</span><div><p class="eyebrow">Перед сбором</p><h3>${title}</h3></div></div><p class="hint">${esc(msg || API_MSG[code] || '')}</p>
   ${code === 'device_mismatch' ? '<div class="box">Откройте Telegram-бота → отправьте команду /device (можно раз в сутки) → вернитесь и нажмите «Повторить».</div>' : ''}
   ${showInput ? `<input id="k-key" type="password" autocomplete="off" value="${esc(st.accessKey)}" placeholder="Ключ из Telegram-бота" aria-label="Ключ доступа">` : ''}
   <div class="actions two"><a class="btn ghost" href="${esc(bot)}" target="_blank" rel="noopener">Telegram-бот</a><button class="btn primary" id="k-go">${showInput ? 'Проверить' : 'Повторить'}</button></div>`, b => {
    $('#k-go', b).onclick = () => { const k = $('#k-key', b); if (k) st.accessKey = k.value.trim(); save(); closeSheet(); retry(); };
  });
}
function firstEmpty(fromDay = 0) {
  for (let k = 0; k < S.plan.len; k++) { const d = (fromDay + k) % S.plan.len; for (let i = 0; i < S.plan.meals; i++) if (!S.plan.days[d].slots[i]) return [d, i]; }
  return null;
}

async function startFeed(day, slot, manual, accessPending = false) {
  if(!heatAvailable(S.settings.equipment)){openSettingsPage('diet');toast('Укажите, где готовите: на плите или в духовке.');return;}
  if (autoRun || Object.values(S.settings.medical).some(Boolean)) return;
  if((Server.on()||monthlyMode())&&!accessPending){const opening=startFeed(day,slot,manual,true);return authorizeFeed(S.feed,opening);}
  S.feed = Object.assign({v4: true, seen: {}, used: {}, counter: 0, homeQueue: []}, S.feed && S.feed.v4 ? S.feed : {}, {active: true, navId:'feed_'+crypto.randomUUID(), completed:false, day, slot, manual, card: null, peek: null, loading: true, exhausted: false, aiWarned: false, accessPending, detailsId: null});
  const F = S.feed;
  render();
  await withLoading(nextCard);
  if (S.feed === F && F.active && !accessPending) prepareFeedBackground(F);
}
function prepareFeedBackground(F) {
  backgroundPool();
  if (!homeNames().length || !Server.on() || S.plan.homeFor === homeNames().join('|')) return;
  const plan = S.plan, home = homeNames(); plan.homeFor = home.join('|');
  (async () => {
    for (const si of pattern().map((m, i) => i).filter(i => 'ld'.includes(pattern()[i][0])).slice(0, 2)) {
      if (S.feed !== F || !F.active || S.plan !== plan) return;
      try {
        const ctx = {day: 0, slot: si, type: pattern()[si][0], tg: slotTarget(0, si), seen: F.homeQueue.map(x => x.id)};
        const dishes = await fetchDishes(ctx, {home, count: 1});
        if (S.feed === F && F.active && S.plan === plan) dishes.forEach(d => { if (allowedByDiet(d)) F.homeQueue.push(d); });
      } catch (e) { noteServerError(e); break; }
    }
  })();
}

/* ---------- Лента карточек (как в знакомствах) ---------- */
const FIC = {"take":"<path d=\"M20 6 9 17l-5-5\" />","skip":"<path d=\"M18 6 6 18\" /><path d=\"m6 6 12 12\" />","dis":"<path d=\"M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z\" /><path d=\"M17 14V2\" />","mark":"<path d=\"M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7\" /><path d=\"M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z\" />"};
const fic = n => typeof RacionAtelier!=='undefined'?RacionAtelier.art(({take:'take',skip:'skip',dis:'dis',mark:'bookmark'})[n]):`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${FIC[n]}</svg>`;
function cardHtml(d, m, slot, under, collapsed=false) { // under — следующая карточка, лежит под текущей (без кнопок и жестов)
  const ff = famFactor(d, slot), n = nut(d, ff);
  const ing = d.ing.map(x => `<li><span>${esc(x.name)}</span><i></i><b>${fmtAmt(x, x.g * ff)}</b></li>`).join('');
  if (under) {
    const markup=cardHtml(d,m,slot,false,true);
    const neutralSlots=`<div class="slots">${pattern().map((x,i)=>`<span class="slot${i===slot?' on':''}">${x[1]}</span>`).join('')}</div>`;
    return markup.replace('class="dcard','aria-hidden="true" inert data-preview-id="'+esc(d.id)+'" class="dcard under')
      .replace(/(<article[^>]*>)/,'$1'+neutralSlots).replace('</article>',feedActionsHtml(!!S.feed?.accessPending)+'</article>')
      .replace(/ id="[^"]*"/g,'').replace(/ aria-controls="[^"]*"/g,'').replace(/ tabindex="[^"]*"/g,'');
  }
  return `<article class="dcard details-open" id="card" data-dish-id="${esc(d.id)}" tabindex="0" aria-label="${esc(d.name)}">
   <span class="stamp st-take">Взять</span><span class="stamp st-skip">Пропуск</span><span class="stamp st-mark">Пометка</span><span class="stamp st-close">Свернуть</span>
   <div class="dc-content" tabindex="0" role="region" aria-label="Сведения о блюде"><div class="dc-hero">${dishVisual(d, 'feed-photo')}
    <div class="dc-head"><h3 class="cname">${esc(d.name)}</h3></div></div>
   <div class="dc-body">
    <div class="grid4 kb"><div><b>${r0(n.kcal)}</b><span>ккал</span></div><div><b>${r0(n.p)}</b><span>белки, грамм</span></div><div><b>${r0(n.f)}</b><span>жиры, грамм</span></div><div><b>${r0(n.c)}</b><span>углев., г</span></div></div>
    <div class="facts">${recipeTimeFact(d)}<div><em>Стоимость</em><b>≈ ${r0(dishPrice(d,slot))} ₽</b></div></div>
    <div class="ingbox" id="ingbox">${S.marks.notes[d.id] ? `<p class="note">${esc(S.marks.notes[d.id])}</p>` : ''}<p class="ingh">Ингредиенты · на ${S.people.length > 1 ? 'всю семью' : 'вас'}</p><ul class="ings">${ing}</ul>
     ${stepsOf(d).length ? `<p class="ingh">Как готовить</p>${RacionAtelier.cookingGuide(stepsOf(d))}` : ''}</div>
   </div></div></article>`;
}
function feedActionsHtml(pending=false) {
  return `<footer class="dc-footer"><div class="fbtns">
    <button class="fb fb-skip" id="f-skip" aria-label="Пропустить">${fic('skip')}<span>Пропуск</span></button>
    <button class="fb fb-dis" id="f-dis" aria-label="Не нравится">${fic('dis')}<span>Не нравится</span></button>
    <button class="fb fb-mark" id="f-mark" aria-label="Пометка">${fic('mark')}<span>Пометка</span></button>
    <button class="fb fb-take" id="f-take" aria-label="Взять">${fic('take')}<span>Взять</span></button>
   </div>
   ${pending ? '<p class="feed-access-status" role="status">Проверяем доступ</p>' : ''}<p class="gest"><span>← пропуск</span><span>взять →</span><span>Листайте описание</span></p></footer>`;
}
function viewFeed() {
  const F = S.feed, pat = pattern(), m = pat[F.slot];
  const dt = new Date(addDays(S.plan.start, F.day) + 'T12:00:00'), taken = S.plan.days[F.day].slots;
  const total = S.plan.len * S.plan.meals, done = allSlots().length;
  let card;
  if (F.loading || (F.accessPending && !F.card)) card = `<article class="dcard skel"><div class="dc-hero">${dishVisual(null, 'feed-photo')}<div class="dc-head"><div class="dc-tags"><span>${m[1]}</span></div><span class="sk w70"></span></div></div><div class="dc-body"><span class="sk w90"></span><span class="sk w40"></span><span class="sk w90"></span><span class="sk w70"></span><p class="hint">Подбираю блюдо под нормы дня…</p></div></article>`;
  else if (!F.card) card = `<article class="dcard searching"><div class="dc-body"><p class="eyebrow">${m[1]}</p><h3>Подбираем следующий вариант</h3><p class="hint">Сохраняем выбранное время готовки и ограничения питания.</p><button class="btn primary" id="f-retry">Проверить ещё</button><button class="btn ghost" id="f-conditions">Условия подбора</button></div></article>`;
  else card = cardHtml(F.card.dish, m, F.slot);
  if (!card.includes('id="card"')) card = card.replace(/(<article[^>]*>)/, '$1<div class="dc-content">').replace('</article>', '</div></article>');
  const pd = !F.loading && F.card && (F.peek||F.takePeek) ? getDish((F.peek||F.takePeek).id) : null, under = pd ? cardHtml(pd, pat[(F.peek||F.takePeek).slot], (F.peek||F.takePeek).slot, true) : '<div class="ghostcard g1"></div>';
  const slots = `<div class="slots">${pat.map((x, i) => `<button class="slot${i === F.slot ? ' on' : ''}${taken[i] ? ' done' : ''}" data-slot="${i}">${x[1]}</button>`).join('')}</div>`;
  const actions = feedActionsHtml(F.accessPending);
  return `<section class="feedwrap" id="feedwrap"><div class="feed">
   <header class="ftop"><button class="iconbtn" id="f-close" aria-label="Свернуть подбор">${ic('down')}</button><div class="fday"><button class="arrow" id="f-prev" aria-label="Предыдущий день">‹</button><span>${DOW[dt.getDay()]}, ${dt.getDate()} ${MON[dt.getMonth()]}</span><button class="arrow" id="f-next" aria-label="Следующий день">›</button></div><span class="fcount">${done}<small>/${total}</small></span></header>
   <div class="deck" id="deck"><div class="ghostcard g2"></div>${under}${card.replace(/(<article[^>]*>)/, '$1' + slots).replace('</article>', actions + '</article>')}</div>
  </div></section>`;
}
function closeFeed() {
  const F = S.feed, w = $('#feedwrap'); if (!F || !F.active) return;
  bindFeed.observer?.disconnect();
  if(navReady){appBack();return;}
  // Commit the closed state before animating, so a quick reload cannot reopen it.
  F.active = false; S.ui.tab = 'plan'; save();
  const fin = () => { if (S.feed === F && !F.active) render(); };
  if (w) { w.classList.add('closing'); setTimeout(fin, 110); } else fin();
}
const swipeThreshold = width => Math.max(48,Math.min(72,width*.16));
const rubber = (v, lim) => Math.sign(v) * lim * (1 - Math.exp(-Math.abs(v) / lim)); // тянется, но не дальше предела
function bindFeed() {
  const F = S.feed;
  $('#f-close').onclick = closeFeed;
  $('#f-prev').onclick = () => goDay(-1); $('#f-next').onclick = () => goDay(1);
  document.querySelectorAll('[data-slot]').forEach(b => b.onclick = () => goSlot(F.day, +b.dataset.slot));
  const live = !F.loading && F.card && !F.exhausted && !F.accessPending;
  ['#f-take', '#f-skip', '#f-dis', '#f-mark'].forEach(s => $(s).disabled = !live);
  $('#f-take').onclick = () => fling('right'); $('#f-skip').onclick = () => fling('left'); $('#f-dis').onclick = () => fling('dis'); $('#f-mark').onclick = markSheet;
  const retry=$('#f-retry');if(retry)retry.onclick=()=>withLoading(nextCard);
  const conditions=$('#f-conditions');if(conditions)conditions.onclick=()=>{S.feed.active=false;S.ui.tab='collect';save();render();};
  const pk = $('#f-pick'); if (pk) { pk.disabled = !!F.accessPending; pk.onclick = pickSeen; }
  const card = $('#card'); if (!card) return;
  bindFeed.observer?.disconnect();
  const fitText=()=>card.classList.toggle('large-text',parseFloat(getComputedStyle(document.documentElement).fontSize)>20); fitText();
  bindFeed.observer=new ResizeObserver(fitText); bindFeed.observer.observe($('.dc-content',card));

  if (!live) return;
  let g = null; // жест: старт, ось, смещение
  const set = (k, v) => card.style.setProperty('--' + k, v);
  const paint = () => { const {axis, rx, ry} = g; if(axis==='x')selectFeedPreview(rx>0?'take':'skip');
    set('take', axis === 'x' && rx > 0 ? Math.min(1, rx / swipeThreshold(g.w)) : 0); set('skip', axis === 'x' && rx < 0 ? Math.min(1, -rx / swipeThreshold(g.w)) : 0);
    set('mark', axis === 'y' && ry < 0 ? Math.min(1, -ry / 70) : 0); set('close', axis === 'y' && ry > 0 ? Math.min(1, ry / 80) : 0); };
  const reset = () => { card.classList.remove('drag'); card.style.transform = ''; ['take', 'skip', 'mark', 'close'].forEach(k => set(k, 0)); };
  card.addEventListener('pointerdown', e => { card.getAnimations().forEach(a=>a.cancel()); if (e.button > 0 || e.target.closest('button,a,input,select,textarea')) return; g = {x0: e.clientX, y0: e.clientY, axis: null, rx: 0, ry: 0, content: !!e.target.closest('.dc-content'), w: card.offsetWidth}; card.setPointerCapture(e.pointerId); });
  card.addEventListener('pointermove', e => { if (!g) return;
    g.rx = e.clientX - g.x0; g.ry = e.clientY - g.y0;
    if (!g.axis) { if (Math.hypot(g.rx, g.ry) < 8) return; g.axis = Math.abs(g.rx) > Math.abs(g.ry) ? 'x' : 'y'; if (g.axis === 'y' && g.content) { reset(); g = null; return; } card.classList.add('drag'); }
    if (g.axis === 'x') { const x = rubber(g.rx*1.18, g.w * 0.55); card.style.transform = `translateX(${x}px) rotate(${x * 0.035}deg)`; }
    else { const y = rubber(g.ry, 80); card.style.transform = `translateY(${y}px) scale(${1 - Math.abs(y) / 2400})`; }
    paint(); });
  const end = () => { if (!g) return; const {axis, rx, ry} = g; g = null;
    if (axis === 'x' && Math.abs(rx) >= swipeThreshold(card.offsetWidth)) return fling(rx < 0 ? 'left' : 'right');
    reset();
    if (axis === 'y' && ry > 80) return closeFeed();
    if (axis === 'y' && ry < -70) return markSheet(); };
  card.addEventListener('pointerup', end); card.addEventListener('pointercancel', () => { g = null; reset(); });
}
let flinging = false;
async function fling(dir) {
  const F = S.feed; if (flinging || !F.card || F.loading || F.accessPending) return; flinging = true;
  selectFeedPreview(dir==='right'?'take':'skip');
  const card = $('#card');
  if (card) { card.getAnimations().forEach(a=>a.cancel()); card.classList.remove('drag'); if (dir !== 'dis') card.style.setProperty('--' + ({left: 'skip', right: 'take'})[dir], 1);
    card.style.transform = {left: 'translateX(-120%) rotate(-12deg)', right: 'translateX(120%) rotate(12deg)', dis: 'scale(.82)'}[dir]; card.style.opacity = '0'; if (dir === 'dis') card.classList.add('disliked'); await sleep(170); }
  flinging = false;
  if (dir === 'right') return takeCard();
  if (dir === 'left') return refuseCard(false);
  return refuseCard(true);
}
document.addEventListener('keydown', e => {
  if (!S.feed || !S.feed.active || !$('#sheet').hidden) return;
  if (['ArrowDown','ArrowUp'].includes(e.key) && e.target.closest('.dc-content')) return;
  if (e.key === 'Escape' || e.key === 'ArrowDown') { e.preventDefault(); return closeFeed(); }
  if (!$('#card')) return;
  const k = {ArrowLeft: 'left', ArrowRight: 'right', Delete: 'dis'}[e.key];
  if (k) { e.preventDefault(); fling(k); } else if (e.key === 'ArrowUp') { e.preventDefault(); markSheet(); }
});
function goDay(delta) { const F = S.feed; const d = (F.day + delta + S.plan.len) % S.plan.len; const slot = S.plan.days[d].slots.findIndex(s => !s); goSlot(d, slot < 0 ? 0 : slot); }
async function goSlot(day, slot) { const F = S.feed; F.day = day; F.slot = slot; F.detailsId = null; F.card = null; F.exhausted=false; await withLoading(nextCard); }
function place(dish) {
  const F = S.feed, pat = pattern(); if (F.accessPending) return false;
  const r = safePlace(F.day, F.slot, dish, {manual: F.manual});
  if (!r.ok) { toast(r.message||`«${dish.name}» не подходит для этого дня`); return false; }
  if (S.collect.cook2 && 'ld'.includes(pat[F.slot][0]) && F.day + 1 < S.plan.len && !S.plan.days[F.day + 1].slots[F.slot] && !safePlace(F.day + 1, F.slot, dish, {leftover: true}).ok) toast('На завтра это блюдо не повторяю');
  libTake(dish, pat[F.slot][0]); feedback(dish, 'take');
  if (!S.seenEver.includes(dish.id)) S.seenEver.push(dish.id);
  toast(`${pat[F.slot][1]}: «${dish.name}»`);
}
async function takeCard() {
  const F = S.feed; if (!F.card || F.accessPending) return;
  if (place(F.card.dish) === false) { F.card = null; save(); await withLoading(nextCard); return; }
  const next = firstEmpty(F.day);
  if (!next) { F.active = false;F.completed=true; S.ui.tab = 'plan'; save(); render(); toast('Рацион собран. Список покупок готов.'); return; }
  F.manual = false; F.peek=F.takePeek; F.takePeek=null; save(); await goSlot(next[0], next[1]);
}
async function refuseCard(hard) {
  const F = S.feed, key = F.day + '-' + F.slot, d = F.card.dish, type = pattern()[F.slot][0];
  if (!S.seenEver.includes(d.id)) S.seenEver.push(d.id);
  if (hard) { ban(d); toast('Больше не предложу'); }
  else { feedback(d,'skip'); S.cool[d.id]=Date.now()+10*60*1000; }
  F.used[key] = (F.used[key] || 0) + 1;
  F.exhausted=false; F.card = null; save(); await withLoading(nextCard);
}
function pickSeen() {
  const F = S.feed, list = (F.seen[F.day + '-' + F.slot] || []).map(getDish).filter(d => d && d.types.includes(pattern()[F.slot][0]) && cookingFits(d, F.slot) && !isBanned(d) && allowedByDiet(d) && safeFit(d, F.day, F.slot).ok);
  if (!list.length) { toast('Ещё нет показанных блюд'); return; }
  sheet(`<h3>Показанные блюда</h3><div class="pick">${list.map((d, i) => { const n = nut(d, famFactor(d, F.slot)); return `<button class="pickrow" data-pick="${i}">${dishVisual(d, 'seen-photo')}<span class="seen-caption"><b>${esc(d.name)}</b><span>${kbju(n)}</span></span></button>`; }).join('')}</div>`, b => {
    b.querySelectorAll('[data-pick]').forEach(x => x.onclick = () => { F.card = {dish: list[+x.dataset.pick], src: 'seen'}; F.exhausted = false; closeSheet(); takeCard(); });
  });
}
function markSheet() {
  const F = S.feed; if (!F || !F.card || F.accessPending) return; const d = F.card.dish, liked = S.marks.like.includes(d.name);
  sheet(`<p class="eyebrow">Пометка</p><h3>${esc(d.name)}</h3>
  <div class="actions"><button class="btn ghost" id="mk-like">${liked ? 'Убрать «нравится»' : 'Нравится'}</button></div>
  <label class="sublabel">Своя пометка<textarea id="mk-note" rows="3" placeholder="Например: делать без лука, детям меньше острого">${esc(S.marks.notes[d.id] || '')}</textarea></label>
  <div class="actions"><button class="btn primary" id="mk-save">Сохранить пометку</button></div>
  <details><summary>Аллергия на ингредиент</summary><div class="pick">${d.ing.map(i => `<button class="pickrow" data-a="${esc(i.name)}"><b>${esc(i.name)}</b></button>`).join('')}</div></details>`, b => {
    $('#mk-like', b).onclick = () => { const a = S.marks.like; liked ? a.splice(a.indexOf(d.name), 1) : a.push(d.name); if (!liked) S.marks.recent[d.id] = Date.now(); rememberDish(d); save(); closeSheet(); render(); toast(liked ? 'Пометка снята' : 'Отмечено: нравится'); };
    $('#mk-save', b).onclick = () => { const t = $('#mk-note', b).value.trim(); if (t) S.marks.notes[d.id] = t; else delete S.marks.notes[d.id]; rememberDish(d); save(); closeSheet(); render(); toast('Пометка сохранена'); };
    b.querySelectorAll('[data-a]').forEach(y => y.onclick = () => { if (!S.settings.forbidden.includes(y.dataset.a)) S.settings.forbidden.push(y.dataset.a); save(); closeSheet(); toast('Исключено для всей семьи'); refuseCard(false); });
  });
}

/* ---------- Продукты ---------- */
function roundAmt(i, g) {
  if (i.unit === 'pcs') { const weight = RacionPantry.pieceWeight(i), n = RacionPantry.wholePieces(i,g) ?? Math.ceil(g / weight); return {q: n, t: n + ' шт', g: n * weight}; }
  const u = i.unit === 'ml' ? ['мл', 'л'] : ['г', 'кг'];
  let q;
  if (g < 300) q = Math.ceil(g / 50) * 50;
  else { const h = Math.ceil(g / 500) * 500; q = (h - g) / g <= 0.3 ? h : Math.ceil(g / 100) * 100; }
  return {q, g: q, t: q >= 1000 ? (q / 1000).toString().replace('.', ',') + ' ' + u[1] : q + ' ' + u[0]};
}
const MONG = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
const dayDate = d => addDays(S.plan.start, d);
const ruDays = n => n % 10 === 1 && n % 100 !== 11 ? 'день' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'дня' : 'дней';
function fmtDates(idx, short) { // 12–14 октября · 30 сентября — 2 октября · 12, 13 и 15 октября
  const ds = idx.map(d => new Date(dayDate(d) + 'T12:00:00')), M = short ? MON : MONG;
  const run = idx.every((d, k) => !k || d === idx[k - 1] + 1);
  const a = ds[0], z = ds[ds.length - 1];
  if (ds.length === 1) return `${a.getDate()} ${M[a.getMonth()]}`;
  if (run) return a.getMonth() === z.getMonth() ? `${a.getDate()}–${z.getDate()} ${M[z.getMonth()]}` : `${a.getDate()} ${M[a.getMonth()]} — ${z.getDate()} ${M[z.getMonth()]}`;
  const sameM = ds.every(x => x.getMonth() === a.getMonth()), part = x => sameM ? x.getDate() : `${x.getDate()} ${M[x.getMonth()]}`;
  return ds.slice(0, -1).map(part).join(', ') + ' и ' + part(z) + (sameM ? ' ' + M[a.getMonth()] : '');
}
function shopDays() { // собранные, но ещё не закупленные дни; при выборе половины — только она
  const pend = S.plan.days.map((d, i) => i).filter(i => !S.shop.bought[dayDate(i)] && S.plan.days[i].slots.some(s => s && !s.leftover && !s.unsafe && s.status!=='skipped'));
  const split = pend.length > 4, r = split ? S.shop.range : 'all';
  return {pend, split, sel: r === 'a' ? pend.slice(0, 3) : r === 'b' ? pend.slice(3) : pend};
}
function shopList(days,store=activeShopStore()) {
  const map = [];
  const add = (i,g) => { const old=map.find(o=>RacionPantry.find({items:[o.i]},i)); if(old) old.g+=g; else map.push({i,g}); };
  days.forEach(d => S.plan.days[d].slots.forEach((sl,i) => { if(!sl || sl.unsafe || sl.status==='skipped') return; const ff=famFactor(sl.dish,i); sl.dish.ing.forEach(x=>add(x,x.g*ff)); }));
  const addons=planAddons(); days.forEach(d=>(addons[d]||[]).forEach(x=>add(x.ing,x.g)));
  return map.filter(({g})=>g>1e-6).map(({i,g})=>{
    const offer=retailOffer(i.id,store),priced=storeIngredient(i,store,offer);
    const q=RacionPantry.quote(S.fridge,priced,g,true,roundAmt);
    return {...q,name:i.name,cat:i.cat,offer:offer||null,has:q.missing<=1e-6,amt:q.pack && q.buy>0 ? `${q.count} уп. × ${offer?stockAmount(offer.base,i):stockAmount(q.pack.size,i)}` : stockAmount(q.buy,i)};
  }).sort((a,b)=>a.name.localeCompare(b.name,'ru'));
}
function stockAmount(amount,i) {
  if(amount == null) return 'Укажите остаток';
  const volume=i.unit==='ml', pcs=RacionPantry.wholePieces(i,amount), n=pcs ?? (amount>=1000 ? amount/1000 : amount);
  return new Intl.NumberFormat('ru-RU',{maximumFractionDigits:3}).format(n)+' '+(pcs!==null?'шт.':volume?(amount>=1000?'л':'мл'):(amount>=1000?'кг':'г'));
}
function itemPurchaseId(days,row){return JSON.stringify([S.plan.start,days.map(dayDate),row.key,row.need.toFixed(5)]);}
function confirmSinglePurchase(days,key){
 const row=shopList(days).find(x=>x.key===key);if(!row||row.has||!S.shop.checked[key])return null;
 const id=itemPurchaseId(days,row);if(S.shop.itemPurchases[id])return null;
 for(const [k,v] of Object.entries(S.shop.itemPurchases))if(!v||Date.now()-v.at>31*864e5)delete S.shop.itemPurchases[k];
 const {receipt}=RacionPantry.receiveItem(S.fridge,row,'item:'+id);
 S.shop.itemPurchases[id]={at:receipt.at,receipt:receipt.id};delete S.shop.checked[key];syncFridgeHome();save();return id;
}
function cancelSinglePurchase(id){
 const x=S.shop.itemPurchases[id];if(!x||Date.now()-x.at>=5000)return;
 RacionPantry.undoItem(S.fridge,x.receipt);delete S.shop.itemPurchases[id];syncFridgeHome();save();
}
function purchaseSignature(rows,dates) { return S.plan.start+'|'+dates.join(',')+'|'+rows.map(r=>r.key+':'+r.need.toFixed(6)).join(';'); }
function confirmShopping(days) {
  const dates=days.map(dayDate); if(!dates.length || dates.every(d=>S.shop.bought[d])) return null;
  const rows=shopList(days); if(!rows.length)return null; const result=RacionPantry.purchase(S.fridge,rows,purchaseSignature(rows,dates),dates);
  dates.forEach(d=>S.shop.bought[d]=true); S.shop.lastBought=dates; S.shop.receiptId=result.receipt.id; S.shop.checked={}; S.shop.range='all'; syncFridgeHome(); return result;
}
function undoShopping() {
  if(S.shop.receiptId) RacionPantry.undo(S.fridge,S.shop.receiptId);
  (S.shop.lastBought||[]).forEach(d=>delete S.shop.bought[d]); S.shop.lastBought=null; S.shop.receiptId=null; syncFridgeHome();
}
function buyHead(sel) {
  const run = sel.every((d, k) => !k || d === sel[k - 1] + 1), n = sel.length;
  const title = n === 1 ? `Закупка на ${fmtDates(sel)}` : run ? `Закупка ${fmtDates(sel)}` : `Закупка на ${n} ${ruDays(n)}`;
  const part = sel.filter(d => !S.plan.days[d].slots.every(Boolean));
  const sub = [run || n === 1 ? (n === S.plan.len ? 'вся неделя' : `${n} ${ruDays(n)}`) : fmtDates(sel)];
  if (part.length) sub.push(part.length === 1 ? `${fmtDates(part, true)} собран не полностью` : `не полностью: ${fmtDates(part, true)}`);
  return `<section class="buycard"><h2 class="gt">${title}</h2><p class="buysub">${sub.join(' · ')}</p></section>`;
}
function stockCatalog() {
  const map=new Map(); [...Object.values(ING),...Object.values(S.dishStore).flatMap(d=>d.ing||[]),...S.fridge.items,...(S.productCatalog?.products||[])].forEach(i=>{if(i?.name)map.set(RacionPantry.key(i),i);});
  return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name,'ru'));
}
function openFridge(from='shop') { S.ui.fridgeReturn=from; S.ui.tab='fridge'; S.ui.set=null; save(); render(); }
function fridgeHtml() { return `<button class="fridge-entry" id="s-fridge"><span class="medal">${ic('fridge')}</span><span><b>Мой холодильник</b><small>Продуктов: ${S.fridge.items.length} · остатки и упаковки</small></span>${ic('chev')}</button>`; }
function bindFridge() { const b=$('#s-fridge'); if(b)b.onclick=()=>openFridge(); const prices=$('#s-prices');if(prices)prices.onclick=()=>{S.ui.tab='prices';save();render();};bindStore(); }
function quantityOptions(i,selected) {
  return (i.unit==='ml' ? [['ml','мл'],['l','л']] : i.unit==='pcs' ? [['pcs','шт.'],['g','г'],['kg','кг']] : [['g','г'],['kg','кг']]).map(([v,t])=>`<option value="${v}"${v===selected?' selected':''}>${t}</option>`).join('');
}
function packageSheet(i) {
  const pref=S.fridge.packs[RacionPantry.key(i)],pack=pref?.loose?null:pref||RacionPantry.defaultPack(i);
  const pcs=pack?RacionPantry.wholePieces(i,pack.size):1, unit=i.unit==='ml'?'ml':i.unit==='pcs'&&pcs!==null?'pcs':'g';
  const size=unit==='pcs'?pcs:pack?.size??1000;
  sheet(`<h2>Упаковка · ${esc(i.name)}</h2><form id="pack-form"><label>Как покупать<select id="pack-mode"><option value="loose"${!pack?' selected':''}>На вес / поштучно</option><option value="pack"${pack?' selected':''}>Целыми упаковками</option></select></label><div id="pack-fields"><div class="row2"><label>Количество в упаковке<input id="pack-size" type="number" min="0.001" max="1000000" step="any" value="${size}" required></label><label>Единица<select id="pack-unit">${quantityOptions(i,unit)}</select></label></div><label>Цена одной упаковки, ₽<input id="pack-price" type="number" min="0" step="0.01" value="${pack?.price ?? ''}" placeholder="Необязательно"></label><p class="hint">Если цену не указать, используем цену продукта за килограмм или литр из каталога.</p></div><p id="pack-error" role="alert"></p><button class="btn primary wide" type="submit">Сохранить</button></form>`,body=>{
    const update=()=>{const on=$('#pack-mode').value==='pack';$('#pack-fields').hidden=!on;$('#pack-size').disabled=!on;}; update();$('#pack-mode').onchange=update;
    $('#pack-form').onsubmit=e=>{e.preventDefault();try{const price=$('#pack-price').value;if($('#pack-mode').value==='pack'&&$('#pack-unit').value==='pcs'&&!Number.isInteger(+$('#pack-size').value))throw new Error('Укажите целое число штук или выберите граммы.');RacionPantry.setPack(S.fridge,i,$('#pack-mode').value==='pack'?{size:RacionPantry.toBase($('#pack-size').value,$('#pack-unit').value,i),price:price===''?null:+price}:null);save();closeSheet();render();}catch(error){$('#pack-error').textContent=error.message;}};
  });
}
function fridgeAllocation(items=S.fridge.items){
 const days=S.plan?S.plan.days.map((_,i)=>i).filter(i=>!S.shop.bought[dayDate(i)]):[],rows=days.length?shopList(days):[];
 return items.map((item,index)=>{const row=rows.find(r=>RacionPantry.find({items:[item]},r.i)),used=item.amount==null?0:Math.min(item.amount,row?.need||0);return {item,index,used,free:item.amount==null?null:Math.max(0,item.amount-used)};});
}
function fridgeStockGroups(items){
 const rows=fridgeAllocation(items);
 const card=(r,amount,reserved)=>{const i=r.item,index=r.index,pref=S.fridge.packs[RacionPantry.key(i)],pack=pref?.loose?null:pref||RacionPantry.defaultPack(i);return `<article class="stock-card${reserved?' stock-reserved':''}"><div><h3>${esc(i.name)}</h3><b>${stockAmount(amount,i)}</b><p>${reserved?'Используется в рационе':'Не используется в рационе'}</p>${pack?`<p>Упаковка ${stockAmount(pack.size,i)}</p>`:''}</div><div class="stock-actions"><button class="btn ghost sm" data-stock-edit="${index}">Изменить</button><button class="btn ghost sm" data-stock-pack="${index}">Упаковка</button><button class="iconbtn" data-stock-remove="${index}" aria-label="${esc('Удалить '+i.name)}">${fic('skip')}</button></div></article>`;};
 const reserved=rows.filter(r=>r.used>1e-6),free=rows.filter(r=>r.free==null||r.free>1e-6);
 if(!rows.length)return '<div class="empty"><h3>Пока нет остатков</h3><p>Добавьте продукты, которые есть дома.</p></div>';
 return (reserved.length?'<h2>Используется в рационе</h2>'+reserved.map(r=>card(r,r.used,true)).join(''):'')+(free.length?'<h2>Не используется</h2>'+free.map(r=>card(r,r.free,false)).join(''):'');
}
function viewFridge() {
  const items=[...S.fridge.items].sort((a,b)=>a.name.localeCompare(b.name,'ru'));
  $('#view').innerHTML=`${appbar('Мой холодильник','Остатки для следующих рационов',{back:true})}<button class="btn primary wide" id="fridge-add-product">${ic('plus')} Добавить продукт</button>
    <section class="panel gap" id="fridge-editor" hidden><h2 class="stock-form-title">Остаток продукта</h2><form id="fridge-form"><label>Продукт<input id="fridge-name" list="fridge-products" maxlength="100" autocomplete="off" required placeholder="Гречка, миндаль…"></label><datalist id="fridge-products">${stockCatalog().map(i=>`<option value="${esc(i.name)}"></option>`).join('')}</datalist><div class="row2"><label>Сколько осталось<input id="fridge-amount" type="number" min="0" max="1000000" step="any" required placeholder="600"></label><label>Единица<select id="fridge-unit"><option value="g">г</option><option value="kg">кг</option><option value="ml">мл</option><option value="l">л</option><option value="pcs">шт.</option></select></label></div><p id="fridge-error" role="alert"></p><button class="btn primary wide" type="submit">Сохранить остаток</button><button class="btn ghost wide" id="fridge-cancel" type="button" hidden>Отменить редактирование</button></form></section>
    <section class="stock-list" aria-label="Продукты в холодильнике">${fridgeStockGroups(items)}</section>`;
  let editing=null;
  $('#fridge-add-product').onclick=()=>{$('#fridge-editor').hidden=false;$('#fridge-name').focus();};
  $('#fridge-name').onchange=()=>{const i=stockCatalog().find(i=>RacionPantry.norm(i.name)===RacionPantry.norm($('#fridge-name').value));if(i)$('#fridge-unit').value=i.unit==='ml'?'ml':i.unit==='pcs'?'pcs':'g';};
  $('#fridge-form').onsubmit=e=>{e.preventDefault();try{const name=$('#fridge-name').value.trim(),unit=$('#fridge-unit').value;const i=editing||stockCatalog().find(i=>RacionPantry.norm(i.name)===RacionPantry.norm(name))||{name,unit:unit==='ml'||unit==='l'?'ml':unit==='pcs'?'pcs':'g',pcs_g:55};if((i.unit==='ml')!==['ml','l'].includes(unit) || (unit==='pcs'&&i.unit!=='pcs'))throw new Error('Выберите единицу измерения этого продукта');if(unit==='pcs'&&!Number.isInteger(+$('#fridge-amount').value))throw new Error('Укажите целое число штук или введите остаток в граммах.');RacionPantry.put(S.fridge,i,RacionPantry.toBase($('#fridge-amount').value,unit,i));syncFridgeHome();save();render();$('#fridge-name').focus({preventScroll:true});}catch(error){$('#fridge-error').textContent=error.message;}};
  $('#fridge-cancel').onclick=()=>render();
  document.querySelectorAll('[data-stock-edit]').forEach(b=>b.onclick=()=>{editing=items[+b.dataset.stockEdit];$('#fridge-editor').hidden=false;$('#fridge-name').value=editing.name;$('#fridge-name').readOnly=true;const pcs=RacionPantry.wholePieces(editing,editing.amount);$('#fridge-unit').value=editing.unit==='ml'?'ml':pcs!==null?'pcs':'g';$('#fridge-amount').value=editing.amount??'';if(pcs!==null)$('#fridge-amount').value=pcs;$('#fridge-cancel').hidden=false;$('#fridge-amount').focus();});
  document.querySelectorAll('[data-stock-pack]').forEach(b=>b.onclick=()=>packageSheet(items[+b.dataset.stockPack]));
  document.querySelectorAll('[data-stock-remove]').forEach(b=>b.onclick=()=>{RacionPantry.remove(S.fridge,items[+b.dataset.stockRemove]);syncFridgeHome();save();render();});

}
function selectedPriceStore() { const id=activeShopStore();return {id,name:SHOP_NETWORKS[id].name}; }
const SHOP_NETWORKS=Object.freeze({
 semishagoff:{name:'Семишагофф',host:'semishagoff.org'},magnit:{name:'Магнит',host:'magnit.ru'},
 pyaterochka:{name:'Пятёрочка',host:'5ka.ru'},perekrestok:{name:'Перекрёсток',host:'perekrestok.ru'}
});
let marketJob=null,marketError=null,marketIndexed=null,marketIndex=new Map(),marketVisit=false;
function marketLink(store,value){
 if(!Object.hasOwn(SHOP_NETWORKS,store)||typeof value!=='string')return '';
 try{const u=new URL(value),host=SHOP_NETWORKS[store].host;return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.pathname.length>1&&(u.hostname===host||u.hostname.endsWith('.'+host))?u.href:'';}catch{return '';}
}
function retailOffer(product,store=activeShopStore()){
 const s=S.priceSources.market;if(!product||!s?.version)return null;
 if(marketIndexed!==s){marketIndexed=s;marketIndex=new Map((s.offers||[]).map(o=>[[o.store,o.channel,o.product].join(':'),o]));}
 const o=marketIndex.get([store,S.priceSources.channel,product].join(':'));
 return o?.availability==='available'&&Number.isSafeInteger(o.price)&&o.price>0&&Number.isFinite(o.base)&&o.base>0&&marketLink(o.store,o.url)?o:null;
}
async function loadMarketCatalog(force=false){
 if(!Server.on()||!hasAccessCredential()||marketJob)return marketJob;
 const owner=S,identity=apiIdentity(),region=S.priceSources.region||'spb',before=S.priceSources.market,epoch=S.access?.market_epoch;
 if(!force&&((marketError?.identity===identity&&Date.now()<marketError.retryAt)||before?.region===region&&(!epoch||before.epoch===epoch)))return;
 marketJob=(async()=>{
  try{
   const j=await Server.call('/v1/market/catalog',{region,version:before?.region===region?before.version:null},{quiet:true,timeout:25000});
   if(S!==owner||apiIdentity()!==identity||S.priceSources.region!==region)return;
   if(j.region!==region||(!j.unchanged&&!Array.isArray(j.offers)))throw Error('catalog');
   S.priceSources.market=(j.unchanged&&before?.version===j.version||!j.version&&before?.version&&before.region===region)?{...before,epoch:j.market_epoch,stale:!!j.stale}
     :{region,regionName:j.regionName,month:j.month||'',validUntil:j.validUntil||null,version:j.version||null,stale:!!j.stale,offers:j.offers,epoch:j.market_epoch};
   marketError=null;save();
  }catch{if(S===owner&&apiIdentity()===identity)marketError={identity,retryAt:Date.now()+60000};}
  finally{if(S===owner&&apiIdentity()===identity&&['shop','shopping-list','prices'].includes(S.ui.tab)&&$('#shop-store'))render();}
 })().finally(()=>{marketJob=null;});return marketJob;
}
function marketCaption(){
 const m=S.priceSources.market;
 if(!m?.version)return 'Свежий каталог ещё не опубликован. Показываем базовые оценки.';
 if(m.stale||!(Date.parse(m.validUntil)>Date.now())||marketError)return 'Последние сохранённые цены за '+m.month+'. Где цены нет, показываем базовую оценку.';
 return (m.regionName||'Санкт-Петербург')+' · цены за '+m.month+'. Где цены нет, показываем базовую оценку.';
}
// Temporary fallback for missing prices; a recorded store price always wins.
const SHOP_ESTIMATE_FACTORS=Object.freeze({semishagoff:.94,magnit:1,pyaterochka:1.02,perekrestok:1.10});
const SHOP_LOGOS=Object.freeze({semishagoff:'data:image/png;base64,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',magnit:'data:image/png;base64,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',pyaterochka:'data:image/png;base64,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',perekrestok:'data:image/png;base64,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'});
const activeShopStore=()=>Object.hasOwn(SHOP_NETWORKS,S.priceSources.selected)?S.priceSources.selected:'magnit';
function storeIngredient(i,store=activeShopStore(),offer=retailOffer(i.id,store)) {
  if(offer)return {...i,price:offer.price*10/offer.base,storePriceKnown:true,marketPack:{size:offer.base,price:offer.price/100,source:'retail'}};
  const prices=S.priceSources.prices[store]||{},raw=prices[RacionPantry.key(i)]??prices[i.id],value=typeof raw==='number'?raw:raw?.pricePerKg;
  if(Number.isFinite(value)&&value>=0)return {...i,price:value,storePriceKnown:true};
  const base=Number(i.price);return i.price!=null&&i.price!==''&&Number.isFinite(base)&&base>=0?{...i,price:base*SHOP_ESTIMATE_FACTORS[store],storePriceKnown:true}:i;
}
const shopMoney=n=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:0}).format(n)+' ₽';
function shopTotals(rows){
 const uncovered=rows.filter(x=>!x.has);
 return {total:uncovered.reduce((n,x)=>n+(x.price||0),0),unknown:uncovered.filter(x=>!x.priceKnown).length,count:uncovered.length};
}
function shopSummary({total,unknown,count},hasDays){
 if(!hasDays)return 'Составьте рацион для расчёта';
 if(!count)return 'Покупать ничего не нужно';
 if(unknown===count)return 'Не хватает цен для расчёта';
 return '≈ '+shopMoney(total)+(unknown?' · без цены: '+unknown+' поз.':'');
}
function storeHtml() {
 const id=activeShopStore();
 return `<button type="button" id="shop-store" class="store-placeholder current-store" aria-haspopup="dialog"><img src="${SHOP_LOGOS[id]}" alt="" width="34" height="34"><span><small>Магазин</small><strong>${esc(SHOP_NETWORKS[id].name)}</strong></span>${ic('chev')}</button>`;
}
function shopTools() {
 return `<div class="shop-tools">${storeHtml()}<button class="btn ghost price-review-btn" id="s-prices"><span>Цены блюд</span></button></div>`;
}
function bindStore(){const b=$('#shop-store');if(!b)return;if(!marketVisit&&hasAccessCredential()){marketVisit=true;loadMarketCatalog(true);}
 b.onclick=()=>{
 const days=S.plan?shopDays().sel:[], selected=activeShopStore();
 const options=Object.entries(SHOP_NETWORKS).map(([id,s])=>{
  const price=shopSummary(shopTotals(days.length?shopList(days,id):[]),days.length>0);
  return `<button class="store-compare-row" data-store-select="${id}" aria-pressed="${id===selected}"><img src="${SHOP_LOGOS[id]}" alt="" width="52" height="52"><span><strong>${esc(s.name)}</strong><small>${esc(price)}</small></span><i class="store-indicator" aria-hidden="true">${id===selected?'✓':''}</i></button>`;
 }).join('');
 sheet(`<h2>Выбор магазина</h2><p class="hint">${days.length?'Корзина на '+esc(fmtDates(days,true))+' · '+(S.priceSources.channel==='delivery'?'доставка':'в магазине'):'Сравните суммы для своей корзины после сборки рациона.'}</p><div class="store-compare-list">${options}</div><p class="hint">Суммы ориентировочные, с учётом остатков и фасовок.</p>`,
 root=>root.querySelectorAll('[data-store-select]').forEach(x=>x.onclick=()=>{S.priceSources.selected=x.dataset.storeSelect;save();closeSheet();render();}),{full:true,navKey:'store-picker'});
 };
}
function dishPrice(d,slot) {
  const factor=famFactor(d,slot),delta=d.ing.reduce((sum,i)=>{const source=storeIngredient(i);return sum+(source.storePriceKnown?(source.price-(+i.price||0))*i.g*factor/1000:0);},0);
  return Math.max(0,famCost(d,slot)+delta);
}
function priceMeals() {
  if(!S.plan)return [];
  return S.plan.days.flatMap((day,d)=>day.slots.map((sl,slot)=>sl&&!sl.unsafe&&sl.status!=='skipped'?{day:d,slot,sl,price:dishPrice(sl.dish,slot)}:null).filter(Boolean)).sort((a,b)=>b.price-a.price||a.day-b.day||a.slot-b.slot);
}
function cheaperCandidate(day,slot,onlyCheaper=true) {
  if(Object.values(S.settings.medical).some(Boolean))return null;
  const old=S.plan?.days[day]?.slots[slot];if(!old||old.leftover||S.shop.bought[addDays(S.plan.start,day)])return null;
  const ctx={day,slot,type:pattern()[slot][0],tg:slotTarget(day,slot),seen:new Set([old.dish.id])};
  const next=S.plan.days[day+1]?.slots[slot],paired=next?.leftover&&next.dish.id===old.dish.id;
  if(paired && S.shop.bought[addDays(S.plan.start,day+1)])return null;
  return [...new Map([...Object.values(DBMAP),...Object.values(S.dishStore)].map(d=>[d.id,d])).values()].filter(d=>fitsSlot(d,ctx,'repeat')&&!usedInPlan(d.id)&&(!onlyCheaper||dishPrice(d,slot)<dishPrice(old.dish,slot)-.01)&&(!paired||safeFit(d,day+1,slot).ok)).sort((a,b)=>dishPrice(a,slot)-dishPrice(b,slot))[0]||null;
}
async function replaceCheaper(day,slot,onlyCheaper=true) {
  if(Object.values(S.settings.medical).some(Boolean))return false;
  const plan=S.plan,old=plan?.days[day]?.slots[slot];if(!old||old.status||old.leftover||S.shop.bought[addDays(plan.start,day)])return false;
  if(Server.on()||monthlyMode())try{await authorizeWeek();await poolFill();}catch(e){accessSheet(e.code,()=>replaceCheaper(day,slot,onlyCheaper),e.message);return false;}
  let d=cheaperCandidate(day,slot,onlyCheaper);
  if(!d&&Server.on())try{await fetchDishes({day,slot,type:pattern()[slot][0],tg:slotTarget(day,slot),seen:new Set([old.dish.id])},{count:8});}catch(error){noteServerError(error);}
  if(S.plan!==plan||plan.days[day].slots[slot]!==old)return false;
  d=d||cheaperCandidate(day,slot,onlyCheaper);if(!d)return false;
  const next=plan.days[day+1]?.slots[slot],paired=next?.leftover&&next.dish.id===old.dish.id;
  const first=safePlace(day,slot,d,{automatic:true});if(!first.ok)return false;
  if(paired&&!safePlace(day+1,slot,d,{leftover:true}).ok){plan.days[day].slots[slot]=old;plan.days[day+1].slots[slot]=next;return false;}
  libTake(d,pattern()[slot][0]);feedback(d,'take');save();return {before:old.dish.name,after:d.name,price:dishPrice(d,slot),saving:Math.max(0,dishPrice(old.dish,slot)-dishPrice(d,slot))};
}
function toggleDishLike(d){const index=S.marks.like.indexOf(d.name);if(index>=0)S.marks.like.splice(index,1);else{S.marks.like.push(d.name);S.marks.recent[d.id]=Date.now();}rememberDish(d);return index<0;}
function canRemovePrice(day,slot){const sl=S.plan?.days[day]?.slots[slot];if(!sl||sl.status||sl.leftover||S.shop.bought[dayDate(day)])return false;const next=S.plan.days[day+1]?.slots[slot];return !(next?.leftover&&next.dish.id===sl.dish.id&&(next.status||S.shop.bought[dayDate(day+1)]));}
function removePriceMeal(day,slot){if(!canRemovePrice(day,slot))return;const plan=S.plan,old=plan.days[day].slots[slot];sheet(`<h2>Убрать блюдо?</h2><p>${esc(old.dish.name)}</p><p class="hint">Блюдо исчезнет из меню и расчёта покупок. Его можно будет подобрать снова.</p><div class="actions two"><button class="btn ghost" id="price-remove-cancel">Оставить</button><button class="btn primary" id="price-remove-confirm">Убрать</button></div>`,root=>{root.querySelector('#price-remove-cancel').onclick=closeSheet;root.querySelector('#price-remove-confirm').onclick=()=>{if(S.plan!==plan||plan.days[day].slots[slot]!==old||!canRemovePrice(day,slot)){closeSheet();return;}const next=plan.days[day+1]?.slots[slot];plan.days[day].slots[slot]=null;if(next?.leftover&&next.dish.id===old.dish.id)plan.days[day+1].slots[slot]=null;S.shop.checked={};feedback(old.dish,'skip');save();closeSheet();render();};});}
function viewPrices() {
  const meals=priceMeals(),store=selectedPriceStore();
  $('#view').innerHTML=`${appbar('Цены рациона',store.name+' · ориентировочно',{back:true})}<p class="hint price-intro">Цены на семью · ориентировочно</p><div class="price-meals">${meals.length?meals.map(({day,slot,sl,price})=>`<article class="price-meal"><button class="price-open" data-price-open="${day}:${slot}" aria-label="Открыть ${esc(sl.dish.name)}">${dishVisual(sl.dish,'price-photo')}<span class="price-info"><small>${esc(fmtDates([day],true))} · ${pattern()[slot][1]}</small><h2>${esc(sl.dish.name)}</h2><b>≈ ${r0(price)} ₽</b></span></button><div class="price-actions"><button class="price-side" data-price-remove="${day}:${slot}" aria-label="Убрать ${esc(sl.dish.name)} из рациона"${canRemovePrice(day,slot)?'':' disabled'}>${ic('remove')}</button><button class="btn ghost price-replace" data-price-replace="${day}:${slot}"${sl.status||sl.leftover||S.shop.bought[addDays(S.plan.start,day)]||Object.values(S.settings.medical).some(Boolean)?' disabled':''}>${sl.leftover?'Повтор блюда':S.shop.bought[addDays(S.plan.start,day)]?'Уже закуплено':'Заменить блюдо'}</button><button class="price-side price-heart" data-price-like="${day}:${slot}" aria-label="Нравится ${esc(sl.dish.name)}" aria-pressed="${S.marks.like.includes(sl.dish.name)}">${ic('heart')}</button></div></article>`).join(''):'<div class="empty"><h2>Рацион ещё не собран</h2></div>'}</div><p id="price-message" role="status" aria-live="polite"></p>`;
  document.querySelectorAll('[data-price-open]').forEach(b=>b.onclick=()=>mealPage(...b.dataset.priceOpen.split(':').map(Number)));
  document.querySelectorAll('[data-price-remove]').forEach(button=>button.onclick=()=>removePriceMeal(...button.dataset.priceRemove.split(':').map(Number)));
  document.querySelectorAll('[data-price-like]').forEach(button=>button.onclick=()=>{const [day,slot]=button.dataset.priceLike.split(':').map(Number),d=S.plan?.days[day]?.slots[slot]?.dish;if(d){toggleDishLike(d);save();viewPrices();}});
  document.querySelectorAll('[data-price-replace]').forEach(button=>button.onclick=async()=>{const [day,slot]=button.dataset.priceReplace.split(':').map(Number);button.disabled=true;button.textContent='Подбираем…';const result=await replaceCheaper(day,slot,false);if(S.ui.tab!=='prices')return;viewPrices();$('#price-message').textContent=result?`${result.after}. Примерная стоимость ${r0(result.price)} ₽.`:'Другого подходящего варианта пока нет. Блюдо сохранено.';});
}
function budgetPage(){
 const store=selectedPriceStore(),days=S.plan?shopDays().pend:[],totals=shopTotals(days.length?shopList(days):[]),len=S.plan?.len||S.settings.planLen||7;
 const period=S.plan?fmtDates(S.plan.days.map((_,i)=>i),true):len+' дн.';
 const describe=n=>!n?'Лимит не задан':!days.length?'Нет незакупленных дней':totals.unknown?'Не у всех позиций есть цена':totals.total>n?'Корзина выше лимита на '+shopMoney(totals.total-n):totals.total===n?'Корзина ровно на сумму лимита':'Корзина ниже лимита на '+shopMoney(n-totals.total);
 const cap=Math.max(0,+S.collect.budget||0);
 sheet(`<div class="budget-heading"><p class="eyebrow">Продукты</p><h2>Бюджет покупок</h2><p class="hint">${esc(period)} · на всю семью</p></div><div class="budget-panel"><label class="field col" for="budget-value"><span>Лимит на весь период</span><input id="budget-value" type="text" inputmode="numeric" autocomplete="off" value="${Math.round(cap)}" aria-describedby="budget-limit-hint"></label><p class="hint" id="budget-limit-hint">Укажите сумму в рублях. 0 — без лимита.</p><div class="budget-line"><span>Осталось купить <small>${esc(store.name)} · все незакупленные дни</small></span><b>${esc(shopSummary(totals,days.length>0))}</b></div><p class="budget-check" id="budget-delta" role="status">${esc(describe(cap))}</p><p class="hint">В корзине учтены фасовки и продукты в холодильнике. Уже купленное не входит в эту сумму: это сравнение, а не остаток денег.</p></div><button class="btn primary wide" id="budget-save">Сохранить лимит</button>`,root=>{const input=root.querySelector('#budget-value');input.oninput=()=>{input.value=input.value.replace(/[^0-9]/g,'').slice(0,9);root.querySelector('#budget-delta').textContent=describe(+input.value||0);};root.querySelector('#budget-save').onclick=()=>{S.collect.budget=+input.value||0;S.settings.weeklyBudget=S.collect.budget*7/len;S.settings.packDailyBudget=Math.round(S.settings.weeklyBudget/famK()/7);save();closeSheet();render();};},{full:true,navKey:'budget'});
}
function viewShop(){
 const days=S.plan?shopDays().sel:[],list=S.plan?shopList(days):[],total=list.reduce((sum,x)=>sum+(x.has?0:x.price||0),0),budget=S.collect.budget;
 $('#view').innerHTML=`${appbar('Продукты','Всё для вашей недели')}${fridgeHtml()}${shopTools(total,budget)}<button class="product-budget" id="shop-budget" aria-haspopup="dialog"><p class="eyebrow">${ic('budget')}Бюджет рациона</p><div><strong>${budget>0?shopMoney(budget):'Лимит не задан'}</strong><span>${days.length?'Корзина: '+esc(shopSummary(shopTotals(list),true)):'На весь период рациона'}</span></div></button><button class="shopping-entry" id="open-shopping-list">${ic('shop')}<span><strong>Список покупок</strong><small>${list.length?list.length+' поз. · по вашему меню':'Добавьте блюда в рацион'}</small></span>${ic('chev')}</button>`;
 bindStore();bindFridge();$('#s-prices').onclick=()=>{S.ui.tab='prices';save();render();};$('#shop-budget').onclick=budgetPage;$('#open-shopping-list').onclick=()=>{S.ui.tab='shopping-list';save();render();};
}
function viewShoppingList() {
  const v = $('#view');
  const goCollect = () => { S.ui.tab = 'collect'; save(); render(); };
  const undoable=S.shop.lastBought && S.shop.lastBought.some(k=>S.shop.bought[k]) && (!S.shop.receiptId || RacionPantry.canUndo(S.fridge,S.shop.receiptId));
  const undo=undoable?'<p class="buyundo">Закупка подтверждена. <button class="linkbtn" id="s-undo">Отменить закупку</button></p>':'';
  const bindUndo=()=>{const u=$('#s-undo');if(u)u.onclick=()=>{try{undoShopping();save();render();}catch(error){toast(error.message);}};};
  if (!S.plan || !S.plan.days.some(d => d.slots.some(Boolean))) { v.innerHTML = `${appbar('Список покупок','Закупка',{back:true})}<section class="buycard"><h2 class="gt">Закупка пока не собрана</h2><p class="buysub">Соберите рацион — здесь появится список продуктов на собранные дни</p><button class="btn primary" id="s-go">Собрать рацион</button></section>`; $('#s-go').onclick = goCollect; bindFridge(); return; }
  const {pend, split, sel} = shopDays();
  if (!pend.length) { const bd = S.plan.days.map((d, i) => i).filter(i => S.shop.bought[dayDate(i)]);
    v.innerHTML = `${appbar('Список покупок','Закупка',{back:true})}<section class="buycard"><h2 class="gt">${bd.length?'Всё собранное закуплено':'Нет продуктов к покупке'}</h2><p class="buysub">${bd.length ? `Закуплено: ${fmtDates(bd)}. ` : ''}Соберите следующие дни — список появится здесь</p><button class="btn primary" id="s-go">Собрать рацион</button></section>${undo}`;
    $('#s-go').onclick = goCollect; bindUndo(); bindFridge(); return; }
  const list=shopList(sel), total=list.reduce((sum,row)=>sum+row.price,0), unknownPrices=list.filter(row=>!row.priceKnown).length, budget=+S.collect.budget||0;
  const budgetPart = budget * sel.length / S.plan.len;
  const over = budgetPart && total > budgetPart;
  const ranges = split ? [['all', 'Всё сразу'], ['a', fmtDates(pend.slice(0, 3), true)], ['b', fmtDates(pend.slice(3), true)]] : [];
  const row=x=>{
   const id=itemPurchaseId(sel,x),done=S.shop.itemPurchases[id],checked=!!S.shop.checked[x.key];
   if(done){if(Date.now()-done.at>=5000)return '';
    return `<li class="shop-item-confirmed"><b>${esc(x.name)} · в холодильнике</b><button class="linkbtn" data-item-undo="${esc(id)}">Отменить</button><span aria-hidden="true" class="shop-item-timer" style="animation-delay:-${Date.now()-done.at}ms"></span></li>`;
   }
   const link=x.offer&&S.priceSources.channel==='delivery'?marketLink(x.offer.store,x.offer.url):'';
   return `<li class="${checked?'done':''}${x.has?' has':''}"><button data-check="${esc(x.key)}" aria-pressed="${checked}" aria-label="${esc(x.name+': '+(checked?'убрать отметку':'отметить покупку'))}"><span class="nm">${esc(x.name)}</span><span class="am">${x.has?'Есть дома':esc(x.amt)}</span><span class="pr">${x.buy===0?'':x.priceKnown?(x.offer?new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB'}).format(x.price):'≈ '+r0(x.price)+' ₽'):'—'}</span></button>
   ${checked&&!x.has?`<button type="button" class="iconbtn" data-item-buy="${esc(x.key)}" aria-label="${esc('Подтвердить покупку: '+x.name)}">${ic('check')}</button>`:''}
   ${link?`<a class="linkbtn" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Открыть товар</a>`:''}</li>`;
  };
  let body;
  if (S.shop.group) { const cats = {}; list.forEach(x => (cats[x.cat] = cats[x.cat] || []).push(x)); body = Object.keys(cats).sort().map(k => `<h4 class="cat">${k}</h4><ul class="shop">${cats[k].map(row).join('')}</ul>`).join(''); }
  else body = `<ul class="shop">${list.map(row).join('')}</ul>`;
  v.innerHTML = `${appbar('Список покупок','Закупка',{back:true})}<p class="hint">${esc(fmtDates(sel,true))} · ${list.length} позиций</p>
  ${shopTools(total,budgetPart)}<div class="seg" aria-label="Способ покупки">${[['store','В магазине'],['delivery','Доставка']].map(([id,label])=>`<button type="button" data-shop-channel="${id}" aria-pressed="${S.priceSources.channel===id}">${label}</button>`).join('')}</div><p class="hint">${esc(marketCaption())}</p>
  ${unknownPrices?`<p class="hint">Цена не указана у ${unknownPrices} продуктов. Её можно добавить в настройках покупки.</p>`:''}
  ${split ? `<div class="seg">${ranges.map(([k, t]) => `<button class="${(S.shop.range || 'all') === k ? 'on' : ''}" data-range="${k}">${t}</button>`).join('')}</div>` : ''}
  <div class="actions two"><button class="btn ghost" id="s-group">${S.shop.group ? 'Без групп' : 'Сгруппировать'}</button><button class="btn ghost" id="s-share">Поделиться</button></div>
  ${body}
  <details class="shopping-options"><summary>Настройки покупки</summary><button class="btn ghost wide" id="shop-package-settings">Фасовка и цены продуктов</button></details>
  <button class="btn primary wide big" id="s-copy">Скопировать список</button>
  <p class="hint purchase-note">После «Закуплено» нужная часть будет отложена на рацион, а лишнее из упаковок попадёт в холодильник.</p>
  <button class="btn ghost wide" id="s-bought">Закуплено · ${fmtDates(sel, true)}</button>
  ${undo}
  <p class="hint">Первая отметка выбирает позицию, вторая отправляет покупку в холодильник. Отменить можно в течение пяти секунд.</p>`;
  bindFridge();

  v.querySelectorAll('[data-range]').forEach(b => b.onclick = () => { S.shop.range = b.dataset.range; save(); render(); });
  v.querySelectorAll('[data-shop-channel]').forEach(b=>b.onclick=()=>{S.priceSources.channel=b.dataset.shopChannel;save();render();});
  v.querySelectorAll('[data-check]').forEach(b=>b.onclick=()=>{const k=b.dataset.check;S.shop.checked[k]=!S.shop.checked[k];save();render();});
  v.querySelectorAll('[data-item-buy]').forEach(b=>b.onclick=()=>{try{if(confirmSinglePurchase(sel,b.dataset.itemBuy)){render();setTimeout(()=>{if(S.ui.tab==='shopping-list')render();},5000);}}catch(error){toast(error.message);}});
  v.querySelectorAll('[data-item-undo]').forEach(b=>b.onclick=()=>{try{cancelSinglePurchase(b.dataset.itemUndo);render();}catch(error){toast(error.message);}});
  const packaging=$('#shop-package-settings');if(packaging)packaging.onclick=()=>sheet('<h2>Фасовка продуктов</h2><div class="rows">'+list.map((x,index)=>`<button class="row" data-pack-product="${index}"><span>${esc(x.name)}</span>${ic('chev')}</button>`).join('')+'</div>',body=>body.querySelectorAll('[data-pack-product]').forEach(b=>b.onclick=()=>packageSheet(list[+b.dataset.packProduct].i)));
  $('#s-group').onclick = () => { S.shop.group = !S.shop.group; save(); render(); };
  const text = () => 'Список покупок — Мой рацион\n' + list.filter(x => !x.has).map(x => `${S.shop.checked[x.key] ? '✓' : '•'} ${x.name} — ${x.amt}`).join('\n') + `\nИтого ≈ ${r0(total / 10) * 10} ₽`;
  const copy = async () => { try { await navigator.clipboard.writeText(text()); toast('Список скопирован'); } catch (e) { sheet(`<h3>Скопируйте текст</h3><textarea class="copybox" id="cb" readonly>${esc(text())}</textarea>`, b => { const t = $('#cb', b); t.focus(); t.select(); }); } };
  $('#s-copy').onclick = copy;
  $('#s-share').onclick = async () => { if (navigator.share) { try { await navigator.share({title: 'Список покупок', text: text()}); return; } catch (e) { if (e.name === 'AbortError') return; } } copy(); };
  if($('#s-prices'))$('#s-prices').onclick=()=>{S.ui.tab='prices';save();render();};
  $('#s-bought').onclick=()=>{try{confirmShopping(sel);save();render();$('#scroller').scrollTop=0;toast('Покупка учтена. Остатки упаковок — в холодильнике.');}catch(error){toast(error.message);}};
  bindUndo();
}
function cheapen() {
  if(monthlyMode())return toast('Используйте замену конкретного блюда в ценах рациона.');
  const slots = [];
  const sel = shopDays().sel;
  sel.forEach(di => S.plan.days[di].slots.forEach((sl, i) => { if (sl && !sl.fromDesired && !sl.leftover) slots.push({di, i, price: dishPrice(sl.dish,i)}); }));
  slots.sort((a, b) => b.price - a.price);
  let n = 0;
  slots.slice(0, 5).forEach(s => { const type = pattern()[s.i][0], cur = S.plan.days[s.di].slots[s.i];
    const alt = (Server.on() ? Object.values(S.dishStore).filter(x => x.src === 'server') : Object.values(DBMAP)).filter(d => d.types.includes(type) && allowedByDiet(d) && !isBanned(d) && d.id !== cur.dish.id && !usedInPlan(d.id))
      .map(d => ({d, p: dishPrice(d,s.i)})).filter(x => cookingFits(x.d, s.i) && x.p < s.price * 0.8 && safeFit(x.d, s.di, s.i).ok&&familyBudgetFits(x.d,s.di,s.i)).sort((a, b) => a.p - b.p)[0];
    if (alt) { const nx = S.plan.days[s.di + 1], lo = nx && nx.slots[s.i];
      if (lo && lo.leftover && lo.dish.id === cur.dish.id) { nx.slots[s.i] = null; safePlace(s.di + 1, s.i, alt.d, {leftover: true}); }
      S.plan.days[s.di].slots[s.i] = {dish: withSalt(alt.d), status: null, fromDesired: false}; n++; } });
  save(); render(); toast(n ? `Заменено блюд: ${n}` : 'Дешевле подходящих блюд не нашлось');
}

/* ---------- Настройки ---------- */
const SET_PAGES = [['life','Образ жизни','Работа, тренировки, цель'],['tastes','Мои вкусы','Предпочтения и избранное'],['diet','Рацион и питание','Приёмы и ограничения'],['health','Здоровье','Важные сведения'],['key','Подписка','Ключ доступа и срок'],['look','Оформление','Внешний вид'],['privacy','Условия и данные','Документы и данные устройства']];
const SET_IC = {look:'look', family:'family', life:'leaf', diet:'dish', tastes:'heart', health:'shield', key:'key', history:'history', data:'data', system:'code',privacy:'shield'};
function viewSettings() {
  const st = S.settings, M = S.marks, v = $('#view');let pg=S.ui.set;if(['family','history','system','data'].includes(pg)){pg=pg==='data'?'privacy':null;S.ui.set=pg;}
  if (!pg) {
    const me = S.people[0], t = personTargets(me);
    v.innerHTML = `${appbar('Настройки', 'Профиль и приложение', {back: true})}
    <div class="settings-people">${S.people.map((p,i)=>{const t=personTargets(p);return `<button class="profile" data-person="${esc(p.id)}"><span class="mono">${esc(p.name.slice(0,1).toUpperCase())}</span><span><b>${esc(p.name)}</b><small>${i===0?'Владелец':'Участник'} · ${r0(t.E)} ккал в день</small></span>${ic('chev')}</button>`}).join('')}</div>${S.people.length<10?'<button class="btn ghost wide" id="st-add-root">Добавить человека</button>':''}
    <nav class="rows">${SET_PAGES.map(([k, t, s]) => `<button class="row" data-set="${k}"><span class="medal">${ic(SET_IC[k])}</span><span><b>${t}</b><small>${s}</small></span>${ic('chev', 'sm')}</button>`).join('')}</nav>
    <p class="hint center">Мой рацион · версия 0.43.0</p>`;
    v.querySelectorAll('[data-set]').forEach(b => b.onclick = () => { openSettingsPage(b.dataset.set); });
    v.querySelectorAll('[data-person]').forEach(b=>b.onclick=()=>editPerson(S.people.find(p=>p.id===b.dataset.person)));const add=$('#st-add-root');if(add)add.onclick=()=>editPerson(null);
    return;
  }
  if(pg==='person'){viewPersonSettings();return;}
  if(pg==='life-person'){viewLifePerson();return;}
  const title = SET_PAGES.find(x => x[0] === pg)?.[1] || 'Настройки';
  const meds = [['kidney','Болезни почек'],['diabetes','Диабет на инсулине или сульфонилмочевине'],['ed','Расстройство пищевого поведения'],['preg','Беременность или кормление'],['warfarin','Приём варфарина'],['gi','Целиакия, подагра, тяжёлые болезни печени или ЖКТ']];
  let body = '';
  if (pg === 'look') body = `<h4>Тема</h4><div class="themes">${[['garden','Изумруд','Сукно, фарфор и мягкое сияние']].map(([k, t, s]) => `<button class="theme-card t-${k}${S.theme === k ? ' on' : ''}" data-theme-set="${k}"><i></i><b>${t}</b><small>${s}</small></button>`).join('')}</div>
    ${S.theme === 'garden' ? '<p class="hint">Глубокая зелень, молочные поверхности и тёплые световые кромки. Многослойные материалы, объёмные кнопки и мягкие движения.</p>' : `<h4>Акцент</h4><div class="accents">${[['gold','Классическое золото'],['champagne','Шампань'],['rose','Розовое золото']].map(([k, t]) => `<button class="accent a-${k}${(S.accent || 'gold') === k ? ' on' : ''}" data-accent="${k}"><i></i><span>${t}</span></button>`).join('')}</div>`}`;
  if (pg === 'family') body = `<ul class="people">${S.people.map(p => { const t = personTargets(p); return `<li><button data-person="${p.id}"><span class="mono">${esc(p.name.slice(0, 1).toUpperCase())}</span><span><b>${esc(p.name)}</b><small>${p.sex === 'm' ? 'М' : 'Ж'}, ${p.age} лет, ${p.weight} кг · ${r0(t.E)} ккал, белок ${r0(t.P)} г</small></span>${ic('chev', 'sm')}</button></li>`; }).join('')}</ul>
    ${S.people.length < 10 ? '<button class="btn ghost wide" id="st-add">Добавить человека</button>' : '<p class="hint">Максимум 10 человек.</p>'}
    <p class="hint">Блюда общие для всей семьи, порции считаются по нормам каждого.</p>`;
  if (pg === 'diet') body = `<div class="panel"><label class="field"><span><em>Бюджет на неделю для семьи, ₽</em><input id="st-week-budget" type="number" inputmode="numeric" min="0" step="100" value="${Math.round(weeklyBudget())}"></span></label><p class="hint">Ориентир по базовым ценам. Упаковки и холодильник уточняют стоимость закупки.</p>
<label class="field"><span><em>Вкусовой приоритет</em><select id="st-food-preference">${[['balanced','Разнообразно'],['meat','Больше мясных блюд'],['fish','Больше рыбы'],['plant','Больше растительных блюд']].map(([k,t])=>`<option value="${k}"${(st.foodPreference||'balanced')===k?' selected':''}>${t}</option>`).join('')}</select></span></label><p class="hint">Предпочтение увеличивает долю блюд, но не запрещает остальные продукты.</p>
    <label class="field"><span><em>Приёмов пищи в день</em><select id="st-meals">${[3,4,5].map(n => `<option value="${n}"${st.meals === n && !st.mealsAuto ? ' selected' : ''}>${n}</option>`).join('')}<option value="auto"${st.mealsAuto ? ' selected' : ''}>Автоматически по норме белка</option></select></span></label>
    <div class="field col"><em>Длина рациона</em><div class="seg">${[[7,'7 дней'],[3,'3 дня']].map(([k, t]) => `<button class="${st.planLen === k ? 'on' : ''}" data-len="${k}">${t}</button>`).join('')}</div></div>
    <label class="field"><span><em>Тип питания</em><select id="st-diet">${[['all','Обычное'],['nopork','Без свинины'],['pesc','Без мяса, с рыбой'],['veg','Вегетарианское'],['vegan','Веганское'],['nofish','Без рыбы'],['nodairy','Без молочного'],['noeggs','Без яиц']].map(([k, t]) => `<option value="${k}"${st.diet === k ? ' selected' : ''}>${t}</option>`).join('')}</select></span></label>
    <div class="field col"><em>Запрещённые продукты для всей семьи</em><div class="chipin"><input id="st-forb" placeholder="Например, грибы"><button class="btn ghost sm" id="st-forb-add">Добавить</button></div>${st.forbidden.length ? `<div class="chips">${st.forbidden.map((w, i) => `<button class="chip x" data-rmforb="${i}">${esc(w)}</button>`).join('')}</div>` : ''}</div></div>
    <h4>Время готовки по приёмам</h4><div class="panel collect-cooking">${onDemandMode()?onDemandControls():cookingControls()}</div>
    <h4>Техника для готовки</h4><p class="hint">Отметьте, чего у вас нет. Оставьте хотя бы один прибор: плиту или духовку.</p><div class="panel">${!heatAvailable(st.equipment)?'<p class="hint">Сначала укажите, на чём готовите.</p><div class="actions two"><button class="btn ghost" data-equipment-primary="stove">Есть плита</button><button class="btn ghost" data-equipment-primary="oven">Есть духовка</button></div>':PRIMARY_HEAT.map(([k,t])=>`<label class="field check"><input type="checkbox" data-equipment-unavailable="${k}"${!(st.equipment||['stove']).includes(k)?' checked':''}><span>${t}</span></label>`).join('')}<details><summary>Дополнительная техника</summary>${[['microwave','Микроволновка'],['steamer','Пароварка'],['blender','Блендер'],['toaster','Тостер']].map(([k,t])=>`<label class="field check"><input type="checkbox" data-equipment="${k}"${(st.equipment||[]).includes(k)?' checked':''}><span>${t}</span></label>`).join('')}</details></div>
    <h4>Аллергии в семье</h4><p class="hint">Отмеченное убирается из блюд у всех членов семьи.</p><div class="panel">${ALLERGENS.map(([k, t]) => `<label class="field check"><input type="checkbox" data-alg="${k}"${(st.allergens || []).includes(k) ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
  if (pg === 'life') body = `<div class="life-people">${S.people.map(p=>`<button class="person-tile" data-life-person="${esc(p.id)}"><span class="mono">${esc(p.name.slice(0,1).toUpperCase())}</span><span><b>${esc(p.name)}</b><small>Работа, тренировки и цель</small></span>${ic('chev')}</button>`).join('')}</div>`;
  if (pg === 'tastes') body = tastesHtml();
  if (pg === 'health') body = `<div class="alert">${ic('shield')}<div><b>Важно</b><p>Приложение опирается на официальные нормы питания и подробный научный отчёт, но не заменяет врача и не гарантирует результат. При состояниях из списка ниже им лучше не пользоваться — посоветуйтесь с врачом или диетологом.</p></div></div>
    <h4>Состояния</h4><div class="panel">${meds.map(([k, t]) => `<label class="field check"><input type="checkbox" data-med="${k}"${st.medical[k] ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>
    <p class="hint">Если отметить хотя бы одно, автоматический сбор рациона отключится.</p>`;
  if (pg === 'key') body = keyPageHtml();
  if (pg === 'history') body = S.lastWeek ? historyHtml() : '<div class="empty"><h3>Истории пока нет</h3><p>Прошедшие дни рациона появятся здесь — за последние 7 дней.</p></div>';
  if (pg === 'system') {
    const L = S.apiLog;
    body = `<div class="alert">${ic('code')}<div><b>Только для разработчика</b><p>Подбор блюд и цены — на сервере. Здесь видно последний запрос к серверу и его ответ. Ключ скрыт.</p></div></div>
    <h4>Состояние</h4><div class="panel"><div class="field col"><em>Сервер</em><code class="mono-t">${st.serverUrl ? esc(st.serverUrl) : 'не задан — сбор из кругов и встроенных демо-блюд'}</code></div>
    <div class="field col"><em>Устройство</em><code class="mono-t">${esc(deviceId())}</code></div>
    <div class="field col"><em>Отзывы в очереди</em><code class="mono-t">${S.fbq.length}</code></div>
    <div class="field col"><em>Запас блюд</em><code class="mono-t">${S.pool ? Object.entries(S.pool.q).map(([t, q]) => `${t}: ${q.length}/${poolTarget(t)}${S.pool.done[t] ? ' (база кончилась)' : ''}`).join(' · ') || 'пусто' : 'пусто'}</code></div>
    <div class="field col"><em>Кэш блюд</em><code class="mono-t">встроенных ${Object.keys(DBMAP).length} · с сервера ${Object.values(S.dishStore).filter(d => d.src === 'server').length} · цены обновлены ${S.pricesAt ? new Date(S.pricesAt).toLocaleDateString('ru-RU') : 'ещё нет'}</code></div>
    <div class="field col"><em>Бюджет</em><code class="mono-t">K = ${r1(famK())} · на базового человека ${r0(baseBudget())} ₽ · остаток ${r0(budgetLeft())} ₽</code></div></div>
    ${L ? `<h4>Запрос · ${esc(L.path)} · ${new Date(L.at).toLocaleTimeString('ru-RU')} · ${L.status || 'нет связи'} · ${L.ms} мс</h4><pre class="code">${esc(JSON.stringify(L.req, null, 2))}</pre><h4>Ответ</h4><pre class="code">${esc(JSON.stringify(L.res, null, 2))}</pre>
    <button class="btn ghost wide" id="sys-copy">Скопировать запрос и ответ</button>` : '<div class="empty"><h3>Запросов ещё не было</h3><p>Они появятся после проверки ключа или подбора нового блюда.</p></div>'}`;
  }
  if (pg === 'privacy') body = `<section class="panel privacy-documents"><h3>Документы сервиса</h3><p class="hint">Документы появятся здесь после публикации владельцем сервиса.</p></section>` +  `<p class="hint">Рацион, холодильник, семья и вкусы хранятся на этом устройстве. Удаление ниже не удаляет серверные данные подписки.</p><button class="btn ghost wide danger" id="st-wipe">Удалить все данные</button>`;
  v.innerHTML = `${appbar(title, 'Настройки', {back: true})}${body}`;
  v.querySelectorAll('[data-life-person]').forEach(b=>b.onclick=()=>openSettingsPage('life-person',{personId:b.dataset.lifePerson,lifeReturn:'life'}));
  v.querySelectorAll('[data-theme-set]').forEach(b => b.onclick = () => { S.theme = b.dataset.themeSet; save(); render(); });
  v.querySelectorAll('[data-accent]').forEach(b => b.onclick = () => { S.accent = b.dataset.accent; save(); render(); });
  v.querySelectorAll('[data-person]').forEach(b => b.onclick = () => editPerson(S.people.find(p => p.id === b.dataset.person)));
  const on = (sel, ev, fn) => { const el = $(sel); if (el) el[ev] = fn; };
  on('#st-add', 'onclick', () => editPerson(null));
  on('#st-meals', 'onchange', e => { if (e.target.value === 'auto') st.mealsAuto = true; else { st.mealsAuto = false; st.meals = +e.target.value; } planShapeChanged(); });
  v.querySelectorAll('[data-len]').forEach(b => b.onclick = () => { st.planLen = +b.dataset.len; planShapeChanged(); });
  v.querySelectorAll('[data-alg]').forEach(b => b.onchange = () => { const k = b.dataset.alg, a = st.allergens = st.allergens || []; b.checked ? a.includes(k) || a.push(k) : a.splice(a.indexOf(k), 1); save(); });
  on('#st-acc-check','onclick',async e=>{
    const button=e.currentTarget;if(button.disabled)return;button.disabled=true;button.textContent='Проверяем…';
    const input=$('#st-acc');input.disabled=true;st.accessKey=input.value.trim();const identity=apiIdentity();save();
    try{if(!Server.on()){toast('Ключ сохранён. Проверка — когда будет подключён сервер.');return;}await checkKey();toast('Ключ действует');}
    catch(error){if(apiIdentity()===identity&&error.code!=='stale_response')toast(error.message);}
    finally{if(apiIdentity()===identity){save();render();}}
  });
  on('#st-sub-save','onclick',async e=>{const b=e.currentTarget,n=$('#st-sub-name')?.value.trim();if(!n){toast('Укажите имя');return;}b.disabled=true;try{const j=await Server.call('/v1/key/profile',{name:n,request_id:crypto.randomUUID()});S.access=Object.assign({},S.access||{},{display_name:j.display_name});save();toast('Имя сохранено');}catch(e){toast(e.message);}finally{b.disabled=false;}});
  on('#st-srv', 'onchange', e => { st.serverUrl = e.target.value.trim(); S.access = null; save(); render(); });
  on('#st-bot', 'onchange', e => { st.botUrl = e.target.value.trim(); save(); });
  if (pg === 'tastes') bindTastes(v);
  on('#st-diet', 'onchange', e => { st.diet = e.target.value; save(); });
  v.querySelectorAll('[data-ondemand]').forEach(b=>b.onchange=()=>{
   const st=S.settings, k=b.dataset.ondemand, value=b.value, q=st.onDemand||(st.onDemand={});
   if(k.startsWith('time-')){const t=q.time||(q.time={});t[k.slice(5)]=value?+value:null;}
   else q[k]=k==='density'?value:(value===''?null:+value);
   save();if(k==='price'){const hint=$('#family-budget-hint');if(hint)hint.textContent=familyBudgetHint();}
  });
  v.querySelectorAll('[data-sec]').forEach(b=>b.onclick=()=>{S.collect.sectionsBySlot[pattern().length+':'+b.dataset.slot]=Array.from({length:+b.dataset.sec+1},(_,i)=>i);save();render();});
  v.querySelectorAll('[data-equipment-primary]').forEach(b=>b.onclick=()=>{
    st.equipment=[b.dataset.equipmentPrimary,...(st.equipment||[]).filter(k=>['microwave','steamer','blender','toaster'].includes(k))];save();render();
  });
  v.querySelectorAll('[data-equipment-unavailable], [data-equipment]').forEach(b=>b.onchange=()=>{
    const available=Array.from(v.querySelectorAll('[data-equipment-unavailable]:not(:checked)'),x=>x.dataset.equipmentUnavailable);
    if(onDemandMode()&&!available.includes('stove')) {b.checked=!b.checked;toast('Для нового подбора нужна плита; духовка по желанию.');return;}
    if(!available.length){
      b.checked=!b.checked;
      toast('Оставьте хотя бы один прибор: плиту или духовку.');
      return;
    }
    st.equipment=[...available,...Array.from(v.querySelectorAll('[data-equipment]:checked'),x=>x.dataset.equipment)];save();
  });
  on('#st-week-budget','onchange',e=>{st.weeklyBudget=Math.max(0,+e.target.value||0);S.collect.budget=st.weeklyBudget*(S.plan?.len||st.planLen||7)/7;st.packDailyBudget=Math.round(st.weeklyBudget/famK()/7);save();const hint=$('#family-budget-hint');if(hint)hint.textContent=familyBudgetHint();});
  on('#st-food-preference','onchange',e=>{st.foodPreference=e.target.value;save();});
  const fa = () => { const x = $('#st-forb').value.trim(); if (x) { st.forbidden.push(x); save(); render(); } };
  on('#st-forb-add', 'onclick', fa); on('#st-forb', 'onkeydown', e => { if (e.key === 'Enter') fa(); });
  v.querySelectorAll('[data-rmforb]').forEach(b => b.onclick = () => { st.forbidden.splice(+b.dataset.rmforb, 1); save(); render(); });
  v.querySelectorAll('[data-med]').forEach(b => b.onchange = () => { st.medical[b.dataset.med] = b.checked; save(); });
  on('#sys-copy', 'onclick', async () => { const t = Array.from(v.querySelectorAll('pre.code')).map(x => x.textContent).join('\n\n'); try { await navigator.clipboard.writeText(t); toast('Скопировано'); } catch (e) { toast('Не удалось скопировать'); } });
  on('#st-wipe', 'onclick', () => sheet(`<h3>Удалить все данные?</h3><p>Профили, рацион, пометки и ключ будут удалены с этого устройства.</p><div class="actions two"><button class="btn ghost" id="w-no">Отмена</button><button class="btn primary" id="w-yes">Удалить</button></div>`, b => { $('#w-no', b).onclick = closeSheet; $('#w-yes', b).onclick = () => { S = defaults(); save(); closeSheet(); render(); }; }));
}
function keyPageHtml() {
  const st = S.settings, A = S.access, fmtD = s => { if (!s) return ''; const d = new Date(s + 'T12:00:00'); return `${d.getDate()} ${MONG[d.getMonth()]}`; };
  let card;
  if (!Server.on()) card = `<div class="keycard"><p class="eyebrow">Сервер не подключён</p><h3>Работает без подписки</h3><p class="hint">Рацион, круги и продукты доступны. Новые блюда появятся, когда будет подключён сервер.</p></div>`;
  else if (!A) card = `<div class="keycard"><p class="eyebrow">Ключ ещё не проверен</p><h3>${st.accessKey ? 'Нажмите «Проверить»' : 'Введите ключ'}</h3><p class="hint">Ключ доступа выдаёт администратор. Срок начинается сразу после его создания.</p></div>`;
  else if (A.error) card = `<div class="keycard bad"><p class="eyebrow">Доступ не активен</p><h3>${{no_key: 'Нет ключа', key_not_found: 'Ключ не найден', expired: 'Подписка закончилась', device_mismatch: 'Ключ на другом устройстве', blocked: 'Ключ заблокирован'}[A.error] || 'Ошибка'}</h3><p class="hint">${esc(API_MSG[A.error] || '')}</p></div>`;
  else card = `<div class="keycard ok"><p class="eyebrow">${A.plan === 'trial' ? 'Пробный доступ' : 'Подписка'}</p><h3 class="gt">до ${A.expires_at ? esc(new Date(A.expires_at).toLocaleString('ru-RU')) : fmtD(A.until)}</h3><p class="hint">Осталось ${A.days_left} ${ruDays(+A.days_left || 0)}</p></div>`;
  if(MINI_APP)return `${card}<p class="hint">Вход через Telegram. Ключ доступа хранится на сервере.</p><a class="btn ghost wide" href="https://t.me/Moy_racionnbot" rel="noopener">Управлять подпиской</a>`;
  return `${card}
    <div class="panel"><label class="field"><span><em>Ключ доступа</em><input id="st-acc" type="password" autocomplete="off" value="${esc(st.accessKey)}" placeholder="MR-XXXXXXXX"></span></label><button class="btn primary wide" id="st-acc-check">Проверить ключ</button></div>
    <p class="hint">${A?.portable?'Этот ключ можно вводить в разных браузерах и в установленном приложении. Срок везде общий. Не передавайте ключ другим людям.':'Для старого ключа с привязкой к браузеру смену устройства выполняет администратор. Ключ из пользовательского бота работает в разных браузерах.'}</p>
    ${st.botUrl ? `<a class="btn ghost wide" href="${esc(st.botUrl)}" target="_blank" rel="noopener">Открыть Telegram-бота</a>` : ''}
    <div class="panel"><label class="field"><span><em>Имя для подписки</em><input id="st-sub-name" maxlength="80" value="${esc(A?.display_name||S.people[0]?.name||'')}" placeholder="Имя или псевдоним"></span></label><p class="hint">Имя будет видно администратору. Возраст и email не отправляются.</p><button class="btn ghost wide" id="st-sub-save">Сохранить имя</button></div><h4>Для разработчика</h4><div class="panel"><label class="field"><span><em>Адрес сервера</em><input id="st-srv" autocomplete="off" value="${esc(st.serverUrl)}" placeholder="https://….workers.dev"></span></label>
    <label class="field"><span><em>Ссылка на Telegram-бота</em><input id="st-bot" autocomplete="off" value="${esc(st.botUrl)}" placeholder="https://t.me/…"></span></label></div>`;
}
/* ---------- Мои вкусы: тест, круги, пометки, обмен ---------- */
function tastesHtml() {
  const T = S.taste, w = T.w, pat = pattern(), types = [...new Set(pat.map(m => m[0]))], names = {b: 'Завтраки', l: 'Обеды', d: 'Ужины', s: 'Перекусы'};
  const wl = v => v > 0.1 ? 'like' : v < -0.1 ? 'dis' : '';
  const banned = S.banned.ids.map(getDish).filter(Boolean);
  const notes = Object.entries(S.marks.notes).map(([id, t]) => [getDish(id), t]).filter(x => x[0]);
  return `<div class="alert">${ic('heart')}<div><b>${T.done ? 'Тест пройден' : 'Тест вкусов'}</b><p>${T.done ? 'Вкусы учитываются при подборе. Пройти заново можно в любой момент.' : '1 минута: около 24 блюд — нравится, не нравится или никогда. По ответам приложение поймёт, что вам предлагать.'}</p></div></div>
  ${T.profile ? (sm => `<div class="panel"><div class="field col"><em>Любите</em>${sm.love.length ? `<div class="chips">${sm.love.map(t => `<span class="chip on">${esc(t)}</span>`).join('')}</div>` : '<span class="hint">пока не видно</span>'}</div><div class="field col"><em>Реже предлагать</em>${sm.avoid.length ? `<div class="chips">${sm.avoid.map(t => `<span class="chip">${esc(t)}</span>`).join('')}</div>` : '<span class="hint">ничего</span>'}</div></div>`)(ttSummary(T.profile)) : ''}
  ${(L => Array.isArray(L) ? `<div class="lvlbar">${LEVELS.map((n, k) => { const sum = L.reduce((a, b) => a + b, 0) || 1; return `<div><b>${r0(L[k] / sum * 100)}%</b><span>${n}</span></div>`; }).join('')}</div>` : '')(T.pendingLvl || T.lvl)}
  <div class="actions two"><button class="btn primary" data-test="self">Пройти самостоятельно</button><button class="btn ghost" data-test="family">Пройти с семьёй</button></div>
  <h4>Круги блюд · ${secLabel()}</h4>
  <div class="panel"><ul class="ing">${types.map(t => `<li><span>${names[t]}</span><b>${libMerged(t, 'main').length} из ${capacity(t)} · вторичный ${libMerged(t, 'sec').length}</b></li>`).join('')}</ul></div>
  <p class="hint">Круги формируются 2 недели, полный цикл — 4 недели. Для каждого раздела сложности — свои круги.</p>
  ${notes.length || S.marks.like.length ? `<h4>Пометки</h4><div class="panel">${S.marks.like.length ? `<div class="field col"><em>Нравится</em><div class="chips">${S.marks.like.map((n, i) => `<button class="chip x" data-unlike="${i}">${esc(n)}</button>`).join('')}</div></div>` : ''}${notes.map(([d, t]) => `<div class="field col"><em>${esc(d.name)}</em><span>${esc(t)}</span></div>`).join('')}</div>` : ''}
  <h4>Обмен вкусами</h4>
  <div class="actions two"><button class="btn ghost" id="tx-exp">Поделиться вкусами</button><button class="btn ghost" id="tx-imp">Добавить чужие вкусы</button></div>
  ${S.imports.map((im, i) => `<div class="box"><span><b>${esc(im.label)}</b> · ${im.ids.length} блюд</span><div class="seg">${[0, 25, 50, 75].map(v => `<button class="${im.share === v ? 'on' : ''}" data-share="${i}:${v}">${v ? v + '%' : 'Выкл'}</button>`).join('')}</div><button class="btn ghost sm" data-rmimp="${i}">Удалить</button></div>`).join('')}
  <p class="hint">Код содержит только рецепты за последние 3 дня — без веса, здоровья и имён. Его может прочитать только это приложение.</p>
  ${banned.length ? `<h4>Удалены навсегда · ${banned.length}</h4><div class="chips">${banned.map(d => `<button class="chip x" data-unban="${esc(d.id)}" title="Вернуть">${esc(d.name)}</button>`).join('')}</div><p class="hint">Нажмите на блюдо, чтобы вернуть его.</p>` : ''}
  <button class="btn ghost wide danger" id="tx-reset">Очистить круги блюд</button>`;
}
function bindTastes(v) {
  v.querySelectorAll('[data-test]').forEach(b => b.onclick = () => tasteTest(b.dataset.test));
  v.querySelectorAll('[data-unlike]').forEach(b => b.onclick = () => { S.marks.like.splice(+b.dataset.unlike, 1); save(); render(); });
  v.querySelectorAll('[data-unban]').forEach(b => b.onclick = () => { unban(b.dataset.unban); save(); render(); toast('Блюдо вернётся в подбор'); });
  v.querySelectorAll('[data-share]').forEach(b => b.onclick = () => { const [i, s] = b.dataset.share.split(':').map(Number); S.imports[i].share = s; save(); render(); });
  v.querySelectorAll('[data-rmimp]').forEach(b => b.onclick = () => { S.imports.splice(+b.dataset.rmimp, 1); save(); render(); });
  $('#tx-exp').onclick = exportTastes; $('#tx-imp').onclick = importTastes;
  $('#tx-reset').onclick = () => sheet(`<h3>Очистить круги?</h3><p>Основные и вторичные круги всех кухонь будут пустыми и начнут формироваться заново. Удалённые навсегда блюда останутся удалёнными.</p><div class="actions two"><button class="btn ghost" id="cr-no">Отмена</button><button class="btn primary" id="cr-yes">Очистить</button></div>`, b => { $('#cr-no', b).onclick = closeSheet; $('#cr-yes', b).onclick = () => { S.lib = {}; save(); closeSheet(); render(); }; });
}
function ttStyle() { // стили теста вкусов — один раз из JS
  if (document.getElementById('tt-style')) return;
  const s = document.createElement('style'); s.id = 'tt-style';
  s.textContent = `.tt-stack{display:grid;max-width:480px;margin:14px auto 18px}
.tt-card{grid-area:1/1;position:relative;display:flex;flex-direction:column;overflow:hidden;border-radius:var(--r);background:var(--surface);border:1px solid var(--line);touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab;will-change:transform}
.tt-card.tt-back{transform:scale(.95) translateY(10px);pointer-events:none;cursor:default}
.tt-img{position:relative;aspect-ratio:4/3;flex:none;background:var(--surface2);overflow:hidden}
.tt-img img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}
.tt-ph{width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:var(--surface2);color:var(--muted);font-family:var(--display);font-size:92px;line-height:1}
.tt-name{margin:14px 16px 4px;font-weight:700;font-size:18px;line-height:1.25;color:var(--fg)}
.tt-meta{margin:0 16px;font-size:13px;color:var(--muted)}
.tt-stamp{position:absolute;top:16px;padding:4px 12px;border:2px solid;border-radius:10px;font-weight:800;font-size:18px;letter-spacing:.04em;text-transform:uppercase;opacity:0;pointer-events:none;background:var(--surface)}
.tt-like{left:16px;color:var(--good);transform:rotate(-12deg)}
.tt-nope{right:16px;color:var(--muted);transform:rotate(12deg)}
.tt-btns{display:flex;justify-content:center;gap:28px}
.tt-btn{width:64px;height:64px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:26px;line-height:1;cursor:pointer;padding:0}
.tt-btn.tt-x{background:var(--surface);border:1px solid var(--line);color:var(--muted)}
.tt-btn.tt-h{background:var(--gold);border:0;color:#fff}
.tt-ing{margin-top:4px;line-height:1.35;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.tt-never{left:50%;top:auto;bottom:16px;color:#d4574f;transform:translateX(-50%)}
.tt-res{display:grid;gap:12px}.tt-res h4{margin:4px 0 0}
.tt-chk{display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)}.tt-chk input{width:20px;height:20px}
.tt-skip{display:block;margin:16px auto 0;background:none;border:0;color:var(--muted);font-size:14px;cursor:pointer;text-decoration:underline}`;
  document.head.appendChild(s);
}
/* Тест вкусов v2 (docs/TASTE_TEST.md): один набор блюд для всех (TT_SET в data.js), работает без ключа.
   Отбор колоды — по исключениям человека (тип питания, аллергии, «не люблю»), затем 24 карточки: сперва классика, потом с наибольшим охватом
   белков, гарниров, кухонь, уровней и времени готовки. Ответ: нравится +1, не нравится −1, никогда −3 (и предложение исключить продукт). */
const TT_N = 30, TT_LVL = [99, 3, 4], TT_MEAL = {b: 7, l: 7, d: 8, s: 6}, TT_LVN = ['Классика', 'Необычное', 'Экзотика'];
const ttPool = () => (typeof TT_SET === 'undefined' ? [] : TT_SET).map(d => Object.assign({}, d, {cuisine: TT_LVN[d.lvl], img: 'img/tt/' + d.id + '.webp', ing: d.ing.map(i => Object.assign({}, i))}))
  .filter(d => allowedByDiet(d) && !isBanned(d));
function ttDeck(pool) { // вся подходящая классика (core) + жадный добор остального: квоты уровней и приёмов, новые белки, гарниры, кухни, разделы, острота
  const out = pool.filter(d => d.core).slice(0, TT_N), seen = new Set(), lv = [0, 0, 0], ml = {b: 0, l: 0, d: 0, s: 0}, left = pool.filter(d => !d.core);
  const feats = d => [...d.main.map(x => 'p:' + x), ...d.side.map(x => 'g:' + x), 'c:' + d.ct, 's:' + d.section, ...(d.spicy >= 2 ? ['spicy'] : [])];
  out.forEach(d => { lv[d.lvl]++; ml[d.types[0]]++; feats(d).forEach(f => seen.add(f)); });
  const extra = [0, 0, 0];
  while (out.length < TT_N && left.length) {
    let best = -1, bs = -1e9;
    left.forEach((d, k) => { const m = d.types[0];
      const s = (extra[d.lvl] < TT_LVL[d.lvl] ? (d.lvl === 2 ? 5 : 3) : -4) + (ml[m] < TT_MEAL[m] ? 2 : -3) + feats(d).filter(f => !seen.has(f)).length * 1.5 - k * 0.01;
      if (s > bs) { bs = s; best = k; } });
    const d = left.splice(best, 1)[0]; out.push(d); lv[d.lvl]++; extra[d.lvl]++; ml[d.types[0]]++; feats(d).forEach(f => seen.add(f));
    if (pool.filter(x => x.core).length >= 18 && extra[1] >= TT_LVL[1] && extra[2] >= TT_LVL[2]) break; // классики хватает — добрали необычное и экзотику и хватит
  }
  const by = {b: [], l: [], d: [], s: []}; out.forEach(d => by[d.types[0]].push(d)); // порядок показа: приёмы по кругу
  const deck = []; for (let k = 0; deck.length < out.length; k++) ['b', 'l', 'd', 's'].forEach(m => { if (by[m][k]) deck.push(by[m][k]); });
  return deck;
}
function ttProfile(ans) { // ans: [{d, v}] → уровни кухни, баллы свойств, предложение по разделам
  const acc = {}, add = (k, v) => { const a = acc[k] || (acc[k] = [0, 0]); a[0] += v; a[1]++; };
  const seenL = [0, 0, 0], likedL = [0, 0, 0];
  ans.forEach(({d, v}) => { seenL[d.lvl]++; if (v > 0) likedL[d.lvl]++;
    d.main.forEach(x => add('p:' + x, v)); d.side.forEach(x => add('g:' + x, v)); add('c:' + d.ct, v); add('t:' + d.types[0] + ':' + d.dt, v);
    add('sec:' + Math.min(d.section, 2), v); if (d.spicy >= 2) add('spicy', v); if (d.sweet >= 2 && d.dt === 'main') add('sweet_main', v); });
  const scores = {}, seen = {}; Object.entries(acc).forEach(([k, [s, n]]) => { scores[k] = r2(Math.max(-1, Math.min(1, s / n / (n >= 2 ? 1 : 2)))); seen[k] = n; });
  const lvl = seenL.map((n, k) => Math.max(5, Math.min(90, r0(n ? 5 + 85 * likedL[k] / n : 33))));
  const long = acc['sec:2'], sections = long && long[0] / long[1] < 0 ? [0, 1] : long && long[0] / long[1] > 0.3 ? [0, 1, 2] : null;
  return {v: 2, at: Date.now(), total: ans.length, scores, seen, lvl, sections, liked: ans.filter(a => a.v > 0).map(a => a.d.id), never: ans.filter(a => a.v < -1).map(a => a.d.id)};
}
const TT_ING_SKIP = ['sunoil', 'oliveoil', 'herbs', 'salt', 'black_pepper', 'bay_leaf', 'water'];
const ttIng = d => d.ing.filter(i => !TT_ING_SKIP.includes(i.id) && i.g >= 3).map(i => i.name.replace(/\s*\(.*?\)|,.*$/g, '').toLowerCase()) // состав на карточке: без масла, соли и специй
  .filter((n, k, a) => a.indexOf(n) === k).slice(0, 9).join(', ');
const ttName = id => String((typeof TT_NAMES !== 'undefined' && TT_NAMES[id]) || id).toLowerCase();
function ttSummary(P) { // чипы «любит» / «не любит» по продуктам и кухням
  const CT = {russian: 'русская', european: 'европейская', italian: 'итальянская', mediterranean: 'средиземноморская', scandinavian: 'скандинавская', caucasian: 'кавказская', mexican: 'мексиканская', asian: 'азиатская', middle_eastern: 'восточная', central_asian: 'среднеазиатская', indian: 'индийская'};
  const lab = k => k.startsWith('p:') || k.startsWith('g:') ? ttName(k.slice(2)) : k.startsWith('c:') ? (CT[k.slice(2)] || k.slice(2)) + ' кухня' : k === 'spicy' ? 'острое' : k === 'sweet_main' ? 'сладкое с мясом' : null;
  const E = Object.entries(P.scores).filter(([k]) => lab(k) && ((P.seen || {})[k] || 0) >= 2), uniq = a => [...new Set(a)]; // вывод — только по 2+ блюдам: одно блюдо могло не понравиться по другой причине
  const dn = ids => ids.map(id => (TT_SET.find(x => x.id === id) || {}).name).filter(Boolean);
  return {love: uniq(E.filter(e => e[1] >= 0.5).sort((a, b) => b[1] - a[1]).map(e => lab(e[0]))).slice(0, 8), avoid: uniq(E.filter(e => e[1] <= -0.5).sort((a, b) => a[1] - b[1]).map(e => lab(e[0]))).slice(0, 8),
    liked: dn(P.liked || [])};
}
async function tasteTest(mode, onDone) {
  S.taste.mode = mode; ttStyle();
  let deck = ttDeck(ttPool());
  if (deck.length < 4) { toast('Под ваши исключения почти нет блюд для теста — вкусы настроятся по выбору блюд'); onDone && onDone(); return; }
  const ans = []; let i = 0, busy = false, root = null;
  const finish = () => {
    const P = ttProfile(ans), T = S.taste; T.done = true; T.profile = P; T.w = {};
    T.pendingLvl = P.lvl; // уйдёт на сервер с первым запросом подбора (или сразу ниже, если ключ есть)
    if (P.sections) S.collect.sections = P.sections;
    save(); ttResult(P, onDone);
    if (Server.on() && hasAccessCredential()) Server.call('/v1/tastes', {set: {w: P.lvl}}).then(() => { T.lvl = P.lvl; delete T.pendingLvl; save(); }).catch(() => {});
  };
  const onKey = e => {
    if (!root || !root.isConnected || $('#sheet').hidden) { cleanup(); return; }
    if (e.key === 'ArrowRight') { e.preventDefault(); answer(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); answer(-1); } else if (e.key === 'ArrowDown') { e.preventDefault(); answer(-3); }
  };
  const cleanup = () => document.removeEventListener('keydown', onKey);
  const cardHtml = (d, back) => `<div class="tt-card${back ? ' tt-back' : ''}" ${back ? 'aria-hidden="true"' : 'id="tt-top"'}><div class="tt-img">${dishVisual(d,'taste-photo')}${back ? '' : '<span class="tt-stamp tt-like">Нравится</span><span class="tt-stamp tt-nope">Не моё</span><span class="tt-stamp tt-never">Никогда</span>'}</div><div class="tt-name">${esc(d.name)}</div><div class="tt-meta">${d.time} мин · ${d.kcal} ккал · ${TT_LVN[d.lvl]}</div><div class="tt-meta tt-ing">${esc(ttIng(d))}</div></div>`;
  const paint = () => {
    $('#tt-eb', root).textContent = (mode === 'family' ? 'Выбирайте вместе · ' : 'Тест вкусов · ') + `${i + 1} из ${deck.length}`;
    $('#tt-stack', root).innerHTML = (deck[i + 1] ? cardHtml(deck[i + 1], true) : '') + cardHtml(deck[i], false);
    bindDrag($('#tt-top', root));
    deck.slice(i + 1, i + 4).forEach(d => { if (d.img) new Image().src = d.img; }); // следующие карточки подгружаются заранее
  };
  const answer = v => {
    if (busy || i >= deck.length) return; busy = true;
    const c = $('#tt-top', root), dir = v > 0 ? 1 : -1;
    if (c) { const st = $(v > 0 ? '.tt-like' : v < -1 ? '.tt-never' : '.tt-nope', c); if (st) st.style.opacity = 1; c.style.transition = 'transform .25s ease-out, opacity .25s';
      c.style.transform = v < -1 ? `translateY(${Math.round(window.innerHeight)}px)` : `translateX(${dir * Math.round(window.innerWidth * 1.1)}px) rotate(${dir * 18}deg)`; c.style.opacity = 0; }
    setTimeout(() => {
      const d = deck[i]; ans.push({d, v}); i++;
      if (v < -1 && d.main.length) deck = deck.slice(0, i).concat(deck.slice(i).filter(x => !x.main.some(m => d.main.includes(m)))); // «никогда»: блюда с тем же главным продуктом больше не показываем
      if (i >= deck.length) { cleanup(); finish(); return; }
      busy = false; paint();
    }, 250);
  };
  const bindDrag = c => {
    if (!c) return; let x0 = null, y0 = 0, dx = 0, dy = 0;
    const stamps = () => { $('.tt-like', c).style.opacity = Math.max(0, Math.min(1, dx / 90)); $('.tt-nope', c).style.opacity = Math.max(0, Math.min(1, -dx / 90)); $('.tt-never', c).style.opacity = Math.max(0, Math.min(1, (dy - Math.abs(dx)) / 90)); };
    c.onpointerdown = e => { if (busy) return; x0 = e.clientX; y0 = e.clientY; dx = dy = 0; try { c.setPointerCapture(e.pointerId); } catch (_) {} c.style.transition = 'none'; c.style.cursor = 'grabbing'; };
    c.onpointermove = e => { if (x0 == null || busy) return; dx = e.clientX - x0; dy = Math.max(0, e.clientY - y0); c.style.transform = `translate(${dx}px, ${dy > Math.abs(dx) ? dy : 0}px) rotate(${dx / 20}deg)`; stamps(); };
    const up = () => { if (x0 == null) return; x0 = null; c.style.cursor = '';
      if (busy) return;
      if (dy > 110 && dy > Math.abs(dx)) answer(-3); else if (Math.abs(dx) > 90) answer(dx > 0 ? 1 : -1);
      else { c.style.transition = 'transform .2s ease-out'; c.style.transform = ''; dx = dy = 0; stamps(); } };
    c.onpointerup = up; c.onpointercancel = up;
  };
  sheet(`<p class="eyebrow" id="tt-eb"></p><h3>Нравится?</h3><p class="hint">Вправо — нравится, влево — не моё, вниз — никогда.</p>
   <div class="tt-stack" id="tt-stack"></div>
   <div class="tt-btns"><button class="tt-btn tt-x" id="tt-no" aria-label="Не моё">${fic('skip')}</button><button class="tt-btn tt-h" id="tt-yes" aria-label="Нравится">${ic('heart')}</button></div>
   <button class="tt-skip" id="tt-end">${ans.length ? 'Закончить' : 'Пропустить тест'}</button>`, el => {
    root = el; paint();
    $('#tt-no', el).onclick = () => answer(-1); $('#tt-yes', el).onclick = () => answer(1);
    $('#tt-end', el).onclick = () => { if (busy) return; cleanup(); if (ans.length >= 4) finish(); else { closeSheet(); onDone && onDone(); } };
    document.addEventListener('keydown', onKey);
  }, {full: true});
}
function ttResult(P, onDone) { // итог: что поняли и что исключить (только с подтверждения)
  const sm = ttSummary(P), sum = P.lvl.reduce((a, b) => a + b, 0) || 1;
  const nev = []; P.never.forEach(id => { const d = TT_SET.find(x => x.id === id); if (d) d.main.forEach(m => { if (!nev.some(x => x.id === m)) nev.push({id: m, name: ttName(m), dish: d.name}); }); });
  const chips = a => a.length ? `<div class="chips">${a.map(t => `<span class="chip on">${esc(t)}</span>`).join('')}</div>` : '<p class="hint">Пока не видно — уточнится по выбору блюд.</p>';
  sheet(`<p class="eyebrow">Тест вкусов</p><h3>Ваш вкусовой профиль</h3><div class="tt-res">
   <div class="lvlbar">${TT_LVN.map((n, k) => `<div><b>${r0(P.lvl[k] / sum * 100)}%</b><span>${n}</span></div>`).join('')}</div>
   <h4>Понравилось · ${sm.liked.length} из ${P.total}</h4>${sm.liked.length ? `<p class="hint">${sm.liked.map(esc).join(' · ')}</p>` : '<p class="hint">Ничего — подберём по остальным ответам.</p>'}
   <h4>Любите</h4>${chips(sm.love)}<h4>Реже предлагать</h4>${chips(sm.avoid)}
   ${P.sections ? `<p class="hint">Время готовки: ${P.sections.length > 2 ? 'можно и долгие блюда, до часа' : 'в основном быстрые блюда, до 30 минут'} — изменить можно при сборе рациона.</p>` : ''}
   ${nev.length ? `<h4>Исключить продукт совсем?</h4><p class="hint">Блюда с «никогда» больше не попадутся. Если дело в продукте — отметьте его, и он не попадёт в рацион вовсе.</p>${nev.map(x => `<label class="tt-chk"><input type="checkbox" data-nv="${esc(x.id)}"><span>${esc(x.name)} <span class="hint">· ${esc(x.dish)}</span></span></label>`).join('')}` : ''}
   <button class="btn primary wide" id="tt-ok">Готово</button></div>`, el => {
    $('#tt-ok', el).onclick = () => {
      const st = S.settings; el.querySelectorAll('[data-nv]').forEach(c => { if (c.checked) { const w = ttName(c.dataset.nv); if (!st.forbidden.some(x => String(x).toLowerCase() === w)) st.forbidden = [...st.forbidden, w]; } });
      P.never.forEach(id => { if (!S.banned.ids.includes(id)) S.banned.ids.push(id); });
      save(); closeSheet(); render(); toast('Готово: вкусы учтены'); onDone && onDone();
    };
  }, {full: true});
}
const XKEY = 'moy-racion · обмен вкусами · v1';
async function xKey() { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(XKEY)); return crypto.subtle.importKey('raw', h, 'AES-GCM', false, ['encrypt', 'decrypt']); }
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
async function gz(str, back) { const st = new Blob([str]).stream().pipeThrough(back ? new DecompressionStream('gzip') : new CompressionStream('gzip')); return back ? new Response(st).text() : new Uint8Array(await new Response(st).arrayBuffer()); }
function recentDishes() { // блюда за 3 последних дня: сегодня и прошедшие (из истории), иначе — ближайшие собранные
  const seq = [];
  if (S.plan && S.plan.days[0]) seq.push(S.plan.days[0]);
  if (S.lastWeek && S.lastWeek.days) for (let d = S.lastWeek.days.length - 1; d >= 0; d--) seq.push(S.lastWeek.days[d]);
  let days = seq.filter(d => d.slots.some(Boolean)).slice(0, 3);
  if (!days.length && S.plan) days = S.plan.days.filter(d => d.slots.some(Boolean)).slice(0, 3);
  const out = {}; days.forEach(d => d.slots.forEach(s => { if (s && !s.leftover) out[s.dish.id] = s.dish; }));
  return Object.values(out);
}
async function exportTastes() {
  const list = recentDishes(); if (!list.length) { toast('Пока нечем делиться: соберите рацион'); return; }
  const data = {v: 1, label: S.people[0] ? 'Вкусы ' + S.people[0].name : 'Вкусы', dishes: list.map(d => ({name: d.name, types: d.types, time: d.time, diff: d.diff, cuisine: d.cuisine, steps: d.steps, salt: d.salt, ing: d.ing.map(i => ({id: i.id, name: i.name, g: i.g, kcal: i.kcal, p: i.p, f: i.f, c: i.c, fib: i.fib, price: i.price, cat: i.cat, unit: i.unit, flags: i.flags, na: i.na}))}))};
  try {
    const iv = crypto.getRandomValues(new Uint8Array(12)), ct = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, await xKey(), await gz(JSON.stringify(data)));
    const code = 'MR1-' + b64u(iv) + '.' + b64u(ct);
    sheet(`<h3>Код ваших вкусов</h3><p class="hint">${list.length} блюд за последние дни. Отправьте код — его откроет только «Мой рацион».</p><textarea class="copybox" id="xc" readonly>${code}</textarea><button class="btn primary wide" id="xc-copy">Скопировать</button>`, b => { $('#xc-copy', b).onclick = async () => { try { await navigator.clipboard.writeText(code); toast('Код скопирован'); } catch (e) { $('#xc', b).select(); } }; });
  } catch (e) { toast('Браузер не поддерживает шифрование: ' + e.message); }
}
function importTastes() {
  sheet(`<h3>Чужие вкусы</h3><p class="hint">Вставьте код «MR1-…». Блюда пройдут ваши запреты и фильтр здоровья.</p><textarea id="xi" rows="4" placeholder="MR1-…"></textarea><button class="btn primary wide" id="xi-go">Добавить</button>`, b => {
    $('#xi-go', b).onclick = async () => {
      try {
        const raw = $('#xi', b).value.trim(); if (!raw.startsWith('MR1-')) throw new Error('не тот формат');
        const [iv, ct] = raw.slice(4).split('.').map(unb64u);
        const data = JSON.parse(await gz(new Uint8Array(await crypto.subtle.decrypt({name: 'AES-GCM', iv}, await xKey(), ct)), true));
        const all = (data.dishes || []).map((o, k) => Object.assign({}, o, {id: 'im' + Date.now().toString(36) + k, src: 'import'}));
        const ok = all.filter(d => d.name && Array.isArray(d.ing) && allowedByDiet(d) && !isBanned(d));
        ok.forEach(rememberDish);
        S.imports.unshift({label: String(data.label || 'Чужие вкусы').slice(0, 40), ids: ok.map(d => d.id), share: 25}); S.imports = S.imports.slice(0, 3);
        save(); closeSheet(); render(); toast(`Добавлено блюд: ${ok.length}${all.length > ok.length ? `, убрано из-за ваших запретов: ${all.length - ok.length}` : ''}`);
      } catch (e) { toast('Код не подошёл: ' + e.message); }
    };
  });
}

function planShapeChanged() {
  save();
  if (S.plan && (S.plan.meals !== mealsCount() || S.plan.len !== S.settings.planLen) && S.plan.days.some(d => d.slots.some(Boolean)))
    sheet(`<h3>Изменить структуру рациона?</h3><p>Новое число приёмов или длина рациона применятся к следующему сбору. Начать текущий рацион заново сейчас?</p><div class="actions two"><button class="btn ghost" id="ps-no">Позже</button><button class="btn primary" id="ps-yes">Начать заново</button></div>`, b => { $('#ps-no', b).onclick = () => { closeSheet(); render(); }; $('#ps-yes', b).onclick = () => { S.plan = null; S.feed = null; save(); closeSheet(); render(); }; });
  else { if (S.plan && !S.plan.days.some(d => d.slots.some(Boolean))) S.plan = null; save(); render(); }
}
function openSettingsPage(page,extra={}) {
  S.ui.tab='settings';S.ui.set=page;Object.assign(S.ui,extra);save();render();focusSettingsHeading();
}
function focusSettingsHeading(){const heading=$('#view .appbar h1');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});}}
function settingsBack(){appBack();}
function editPerson(p) {openSettingsPage('person',{personId:p?.id||'new',personReturn:S.ui.set||'root'});}
function viewPersonSettings() {
  const p=S.people.find(p=>p.id===S.ui.personId)||null,v=$('#view');
  if(!p&&S.ui.personId!=='new'){S.ui.set=null;save();viewSettings();return;}
  v.innerHTML=`${appbar(p?p.name:'Новый человек','Семья',{back:true})}<section class="person-editor">${personForm(p||{sex:'f',age:30,height:165,weight:60})}
   ${`<button class="person-life-link" id="pp-life"><span class="medal">${ic('leaf')}</span><span><b>Образ жизни</b><small>Работа, тренировки и цель</small></span>${ic('chev')}</button>`}
   <div class="actions two">${p&&S.people.length>1?'<button class="btn ghost danger" id="pp-del">Удалить</button>':'<span></span>'}<button class="btn primary" id="pp-save">Сохранить</button></div></section>`;
  const commit=()=>{const np=readPersonMerged(p);if(!np)return null;if(p)S.people[S.people.findIndex(x=>x.id===p.id)]=np;else S.people.push(np);S.ui.personId=np.id;save();if(navReady)navRecord(navSnapshot(),true);return np;};
  $('#pp-save').onclick=()=>{if(commit()){toast('Сохранено');settingsBack();}};
  const life=$('#pp-life');if(life)life.onclick=()=>{const np=commit();if(np)openSettingsPage('life-person',{personId:np.id,lifeReturn:'person'});};
  const del=$('#pp-del');if(del)del.onclick=()=>{S.people=S.people.filter(x=>x.id!==p.id);save();settingsBack();};
}
function viewLifePerson() {
  const p=S.people.find(p=>p.id===S.ui.personId),v=$('#view');if(!p){S.ui.set='life';save();viewSettings();return;}
  v.innerHTML=`${appbar(p.name,'Образ жизни',{back:true})}<div class="life-intro"><span class="medal">${ic('leaf')}</span><p>Ваш ритм дня</p></div>${lifeHtml([p])}`;
  bindLife(v,()=>{const sc=$('#scroller'),y=sc.scrollTop,key=document.activeElement?.dataset.lifeKey,value=document.activeElement?.dataset.lifeValue;render();$('#scroller').scrollTop=y;if(key)v.querySelectorAll('.life-choice').forEach(b=>{if(b.dataset.lifeKey===key&&b.dataset.lifeValue===value)b.focus({preventScroll:true});});});
  v.querySelectorAll('[data-life] select').forEach(select=>{
    const label=select.closest('label'),heading=label.querySelector('em');
    const choices=document.createElement('div');choices.className='life-choices';choices.setAttribute('role','group');choices.setAttribute('aria-label',heading.textContent);
    for(const option of select.options){const button=document.createElement('button');button.className='life-choice';button.type='button';button.dataset.lifeKey=select.dataset.k;button.dataset.lifeValue=option.value;button.textContent=option.textContent;button.disabled=option.disabled;button.setAttribute('aria-pressed',String(option.selected));button.onclick=()=>{select.value=option.value;select.dispatchEvent(new Event('change',{bubbles:true}));};choices.append(button);}
    select.hidden=true;label.append(choices);label.classList.add('life-field');
  });
}
function historyHtml() {
  const L = S.lastWeek, pat = PATTERNS[L.meals];
  return L.days.map((d, i) => { const dt = new Date(addDays(L.start, i) + 'T12:00:00'); return `<h4>${DOW[dt.getDay()]}, ${dt.getDate()} ${MON[dt.getMonth()]}</h4><ul class="ing">${d.slots.map((s, k) => `<li><span>${pat[k][1]}</span><b>${s ? esc(s.dish.name) : '—'}</b></li>`).join('')}</ul>`; }).join('');
}

async function openTelegramMiniApp(){
 try{
  if(!window.Telegram?.WebApp)await new Promise((ok,no)=>{const s=document.createElement('script'),timer=setTimeout(()=>no(new Error('telegram_sdk_timeout')),10000);s.src='https://telegram.org/js/telegram-web-app.js';s.onload=()=>{clearTimeout(timer);ok();};s.onerror=()=>{clearTimeout(timer);no(new Error('telegram_sdk_unavailable'));};document.head.appendChild(s);});
  const tg=window.Telegram?.WebApp;if(!tg?.initData)throw new Error('telegram_open_from_bot');
  tg.ready?.();tg.expand?.();
  const result=await Server.call('/v1/miniapp/session',{init_data:tg.initData},{keyed:false,quiet:true,timeout:15000});
  if(!/^[a-f0-9]{64}$/.test(result.token||'')||!/^\d{1,20}$/.test(result.telegram_id||''))throw new Error('telegram_response');
  telegramSession=result;KEY='moy-racion-tg-v1:'+result.telegram_id;S=loadState();migrate();S.settings.accessKey='';
  await checkKey(true);render();warmPackPhotos();backgroundPool();
 }catch(error){telegramGate=error?.code||'telegram_open_from_bot';telegramSession=null;render();}
}

/* ---------- Запуск ---------- */
$('#nav div').innerHTML = [['plan','Рацион'],['stream','Лента'],['shop','Продукты'],['analytics','Аналитика'],['collect','Сбор']].map(([k, t]) => `<button class="tab" data-tab="${k}"><span class="tab-ic">${ic(k)}</span>${t}</button>`).join('');
document.querySelectorAll('.tab').forEach(b => b.onclick = () => { if(b.dataset.tab==='plan'&&navReady){navGoRoot();return;}S.ui.tab = b.dataset.tab; S.ui.set = null; save(); render(); });
window.addEventListener('popstate',e=>navPop(e.state));

document.addEventListener('click', e => {
  if (autoRun && (e.target.closest('[data-gear]') || e.target.closest('[data-back]'))) return;
  if (e.target.closest('[data-gear]')) { S.ui.prevTab=S.ui.tab;openSettingsPage(null); }
  else if (e.target.closest('[data-back]')) appBack();
});
document.addEventListener('input', e => { if (e.target.id !== 'pf-height' && e.target.id !== 'pf-weight') return;
  const g = $('#pf-goal'), o = g && g.querySelector('option[value="loss"]'); if (!o) return;
  o.disabled = !lossOk(+$('#pf-height').value, +$('#pf-weight').value); if (o.disabled && g.value === 'loss') g.value = 'keep'; });
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet' || e.target.id === 'sheet-close') appBack(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape'&&!$('#sheet').hidden) appBack(); });
if (S.feed && S.feed.active) { S.feed.loading = false; if (!S.feed.card && !S.feed.exhausted) S.feed.active = false; }
auditPlanSafety(); save();
navInit();render();if(navInitialOverlays.length&&!MINI_APP)navRestoreSheets(navInitialOverlays);
if(MINI_APP)openTelegramMiniApp();
if (S.feed?.active && S.feed.accessPending) authorizeFeed(S.feed);
if(typeof RacionPackPhotos!=='undefined'){
 RacionPackPhotos.observe();navigator.storage?.persisted?.().then(v=>{if(photoPersistent===null){photoPersistent=v;paintPackPhotos();}}).catch(()=>{});
}
warmPackPhotos();backgroundPool(); window.addEventListener('online', () => {warmPackPhotos(false,true);backgroundPool();}); // запас блюд докачивается сразу при открытии и при появлении сети
if ('serviceWorker' in navigator && location.protocol === 'https:' && !location.hostname.endsWith('claude.ai') && !location.hostname.includes('claudeusercontent')) { // новая версия сайта: сервис-воркер обновляется при каждом открытии, страница один раз перезагружается на свежие файлы
  const had = !!navigator.serviceWorker.controller; let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloaded) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js', {updateViaCache: 'none'}).then(r => r.update()).catch(() => {}); }

let dayBoundaryTimer=null,lastMenuDate=menuToday();
function scheduleMenuDay(){clearTimeout(dayBoundaryTimer);const next=Date.parse(addDays(menuToday(),1)+'T01:00:00+03:00');dayBoundaryTimer=setTimeout(()=>{if(menuToday()!==lastMenuDate){if(autoRun)autoRun.cancelled=true;lastMenuDate=menuToday();render();}scheduleMenuDay();},Math.max(100,Math.min(2147483647,next-Date.now()+100)));}
document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(menuToday()!==lastMenuDate){if(autoRun)autoRun.cancelled=true;lastMenuDate=menuToday();render();}scheduleMenuDay();}});scheduleMenuDay();

})();
