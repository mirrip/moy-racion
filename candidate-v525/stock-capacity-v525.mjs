const E=1e-5;
// Catalogue coverage is a read-only preflight, not a medical/food substitution rule.
export function precheckStockCapacity(ctx,catalog,manifest){
 if(manifest.version!==catalog.version||!Array.isArray(manifest.products)||manifest.products.length!==catalog.products.length)throw Error('stock_capacity_catalog_mismatch');
 const by=new Map(manifest.products.map(x=>[x.id,x])),original=ctx.wire.payload,n=original.family.portions.length;
 if(!Number.isInteger(n)||n<1||by.size!==catalog.products.length||catalog.products.some(p=>!by.has(p.id)))throw Error('stock_capacity_catalog_mismatch');
 // Do not change original prepared stock, lots or actual fridge, even if aliased.
 const keys=['stock','expiry','mandatoryUse','priorityUse','stockAge','productPreference'];
 const b={...original};for(const k of keys)if(original[k])b[k]={...original[k]};
 const warnings=[];
 for(const [id,g]of Object.entries(b.stock||{})){
  const q=by.get(id),mandatory=Math.min(g,b.mandatoryUse?.[id]||0),priority=Math.min(g,Math.max(mandatory,b.priorityUse?.[id]||0));
  if(!q||!Number.isInteger(q.recipes)||q.recipes<0||!Number.isFinite(q.onePersonUpper)||q.onePersonUpper<0||!Number.isFinite(g)||g<0)throw Error('stock_capacity_invalid');
  const cap=q.onePersonUpper*n;
  if(q.recipes===0){warnings.push({id,reason:'no_recipe_catalog',grams:g,originalMandatory:mandatory,originalPriority:priority,upper:0,unavoidableMandatory:mandatory});/* Diagnostic only: even a zero-eligible product remains represented in the compatible-stock request; never remove a physical amount here. */continue;}
  // Upper is a conservative V496 model diagnostic. Do not equate it with feasibility or make it a new hard limit.
  if(priority>cap+E)warnings.push({id,reason:'capacity_upper',grams:g,originalMandatory:mandatory,originalPriority:priority,upper:cap,unavoidableMandatory:Math.max(0,mandatory-cap)});
 }
 ctx.wire={...ctx.wire,payload:b};ctx.stockCapacityWarnings=warnings;return ctx;
}
export function stockWarningCards(ctx,draft){
 const warnings=ctx.stockCapacityWarnings||[];
 return warnings.map(w=>({id:w.id,grams:w.grams,reason:w.reason,code:w.reason,originalMandatory:w.originalMandatory,upper:w.upper,message:w.reason==='no_recipe_catalog'?'Для этого продукта пока нет подходящих рецептов в каталоге. Он не списан из холодильника.':'Объем запаса превышает оценку возможного расхода по существующим блюдам. Остаток не списывается автоматически.'}));
}
