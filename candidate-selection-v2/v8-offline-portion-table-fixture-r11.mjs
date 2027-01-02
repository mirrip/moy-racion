// Source-only offline portion-table preview. No runtime optimizer, no provider, no persistence.
// A single prequalified seven-day class-per-member table; exact raw grams, same recipe ID.
import {canonicalSourceJSON,sourceDigest} from './r3-source-provenance-adapter-r3.1.mjs';
const MAC=['kcal','p','f','c'],ROLES={3:['breakfast','lunch','dinner'],4:['breakfast','lunch','snack','dinner']},R={breakfast:'b',lunch:'l',snack:'s',dinner:'d'};
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),token=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=512,hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),finite=x=>typeof x==='number'&&Number.isFinite(x),pos=x=>finite(x)&&x>0,near=(a,b)=>finite(a)&&finite(b)&&Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(a),Math.abs(b)),same=(a,b)=>canonicalSourceJSON(a)===canonicalSourceJSON(b),copy=x=>JSON.parse(canonicalSourceJSON(x)),assert=(ok,code)=>{if(!ok)throw Error(code)},exact=(x,k)=>obj(x)&&Object.keys(x).length===k.length&&k.every(a=>Object.hasOwn(x,a)),unique=x=>new Set(x).size===x.length,date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x,plusDate=(s,i)=>new Date(Date.parse(s+'T00:00:00Z')+i*86400000).toISOString().slice(0,10);
const pid=x=>token(x)&&/^v8_[a-z0-9_-]+$/.test(x),rid=x=>token(x)&&/^fresh_[a-z0-9_-]+$/.test(x),memberId=x=>token(x)&&x!=='all'&&x!=='prototype'&&!Object.hasOwn(Object.prototype,x);
function freeze(x){if(obj(x)||Array.isArray(x)){for(const v of Object.values(x))freeze(v);Object.freeze(x)}return x}function map(a,code){assert(Array.isArray(a),code);const m=new Map();for(const x of a){assert(token(x?.id)&&!m.has(x.id),code);m.set(x.id,x)}return m}
const bounds=b=>exact(b,['min','max'])&&pos(b.min)&&pos(b.max)&&b.min<=b.max,within=(x,b)=>finite(x)&&(x>=b.min||near(x,b.min))&&(x<=b.max||near(x,b.max));
const boundValue=(x,l)=>finite(x)&&(l.min===undefined||x>=l.min||near(x,l.min))&&(l.max===undefined||x<=l.max||near(x,l.max));
export async function createV8PortionTableFixture({releaseRef,verifyPinnedFixtureRelease,loadFixtureBundle,verifyFixtureProfile,api}={}){
 const ref=freeze(copy(releaseRef));
 assert(exact(ref,['releaseId','identityVersion','catalogDigest','recipeManifestDigest','portionTableDigest','recipePolicyDigest'])&&token(ref.releaseId)&&/^racion-ingredient-identity-v8-[a-f0-9]{64}$/.test(ref.identityVersion)&&['catalogDigest','recipeManifestDigest','portionTableDigest','recipePolicyDigest'].every(k=>hex(ref[k]))&&typeof verifyPinnedFixtureRelease==='function'&&typeof loadFixtureBundle==='function'&&typeof verifyFixtureProfile==='function'&&api?.data?.nutrients&&api?.dish&&api?.makeDay&&api?.aggregate,'portion_fixture_contract');
 const pin=freeze(copy(await verifyPinnedFixtureRelease()));assert(exact(pin,['status','syntheticOnly','activationAllowed','ref'])&&pin.status==='synthetic_fixture'&&pin.syntheticOnly===true&&pin.activationAllowed===false&&same(pin.ref,ref),'portion_fixture_only');
 const bundle=freeze(copy(await loadFixtureBundle()));
 assert(exact(bundle,['catalog','manifest','portionTable','recipePolicies'])&&await sourceDigest(bundle.catalog)===ref.catalogDigest&&await sourceDigest(bundle.manifest)===ref.recipeManifestDigest&&await sourceDigest(bundle.portionTable)===ref.portionTableDigest&&await sourceDigest(bundle.recipePolicies)===ref.recipePolicyDigest,'portion_bundle_digest');
 const {catalog,manifest,portionTable,recipePolicies}=bundle,defs=map(catalog.nutrients,'portion_defs'),nativeDefs=map(api.data.nutrients,'portion_native_defs'),products=map(catalog.products,'portion_products'),recipes=map(manifest.recipes,'portion_recipes'),packs=map(manifest.packs,'portion_packs');
 assert(catalog.identityVersion===ref.identityVersion&&catalog.carbohydrateBasis==='available_excludes_fiber'&&manifest.identityVersion===ref.identityVersion&&defs.size===67&&[...nativeDefs].every(([id,d])=>['met_cys','phe_tyr'].includes(id)||defs.get(id)?.unit===d.unit),'portion_native_units');
 assert([...products.keys()].every(pid)&&[...recipes.keys(),...packs.keys()].every(rid)&&Object.keys(recipePolicies).length===recipes.size,'portion_identity');
 for(const [id,p] of products){assert(token(p.name)&&finite(p.pricePerKg)&&p.pricePerKg>=0&&obj(p.values)&&Object.keys(p.values).length===defs.size&&[...defs.keys()].every(k=>Object.hasOwn(p.values,k)&&(p.values[k]===null||finite(p.values[k])&&p.values[k]>=0))&&[null,'nut','whole'].includes(p.portionClass)&&(p.wholeUnit===null&&p.portionClass!=='whole'||exact(p.wholeUnit,['gramsPerUnit','sourceRef'])&&pos(p.wholeUnit.gramsPerUnit)&&token(p.wholeUnit.sourceRef)),'portion_product')}
 for(const [id,r] of recipes){const p=recipePolicies[id];assert(token(r.title)&&Object.hasOwn(R,r.role)&&Array.isArray(r.ingredients)&&r.ingredients.length&&unique(r.ingredients.map(g=>g.productId))&&r.ingredients.every(g=>products.has(g.productId)&&pos(g.grams))&&Array.isArray(r.steps)&&r.steps.length&&token(p?.reviewId)&&bounds(p.massBounds)&&bounds(p.energyBounds)&&Array.isArray(p.componentIds)&&p.componentIds.length&&unique(p.componentIds)&&p.componentIds.every(token)&&Array.isArray(p.fixedUnits)&&unique(p.fixedUnits.map(u=>u.productId))&&Array.isArray(p.nutGroups),'portion_recipe_policy');
  assert(same(p.fixedUnits.map(u=>u.productId).sort(),r.ingredients.filter(g=>products.get(g.productId).portionClass==='whole').map(g=>g.productId).sort()),'portion_fixed_policy');
  for(const u of p.fixedUnits){const m=products.get(u.productId)?.wholeUnit;assert(r.ingredients.some(g=>g.productId===u.productId)&&Number.isInteger(u.count)&&u.count>0&&m&&near(u.gramsPerUnit,m.gramsPerUnit)&&u.sourceRef===m.sourceRef,'portion_fixed_policy')}
  const nuts=r.ingredients.filter(g=>products.get(g.productId).portionClass==='nut').map(g=>g.productId),covered=p.nutGroups.flatMap(g=>g.productIds);
  assert(unique(covered)&&same([...covered].sort(),nuts.sort())&&p.nutGroups.every(g=>Array.isArray(g.productIds)&&g.productIds.length&&bounds(g.bounds)&&g.bounds.min>=15&&g.bounds.max<=25),'portion_nut_policy');
 }
 for(const p of packs.values())assert(p.allergy==='none'&&[3,4].includes(p.mealsPerDay)&&p.days?.length===7&&p.days.every((d,i)=>d.day===i+1&&d.meals?.length===p.mealsPerDay&&ROLES[p.mealsPerDay].every(role=>d.meals.filter(m=>m.role===role&&recipes.get(m.recipeId)?.role===role).length===1)),'portion_pack_scope');
 assert(portionTable?.schema==='v8-offline-portion-table-fixture-v1'&&Array.isArray(portionTable.classes)&&portionTable.classes.length>0&&portionTable.classes.length<=12&&unique(portionTable.classes.map(c=>c.classId)),'portion_class_table');
 const classes=[...portionTable.classes].sort((a,b)=>a.profileBounds.energyMin-b.profileBounds.energyMin),validated=new Map();
 for(let ci=0;ci<classes.length;ci++){
  const c=classes[ci],b=c.profileBounds;assert(token(c.classId)&&token(c.reviewId)&&exact(b,['energyMin','energyMaxExclusive'])&&pos(b.energyMin)&&pos(b.energyMaxExclusive)&&b.energyMin<b.energyMaxExclusive&&(ci===0||classes[ci-1].profileBounds.energyMaxExclusive<=b.energyMin)&&obj(c.variantByRecipeId)&&obj(c.weeksByPackId),'portion_class_scope');
  const variants=new Map();
  for(const [id,v] of Object.entries(c.variantByRecipeId)){
   const r=recipes.get(id),p=recipePolicies[id];assert(r&&p&&v.recipeId===id&&token(v.variantId)&&token(v.reviewId)&&hex(v.variantDigest)&&await sourceDigest(Object.fromEntries(Object.entries(v).filter(([k])=>k!=='variantDigest')))===v.variantDigest&&Array.isArray(v.ingredients)&&v.ingredients.length===r.ingredients.length&&unique(v.ingredients.map(g=>g.productId))&&same(v.ingredients.map(g=>g.productId).sort(),r.ingredients.map(g=>g.productId).sort())&&v.ingredients.every(g=>pos(g.grams)&&g.unitBasis==='edible_input')&&same(v.fixedUnits,p.fixedUnits),'portion_variant_binding');
   const g=new Map(v.ingredients.map(q=>[q.productId,q.grams]));
   for(const u of p.fixedUnits)assert(near(g.get(u.productId),u.count*u.gramsPerUnit),'portion_fixed_unit');
   for(const n of p.nutGroups)assert(within(n.productIds.reduce((s,id)=>s+g.get(id),0),n.bounds),'portion_nut_range');
   const nutsTotal=p.nutGroups.flatMap(n=>n.productIds).reduce((s,id)=>s+g.get(id),0);assert(p.nutGroups.length===0?nutsTotal===0:within(nutsTotal,{min:15,max:25}),'portion_nut_total');
   assert(Array.isArray(v.componentPartition)&&same(v.componentPartition.map(x=>x.componentId),p.componentIds),'portion_component_partition');
   const componentSums={};for(const part of v.componentPartition){assert(Array.isArray(part.ingredients)&&part.ingredients.length&&unique(part.ingredients.map(x=>x.productId))&&part.ingredients.every(x=>g.has(x.productId)&&pos(x.grams)),'portion_component_partition');for(const x of part.ingredients)componentSums[x.productId]=(componentSums[x.productId]||0)+x.grams}
   assert(Object.keys(componentSums).length===g.size&&[...g].every(([id,q])=>near(componentSums[id],q)),'portion_component_partition');
   const mass=v.ingredients.reduce((s,x)=>s+x.grams,0),energy=v.ingredients.reduce((s,x)=>s+products.get(x.productId).values.kcal*x.grams/100,0);
   assert(v.ingredients.every(x=>MAC.every(k=>finite(products.get(x.productId).values[k])))&&within(mass,p.massBounds)&&within(energy,p.energyBounds),'portion_serving_bounds');
   variants.set(id,v);
  }
  for(const [id,week] of Object.entries(c.weeksByPackId)){
   const p=packs.get(id);assert(p&&Array.isArray(week)&&week.length===7&&week.every((d,i)=>d.day===i+1&&Array.isArray(d.meals)&&d.meals.length===p.mealsPerDay&&p.days[i].meals.every(m=>d.meals.filter(x=>x.role===m.role&&x.recipeId===m.recipeId&&x.variantId===variants.get(m.recipeId)?.variantId).length===1)),'portion_class_week');
   validated.set(c.classId+'|'+id,{c,variants,week});
  }
 }
 return Object.freeze({syntheticOnly:true,activationAllowed:false,canPersist:false,async preview({packId,expectedNativePeople,deriveNativePeople,localState,start}={}){
  try{
   const people=freeze(copy(expectedNativePeople)),state=copy(localState);assert(date(start)&&typeof deriveNativePeople==='function'&&people.length>=1&&people.length<=5&&people.every(p=>memberId(p.id))&&unique(people.map(p=>p.id))&&same(people.map(p=>p.id),state.people.map(p=>p.id))&&same(deriveNativePeople(localState),people),'portion_stale_profile');
   assert(!state.plan&&!state.weeklyForecast&&!state.feed?.active,'portion_existing_plan');for(let i=0;i<7;i++){const day=plusDate(start,i);assert(!state.analytics?.days?.[day]&&!state.analytics?.plannedDays?.[day]&&!state.analytics?.closedSelectionV2Days?.[day]&&!state.analytics?.closedWeeklyDays?.[day],'portion_history_overlap')}
   const profileDigest=await sourceDigest(people),proof=freeze(copy(await verifyFixtureProfile({people,profileDigest,releaseRef:ref})));
   assert(proof?.status==='synthetic_fixture'&&proof.syntheticOnly===true&&proof.activationAllowed===false&&same(proof.releaseRef,ref)&&proof.profileDigest===profileDigest&&same(proof.nativePeople,people)&&proof.allergy==='none'&&proof.requiresSpecialDiet===false&&Array.isArray(proof.legacyRestrictions)&&proof.legacyRestrictions.length===0&&Array.isArray(proof.members)&&same(proof.members.map(m=>m.id),people.map(p=>p.id))&&proof.members.every(m=>m.requirementsComplete===true&&m.requiresSpecialDiet===false&&Array.isArray(m.allergyGroups)&&m.allergyGroups.length===0&&Array.isArray(m.limits)&&m.limits.every(l=>obj(l)&&defs.get(l.id)?.unit===l.unit&&['day','week'].includes(l.period)&&(l.min!==undefined||l.max!==undefined)&&(l.min===undefined||finite(l.min)&&l.min>=0)&&(l.max===undefined||finite(l.max)&&l.max>0)&&(l.min===undefined||l.max===undefined||l.min<=l.max))),'portion_profile_proof');
   const pack=packs.get(packId);assert(pack,'portion_pack_scope');
   // Exactly one disjoint prequalified class lookup per member. No nearest or alternative search.
   const selected=new Map();for(const m of people){const e=m.targets?.kcal,c=classes.find(c=>e>=c.profileBounds.energyMin&&e<c.profileBounds.energyMaxExclusive),review=validated.get(c?.classId+'|'+packId);assert(pos(e)&&review,'portion_class_unavailable');selected.set(m.id,review)}
   const sums=Object.fromEntries(people.map(m=>[m.id,Object.fromEntries([...defs].map(([k])=>[k,{v:0,missing:false}]))])),daily={},calendar=[],shopping=new Map();
   for(let di=0;di<7;di++){
    const slots=[],day=plusDate(start,di),perMemberSlots=new Map(people.map(m=>[m.id,[]])),expected=Object.fromEntries(people.map(m=>[m.id,Object.fromEntries([...defs].map(([k])=>[k,{v:0,missing:false}]))]));
    for(const role of ROLES[pack.mealsPerDay]){
     const recipe=recipes.get(pack.days[di].meals.find(m=>m.role===role).recipeId),memberRows=[],familyGrams=new Map();
     for(const m of people){const cl=selected.get(m.id),w=cl.week[di].meals.find(x=>x.role===role),v=cl.variants.get(recipe.id);assert(w.variantId===v.variantId&&w.recipeId===recipe.id,'portion_variant_scope');
      const ing=v.ingredients.map(g=>{const p=products.get(g.productId),u=v.fixedUnits.find(u=>u.productId===p.id);const c=familyGrams.get(p.id)||{id:p.id,name:p.name,grams:0,wholeCount:0,wholeSource:u?.sourceRef??null};c.grams+=g.grams;if(u&&c.wholeSource===u.sourceRef&&c.wholeCount!==null)c.wholeCount+=u.count;else c.wholeCount=null;familyGrams.set(p.id,c);
       const shop=shopping.get(p.id)||{id:p.id,name:p.name,grams:0,pricePerKg:p.pricePerKg,wholeCount:0,wholeSource:u?.sourceRef??null};shop.grams+=g.grams;if(u&&shop.wholeSource===u.sourceRef&&shop.wholeCount!==null)shop.wholeCount+=u.count;else shop.wholeCount=null;shopping.set(p.id,shop);
       for(const [k] of defs){const z=expected[m.id][k],n=p.values[k];if(n===null)z.missing=true;else{z.v+=n*g.grams/100;assert(finite(z.v),'portion_arithmetic')}}
       return {id:p.id,name:p.name,g:g.grams,unit:'g',price:p.pricePerKg,nutrients:p.values,wholeCount:u?.count??null,wholeSource:u?.sourceRef??null};});
      const dish={id:recipe.id,name:recipe.title,types:R[role],steps:recipe.steps,nutrientsFromProducts:true,ing};const n=api.dish(dish);assert(MAC.every(k=>n.known[k]===true&&finite(n.values[k])),'portion_macro_unknown');
      perMemberSlots.get(m.id).push({dish,status:null});memberRows.push({memberId:m.id,classId:cl.c.classId,variantId:v.variantId,variantDigest:v.variantDigest,recipeId:recipe.id,ingredientGrams:v.ingredients,wholeUnits:v.fixedUnits,componentPartition:v.componentPartition,servingGrams:ing.reduce((s,x)=>s+x.g,0)});
     }
     slots.push({role,recipeId:recipe.id,memberRows,familyIngredients:[...familyGrams.values()]});
    }
    const row={date:day,meals:pack.mealsPerDay,people:{}};
    for(const m of people){const snap=api.makeDay({slots:perMemberSlots.get(m.id)},day,[m],{targets:p=>p.targets,limits:p=>p.limits,factors:()=>[1],addons:[]},pack.mealsPerDay),a=snap.people[m.id],exp=expected[m.id];assert(snap.date===day&&a.filled===pack.mealsPerDay,'portion_native_day');
     for(const [k] of defs){assert(near(a.values[k],exp[k].v)&&!!a.missing?.[k]===exp[k].missing,'portion_native_parity');const t=sums[m.id][k];t.v+=exp[k].v;t.missing||=exp[k].missing;assert(finite(t.v),'portion_arithmetic')}
     for(const l of proof.members.find(x=>x.id===m.id).limits.filter(l=>l.period==='day'))assert(!exp[l.id].missing&&boundValue(exp[l.id].v,l),'portion_daily_hard');row.people[m.id]=a;
    }
    daily[day]=row;calendar.push({date:day,slots});
   }
   for(const m of people){for(const k of MAC){const b=m.limits[k],z=sums[m.id][k];assert(pos(b?.min)&&pos(b?.max)&&b.min<=b.max&&!z.missing&&within(z.v,{min:b.min*7,max:b.max*7}),'portion_week_macro')}for(const l of proof.members.find(x=>x.id===m.id).limits.filter(l=>l.period==='week')){const z=sums[m.id][l.id];assert(!z.missing&&boundValue(z.v,l),'portion_week_hard')}}
   const aggregates={};for(const id of ['all',...people.map(p=>p.id)]){const a=api.aggregate(daily,start,plusDate(start,6),id),members=id==='all'?people:people.filter(p=>p.id===id);assert(a.days===7&&a.first===start,'portion_aggregate_calendar');for(const [k] of defs)assert(near(a.values[k],members.reduce((s,m)=>s+sums[m.id][k].v,0))&&!!a.missing?.[k]===members.some(m=>sums[m.id][k].missing),'portion_aggregate_parity');aggregates[id]=a}
   const rows=[...shopping.values()].map(x=>({...x,cost:x.grams*x.pricePerKg/1000})),totalCost=rows.reduce((s,x)=>s+x.cost,0);assert(finite(totalCost)&&rows.every(r=>pos(r.grams)),'portion_shopping');
   const binding={releaseRef:ref,packId,profileDigest,proofDigest:await sourceDigest(proof),start,memberClasses:people.map(p=>({memberId:p.id,classId:selected.get(p.id).c.classId})),calendarDigest:await sourceDigest(calendar)},bindingDigest=await sourceDigest(binding);assert(same(localState,state)&&same(deriveNativePeople(localState),people),'portion_stale_profile');
   return freeze({ok:true,kind:'v8-portions-preview-fixture-v1',binding,bindingDigest,calendar,daily,aggregates,shopping:{rows,totalCost},syntheticOnly:true,activationAllowed:false,canPersist:false});
  }catch(e){return freeze({ok:false,code:String(e?.message||'portion_preview_failed').slice(0,160),activationAllowed:false,canPersist:false})}
 }});
}
