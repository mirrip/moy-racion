// Offline, source-only V8 component cooking display. Actual approved author/step metadata still HOLD.
import {canonicalSourceJSON,sourceDigest} from './r3-source-provenance-adapter-r3.1.mjs';
const NOTE='Добавки по вкусу',NOTES=[NOTE,'Приправы по вкусу'],ARR=['single_composed','single_breakfast','single_snack','separate_plate','paired_breakfast'];
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),token=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=512,hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),pos=x=>typeof x==='number'&&Number.isFinite(x)&&x>0,near=(a,b)=>typeof a==='number'&&Number.isFinite(a)&&typeof b==='number'&&Number.isFinite(b)&&Math.abs(a-b)<=1e-7*Math.max(1,Math.abs(a),Math.abs(b)),same=(a,b)=>canonicalSourceJSON(a)===canonicalSourceJSON(b),copy=x=>JSON.parse(canonicalSourceJSON(x)),assert=(ok,code)=>{if(!ok)throw Error(code)},exact=(x,k)=>obj(x)&&Object.keys(x).length===k.length&&k.every(a=>Object.hasOwn(x,a)),unique=x=>new Set(x).size===x.length;
const freshProduct=id=>token(id)&&/^v8_[a-z0-9_-]+$/.test(id),freshRecipe=id=>token(id)&&/^fresh_[a-z0-9_-]+$/.test(id),componentId=id=>token(id)&&/^cmp_v8_[a-z0-9_-]+$/.test(id);
function freeze(x){if(obj(x)||Array.isArray(x)){for(const v of Object.values(x))freeze(v);Object.freeze(x)}return x}
const brands=new WeakSet(),esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
// Exact offline pairing record from author contract + an independent reviewed step assignment.
// Synthetic only: actual engine brand, pinned approved component/recipe/source proof must be wired later.
export async function makeV8ComponentCookingPreviewForTests({recipe,pair,components,stepDisplay,ingredientNames,familyFactors,releaseRef,verifyPinnedFixture}={}){
 try{
  ({recipe,pair,components,stepDisplay,ingredientNames,familyFactors,releaseRef}=freeze(copy({recipe,pair,components,stepDisplay,ingredientNames,familyFactors,releaseRef})));
  assert(typeof verifyPinnedFixture==='function'&&exact(releaseRef,['releaseId','identityVersion','recipeDigest','pairDigest','componentsDigest','stepDisplayDigest','ingredientNamesDigest'])&&token(releaseRef.releaseId)&&/^racion-ingredient-identity-v8-[a-f0-9]{64}$/.test(releaseRef.identityVersion)&&['recipeDigest','pairDigest','componentsDigest','stepDisplayDigest','ingredientNamesDigest'].every(k=>hex(releaseRef[k])),'component_ref');
  const pin=freeze(copy(await verifyPinnedFixture()));assert(exact(pin,['status','syntheticOnly','activationAllowed','ref'])&&pin.status==='synthetic_fixture'&&pin.syntheticOnly===true&&pin.activationAllowed===false&&same(pin.ref,releaseRef),'component_fixture_only');
  assert(await sourceDigest(recipe)===releaseRef.recipeDigest&&await sourceDigest(pair)===releaseRef.pairDigest&&await sourceDigest(components)===releaseRef.componentsDigest&&await sourceDigest(stepDisplay)===releaseRef.stepDisplayDigest&&await sourceDigest(ingredientNames)===releaseRef.ingredientNamesDigest,'component_digest');
  assert(freshRecipe(recipe.id)&&pair.recipeId===recipe.id&&pair.recipeDigest===releaseRef.recipeDigest&&pair.role===recipe.role&&token(pair.reviewId)&&ARR.includes(pair.arrangement)&&Array.isArray(pair.components)&&pair.components.length>0&&unique(pair.components.map(x=>x.componentId))&&Array.isArray(recipe.ingredients)&&recipe.ingredients.length>0&&unique(recipe.ingredients.map(g=>g.productId))&&recipe.ingredients.every(g=>freshProduct(g.productId)&&pos(g.grams))&&Array.isArray(recipe.steps)&&recipe.steps.length>0&&recipe.steps.every(token)&&Array.isArray(familyFactors)&&familyFactors.length>=1&&familyFactors.length<=5&&familyFactors.every(pos),'component_recipe');
  assert(recipe.ingredients.every(g=>token(ingredientNames[g.productId]))&&Object.keys(ingredientNames).length===recipe.ingredients.length&&near(recipe.ingredients.reduce((s,g)=>s+g.grams,0),recipe.servingGrams),'component_measured_ledger');
  const totalFactor=familyFactors.reduce((a,b)=>a+b,0);assert(pos(totalFactor),'component_factors');
  assert(Array.isArray(components)&&components.length===pair.components.length&&unique(components.map(c=>c.id))&&components.every(c=>componentId(c.id)&&token(c.title)&&token(c.reviewId)&&Array.isArray(c.ingredients)&&c.ingredients.length&&unique(c.ingredients.map(g=>g.productId))&&c.ingredients.every(g=>freshProduct(g.productId)&&pos(g.grams))&&(c.optionalNote===null||NOTES.includes(c.optionalNote))),'component_rows');
  const byId=new Map(components.map(c=>[c.id,c])),selected=pair.components.map(ref=>({ref,component:byId.get(ref.componentId)}));
  assert(obj(pair.portionPolicy)&&hex(pair.portionPolicyDigest)&&await sourceDigest(pair.portionPolicy)===pair.portionPolicyDigest&&Object.keys(pair.portionPolicy.boundsByComponentId||{}).length===selected.length&&selected.every(x=>{const b=pair.portionPolicy.boundsByComponentId[x.ref.componentId];return x.component&&pos(x.ref.scale)&&pos(b?.min)&&pos(b?.max)&&b.min<=x.ref.scale&&x.ref.scale<=b.max&&b.max<=10&&['separate','integrated'].includes(x.ref.service)}),'component_scope');
  if(pair.arrangement==='paired_breakfast')assert(recipe.role==='breakfast'&&selected.length>=2&&selected.every(x=>x.ref.service==='separate'),'component_arrangement');
  if(pair.arrangement==='separate_plate')assert(['lunch','dinner'].includes(recipe.role)&&selected.every(x=>x.ref.service==='separate'),'component_arrangement');
  if(pair.arrangement==='single_composed')assert(selected.length===1&&selected[0].ref.service==='integrated'&&selected[0].component.kind==='composed','component_arrangement');
  if(pair.arrangement==='single_breakfast'||pair.arrangement==='single_snack')assert(selected.length===1&&recipe.role===(pair.arrangement==='single_breakfast'?'breakfast':'snack'),'component_arrangement');
  assert(!selected.some(x=>x.component.form==='plain_pasta')&&(!selected.some(x=>x.component.form==='composed_pasta')||pair.arrangement==='single_composed'),'component_pasta');
  const porridge=selected.filter(x=>x.component.form==='porridge');
  if(porridge.length)assert(pair.arrangement==='paired_breakfast'&&porridge.every(x=>x.component.optionalNote===NOTE)&&selected.some(x=>x.component.form!=='porridge'&&Array.isArray(x.component.culinaryClasses)&&x.component.culinaryClasses.some(k=>['egg','tvorog','curd','cottage_cheese'].includes(k))),'component_porridge');
  if(porridge.length)for(const x of selected.filter(x=>x.component.form!=='porridge')){
   if(x.component.culinaryClasses?.some(k=>['tvorog','curd','cottage_cheese'].includes(k)))assert(x.component.optionalNote===NOTE,'component_curd_note');
   if(x.component.culinaryClasses?.includes('egg'))assert(x.component.optionalNote===null,'component_egg_note');
  }
  // Step ownership is a separate reviewed display artifact, not invented via text matching.
  const explicitSequence=Object.hasOwn(stepDisplay,'sequence');
  const stepKeys=['recipeId','pairId','reviewId','groups'];
  if(explicitSequence)stepKeys.push('sharedStepIndices','sharedRelatedByIndex','sequence');
  assert(exact(stepDisplay,stepKeys)&&stepDisplay.recipeId===recipe.id&&stepDisplay.pairId===pair.id&&token(stepDisplay.reviewId)&&Array.isArray(stepDisplay.groups)&&same(stepDisplay.groups.map(g=>g.componentId),selected.map(x=>x.component.id)),'component_step_assignment');
  const indexSet=new Set(),grams=new Map(),notes=[],sections=[],ownership=new Map();
  for(let i=0;i<selected.length;i++){
   const {ref,component:c}=selected[i],group=stepDisplay.groups[i];
   assert(exact(group,['componentId','stepIndices'])&&Array.isArray(group.stepIndices)&&(explicitSequence||group.stepIndices.length)&&group.stepIndices.every((j,k)=>Number.isInteger(j)&&j>=0&&j<recipe.steps.length&&(k===0||j>group.stepIndices[k-1])),'component_step_assignment');
   const steps=[];let noteCount=0;for(const j of group.stepIndices){assert(!indexSet.has(j),'component_step_duplicate');indexSet.add(j);ownership.set(j,c.id);const t=recipe.steps[j];if(NOTES.includes(t)){assert(t===c.optionalNote,'component_note_scope');noteCount++;steps.push({kind:'note',text:t});}else{assert(!t.toLocaleLowerCase('ru').includes('по вкусу'),'component_optional_unreviewed');steps.push({kind:'step',text:t})}}
   assert(noteCount===(c.optionalNote!==null?1:0)&&(explicitSequence||steps.some(x=>x.kind==='step')),'component_note_scope');
   if(noteCount)notes.push({componentId:c.id,text:c.optionalNote,accounting:'not_included_not_applied'});
   const measured=c.ingredients.map(g=>{const amount=g.grams*ref.scale;assert(pos(amount)&&token(ingredientNames[g.productId]),'component_grams');const sum=(grams.get(g.productId)||0)+amount;assert(pos(sum),'component_grams');grams.set(g.productId,sum);return {productId:g.productId,grams:amount*totalFactor}});
   assert(measured.every(g=>pos(g.grams)),'component_grams');
   sections.push({componentId:c.id,title:c.title,service:ref.service,steps,measured});
  }
  const shared=explicitSequence?stepDisplay.sharedStepIndices:[];
  assert(Array.isArray(shared)&&unique(shared)&&shared.every((j,k)=>Number.isInteger(j)&&j>=0&&j<recipe.steps.length&&(k===0||j>shared[k-1])),'component_shared_steps');
  if(explicitSequence)assert(obj(stepDisplay.sharedRelatedByIndex)&&Object.keys(stepDisplay.sharedRelatedByIndex).length===shared.length,'component_shared_steps');
  for(const j of shared){const related=stepDisplay.sharedRelatedByIndex[j];assert(!indexSet.has(j)&&Array.isArray(related)&&related.length>=2&&unique(related)&&related.every(id=>byId.has(id))&&!recipe.steps[j].toLocaleLowerCase('ru').includes('по вкусу'),'component_shared_steps');indexSet.add(j);ownership.set(j,'shared');}
  assert(indexSet.size===recipe.steps.length&&same(pair.optionalNotes,notes),'component_note_or_step_mismatch');
  assert(sections.every(s=>s.steps.some(x=>x.kind==='step')||shared.some(j=>stepDisplay.sharedRelatedByIndex[j].includes(s.componentId))),'component_missing_preparation');
  const seq=explicitSequence?stepDisplay.sequence:stepDisplay.groups.map(g=>({owner:g.componentId,stepIndices:g.stepIndices}));
  assert(Array.isArray(seq)&&seq.length>0&&seq.every(q=>obj(q)&&Array.isArray(q.stepIndices)&&q.stepIndices.length>0),'component_step_sequence');
  assert(same(seq.flatMap(q=>q.stepIndices),recipe.steps.map((_,i)=>i)),'component_step_order');
  const displaySections=[];
  for(const q of seq){
   const optional=q.owner==='optional',owner=optional?q.componentId:q.owner;
   assert(exact(q,optional?['owner','componentId','stepIndices']:['owner','stepIndices'])&&(owner==='shared'||byId.has(owner))&&q.stepIndices.every(j=>ownership.get(j)===owner&&(!optional||NOTES.includes(recipe.steps[j]))),'component_step_sequence');
   const title=owner==='shared'?'Общие шаги':byId.get(owner).title,steps=q.stepIndices.map(j=>({kind:NOTES.includes(recipe.steps[j])?'note':'step',text:recipe.steps[j]}));
   const last=displaySections.at(-1);if(last?.owner===owner)last.steps.push(...steps);else displaySections.push({owner,title,steps});
  }
  assert(grams.size===recipe.ingredients.length&&recipe.ingredients.every(g=>near(g.grams,grams.get(g.productId))),'component_ledger_partition');
  const ingredients=recipe.ingredients.map(g=>({productId:g.productId,name:ingredientNames[g.productId],grams:g.grams*totalFactor}));assert(ingredients.every(g=>pos(g.grams)),'component_grams');
  // One measured ledger only. The optional note has no quantity, product, action or numeric accounting.
  const out=freeze({kind:'v8-component-cooking-preview-fixture-v1',recipeId:recipe.id,pairId:pair.id,releaseRef,familyFactors,ingredients,sections,displaySections,arrangement:pair.arrangement,certified:false,syntheticOnly:true,activationAllowed:false,canPersist:false});brands.add(out);return {ok:true,preview:out};
 }catch(e){return {ok:false,code:String(e?.message||'component_preview_failed').slice(0,160),activationAllowed:false,canPersist:false}}
}
// Render after the existing single total ingredients block; never add a second ingredients/nutrition/shopping section.
// No buttons, no optional additions selection, no network/stock. Existing V7 cookingGuide remains untouched.
export function renderV8ComponentCookingPreview(preview){
 if(!brands.has(preview))return null;
 const split=preview.sections.length>1;
 return '<section class="recipe-block recipe-method meal-method730"><h4>Как готовить</h4>'+preview.displaySections.map(s=>'<section class="recipe-component-v8">'+(split?'<h5>'+esc(s.title)+'</h5>':'')+'<ol class="steps cooking-instructions">'+s.steps.map(x=>x.kind==='note'?'<li class="recipe-additions-note"><p>'+esc(x.text)+'</p></li>':'<li><p>'+esc(x.text)+'</p></li>').join('')+'</ol></section>').join('')+'</section>';
}
