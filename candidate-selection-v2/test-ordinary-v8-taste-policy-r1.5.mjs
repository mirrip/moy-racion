import assert from 'node:assert/strict';
import {ordinaryTasteIngredientReason,ordinaryTasteTextReason,assertOrdinaryCookingTexts} from './ordinary-v8-taste-policy-r1.5.mjs';
let n=0;const eq=(a,b)=>{assert.equal(a,b);n++};
const product=(id,displayName,foodForm,classes,aliases=[])=>({id,displayName,foodForm,foodFormCode:'food_form',aliases:aliases.map(name=>({name,locale:'ru'})),tasteTaxonomy:{classes}});
for(const style of ['classic','healthy']){eq(ordinaryTasteIngredientReason(product('v8_semolina_wheat_dry','Крупа','dry wheat meal',['ordinary_grain']),style),'semolina');eq(ordinaryTasteIngredientReason(product('v8_other','Продукт','манная крупа',['ordinary_grain']),style),'semolina');eq(ordinaryTasteIngredientReason(product('v8_other','Продукт','neutral',['ordinary_grain'],['semolina']),style),'semolina');eq(ordinaryTasteIngredientReason(product('v8_other','Гречка','neutral',['ordinary_grain']),style),'buckwheat');eq(ordinaryTasteTextReason('Всыпать манку',style),'semolina');eq(ordinaryTasteTextReason('Манный пудинг',style),'semolina');eq(ordinaryTasteTextReason('Подать греческий йогурт с манго',style),null);eq(ordinaryTasteTextReason('Паста из манной крупы',style),null);eq(ordinaryTasteTextReason('Bread made from semolina',style),null);eq(ordinaryTasteTextReason('Паста из манной крупы и манная каша',style),'semolina');eq(ordinaryTasteIngredientReason(product('v8_pasta_durum','Макароны из манной крупы','dry durum semolina pasta',['pasta']),style),null);eq(ordinaryTasteIngredientReason(product('v8_bread_wheat','Хлеб','bread made from semolina',['bread']),style),null);eq(ordinaryTasteIngredientReason(product('v8_pasta_fake','Продукт','semolina',['pasta']),style),'semolina');}
eq(ordinaryTasteIngredientReason(product('v8_beef_pork_mix','Фарш','beef and pork mix',['mixed_meat','beef','pork']),'healthy'),'pork');
eq(ordinaryTasteIngredientReason(product('v8_beef_pork_mix','Фарш','beef and pork mix',['mixed_meat','beef','pork']),'classic'),null);
eq(ordinaryTasteIngredientReason(product('v8_other','Продукт','neutral',['ordinary_meat'],['smoked pork loin']),'healthy'),'pork');
eq(ordinaryTasteIngredientReason(product('v8_bacon','Бекон','cured meat',['bacon']),'healthy'),'pork_or_unresolved_cured_meat');
eq(ordinaryTasteIngredientReason(product('v8_turkey_ham','Ветчина из индейки','turkey ham',['turkey','ham']),'healthy'),null);
eq(ordinaryTasteIngredientReason(product('v8_mixed_meat','Смешанный фарш','mixed meat',['mixed_meat','beef']),'healthy'),'mixed_meat_composition_unresolved');
eq(ordinaryTasteIngredientReason(product('v8_mixed_beef_chicken','Фарш говядина и курица','mixed meat beef and chicken',['mixed_meat','beef','chicken']),'healthy'),null);
for(const s of ['Add turkey and bacon','Добавить салат и копчёную свинину','Добавить сало','Нарезать ветчину','Добавить свинину'])eq(ordinaryTasteTextReason(s,'healthy'),'pork');
for(const s of ['Подать салат','Подать греческий йогурт','Hamburger with chicken','Подать ветчину из индейки','Turkey ham'])eq(ordinaryTasteTextReason(s,'healthy'),null);
eq(assertOrdinaryCookingTexts({style:'classic',title:'Свинина',steps:['Свиная корейка']}),true);
assert.throws(()=>assertOrdinaryCookingTexts({style:'healthy',title:'Тест',mandatoryDisplayTexts:['Добавить копчёную свинину.']}),e=>e.code==='pairing_taste_excluded');n++;
console.log('PASS taste controls',n);
