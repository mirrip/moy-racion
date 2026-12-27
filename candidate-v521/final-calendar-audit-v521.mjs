import {isUndatedDryLot,hasUndatedDryMarker,lotUsableOn,compareUsableLots} from '../candidate-v587/undated-dry-stock.mjs';
import {observedClosedLot} from './observed-closed-lot-v521.mjs';
// Independent, fail-closed final audit. Never infer a storage duration or zero
// nutrient value. Use original lots plus authoritative planned purchase dates.
const EPS=1e-5, finite=x=>typeof x==='number'&&Number.isFinite(x), positive=x=>finite(x)&&x>0;
export function finalCalendarAudit({items,days,mealPattern='blsd',startDay,productMap,upperDaily,lots=[],ledger=[],purchaseCalendar=[],nutrientUpper=null}){
 const issues=[],warnings=[];const fail=(reason,detail={})=>issues.push({reason,...detail});
 if(!Number.isInteger(days)||days<1||days>7||!Number.isInteger(startDay)||!Array.isArray(items)||!Array.isArray(upperDaily)||!upperDaily.length||!productMap?.get||!Array.isArray(lots)||!Array.isArray(ledger)||!Array.isArray(purchaseCalendar)||typeof mealPattern!=='string'||!mealPattern.length){return {ok:false,issues:[{reason:'invalid_contract'}],warnings};}
 const persons=upperDaily.length,slots=new Set(),recipes=new Set(),uses=Array.from({length:days},()=>new Map()),actual=new Map(),daily=upperDaily.map(()=>Array.from({length:days},()=>({}))),unknown=new Set();
 if(items.length!==days*mealPattern.length)fail('wrong_item_count',{actual:items.length,expected:days*mealPattern.length});
 for(const item of items){
  if(!Number.isInteger(item.day)||item.day<0||item.day>=days||!Number.isInteger(item.slot)||item.slot<0||item.slot>=mealPattern.length||mealPattern[item.slot]!==item.meal){fail('invalid_day_slot',{id:item.id});continue;}
  const key=item.day+':'+item.slot;if(slots.has(key))fail('duplicate_day_slot',{key});slots.add(key);
  if(typeof item.id!=='string'||!item.id||recipes.has(item.id))fail('invalid_or_duplicate_recipe',{id:item.id});recipes.add(item.id);
  if(!Array.isArray(item.factors)||item.factors.length!==persons||item.factors.some(x=>!positive(x))||!Array.isArray(item.ingredients)||!item.ingredients.length){fail('invalid_factors_or_ingredients',{id:item.id});continue;}
  const factor=item.factors.reduce((a,b)=>a+b,0);
  for(const g of item.ingredients){const p=productMap.get(g.id);if(!p||!finite(g.adjustedG)||g.adjustedG<0){fail('invalid_ingredient',{id:g.id});continue;}const amount=g.adjustedG*factor;uses[item.day].set(g.id,(uses[item.day].get(g.id)||0)+amount);actual.set(g.id,(actual.get(g.id)||0)+amount);
   for(let j=0;j<persons;j++)for(const [k,cap]of Object.entries(upperDaily[j])){if(!finite(cap)||cap<0){fail('invalid_upper_cap',{person:j,key:k});continue;}const nk=k==='d'?'vd':k;let n=nutrientUpper?nutrientUpper(p,nk):p.nutrients?.[nk];if(!finite(n)||n<0){const u=j+':'+item.day+':'+g.id+':'+k;if(!unknown.has(u)){fail('unknown_nutrient_upper',{person:j,day:item.day,id:g.id,key:k});unknown.add(u);}continue;}daily[j][item.day][k]=(daily[j][item.day][k]||0)+n*g.adjustedG*item.factors[j]/100;}
  }
 }
 for(let d=0;d<days;d++)for(let s=0;s<mealPattern.length;s++)if(!slots.has(d+':'+s))fail('missing_day_slot',{day:d,slot:s});
 for(let j=0;j<persons;j++)for(let d=0;d<days;d++)for(const[k,v]of Object.entries(daily[j][d]))if(v>upperDaily[j][k]+EPS)fail('daily_upper_breach',{person:j,day:d,key:k,value:v,upper:upperDaily[j][k]});
 const stock=[],ids=new Set();let serial=0;
 function addLot(l,isNew=false){if(!productMap.has(l.id)||!positive(l.g)||hasUndatedDryMarker(l)&&(!isUndatedDryLot(l)||isNew)||(!(!isNew&&isUndatedDryLot(l))&&(!Number.isInteger(l.acquiredDay)||!Number.isInteger(l.usableThroughDay)||l.verified!==true||typeof l.opened!=='boolean'||(l.opened&&!Number.isInteger(l.openedDay))||(!l.opened&&!positive(l.afterOpenDays))||(l.afterOpenDays!==undefined&&(!Number.isInteger(l.afterOpenDays)||l.afterOpenDays<1))||l.usableThroughDay<l.acquiredDay))){fail('invalid_or_unverified_lot',{id:l.id,lotId:l.lotId});return;}const id=l.lotId??'anonymous-'+serial++;if(ids.has(id)){fail('duplicate_lot_id',{lotId:id});return;}ids.add(id);stock.push({...l,lotId:id,isNew,remaining:l.g});}
 for(const l of lots)addLot(observedClosedLot(l,startDay));
 const ledgerById=new Map();for(const x of ledger){if(ledgerById.has(x.id)||!productMap.has(x.id)||!finite(x.initial)||x.initial<0||!finite(x.purchase)||x.purchase<0||!finite(x.plannedUse)||x.plannedUse<0||typeof x.shortStorage!=='boolean'){fail('invalid_ledger',{id:x.id});continue;}ledgerById.set(x.id,x);if(Math.abs((actual.get(x.id)||0)-x.plannedUse)>EPS)fail('ledger_use_mismatch',{id:x.id});const old=lots.filter(l=>l.id===x.id).reduce((a,l)=>a+(positive(l.g)?l.g:0),0);if(Math.abs(old-x.initial)>EPS)fail('ledger_initial_mismatch',{id:x.id,actual:old,expected:x.initial});}
 for(const[id]of actual)if(!ledgerById.has(id))fail('missing_ledger_product',{id});
 const planned=new Map();for(const c of purchaseCalendar){if(c.ok!==true){fail('purchase_calendar_rejected',{id:c.id,detail:c.reason});continue;}if(planned.has(c.id)||!ledgerById.has(c.id)||!Array.isArray(c.days)){fail('invalid_purchase_plan',{id:c.id});continue;}planned.set(c.id,c);const e=ledgerById.get(c.id);let total=0;for(let i=0;i<c.days.length;i++){const d=c.days[i];if(!Number.isInteger(d.day)||d.day<0||d.day>=days||!positive(d.grams)||!Number.isInteger(d.through)||d.through<d.day||!Number.isInteger(c.horizon)||c.horizon<1||d.through>d.day+c.horizon-1){fail('invalid_purchase_opening',{id:c.id,index:i});continue;}if(e.packSize>0&&Math.abs(d.grams/e.packSize-Math.round(d.grams/e.packSize))>EPS)fail('split_fixed_package',{id:c.id,index:i});total+=d.grams;addLot({id:c.id,lotId:'new:'+c.id+':'+i,g:d.grams,acquiredDay:startDay+d.day,usableThroughDay:startDay+d.through,verified:true,opened:true,openedDay:startDay+d.day,afterOpenDays:c.horizon},true);}if(Math.abs(total-e.purchase)>EPS)fail('purchase_mass_mismatch',{id:c.id,actual:total,expected:e.purchase});}
 for(const x of ledger)if(x.purchase>EPS&&!planned.has(x.id))fail('missing_purchase_plan',{id:x.id});
 for(let d=0;d<days;d++){const now=startDay+d;
  for(const[id,amount]of uses[d]){let need=amount;const eligible=stock.filter(l=>l.id===id&&l.remaining>EPS&&lotUsableOn(l,now)).sort(compareUsableLots);
   for(const l of eligible){if(need<=EPS)break;if(l.opened===false){l.opened=true;l.openedDay=now;if(l.storage!=='frozen')l.usableThroughDay=Math.min(l.usableThroughDay,now+l.afterOpenDays-1);}const take=Math.min(need,l.remaining);need-=take;l.remaining-=take;}
   if(need>EPS)fail('unavailable_or_expired_stock',{id,day:d,grams:need});
  }
  for(const l of stock)if(l.remaining>EPS&&l.usableThroughDay===now){const x=ledgerById.get(l.id);if(l.isNew&&x?.shortStorage)fail('new_perishable_expires',{id:l.id,day:d,grams:l.remaining,lotId:l.lotId});else if(!l.isNew)warnings.push({reason:'old_stock_expires_unused',id:l.id,day:d,grams:l.remaining,lotId:l.lotId});}
 }
 for(const l of stock)if(l.isNew&&ledgerById.get(l.id)?.shortStorage&&l.remaining>EPS)fail('new_perishable_leftover',{id:l.id,grams:l.remaining,lotId:l.lotId});
 return {ok:issues.length===0,issues,warnings,daily,remaining:stock.map(({id,lotId,remaining,usableThroughDay,isNew})=>({id,lotId,g:remaining,usableThroughDay,isNew}))};
}
export function auditArrangerResult(result,contract){if(!result?.items)return {ok:false,issues:[{reason:'no_arranger_candidate'}],warnings:[]};return finalCalendarAudit({...contract,items:result.items,purchaseCalendar:result.calendar});}
