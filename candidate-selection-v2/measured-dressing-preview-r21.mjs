// Candidate-only measured salad dressing preview. No network, persistence, or accepted meal mutation.
import {selectionV2NativeBuild,selectionV2NativeStructural,selectionV2NativeSeal,selectionV2NativeSnapshot,selectionV2NativeRows,selectionV2NativeFactors} from './native-plan.mjs';
export const DRESSING_OPTIONS=Object.freeze({
 plain:Object.freeze({label:'Без заправки',addition:null}),
 sunflower_oil_7:Object.freeze({label:'Подсолнечное масло',addition:Object.freeze({id:'sunoil',grams:7})}),
 olive_oil_7:Object.freeze({label:'Оливковое масло',addition:Object.freeze({id:'oliveoil',grams:7})}),
 sour_cream_15_20:Object.freeze({label:'Сметана 15%',addition:Object.freeze({id:'sourcream',grams:20})})
});
const BASE_DRESSING_IDS=Object.freeze(['sunoil','oliveoil','sourcream','yogurt']);
// Defensive schema limits on nominal recipe quantities, not nutritional targets.
const MAX_NOMINAL_GRAMS=2000,MAX_RECIPE_GRAMS=5000;
const MASK={none:0,milk:3,egg:4,nuts:24,fish:96},ROLES={3:['breakfast','lunch','dinner'],4:['breakfast','lunch','snack','dinner']};
const ROLE_LABEL={breakfast:'Завтрак',lunch:'Обед',snack:'Перекус',dinner:'Ужин'};
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),text=x=>typeof x==='string'&&x.trim()&&x.length<=512,num=x=>typeof x==='number'&&Number.isFinite(x),pos=x=>num(x)&&x>0;
const clone=x=>JSON.parse(JSON.stringify(x)),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),req=(x,m)=>{if(!x)throw Error(m)};
const near=(a,b)=>num(a)&&num(b)&&Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(a),Math.abs(b));
const own=(o,k)=>Object.hasOwn(o,k),unique=a=>new Set(a).size===a.length,hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const map=(a,why)=>{req(Array.isArray(a),why);const m=new Map;for(const x of a){req(obj(x)&&text(x.id)&&!m.has(x.id),why);m.set(x.id,x);}return m;};
async function digestDefault(raw){req(globalThis.crypto?.subtle,'digest_unavailable');return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw)))].map(x=>x.toString(16).padStart(2,'0')).join('');}
function recipeIngredients(recipe){
 const a=recipe?.ingredients;req(Array.isArray(a)&&a.length&&a.every(i=>text(i.productId)&&pos(i.grams)&&i.grams<=MAX_NOMINAL_GRAMS)&&unique(a.map(i=>i.productId))&&a.reduce((sum,i)=>sum+i.grams,0)<=MAX_RECIPE_GRAMS,'invalid_variant_ingredients');return Object.fromEntries(a.map(i=>[i.productId,i.grams]));
}
function sameRecipeIngredients(dict,recipe){
 const q=recipeIngredients(recipe),ks=Object.keys(dict);return ks.length===Object.keys(q).length&&ks.every(k=>own(q,k)&&q[k]===dict[k]);
}
function reviewedRecipe(recipe,role,reviewId){
 req(recipe?.catalog==='standard'&&recipe.role===role&&recipe.qualityReviewId===reviewId&&text(reviewId)&&text(recipe.id)&&text(recipe.title)&&Array.isArray(recipe.steps)&&recipe.steps.length&&recipe.steps.every(x=>typeof x==='string'&&x.trim())&&pos(recipe.activeMinutes)&&pos(recipe.totalMinutes)&&recipe.totalMinutes>=recipe.activeMinutes&&pos(recipe.servingGrams),'variant_recipe_unreviewed');
 const q=recipeIngredients(recipe);req(near(Object.values(q).reduce((a,b)=>a+b,0),recipe.servingGrams),'variant_serving_mass');
 const lo=role==='breakfast'?10:role==='snack'?0:20,hi=role==='breakfast'?30:role==='snack'?20:60;
 req(recipe.totalMinutes>=lo&&recipe.totalMinutes<=hi&&obj(recipe.portionScale)&&pos(recipe.portionScale.min)&&pos(recipe.portionScale.max)&&recipe.portionScale.min<=1&&recipe.portionScale.max>=1,'variant_portion_time_review');
}
function sourceIngredient(id,g,index,raw,defs,mask){
 const p=raw.get(id),v=index.getProduct(id);
 req(p&&v&&v.allergensComplete===true&&p.allergenReview==='verified'&&text(p.name)&&obj(p.values)&&Number.isSafeInteger(p.allergens)&&p.allergens>=0&&p.allergens===v.allergenMask&&text(p.allergenSource)&&p.allergenSource===v.allergenSource&&!(p.allergens&mask)&&num(p.pricePerKg)&&p.pricePerKg>=0&&text(p.priceSource)&&text(p.priceRegion)&&text(p.priceDate),'dressing_product_review_or_allergy');
 const ns=map(v.nutrients,'dressing_review_nutrients'),nutrients={};
 for(const [k,d] of defs){const n=ns.get(k),value=p.values[k];req(n&&n.unit===d.unit&&(value===null||num(value)&&value>=0)&&n.valuePer100g===value&&(value===null||text(n.source)),'dressing_source_mismatch');nutrients[k]=value;}
 req(ns.size===defs.size,'dressing_nutrient_scope');
 const a={id:p.id,name:p.name,cat:typeof p.category==='string'?p.category:'Продукты',unit:'g',price:p.pricePerKg,nutrients,
 selectionPriceSource:p.priceSource,selectionPriceRegion:p.priceRegion,selectionPriceDate:p.priceDate,selectionAllergenMask:p.allergens,selectionAllergenSource:p.allergenSource,
 selectionNutrientSources:Object.fromEntries([...ns].filter(([,n])=>n.valuePer100g!==null).map(([id,n])=>[id,n.source]))};
 for(const k of ['kcal','p','f','c','fib','na','vc','va','ca','fe','mg','k','b12','fol','n3'])a[k]=own(nutrients,k)?nutrients[k]:null;
 a.d=nutrients.vd??null;a.g=g;return a;
}
function bound(value,lim){return num(value)&&value>=0&&(lim.min===undefined||value>=lim.min||near(value,lim.min))&&(lim.max===undefined||value<=lim.max||near(value,lim.max));}
function validateWeek(plan,profile,api,native){
 const b=plan.selectionBinding,ids=b.people.map(x=>x.id),pmap=map(profile.members,'dressing_profile'),defs=map(api.data.nutrients,'dressing_native_defs');
 req(ids.length===pmap.size&&ids.every(id=>pmap.has(id)),'dressing_family_scope');
 const sums=Object.fromEntries(ids.map(id=>[id,{}])),unknown=Object.fromEntries(ids.map(id=>[id,new Set()]));
 for(let di=0;di<7;di++){
  const snap=native.snapshot(plan,plan.days[di],di,api);
  for(const id of ids){const row=snap?.people?.[id],p=pmap.get(id);req(row?.filled===plan.meals&&obj(row.values)&&Array.isArray(p.limits),'dressing_native_day_members');
   for(const [k,v] of Object.entries(row.values)){req(num(v)&&v>=0,'dressing_native_nutrient');sums[id][k]=(sums[id][k]||0)+v;if(row.missing?.[k])unknown[id].add(k);}
   for(const l of p.limits.filter(l=>l.period==='day'))req(defs.get(l.id)?.unit===l.unit&&!row.missing?.[l.id]&&bound(row.values[l.id],l),'dressing_daily_safety');
  }
 }
 for(const n of b.people){const id=n.id,sum=sums[id];
  for(const k of ['kcal','p','f','c']){const lim=n.limits[k];req(pos(lim?.min)&&pos(lim?.max)&&lim.min<=lim.max&&!unknown[id].has(k)&&bound(sum[k],{min:lim.min*7,max:lim.max*7}),'dressing_week_macros');}
  for(const l of pmap.get(id).limits.filter(l=>l.period==='week'))req(defs.get(l.id)?.unit===l.unit&&!unknown[id].has(l.id)&&bound(sum[l.id],l),'dressing_week_safety');
 }
}
const DEFAULT_NATIVE={build:selectionV2NativeBuild,structure:selectionV2NativeStructural,seal:selectionV2NativeSeal,snapshot:selectionV2NativeSnapshot,rows:selectionV2NativeRows,factors:selectionV2NativeFactors};
/* Trusted provider verifies policy/group docs from independently approved pinned
 release, not user input. This module reruns baseline native build itself. */
export async function createMeasuredDressingPreview({baselineArgs,policy,groups,variantRecipes,verifyTrustedPolicy,digest=digestDefault,isCurrent=()=>true,native=DEFAULT_NATIVE}){
 try{
  req(typeof verifyTrustedPolicy==='function'&&typeof digest==='function'&&typeof isCurrent==='function','dressing_trust_required');
  const base=native.build(baselineArgs);req(base?.ok===true,'dressing_baseline_invalid');
  const initial=clone(base.plan),{index,api}=baselineArgs,catalog=clone(baselineArgs.catalog),profile=clone(baselineArgs.profile);policy=clone(policy);groups=clone(groups);variantRecipes=clone(variantRecipes);
  const b=initial.selectionBinding,q=b.request,pack=index.getPack(b.packId),roles=ROLES[initial.meals],mask=MASK[q.allergen];
  req(native.structure(initial)==='safe'&&!b.dressingChoices&&initial.days.every(d=>!d.closedSelectionV2&&d.slots.every(sl=>sl.status===null&&!sl.closureStatus)),'dressing_preaccept_only');
  req(obj(policy)&&policy.version===1&&policy.approved===true&&text(policy.reviewId)&&policy.packId===b.packId&&policy.weekReviewId===b.weekReviewId&&policy.catalogVersion===b.catalogVersion&&policy.mode==='independent-exact-native-revalidate'&&Array.isArray(policy.slots)&&policy.slots.length>0&&policy.slots.length<=28,'dressing_policy_scope');
  const trusted=await verifyTrustedPolicy({policy:clone(policy),groups:clone(groups),variantRecipes:clone(variantRecipes),packId:b.packId,weekReviewId:b.weekReviewId,catalogVersion:b.catalogVersion});
  req(trusted?.ok===true&&trusted.reviewId===policy.reviewId&&trusted.catalogVersion===b.catalogVersion&&isCurrent(),'dressing_policy_unverified_or_stale');
  const raw=map(catalog.products,'dressing_catalog'),defs=map(catalog.nutrients,'dressing_defs'),registry=map(groups,'dressing_groups'),variantIndex=map(variantRecipes,'dressing_variant_recipe_docs'),slots=new Map;
  for(const binding of policy.slots){
   req(Number.isInteger(binding.day)&&binding.day>=1&&binding.day<=7&&roles.includes(binding.role)&&text(binding.groupId)&&text(binding.baseRecipeId)&&Array.isArray(binding.allowedOptionIds)&&unique(binding.allowedOptionIds)&&binding.allowedOptionIds.includes('plain')&&binding.allowedOptionIds.every(x=>own(DRESSING_OPTIONS,x)),'dressing_policy_slot');
   const di=binding.day-1,j=roles.indexOf(binding.role),key=di+':'+j,sl=initial.days[di].slots[j],group=registry.get(binding.groupId);
   req(!slots.has(key)&&sl.dish.id===binding.baseRecipeId&&pack.days[di].meals.find(m=>m.role===binding.role)?.recipeId===binding.baseRecipeId,'dressing_slot_binding');
   req(group?.approved===true&&text(group.reviewId)&&group.baseRecipeId===binding.baseRecipeId&&group.role===binding.role&&text(group.recipeStem)&&Array.isArray(group.options),'dressing_group_review');
   const opts=map(group.options,'dressing_options'),plain=opts.get('plain'),baseRecipe=index.getRecipe(binding.baseRecipeId);
   req(plain?.recipeId===binding.baseRecipeId&&text(plain.reviewId)&&plain.approved===true,'dressing_plain_required');
   reviewedRecipe(baseRecipe,binding.role,plain.reviewId);
   const baseGrams=recipeIngredients(baseRecipe),pinnedBase=recipeIngredients({ingredients:group.baseIngredients});
   req(Object.keys(baseGrams).length===2&&own(baseGrams,'cucumber')&&own(baseGrams,'tomato')&&pos(baseGrams.cucumber)&&pos(baseGrams.tomato)&&!BASE_DRESSING_IDS.some(k=>own(baseGrams,k))&&sameRecipeIngredients(pinnedBase,baseRecipe),'dressing_base_reviewed_grams');
   const planGrams=Object.fromEntries(sl.dish.ing.map(i=>[i.id,i.g]));req(sameRecipeIngredients(planGrams,baseRecipe),'dressing_base_recipe_mismatch');
   for(const i of sl.dish.ing)req(eq(sourceIngredient(i.id,i.g,index,raw,defs,mask),i),'dressing_base_source_mismatch');
   const variants=new Map;
   for(const optionId of binding.allowedOptionIds){
    if(optionId==='plain'){variants.set(optionId,{recipe:baseRecipe,ingredient:null,available:true});continue;}
    const opt=opts.get(optionId),addition=DRESSING_OPTIONS[optionId].addition;
    // Hide an incompatible dressing completely, including known dairy even
    // when an unverified/missing source prevents deeper qualification.
    const rm=raw.get(addition.id)?.allergens,im=index.getProduct(addition.id)?.allergenMask;
    if(optionId==='sour_cream_15_20'&&q.allergen==='milk'||Number.isSafeInteger(rm)&&(rm&mask)||Number.isSafeInteger(im)&&(im&mask))continue;
    try{
     req(opt?.approved===true&&opt.recipeId===group.recipeStem+'--'+optionId&&text(opt.reviewId),'dressing_variant_review');
     const recipe=variantIndex.get(opt.recipeId);reviewedRecipe(recipe,binding.role,opt.reviewId);
     const factors=native.factors(initial,sl.dish,j,b.people.map(p=>p.id));req(factors&&factors.every(v=>(v>=recipe.portionScale.min||near(v,recipe.portionScale.min))&&(v<=recipe.portionScale.max||near(v,recipe.portionScale.max))),'dressing_variant_portion_bounds');
     req(!own(baseGrams,addition.id)&&sameRecipeIngredients({...baseGrams,[addition.id]:addition.grams},recipe),'dressing_variant_grams');
     const ingredient=sourceIngredient(addition.id,addition.grams,index,raw,defs,mask);
     variants.set(optionId,{recipe,ingredient,available:true});
    }catch{variants.set(optionId,{available:false});}
   }
   slots.set(key,{di,j,role:binding.role,groupId:group.id,groupReviewId:group.reviewId,baseRecipeId:binding.baseRecipeId,baseIngredients:clone(group.baseIngredients),variants});
  }
  const choices=Object.fromEntries([...slots.keys()].map(k=>[k,'plain']));
  async function materialize(vector){
   const plan=clone(initial),records=[],presentation=[];
   for(const [key,s] of slots){
    const optionId=vector[key],v=s.variants.get(optionId);req(v?.available===true,'dressing_option_unavailable');
    const old=plan.days[s.di].slots[s.j].dish,fs=native.factors(plan,old,s.j,b.people.map(p=>p.id));req(fs&&fs.length===b.people.length,'dressing_factors');
    const dish=old;
    if(v.ingredient){
     dish.id=v.recipe.id;dish.name=v.recipe.title;dish.time=v.recipe.totalMinutes;dish.steps=[...v.recipe.steps];dish.selectionQualityReviewId=v.recipe.qualityReviewId;dish.selectionActiveMinutes=v.recipe.activeMinutes;dish.ing=[...dish.ing,clone(v.ingredient)];
     const strict=api.dish(dish);req(['kcal','p','f','c'].every(k=>strict.known[k]===true&&num(strict.values[k])&&strict.values[k]>=0),'dressing_macros_unknown');dish.nutritionMissing=Object.keys(strict.known).filter(k=>!strict.known[k]);
    }
    const add=v.ingredient?{productId:v.ingredient.id,nominalGrams:v.ingredient.g}:null,fac=fs.reduce((a,b)=>a+b,0);
    records.push({day:s.di+1,role:s.role,groupId:s.groupId,groupReviewId:s.groupReviewId,baseRecipeId:s.baseRecipeId,baseIngredients:clone(s.baseIngredients),optionId,recipeId:dish.id,recipeReviewId:dish.selectionQualityReviewId,addition:add,memberFactors:b.people.map((p,i)=>({memberId:p.id,scale:fs[i]}))});
    presentation.push({key,day:s.di+1,role:s.role,optionId,options:[...s.variants].map(([id,v])=>({id,label:DRESSING_OPTIONS[id].label,available:v.available})),grams:dish.ing.map(i=>({id:i.id,name:i.name,grams:i.g*fac}))});
   }
   const binding={version:1,policyReviewId:policy.reviewId,basePackId:b.packId,baseWeekReviewId:b.weekReviewId,catalogVersion:b.catalogVersion,choices:records};
   binding.digest=await digest(JSON.stringify(binding));req(hex(binding.digest),'dressing_digest');
   plan.selectionBinding.dressingChoices=binding;plan.selectionSeal=native.seal(plan);
   req(native.structure(plan)==='safe'&&plan.selectionBinding.packId===b.packId&&plan.selectionBinding.fingerprint===b.fingerprint&&plan.selectionBinding.repeatClass===b.repeatClass,'dressing_reseal');
   validateWeek(plan,profile,api,native);
   return {plan,shopping:native.rows(plan),presentation};
  }
  let current=await materialize(choices),busy=false,closed=false,revision=0,mountSerial=0,activePaint=null,notice='';
  req(isCurrent(),'dressing_stale');
  const snapshot=()=>clone({choices,current:current.presentation,shopping:current.shopping});
  async function select(key,optionId){
   if(busy||closed||!isCurrent()||!slots.has(key)||slots.get(key).variants.get(optionId)?.available!==true)return {ok:false,code:'dressing_unavailable',...snapshot()};
   busy=true;const rev=++revision;
   try{const vector={...choices,[key]:optionId},next=await materialize(vector);req(!closed&&rev===revision&&isCurrent(),'dressing_stale');Object.assign(choices,vector);current=next;return {ok:true,...snapshot()};}
   catch(e){return {ok:false,code:String(e?.message||'dressing_invalid'),...snapshot()};}finally{busy=false;}
  }
  function confirm(){if(busy||closed||!isCurrent()||native.structure(current.plan)!=='safe')return {ok:false,code:'dressing_stale'};closed=true;revision++;return {ok:true,plan:clone(current.plan),shopping:clone(current.shopping)};}
  function cancel(){closed=true;revision++;return {ok:true,cancelled:true};}
  // Mount in the existing preaccept sheet; callers enforce sheet ownership and
  // native verifiedMutation CAS. No accepted meal edit button or server action.
  function mount(root,{onConfirm,onCancel}={}){
   req(root&&typeof root.querySelector==='function'&&typeof onConfirm==='function'&&typeof onCancel==='function','dressing_ui_host');
   const fmt=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}),serial=++mountSerial;
   function paint(){
    if(serial!==mountSerial||closed||root.isConnected===false)return;
    const x=snapshot();root.innerHTML='<section class="panel dressing-preview"><h3>Заправка салата</h3>'+x.current.map(row=>'<label class="field col"><em>'+ROLE_LABEL[row.role]+' · день '+row.day+'</em><select data-dressing-slot="'+esc(row.key)+'"'+(busy?' disabled':'')+'>'+row.options.map(o=>'<option value="'+esc(o.id)+'"'+(o.id===row.optionId?' selected':'')+(!o.available?' disabled':'')+'>'+esc(o.label)+'</option>').join('')+'</select><small>'+row.grams.map(i=>esc(i.name)+' '+fmt.format(i.grams)+' г').join(' · ')+' · на семью</small></label>').join('')+(notice?'<p role="status" class="hint">'+esc(notice)+'</p>':'')+'<div class="actions two"><button class="btn ghost" data-dressing-cancel>Отмена</button><button class="btn primary" data-dressing-confirm'+(busy?' disabled':'')+'>Подтвердить</button></div></section>';
    root.querySelectorAll('[data-dressing-slot]').forEach(el=>el.onchange=async()=>{if(serial!==mountSerial||root.isConnected===false)return;const key=el.dataset.dressingSlot,value=el.value;const pending=select(key,value);paint();const result=await pending;if(closed)return;notice=result.ok?'':'Этот вариант сейчас не подходит. Сохранена прежняя заправка.';activePaint?.();});
    root.querySelector('[data-dressing-confirm]').onclick=()=>{if(serial!==mountSerial||root.isConnected===false)return;const out=confirm();if(out.ok)onConfirm(out);else{notice='Настройки изменились.';paint();}};
    root.querySelector('[data-dressing-cancel]').onclick=()=>{if(serial!==mountSerial||root.isConnected===false)return;cancel();onCancel();};
   }
   activePaint=paint;paint();return ()=>{if(serial===mountSerial){activePaint=null;cancel();}};
  }
  return {ok:true,snapshot,select,confirm,cancel,mount};
 }catch(e){return {ok:false,code:String(e?.message||'dressing_preview_failed').slice(0,160)};}
}
