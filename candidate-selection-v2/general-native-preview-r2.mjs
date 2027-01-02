// General candidate native preview. No state writer; deliberately not a V2 Plan shape.
import {makeGeneralNativeBridgeInput,getGeneralNativeReviewedDetails} from './general-lane-e2e-candidate-r1.1.mjs';
import {canonicalSourceJSON,sourceDigest} from './r3-source-provenance-adapter-r3.1.mjs';
const CAP='general-composition-v1',obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),finite=x=>typeof x==='number'&&Number.isFinite(x),pos=x=>finite(x)&&x>0,token=x=>typeof x==='string'&&x.trim()&&x.length<=512,near=(a,b)=>finite(a)&&finite(b)&&Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(a),Math.abs(b)),same=(a,b)=>canonicalSourceJSON(a)===canonicalSourceJSON(b),copy=x=>JSON.parse(canonicalSourceJSON(x)),assert=(ok,code)=>{if(!ok)throw Error(code)},date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x,plusDate=(s,i)=>new Date(Date.parse(s+'T00:00:00Z')+i*86400000).toISOString().slice(0,10);
const roles={3:['breakfast','lunch','dinner'],4:['breakfast','lunch','snack','dinner']},roleId={breakfast:'b',lunch:'l',snack:'s',dinner:'d'},macros=['kcal','p','f','c'];
function freeze(x){if(obj(x)||Array.isArray(x)){for(const v of Object.values(x))freeze(v);Object.freeze(x)}return x}
function map(a,code){assert(Array.isArray(a),code);const m=new Map();for(const x of a){assert(token(x?.id)&&!m.has(x.id),code);m.set(x.id,x)}return m}
function gate(state,start,q){
 assert(obj(state)&&state.plan==null&&state.weeklyForecast==null&&!state.feed?.active,'general_existing_plan');
 const st=state.settings,p=st?.selectionV2;
 assert(obj(st)&&st.diet==='all'&&Array.isArray(st.allergens)&&st.allergens.length===0&&Array.isArray(st.forbidden)&&st.forbidden.length===0&&obj(st.medical)&&Object.values(st.medical).every(v=>v===false)&&(!state.marks?.allergy||Array.isArray(state.marks.allergy)&&state.marks.allergy.length===0)&&p?.version===2&&p.allergen==='none'&&p.meals===q?.meals&&p.priceTier===q?.tier&&p.cuisine===q?.style,'general_native_local_scope');
 for(let i=0;i<7;i++){const d=plusDate(start,i);assert(!state.analytics?.days?.[d]&&!state.analytics?.plannedDays?.[d]&&!state.analytics?.closedSelectionV2Days?.[d]&&!state.analytics?.closedWeeklyDays?.[d],'general_history_overlap')}
}
export async function makeGeneralNativePreview({verifiedPlan,expectedBinding,expectedNativePeople,deriveNativePeople,localState,start,api}={}){
 try{
  assert(typeof deriveNativePeople==='function'&&date(start)&&api?.dish&&api?.makeDay&&api?.aggregate&&api?.data?.nutrients,'general_native_contract');
  const expected=copy(expectedBinding),people=copy(expectedNativePeople),state=copy(localState);gate(state,start,expected.selector);assert(same(deriveNativePeople(localState),people),'general_native_stale_profile');
  const x=await makeGeneralNativeBridgeInput(verifiedPlan),details=getGeneralNativeReviewedDetails(verifiedPlan),b=x.binding,q=b.selector,profile=verifiedPlan.verifiedProfile.profile;
  assert(x.admissionMode===CAP&&x.canPersist===false&&x.activationAllowed===false&&details.canPersist===false&&same(b,expected)&&await sourceDigest(b)===x.capabilityDigest,'general_native_binding');
  assert(q.allergen==='none'&&q.allergenIds.length===0&&profile.allergy==='none'&&profile.eligibilityReviewed===true&&profile.requiresSpecialDiet===false&&profile.legacyRestrictions.length===0&&profile.members.every(m=>m.requiresSpecialDiet===false&&m.requirementsComplete===true&&m.allergyGroups.length===0)&&people.length>=1&&people.length<=5&&same(people,verifiedPlan.verifiedProfile.nativePeople)&&same(people.map(p=>p.id),b.memberIds),'general_native_scope');
  assert(state.people?.length===people.length&&same(state.people.map(p=>p.id),b.memberIds),'general_native_roster');
  const cat=x.sourceCatalog,rev=x.reviewByProductId,defs=map(cat.nutrients,'general_defs'),nativeDefs=map(api.data.nutrients,'general_native_defs'),raw=map(cat.products,'general_products'),recipes=map(details.recipeDetails,'general_recipes');
  assert(cat.capability===CAP&&cat.nutrients.length===67&&await sourceDigest(cat.sourceRegistry)===cat.sourceAdmission.sourceRegistryDigest&&await sourceDigest({catalog:cat,reviewByProductId:rev})===b.conversionDigest,'general_native_catalog_digest');
  for(const [id,n] of nativeDefs)if(!['met_cys','phe_tyr'].includes(id))assert(defs.get(id)?.unit===n.unit,'general_native_units');
  assert(details.pack.id===b.packId&&details.weekReviewId===b.weekReviewId&&details.pack.allergy==='none'&&details.pack.mealsPerDay===q.meals&&details.pack.tier===q.tier&&details.pack.style===q.style&&details.pack.days.length===7&&b.dayMeals.length===7,'general_native_pack');
  const src=cat.sourceRegistry,checked=new Map(),products=new Map(),sums=Object.fromEntries(people.map(p=>[p.id,{}])),unknown=Object.fromEntries(people.map(p=>[p.id,new Set()])),daily={},shopping=new Map(),calendar=[];
  async function record(ref,kind,pid){assert(typeof ref==='string'&&ref.startsWith('sha256:'),'general_native_source_ref');let r=checked.get(ref);if(!r){r=src[ref];assert(obj(r)&&'sha256:'+await sourceDigest(r)===ref,'general_native_source_digest');checked.set(ref,r)}assert(r.kind===kind&&r.productId===pid,'general_native_source_kind');return r}
  async function ingredient(g){
   let p=products.get(g.productId);if(!p){
    const row=raw.get(g.productId),v=rev[g.productId];assert(row&&v&&v.capability===CAP&&v.allergensComplete===false&&row.allergensComplete===false&&Number.isSafeInteger(row.allergens)&&row.allergens>=0&&row.allergens<=2047&&row.compositionRef===v.compositionRef&&token(row.name)&&finite(row.pricePerKg)&&row.pricePerKg>=0&&Object.keys(row.values).length===defs.size,'general_native_product');
    const ir=await record(v.identityRef,'identity',row.id),cr=await record(v.compositionRef,'direct-composition-not-label',row.id),pr=await record(row.priceSource,'price',row.id);
    assert(ir.foodForm===row.foodForm&&ir.active===true&&ir.archived===false&&cr.foodForm===row.foodForm&&cr.directMask===row.allergens&&pr.pricePerKg===row.pricePerKg&&pr.region===row.priceRegion&&pr.date===row.priceDate,'general_native_product_identity');
    if(row.allergenSource!==null){const lr=await record(row.allergenSource,'reported-label-source-not-complete-review',row.id);assert(lr.status===row.allergenReview,'general_native_label')}
    const nutrients={};
    for(const [id,def] of defs){assert(Object.hasOwn(row.values,id),'general_native_nutrient_missing');const val=row.values[id];assert(val===null||finite(val)&&val>=0,'general_native_nutrient');if(val===null)assert(!Object.hasOwn(v.nutrientSources,id),'general_native_false_zero');else{const nr=await record(v.nutrientSources[id],'nutrient-field',row.id);assert(nr.nutrientId===id&&nr.unit===def.unit&&nr.value===val,'general_native_nutrient_proof')}nutrients[id]=val}
    p={id:row.id,name:row.name,unit:'g',price:row.pricePerKg,nutrients,admissionMode:CAP,allergensComplete:false,allergenMask:row.allergens,allergenReview:row.allergenReview,allergenSource:row.allergenSource,compositionRef:v.compositionRef,identityRef:v.identityRef,nutrientSources:v.nutrientSources,priceSource:row.priceSource};products.set(row.id,p)
   }
   assert(pos(g.grams),'general_native_grams');return {...p,g:g.grams}
  }
  for(let di=0;di<7;di++){
   const reviewed=details.pack.days[di],day=b.dayMeals[di],slots=[];
   assert(day.day===di+1&&reviewed.day===di+1&&day.meals.length===q.meals&&same(day.meals.map(m=>[m.role,m.recipeId]),reviewed.meals.map(m=>[m.role,m.recipeId])),'general_native_calendar');
   for(const role of roles[q.meals]){
    const m=day.meals.find(z=>z.role===role),r=recipes.get(m?.recipeId);assert(r?.role===role&&token(r.reviewId)&&token(r.title)&&pos(r.totalMinutes)&&Array.isArray(r.steps)&&r.steps.length&&same(m.memberPortions.map(p=>p.memberId),b.memberIds),'general_native_recipe');
    let mass=0;const ing=[];for(const g of r.ingredients){mass+=g.grams;ing.push(await ingredient(g))}assert(near(mass,r.servingGrams),'general_native_mass');
    const factors=[];
    for(const p of m.memberPortions){assert(pos(p.scale)&&p.ingredients.length===ing.length,'general_native_portion');factors.push(p.scale);for(let i=0;i<ing.length;i++){const a=ing[i],g=p.ingredients[i];assert(g.productId===a.id&&near(g.grams,a.g*p.scale)&&g.allergensComplete===false&&g.allergenMask===a.allergenMask&&g.allergenReview===a.allergenReview&&g.allergenSource===a.allergenSource&&g.compositionRef===a.compositionRef&&g.identityRef===a.identityRef&&same(g.nutrientSources,a.nutrientSources),'general_native_portion_binding');const old=shopping.get(a.id)||{id:a.id,name:a.name,grams:0,pricePerKg:a.price,priceSource:a.priceSource};old.grams+=g.grams;assert(pos(old.grams),'general_native_purchase');shopping.set(a.id,old)}}
    const dish={id:r.id,name:r.title,types:roleId[role],time:r.totalMinutes,steps:r.steps,selectionQualityReviewId:r.reviewId,selectionActiveMinutes:r.activeMinutes,nutrientsFromProducts:true,ing};
    const n=api.dish(dish);assert(macros.every(k=>n.known[k]===true&&finite(n.values[k])&&n.values[k]>=0),'general_native_macro_unknown');dish.nutritionMissing=Object.keys(n.known).filter(k=>!n.known[k]);slots.push({dish,status:null,factors});
   }
   const d=plusDate(start,di),snap=api.makeDay({slots},d,people,{targets:p=>p.targets,limits:p=>p.limits,factors:(_,i)=>slots[i].factors,addons:[]},q.meals);
   assert(snap.date===d,'general_native_date');
   for(const p of people){const row=snap.people[p.id],engine=x.adapted.people.find(v=>v.id===p.id)?.daily?.[di];assert(row?.filled===q.meals&&engine,'general_native_snapshot');for(const [k,v] of Object.entries(row.values)){assert(finite(v)&&v>=0,'general_native_arithmetic');sums[p.id][k]=(sums[p.id][k]||0)+v;assert(finite(sums[p.id][k]),'general_native_arithmetic');if(row.missing?.[k])unknown[p.id].add(k);if(defs.has(k)){const e=engine[k];assert(e?.unit===defs.get(k).unit&&!!row.missing?.[k]===(e.value===null)&&near(e.knownSubtotal,v)&&(e.value===null||near(e.value,v)),'general_native_engine_parity')}}
    for(const l of profile.members.find(v=>v.id===p.id).limits.filter(l=>l.period==='day'))assert(nativeDefs.get(l.id)?.unit===l.unit&&!row.missing?.[l.id]&&finite(row.values[l.id])&&(l.min===undefined||row.values[l.id]>=l.min||near(row.values[l.id],l.min))&&(l.max===undefined||row.values[l.id]<=l.max||near(row.values[l.id],l.max)),'general_native_daily_hard');
   }daily[d]=snap;calendar.push({date:d,meals:slots.map(sl=>({dish:sl.dish,factors:sl.factors}))});
  }
  for(const p of people){
   for(const k of macros){const v=sums[p.id][k],l=p.limits[k];assert(pos(l?.min)&&pos(l?.max)&&l.min<=l.max&&!unknown[p.id].has(k)&&finite(v)&&(v>=l.min*7||near(v,l.min*7))&&(v<=l.max*7||near(v,l.max*7)),'general_native_week_macros')}
   for(const l of profile.members.find(v=>v.id===p.id).limits.filter(l=>l.period==='week')){const v=sums[p.id][l.id];assert(nativeDefs.get(l.id)?.unit===l.unit&&!unknown[p.id].has(l.id)&&finite(v)&&(l.min===undefined||v>=l.min||near(v,l.min))&&(l.max===undefined||v<=l.max||near(v,l.max)),'general_native_week_hard')}
  }
  const rows=[...shopping.values()].map(x=>({...x,cost:x.grams*x.pricePerKg/1000})).sort((a,b)=>a.name.localeCompare(b.name,'ru')),totalCost=rows.reduce((s,x)=>s+x.cost,0);
  assert(finite(totalCost)&&near(totalCost,x.adapted.totalCost)&&rows.length===x.adapted.purchases.length&&rows.every(r=>near(r.grams,x.adapted.purchases.find(p=>p.productId===r.id)?.grams)),'general_native_shopping_parity');
  const aggregates=Object.fromEntries(['all',...b.memberIds].map(id=>[id,api.aggregate(daily,start,plusDate(start,6),id)]));
  for(const [id,a] of Object.entries(aggregates)){const engine=id==='all'?x.adapted.familyNutrition:x.adapted.people.find(p=>p.id===id)?.totals;
   assert(a?.days===7&&a.first===start&&engine,'general_native_aggregate_calendar');
   for(const [k,unit] of defs){const e=engine[k];assert(e?.unit===unit.unit&&!!a.missing?.[k]===(e.value===null)&&near(a.values?.[k],e.knownSubtotal)&&(e.value===null||near(a.values[k],e.value)),'general_native_aggregate_parity')}
  }
  // Recheck local state after awaits; never write a receipt, status, plan, history, or any other state.
  assert(same(localState,state),'general_native_local_state_changed');gate(localState,start,q);assert(same(deriveNativePeople(localState),people),'general_native_stale_profile');
  return freeze({ok:true,kind:'general-native-preview-v1',admissionMode:CAP,proofStatus:x.proofStatus,capabilityDigest:x.capabilityDigest,start,end:plusDate(start,6),calendar,daily,aggregates,shopping:{rows,totalCost},certified:false,activationAllowed:false,canPersist:false});
 }catch(e){return freeze({ok:false,code:String(e?.message||'general_native_failure').slice(0,160),activationAllowed:false,canPersist:false})}
}
