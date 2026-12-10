/* Local pack lifecycle. No keys, network or recipes hidden outside the active bank. */
const RacionPacks=(()=>{
 'use strict';
 const meals=['b','l','d','s'];
 function signature(request){
  const sorted=a=>[...new Set(a||[])].sort();
  return JSON.stringify({diet:request.diet||'all',equipment:sorted(request.equipment),allergies:sorted(request.allergies),forbid:sorted((request.forbid||[]).map(x=>x.trim().toLowerCase()).filter(Boolean)),sections:Object.fromEntries(meals.map(m=>[m,sorted(request.sections_by_meal?.[m])]))});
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
  // Main cycle is always ahead of the reserve, irrespective of transport order.
  for(const cycle of [1,2])for(const item of p.items)if(item.cycle===cycle)q[item.meal].push(item.id);
  return {id:p.id,version:p.version,period:p.period,settingsHash:p.settings_hash,signature:signature(request),ids:[...ids],q,dishes,primaryIds:p.items.filter(x=>x.cycle===1).map(x=>x.id)};
 }
 function current(bank,request,period){return !!bank&&bank.period===period&&bank.signature===signature(request);}
 function history(previous,bank){const rows=Array.isArray(previous)?previous:[];const entry={id:bank.id,version:bank.version,period:bank.period};return rows.some(x=>x.id===entry.id&&x.version===entry.version&&x.period===entry.period)?rows:[...rows,entry];}
 return Object.freeze({signature,accept,current,history});
})();
