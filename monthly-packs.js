/* Local pack lifecycle. No keys, network or recipes hidden outside the active bank. */
const RacionPacks=(()=>{
 'use strict';
 const meals=['b','l','d','s'];
 function signature(request){
  const sorted=a=>[...new Set(a||[])].sort();
  if(request.snapshot_filters)return JSON.stringify({policy_revision:3,filters:request.snapshot_filters});
  return JSON.stringify({policy_revision:2,diet:request.diet||'all',equipment:sorted(request.equipment),allergies:sorted(request.allergies),forbid:sorted((request.forbid||[]).map(x=>x.trim().toLowerCase()).filter(Boolean)),budget:Math.round(Number(request.budget_per_day)||0),preference:request.preference||'balanced',sections:Object.fromEntries(meals.map(m=>[m,sorted(request.sections_by_meal?.[m])]))});
 }
 function hydrate(response,catalog){
  if(response.wire!==2)return response;
  if(!catalog||catalog.version!==response.catalog_version||!Array.isArray(catalog.products))throw Error('Справочник продуктов не совпадает с пачкой.');
  const allKeys=[...new Set(catalog.products.flatMap(p=>Object.keys(p.nutrients)))];
  const products=new Map(catalog.products.map(p=>[p.id,p])),mk=['vc','va','ca','fe','mg','k','b12','d','fol','n3','na'];
  const alg=['milk','lactose','eggs','nuts','peanut','fish','seafood','gluten','soy','sesame','citrus'];
  const items=response.pack.items.map(item=>{
   const nutr={},missing=new Set(),base={cost:0},ing=item.dish.ing.map(ref=>{
    const p=products.get(ref.id);if(!p||!Number.isFinite(ref.g)||ref.g<=0)throw Error('Нет продукта для рецепта.');
    for(const k of allKeys)if(!Object.hasOwn(p.nutrients,k))missing.add(k);
    for(const [k,v]of Object.entries(p.nutrients)){if(v===null){missing.add(k);continue;}if(!Number.isFinite(v)||v<0)throw Error('Некорректный состав продукта.');nutr[k]=(nutr[k]||0)+v*ref.g/100;}
    base.cost+=p.price*ref.g/1000;
    return {...p,...ref,flags:[...'mfdehp'].filter((_,i)=>p.flags&(1<<i)).join(''),allergens:alg.filter((_,i)=>p.allergens&(1<<i))};
   });
   for(const k of ['kcal','p','f','c','fib'])base[k]=nutr[k]||0;
   base.micro=mk.map(k=>nutr[k]||0);Object.assign(base,{na:nutr.na||0,ret:nutr.ret||0,sugar_add:nutr.sugar_add||0,sfa:nutr.sfa||0,iod:nutr.iod||0});
   return {...item,dish:{...item.dish,ing,nutr,base,nutrition_missing:[...missing]}};
  });
  return {...response,pack:{...response.pack,items}};
 }
 function accept(response,request,period){
  const p=response?.pack;
  if(!response.ok||!p||typeof p.id!=='string'||!Number.isInteger(p.version)||p.primary_count!==120||p.period!==period||!Array.isArray(p.items)||p.items.length!==200)throw Error('Неполная пачка. Предыдущий запас сохранён.');
  const ids=new Set(),q=Object.fromEntries(meals.map(m=>[m,[]]));let primary=0;
  const dishes=[];
  for(const item of p.items){
   const d=item.dish;
   if(!meals.includes(item.meal)||![1,2].includes(item.cycle)||!d||typeof item.id!=='string'||item.id!==d.id||ids.has(item.id)||typeof d.types!=='string'||!d.types.includes(item.meal)||!Array.isArray(d.ing)||!d.ing.length||!Array.isArray(d.steps)||!d.nutr||typeof d.nutr!=='object'||Object.values(d.nutr).some(x=>typeof x!=='number'||!Number.isFinite(x)))throw Error('Некорректное блюдо в пачке. Предыдущий запас сохранён.');
   if(item.cycle===1)primary++;ids.add(item.id);dishes.push(d);
  }
  if(primary!==120)throw Error('Некорректные циклы пачки.');
  if(p.metadata?.delivery==='on-demand'&&meals.some(m=>p.items.filter(i=>i.meal===m).length!==50||p.items.filter(i=>i.meal===m&&i.cycle===1).length!==30))throw Error('Некорректное распределение блюд в пачке.');
  // Main cycle is always ahead of the reserve, irrespective of transport order.
  for(const cycle of [1,2])for(const item of p.items)if(item.cycle===cycle)q[item.meal].push(item.id);
  return {metadata:p.metadata||null,id:p.id,version:p.version,period:p.period,settingsHash:p.settings_hash,signature:signature(request),ids:[...ids],q,dishes,primaryIds:p.items.filter(x=>x.cycle===1).map(x=>x.id)};
 }
 function current(bank,request,period){return !!bank&&bank.period===period&&bank.signature===signature(request);}
 function history(previous,bank){const rows=Array.isArray(previous)?previous:[];const entry={id:bank.id,version:bank.version,period:bank.period};return rows.some(x=>x.id===entry.id&&x.version===entry.version&&x.period===entry.period)?rows:[...rows,entry];}
 return Object.freeze({signature,hydrate,accept,current,history});
})();
