// Candidate V2 native-plan bridge, pure local functions. This is not authorization.
// No network, fridge, receipts, old solver, external profile data, or production mutation.
const S2N_ROLES=Object.freeze({3:['breakfast','lunch','dinner'],4:['breakfast','lunch','snack','dinner']});
const S2N_ROLE=Object.freeze({breakfast:'b',lunch:'l',snack:'s',dinner:'d'});
const S2N_IDS=Object.freeze({none:[],milk:['milk'],egg:['eggs'],nuts:['nuts','peanut'],fish:['fish','seafood']});
const S2N_MASK=Object.freeze({none:0,milk:3,egg:4,nuts:24,fish:96});
const s2nObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const s2nToken=x=>typeof x==='string'&&x.trim().length>0&&x.length<=512;
const s2nNumber=x=>typeof x==='number'&&Number.isFinite(x);
const s2nPositive=x=>s2nNumber(x)&&x>0;
const s2nNear=(a,b)=>s2nNumber(a)&&s2nNumber(b)&&Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(a),Math.abs(b));
const s2nISO=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const s2nDate=(x,i)=>new Date(Date.parse(x+'T00:00:00Z')+i*86400000).toISOString().slice(0,10);
const s2nAssert=(v,code)=>{if(!v)throw Error(code);};
const s2nCopy=x=>JSON.parse(JSON.stringify(x));
const s2nMap=(items,code)=>{s2nAssert(Array.isArray(items),code);const m=new Map();for(const x of items){s2nAssert(s2nObj(x)&&s2nToken(x.id)&&!m.has(x.id),code);m.set(x.id,x);}return m;};
function s2nRequestValid(q){
 return s2nObj(q)&&q.version===2&&[3,4].includes(q.meals)&&['economy','basic','premium','vip'].includes(q.tier)&&Object.hasOwn(S2N_IDS,q.allergen)&&['classic','healthy'].includes(q.style)&&Array.isArray(q.allergenIds)&&JSON.stringify(q.allergenIds)===JSON.stringify(S2N_IDS[q.allergen]);
}
function selectionV2NativeProfileSignature(state){
 const st=state.settings||{},p=st.selectionV2;
 // Exact relevant state, never accessKey, Telegram identity, or arbitrary UI state.
 return JSON.stringify([state.people.map(x=>[x.id,x.sex,x.age,x.height,x.weight,x.work,x.trN,x.trMin,x.sport,x.goal]),st.norms,st.diet,st.allergens,st.forbidden,st.medical,state.marks?.allergy||[],p&&[p.version,p.meals,p.priceTier,p.priceMode,p.budgetReference,p.allergen,p.cuisine]]);
}
function selectionV2NativeFactors(plan,dish,slot,ids){
 const f=dish?.selectionV2Factors;
 if(plan?.selectionVersion!==2||!f||f.id!==plan.selectionId||f.slot!==slot||!Array.isArray(ids)||ids.length===0||new Set(ids).size!==ids.length||!Array.isArray(f.memberIds)||!Array.isArray(f.values)||f.memberIds.length!==f.values.length||new Set(f.memberIds).size!==f.memberIds.length||!ids.every(id=>f.memberIds.includes(id))||f.values.some(x=>!s2nPositive(x)))return null;
 return ids.map(id=>f.values[f.memberIds.indexOf(id)]);
}
function selectionV2NativeSeal(plan){
 const {selectionVersion,selectionId,selectionBinding,start,len,meals}=plan||{};
 return JSON.stringify([selectionVersion,selectionId,selectionBinding,start,len,meals,plan.days.map(d=>d.slots.map(sl=>sl.dish))]);
}
function selectionV2NativeStructural(plan){
 try{
  const b=plan?.selectionBinding,q=b?.request,roles=S2N_ROLES[plan?.meals],members=b?.people;
  if(plan?.selectionVersion!==2||!s2nToken(plan.selectionId)||!s2nISO(plan.start)||plan.len!==7||!roles||!s2nRequestValid(q)||q.meals!==plan.meals||!s2nToken(b.catalogVersion)||!s2nToken(b.weekReviewId)||!s2nToken(b.packId)||!(typeof b.profileSignature==='string'&&b.profileSignature.length>0&&b.profileSignature.length<=16000)||!Array.isArray(members)||!members.length||members.length>8||new Set(members.map(m=>m.id)).size!==members.length||members.some(m=>!s2nToken(m.id)||!s2nObj(m.targets)||!s2nObj(m.limits))||!Array.isArray(plan.days)||plan.days.length!==7)return 'unverified';
  const ids=members.map(m=>m.id),mask=S2N_MASK[q.allergen];
  for(const d of plan.days){
   if(!Array.isArray(d?.slots)||d.slots.length!==roles.length)return 'unverified';
   for(let j=0;j<roles.length;j++){
    const sl=d.slots[j],dish=sl?.dish;
    if(!dish||sl.unsafe||![null,'eaten','skipped'].includes(sl.status)||dish.types!==S2N_ROLE[roles[j]]||!dish.nutrientsFromProducts||!s2nToken(dish.selectionQualityReviewId)||!selectionV2NativeFactors(plan,dish,j,ids)||!Array.isArray(dish.ing)||!dish.ing.length||new Set(dish.ing.map(x=>x.id)).size!==dish.ing.length)return 'unverified';
    for(const i of dish.ing){if(!s2nObj(i)||!s2nToken(i.id)||!s2nToken(i.name)||!s2nPositive(i.g)||!s2nNumber(i.price)||i.price<0||!s2nToken(i.selectionPriceSource)||!Number.isSafeInteger(i.selectionAllergenMask)||i.selectionAllergenMask<0||i.selectionAllergenMask>0x7fffffff||!s2nToken(i.selectionAllergenSource)||!s2nObj(i.nutrients))return 'unverified';if(i.selectionAllergenMask&mask)return 'unsafe';}
   }
  }
  return typeof plan.selectionSeal==='string'&&plan.selectionSeal===selectionV2NativeSeal(plan)?'safe':'unverified';
 }catch{return 'unverified';}
}
function selectionV2NativeCurrentState(state,safety){
 const plan=state.plan;
 const structural=selectionV2NativeStructural(plan);if(structural!=='safe')return structural;
 // Legacy and new restrictions remain independently evaluated by the UI safety primitive.
 if(!safety(state,state.settings?.selectionV2)?.ok)return 'unsafe';
 if(selectionV2NativeProfileSignature(state)!==plan.selectionBinding.profileSignature)return 'unverified';
 if(state.people.length!==plan.selectionBinding.people.length||state.people.some((p,i)=>p.id!==plan.selectionBinding.people[i].id))return 'unverified';
 return 'safe';
}
function selectionV2NativeRows(plan){
 s2nAssert(selectionV2NativeStructural(plan)==='safe','v2_unverified_plan');const by=new Map(),ids=plan.selectionBinding.people.map(p=>p.id);
 // A gross planned seven-day list, never a refrigerator-aware quote or receipt.
 for(const d of plan.days)for(let j=0;j<d.slots.length;j++){const dish=d.slots[j].dish,fac=selectionV2NativeFactors(plan,dish,j,ids).reduce((a,b)=>a+b,0);for(const i of dish.ing){
  const grams=i.g*fac,old=by.get(i.id);s2nAssert(s2nPositive(grams),'v2_invalid_grams');
  if(old){s2nAssert(old.name===i.name&&old.pricePerKg===i.price&&old.priceSource===i.selectionPriceSource,'v2_product_price_mismatch');old.grams+=grams;}
  else by.set(i.id,{id:i.id,name:i.name,grams,pricePerKg:i.price,priceSource:i.selectionPriceSource});
 }}
 const rows=[...by.values()].map(x=>({...x,cost:x.grams*x.pricePerKg/1000})).sort((a,b)=>a.name.localeCompare(b.name,'ru'));
 s2nAssert(rows.every(x=>s2nPositive(x.grams)&&s2nNumber(x.cost)&&x.cost>=0),'v2_invalid_cost');return {rows,totalCost:rows.reduce((s,x)=>s+x.cost,0)};
}
function selectionV2NativeSnapshot(plan,day,i,api,{display=false}={}){
 const people=plan.selectionBinding.people,make=display&&typeof api.makeDisplayDay612==='function'?api.makeDisplayDay612:api.makeDay;
 return make(day,s2nDate(plan.start,i),people,{targets:p=>p.targets,limits:p=>p.limits,factors:(dish,j)=>selectionV2NativeFactors(plan,dish,j,people.map(p=>p.id)),addons:[]},plan.meals);
}
function selectionV2NativeBuild(args){
 try{
  const {request,index,catalog,profile,selection,verifyAdaptation,nativePeople,profileSignature,start,nonce,api}=args;
  s2nAssert(s2nRequestValid(request)&&typeof verifyAdaptation==='function'&&s2nISO(start)&&s2nToken(nonce)&&typeof profileSignature==='string'&&profileSignature.length>0&&profileSignature.length<=16000&&api&&typeof api.dish==='function','v2_contract');
  const q=request,pack=index?.getPack(selection?.packId);
  s2nAssert(selection?.ok===true&&pack&&pack.id===selection.packId&&pack.tier===q.tier&&pack.mealsPerDay===q.meals&&pack.allergy===q.allergen&&pack.style===q.style&&pack.weekReviewId===selection.weekReviewId&&selection.tier===q.tier&&selection.mealsPerDay===q.meals&&selection.allergy===q.allergen&&selection.style===q.style,'v2_pack_scope');
  s2nAssert(profile?.mealsPerDay===q.meals&&profile?.allergy===q.allergen&&profile?.style===q.style&&profile.eligibilityReviewed===true&&profile.requiresSpecialDiet===false&&Array.isArray(profile.legacyRestrictions)&&profile.legacyRestrictions.length===0,'v2_eligibility');
  s2nAssert(Array.isArray(nativePeople)&&nativePeople.length>0&&nativePeople.length<=8&&Array.isArray(profile.members)&&profile.members.length===nativePeople.length&&Array.isArray(selection.people)&&selection.people.length===nativePeople.length,'v2_family');
  const nts=s2nMap(nativePeople,'v2_native_people'),pmap=s2nMap(profile.members,'v2_profile_people'),selected=new Map();
  for(const p of selection.people){s2nAssert(s2nToken(p?.memberId)&&!selected.has(p.memberId),'v2_selected_people');selected.set(p.memberId,p);}
  const ids=nativePeople.map(p=>p.id);
  const union=[...new Set(profile.members.flatMap(m=>Array.isArray(m.allergyGroups)?m.allergyGroups:[]))];s2nAssert(q.allergen==='none'?union.length===0:union.length===1&&union[0]===q.allergen,'v2_family_allergy_union');
  for(const n of nativePeople){
   const p=pmap.get(n.id),got=selected.get(n.id);
   s2nAssert(s2nObj(n.targets)&&s2nObj(n.limits)&&s2nPositive(n.targets.kcal)&&p&&got&&p.requirementsComplete===true&&s2nToken(p.requirementsSource)&&got.requirementsSource===p.requirementsSource&&s2nNear(p.energyTargetKcal,n.targets.kcal)&&Array.isArray(p.allergyGroups)&&p.allergyGroups.every(g=>g===q.allergen)&&p.requiresSpecialDiet===false,'v2_member_requirements');
  }
  // Re-run the exact trusted engine validator from the proposal's factors.
  const scales=Object.fromEntries(ids.map(id=>[id,selected.get(id).days?.map(d=>d.meals.map(m=>m.scale))]));
  const verified=verifyAdaptation(index,pack,profile,scales);
  s2nAssert(verified?.ok===true&&JSON.stringify(verified.people)===JSON.stringify(selection.people),'v2_adaptation_recheck');
  s2nAssert(s2nToken(catalog?.version)&&s2nToken(catalog?.identityVersion),'v2_catalog_version');const defs=s2nMap(catalog.nutrients,'v2_catalog_defs'),raw=s2nMap(catalog.products,'v2_catalog_products');
  const nativeDefs=s2nMap(api.data.nutrients,'v2_native_defs');for(const [id,n] of nativeDefs)if(!['met_cys','phe_tyr'].includes(id))s2nAssert(defs.get(id)?.unit===n.unit,'v2_native_unit:'+id);
  const ingredients=new Map(),roleOrder=S2N_ROLES[q.meals],selectionId='v2:'+nonce;
  const makeIngredient=(ing)=>{
   let base=ingredients.get(ing.productId);if(!base){
    const p=raw.get(ing.productId),v=index.getProduct(ing.productId);
    s2nAssert(p&&v&&v.allergensComplete===true&&p.allergenReview==='verified'&&s2nToken(p.name)&&s2nObj(p.values)&&Number.isSafeInteger(p.allergens)&&p.allergens>=0&&p.allergens===v.allergenMask&&s2nToken(p.allergenSource)&&p.allergenSource===v.allergenSource&&!(p.allergens&S2N_MASK[q.allergen])&&s2nNumber(p.pricePerKg)&&p.pricePerKg>=0&&s2nToken(p.priceSource)&&s2nToken(p.priceRegion)&&s2nToken(p.priceDate),'v2_product_review');
    const ns=s2nMap(v.nutrients,'v2_review_nutrient'),nutrients={};
    for(const [id,def] of defs){
     const n=ns.get(id),value=p.values[id];
     s2nAssert(n&&n.unit===def.unit&&(value===null||s2nNumber(value)&&value>=0)&&n.valuePer100g===value&&(value===null||s2nToken(n.source)),'v2_product_nutrient:'+id);
     nutrients[id]=value;
    }
    s2nAssert(ns.size===defs.size,'v2_product_nutrient_scope');
    // Keep only authoritative product-level values; null stays null, never a legacy fallback.
    base={id:p.id,name:p.name,cat:typeof p.category==='string'?p.category:'Продукты',unit:'g',price:p.pricePerKg,nutrients,
     selectionPriceSource:p.priceSource,selectionPriceRegion:p.priceRegion,selectionPriceDate:p.priceDate,selectionAllergenMask:p.allergens,selectionAllergenSource:p.allergenSource,
     selectionNutrientSources:Object.fromEntries([...ns].filter(([,n])=>n.valuePer100g!==null).map(([id,n])=>[id,n.source]))};
    for(const id of ['kcal','p','f','c','fib','na','vc','va','ca','fe','mg','k','b12','fol','n3'])base[id]=Object.hasOwn(nutrients,id)?nutrients[id]:null;
    base.d=nutrients.vd??null;
    ingredients.set(p.id,base);
   }
   s2nAssert(s2nPositive(ing.grams),'v2_recipe_grams');return {...s2nCopy(base),g:ing.grams};
  };
  const days=pack.days.map((d,di)=>({slots:roleOrder.map((role,j)=>{
   const m=d.meals.find(x=>x.role===role),recipe=index.getRecipe(m?.recipeId);
   s2nAssert(recipe&&recipe.role===role&&recipe.catalog==='standard'&&s2nToken(recipe.qualityReviewId)&&Array.isArray(recipe.steps)&&recipe.steps.length>0&&recipe.steps.every(s=>typeof s==='string'&&s.trim())&&s2nPositive(recipe.totalMinutes),'v2_recipe_scope');
   const values=ids.map(id=>{
    const row=selected.get(id).days[di],x=row.meals.find(y=>y.role===role);
    s2nAssert(row.day===di+1&&x.recipeId===recipe.id&&s2nPositive(x.scale)&&x.ingredients.length===recipe.ingredients.length&&x.ingredients.every((g,k)=>g.productId===recipe.ingredients[k].productId&&s2nNear(g.grams,recipe.ingredients[k].grams*x.scale)),'v2_exact_grams');return x.scale;
   });
   const ing=recipe.ingredients.map(makeIngredient);
   s2nAssert(s2nNear(ing.reduce((s,x)=>s+x.g,0),recipe.servingGrams),'v2_serving_mass');
   const dish={id:recipe.id,name:recipe.title,types:S2N_ROLE[role],time:recipe.totalMinutes,steps:[...recipe.steps],nutrientsFromProducts:true,ing,
     selectionQualityReviewId:recipe.qualityReviewId,selectionActiveMinutes:recipe.activeMinutes,selectionV2Factors:{id:selectionId,slot:j,memberIds:[...ids],values}};
   const strict=api.dish(dish);
   s2nAssert(['kcal','p','f','c'].every(k=>strict.known[k]===true&&s2nNumber(strict.values[k])&&strict.values[k]>=0),'v2_native_macros');
   dish.nutritionMissing=Object.keys(strict.known).filter(k=>!strict.known[k]);return {dish,status:null};
  })}));
  const plan={selectionVersion:2,selectionId,selectionBinding:{request:s2nCopy(q),profileSignature,catalogVersion:catalog.version,packId:pack.id,weekReviewId:pack.weekReviewId,fingerprint:selection.fingerprint,repeatClass:selection.repeatClass,people:s2nCopy(nativePeople)},start,len:7,meals:q.meals,days};
  plan.selectionSeal=selectionV2NativeSeal(plan);
  s2nAssert(selectionV2NativeStructural(plan)==='safe','v2_native_plan');
  // Independently recalculate native display/storage rows, not server totals.
  const sums=Object.fromEntries(ids.map(id=>[id,{}])),unknown=Object.fromEntries(ids.map(id=>[id,new Set()]));
  for(let di=0;di<7;di++){
   const snap=selectionV2NativeSnapshot(plan,days[di],di,api);s2nAssert(snap?.date===s2nDate(start,di),'v2_native_day');
   for(const id of ids){const row=snap.people[id];s2nAssert(row?.filled===q.meals,'v2_native_day_members');
    for(const [k,value] of Object.entries(row.values)){s2nAssert(s2nNumber(value)&&value>=0,'v2_native_nutrient');sums[id][k]=(sums[id][k]||0)+value;if(row.missing?.[k])unknown[id].add(k);}
    const dayLimits=pmap.get(id).limits.filter(l=>l.period==='day');
    for(const l of dayLimits){const v=row.values[l.id];s2nAssert(nativeDefs.get(l.id)?.unit===l.unit&&!row.missing?.[l.id]&&s2nNumber(v)&&(l.min===undefined||v>=l.min||s2nNear(v,l.min))&&(l.max===undefined||v<=l.max||s2nNear(v,l.max)),'v2_native_daily_safety');}
   }
  }
  for(const id of ids){
   const n=nts.get(id),sum=sums[id];
   for(const k of ['kcal','p','f','c']){const lim=n.limits[k],v=sum[k];s2nAssert(s2nPositive(lim?.min)&&s2nPositive(lim?.max)&&lim.min<=lim.max&&!unknown[id].has(k)&&s2nNumber(v)&&(v>=lim.min*7||s2nNear(v,lim.min*7))&&(v<=lim.max*7||s2nNear(v,lim.max*7)),'v2_native_week_macros');}
   for(const l of pmap.get(id).limits.filter(x=>x.period==='week')){const v=sum[l.id];s2nAssert(nativeDefs.get(l.id)?.unit===l.unit&&!unknown[id].has(l.id)&&s2nNumber(v)&&(l.min===undefined||v>=l.min||s2nNear(v,l.min))&&(l.max===undefined||v<=l.max||s2nNear(v,l.max)),'v2_native_week_safety');}
  }
  return {ok:true,plan,shopping:selectionV2NativeRows(plan)};
 }catch(e){return {ok:false,code:String(e?.message||'v2_build_failed').slice(0,160)};}
}
function selectionV2NativeAccept(state,plan){
 try{
  s2nAssert(state.plan==null&&state.weeklyForecast==null&&!state.feed?.active,'v2_existing_plan');
  s2nAssert(selectionV2NativeStructural(plan)==='safe'&&selectionV2NativeProfileSignature(state)===plan.selectionBinding.profileSignature,'v2_stale_profile');
  s2nAssert(state.analytics?.days&&s2nObj(state.analytics.days),'v2_analytics_state');
  for(let i=0;i<7;i++){const date=s2nDate(plan.start,i);s2nAssert(!state.analytics.days[date]&&!state.analytics.plannedDays?.[date]&&!state.analytics.closedWeeklyDays?.[date]&&!state.analytics.closedSelectionV2Days?.[date],'v2_history_overlap');}
  return {ok:true,state:{...state,plan:s2nCopy(plan),ui:{...state.ui,tab:'plan',set:null,day:0,off:0}}};
 }catch(e){return {ok:false,code:e.message};}
}
function selectionV2NativeStatus(state,day,slot,status,today,safety){
 try{const p=state.plan;if(selectionV2NativeCurrentState(state,safety)!=='safe'||!Number.isInteger(day)||day<0||day>=7||!Number.isInteger(slot)||slot<0||slot>=p.meals||!['eaten','skipped'].includes(status)||!s2nISO(today)||s2nDate(p.start,day)>today||today>=s2nDate(p.start,7))return false;
  const sl=p.days[day].slots[slot];sl.status=sl.status===status?null:status;return true;
 }catch{return false;}
}
function selectionV2NativeClose(state,today,api){
 try{
  const p=state.plan;s2nAssert(selectionV2NativeStructural(p)==='safe'&&s2nISO(today)&&today>=s2nDate(p.start,7),'v2_close_not_due');
  const a=s2nCopy(state.analytics),records={...(state.closedSelectionV2History||{})};
  s2nAssert(s2nObj(a.days)&&!Object.hasOwn(records,p.selectionId),'v2_close_duplicate');a.plannedDays||={};a.closedSelectionV2Days||={};
  const closed=s2nCopy(p),counts={planned:0,eaten:0,skipped:0,unconfirmed:0};
  for(let i=0;i<7;i++){
   const date=s2nDate(p.start,i),day=p.days[i],prior=a.days[date];
   s2nAssert(!a.closedWeeklyDays?.[date]&&!a.closedSelectionV2Days[date]&&!a.plannedDays[date]&&(!prior||prior.selectionId===p.selectionId),'v2_close_overlap');
   const meta={selectionId:p.selectionId,date,closedOn:today,planned:p.meals,eaten:0,skipped:0,unconfirmed:0};
   for(const sl of closed.days[i].slots){const k=sl.status==='eaten'?'eaten':sl.status==='skipped'?'skipped':'unconfirmed';meta[k]++;if(k==='unconfirmed')sl.closureStatus='unconfirmed';}
   const planned={slots:day.slots.map(sl=>({...sl,status:null}))},ate={slots:day.slots.map(sl=>sl.status==='eaten'?sl:null)};
   const planSnap=selectionV2NativeSnapshot(p,planned,i,api);s2nAssert(planSnap?.date===date,'v2_planned_snapshot');a.plannedDays[date]={...planSnap,selectionId:p.selectionId,historyKind:'planned'};
   if(meta.eaten){const actual=selectionV2NativeSnapshot(p,ate,i,api);s2nAssert(actual?.date===date&&Object.values(actual.people).every(x=>x.filled===meta.eaten),'v2_actual_snapshot');a.days[date]={...actual,selectionId:p.selectionId,historyKind:'confirmed_consumed'};}else delete a.days[date];
   a.closedSelectionV2Days[date]=meta;closed.days[i].closedSelectionV2=meta;for(const k of Object.keys(counts))counts[k]+=meta[k];
  }
  records[p.selectionId]={selectionId:p.selectionId,packId:p.selectionBinding.packId,start:p.start,end:s2nDate(p.start,6),closedOn:today,...counts,fingerprint:p.selectionBinding.fingerprint,repeatClass:p.selectionBinding.repeatClass};
  // Keep the entire prior lastWeek if it was legacy; V2 menu history retained separately.
  const archive={...(state.selectionV2Archive||{}),[p.selectionId]:closed};
  const legacy=state.lastWeek&&state.lastWeek.selectionVersion!==2?[...(state.selectionV2LegacyHistory||[]),s2nCopy(state.lastWeek)]:state.selectionV2LegacyHistory||[];
  return {ok:true,state:{...state,analytics:a,closedSelectionV2History:records,selectionV2Archive:archive,selectionV2LegacyHistory:legacy,lastWeek:closed,plan:null,ui:{...state.ui,day:0,off:0}}};
 }catch(e){return {ok:false,code:e.message};}
}
export {selectionV2NativeProfileSignature,selectionV2NativeFactors,selectionV2NativeSeal,selectionV2NativeStructural,selectionV2NativeCurrentState,selectionV2NativeRows,selectionV2NativeSnapshot,selectionV2NativeBuild,selectionV2NativeAccept,selectionV2NativeStatus,selectionV2NativeClose};
