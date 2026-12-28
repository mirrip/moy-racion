/* Isolated V647 candidate: preserve exact individual native weekly intervals
 * whenever adjusting per-member factors. Same dish, slot and ingredient mass.
 * No risk-only acceptance and no exact center target requirement. */
const E=1e-5,EPS=1e-7,K=['kcal','p','f','c'],CAP={b:450,l:550,d:550,s:250},PAT={3:'bld',4:'blsd',5:'bslsd'},sum=a=>a.reduce((n,x)=>n+x,0),fin=Number.isFinite,plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const goodBounds=(b,m)=>Array.isArray(b)&&b.length===m&&b.every(x=>plain(x)&&K.every(k=>plain(x[k])&&fin(x[k].min)&&fin(x[k].max)&&x[k].min>=0&&x[k].max>=x[k].min));
const validCap=v=>fin(v)&&v>=0;
const capMap=(x,required=[])=>plain(x)&&required.every(k=>Object.hasOwn(x,k))&&Object.values(x).every(validCap);
function contextOK(p,bounds,m){
 const family=p?.family,l=p?.legacySafety;
 return Number.isInteger(m)&&m>=1&&m<=5&&Number.isInteger(p?.days)&&p.days>=1&&p.days<=7&&Object.hasOwn(PAT,p?.meals)&&Array.isArray(family?.portions)&&family.portions.length===m&&family.portions.every(x=>plain(x)&&fin(x.kcal)&&x.kcal>0&&x.childSensitive!==true)&&fin(family.weekly?.kcal)&&family.weekly.kcal>0&&goodBounds(bounds,m)&&goodBounds([p.macroBounds],1)&&Array.isArray(p.riskCaps)&&p.riskCaps.length===m&&p.riskCaps.every(x=>capMap(x))&&plain(l)&&Number.isInteger(l.person)&&l.person>=0&&l.person<m&&capMap(l.mealNa,['b','l','d','s'])&&capMap(l.mealSfa,['b','l','d','s'])&&validCap(l.mealSugar)&&capMap(l.daily,['na','sfa','sugar_add','ret','ca','d','fe','vc'])&&capMap(l.weekly,['fish','rare','egg','red']);
}
function positionOK(x,p){return !!x&&typeof x.id==='string'&&x.id.length>0&&Number.isInteger(x.day)&&x.day>=0&&x.day<p.days&&Number.isInteger(x.slot)&&x.slot>=0&&PAT[p.meals][x.slot]===x.meal;}
function sourceMassOK(x){return Array.isArray(x?.ingredients)&&x.ingredients.length>0&&x.ingredients.every(g=>g&&typeof g.id==='string'&&fin(g.baseG)&&g.baseG>0&&fin(g.adjustedG)&&g.adjustedG>0&&typeof g.flex==='boolean')&&Array.isArray(x.dish?.ing)&&x.dish.ing.length===x.ingredients.length&&x.dish.ing.every((g,i)=>g&&g.id===x.ingredients[i].id&&fin(g.g)&&Math.abs(g.g-x.ingredients[i].adjustedG)<=E)&&(x.dish.id===undefined||x.dish.id===x.id);}
export function projectFactors(x,{maxSweeps=3000,maxMs=700}={}){
 const p=x?.p,items=x?.items,n=items?.length,m=p?.family?.portions?.length,bounds=x?.individualBounds;
 if(!Array.isArray(items)||!Number.isInteger(n)||n<1||!Number.isInteger(m)||m<2||m>5||!contextOK(p,bounds,m)||items.some(t=>!t||!Number.isInteger(t.day)||t.day<0||t.day>=p.days||!Object.hasOwn(CAP,t.meal)||!Array.isArray(t.factors)||t.factors.length!==m||t.factors.some(f=>!fin(f)||f<=0)||!fin(t.upperFactor)||t.upperFactor<=0||K.some(k=>!fin(t.macro?.min?.[k])||!fin(t.macro?.max?.[k])||t.macro.min[k]<0||t.macro.max[k]<t.macro.min[k]))||!fin(maxMs)||maxMs<=0||maxMs>700||!Number.isInteger(maxSweeps)||maxSweeps<16||maxSweeps>3000)return {ok:false,reason:'rebalance_contract'};
 const old=items.flatMap(t=>t.factors),c=Float64Array.from(old),rows=[],s=(i,j)=>i*m+j,eps=1e-6;
 function add(terms,lo=-Infinity,hi=Infinity){
  if(!(fin(lo)||lo===-Infinity)||!(fin(hi)||hi===Infinity)||lo>hi||terms.some(t=>!Number.isInteger(t[0])||!fin(t[1])))throw Error('invalid row');
  const a=terms.filter(t=>Math.abs(t[1])>1e-12),norm=Math.hypot(...a.map(t=>t[1]));
  if(!norm){if(lo>0||hi<0)throw Error('constant infeasible');return;}
  rows.push({ix:a.map(t=>t[0]),coef:a.map(t=>t[1]/norm),lo:lo/norm,hi:hi/norm,norm,cor:0});
 }
 function v(j,k,day=null,idx=null){return items.flatMap((t,i)=>(day===null||t.day===day)&&(idx===null||idx===i)?[[s(i,j),k==='egg'||k==='red'?t[k]:t.upper[k]]]:[]);}
 function macro(j,fn){return items.map((t,i)=>[s(i,j),fn(t.macro)]);}
 try{
 for(let i=0;i<n;i++){const t=items[i],total=sum(t.factors);add(t.factors.map((_,j)=>[s(i,j),1]),total,total);for(let j=0;j<m;j++)add([[s(i,j),1]],Math.max(.01,.5*t.factors[j]),Math.min(t.upperFactor,1.6*t.factors[j]));}
 for(let j=0;j<m;j++){
  const target=p.family.portions[j].kcal*p.days,b=bounds[j];
  for(const k of K){const lo=k==='kcal'?Math.max(b[k].min,.97*target):b[k].min,hi=k==='kcal'?Math.min(b[k].max,1.03*target):b[k].max;add(macro(j,a=>a.min[k]),lo);add(macro(j,a=>a.max[k]),-Infinity,hi);}
  for(const [k,q,lo,hi] of [['p',4,.1,.35],['f',9,.2,.35],['c',4,.45,.65]]){add(macro(j,a=>q*a.min[k]-lo*a.max.kcal),0);add(macro(j,a=>q*a.max[k]-hi*a.min.kcal),-Infinity,0);}
  for(let d=0;d<p.days;d++)for(let[k,cap]of Object.entries(p.riskCaps[j]))add(v(j,k,d),-Infinity,Math.max(0,cap-eps));
 }
 const l=p.legacySafety,j=l.person;for(let d=0;d<p.days;d++)for(let[k,cap]of Object.entries(l.daily))add(v(j,k,d),-Infinity,Math.max(0,cap-eps));
 for(let i=0;i<n;i++)for(let[k,cap]of [['na',l.mealNa[items[i].meal]],['sfa',l.mealSfa[items[i].meal]],['sugar_add',l.mealSugar]])add(v(j,k,null,i),-Infinity,Math.max(0,cap-eps));
 for(let k of ['egg','red'])add(v(j,k),-Infinity,Math.max(0,l.weekly[k]-eps));
 }catch{return {ok:false,reason:'rebalance_projection_rows'};}
 const start=performance.now();let residual=Infinity;
 for(let iter=0;iter<maxSweeps;iter++){
  for(let r of rows){let a=0;for(let k=0;k<r.ix.length;k++)a+=r.coef[k]*c[r.ix[k]];let y=a+r.cor,z=Math.max(r.lo,Math.min(r.hi,y)),d=z-a;r.cor=y-z;if(d)for(let k=0;k<r.ix.length;k++)c[r.ix[k]]+=d*r.coef[k];}
  if(iter%16===15){residual=0;for(let r of rows){let a=0;for(let k=0;k<r.ix.length;k++)a+=r.coef[k]*c[r.ix[k]];residual=Math.max(residual,(r.lo-a)*r.norm,(a-r.hi)*r.norm);}
   if(residual<2e-7){const f=items.map((t,i)=>Array.from(c.slice(i*m,(i+1)*m)));for(let i=0;i<n;i++)f[i][m-1]=sum(items[i].factors)-sum(f[i].slice(0,-1));return {ok:true,iter,ms:performance.now()-start,residual,rows:rows.length,factors:f};}
   if(performance.now()-start>maxMs)break;
  }
 }
 return {ok:false,ms:performance.now()-start,residual,rows:rows.length};
}
function nativeReview(items,ctx,catalog,app){
 const b=ctx.wire.payload,pm=new Map(catalog.products.map(p=>[p.id,p])),m=b.family.portions.length;
 if(!contextOK(b,ctx.individualBounds,m))return {ok:false,reason:'individual_bounds',individualWithinTarget:false};
 const draft=Array.from({length:b.days},(_,d)=>({slots:items.filter(x=>x.day===d).map(x=>({plannedFactors:x.factors,dish:x.dish}))}));
 const family=app.sourceMacroRangeQA(app.sourceMacroIntervalQA(draft,pm),b.macroBounds,b.family.weekly.kcal);
 const individual=ctx.individualBounds.map((g,j)=>app.sourceMacroRangeQA(app.sourceMacroIntervalQA(draft,pm,j),g,b.family.portions[j].kcal*b.days));
 const upper=app.sourceEnvelopeAuditQA(items,b,pm),legacy=app.legacySafetyAuditQA({items},b.legacySafety,catalog,b.days);
 const riskKeys=[...new Set([...b.riskCaps.flatMap(Object.keys),...Object.keys(b.legacySafety?.daily||{}),'na','sfa','sugar_add'])];
 const missing=[...new Set(items.flatMap(x=>x.ingredients.flatMap(t=>riskKeys.filter(k=>!app.hasUpperSourceQA(pm.get(t.id),k)).map(k=>t.id+':'+k))))];
 const individualWithinTarget=individual.every(x=>x.inside);
 return {ok:family.inside&&individualWithinTarget&&upper.qualified&&legacy,strictSourceQualified:missing.length===0,individualWithinTarget,individual,family,upper,legacy,missing};
}
export function rebalanceCandidate({candidate,arranged,prepared,catalog,app}){
 const p=prepared?.wire?.payload,m=p?.family?.portions?.length;if(!Number.isInteger(m)||m<2||m>5||!contextOK(p,prepared?.individualBounds,m)||!Array.isArray(arranged)||!Array.isArray(candidate?.items)||arranged.length!==candidate.items.length||arranged.length!==p.days*p.meals||new Set(arranged.map(x=>x?.id)).size!==arranged.length||new Set(candidate.items.map(x=>x?.id)).size!==candidate.items.length||arranged.some(x=>!positionOK(x,p)||!sourceMassOK(x)||!Array.isArray(x.factors)||x.factors.length!==m||x.factors.some(f=>!fin(f)||f<=0))||new Set(arranged.map(x=>x.day+':'+x.slot)).size!==arranged.length)return {ok:false,reason:'rebalance_contract'};
 try{
 const pm=new Map(catalog.products.map(x=>[x.id,x])),keys=[...new Set([...p.riskCaps.flatMap(x=>Object.keys(x)),...Object.keys(p.legacySafety.daily),'na','sfa','sugar_add'])],missing=new Set;
 const items=arranged.map(x=>{const base=sum(x.ingredients.map(g=>g.baseG)),mass=sum(x.ingredients.map(g=>g.adjustedG)),upper={},macro=app.sourceMacroIntervalQA([{slots:[{dish:x.dish,plannedFactors:[1]}]}],pm,0);let egg=0,red=0;
  for(let k of keys)upper[k]=sum(x.ingredients.map(g=>{const d=pm.get(g.id);if(!d)throw Error('ingredient');if(!app.hasUpperSourceQA(d,k))missing.add(g.id+':'+k);return app.nutrientUpperQA(d,k)*g.adjustedG/100;}));
  for(let g of x.ingredients){const d=pm.get(g.id);if(d.flags&8||d.id==='eggs'||/яйц|яич/i.test(d.name))egg+=g.adjustedG;if(d.flags&32||d.id==='beef'||/говяд|свинин|баранин|телят|ягнят/i.test(d.name))red+=g.adjustedG;}
  return{id:x.id,day:x.day,meal:x.meal,factors:x.factors,upper,macro,upperFactor:Math.min(CAP[x.meal]/base,1.1*CAP[x.meal]/mass),egg,red};
 });
 if(items.some(x=>!Number.isInteger(x.day)||x.day<0||x.day>=p.days||!fin(x.upperFactor)||x.upperFactor<=0||x.factors.length!==m||x.factors.some(f=>!fin(f)||f<=0||f>x.upperFactor+E)||Object.values(x.upper).some(v=>!fin(v)||v<0)||K.some(k=>!fin(x.macro.min?.[k])||!fin(x.macro.max?.[k])||x.macro.min[k]<0||x.macro.max[k]<x.macro.min[k])))return {ok:false,reason:'rebalance_portion_contract'};
 // An already native-valid candidate needs no artificial exact-center projection.
 // A caller still performs its unchanged calendar/hydration/source checks.
 const raw=nativeReview(arranged,prepared,catalog,app);
 if(raw.ok)return {ok:true,unchanged:true,diagnosticOnly:!raw.strictSourceQualified,missingUpper:raw.missing,candidate,ms:0,originalArrangement:arranged};
 const r=projectFactors({p,items,individualBounds:prepared.individualBounds},{maxMs:700});
 if(!r.ok)return {ok:false,reason:'rebalance_bounded_no_witness',residual:r.residual};
 const map=new Map();for(let i=0;i<items.length;i++){const x=items[i],f=r.factors[i];if(f.some((v,j)=>!fin(v)||v<Math.max(.01,.5*x.factors[j])-EPS||v>Math.min(x.upperFactor,1.6*x.factors[j])+EPS)||Math.abs(sum(f)-sum(x.factors))>EPS||map.has(x.id))return {ok:false,reason:'rebalance_invariant'};map.set(x.id,f);}
 const test=arranged.map(x=>({...x,factors:map.get(x.id)})),review=nativeReview(test,prepared,catalog,app);
 if(!review.ok)return {ok:false,reason:'rebalance_final_individual_or_risk'};
 return {ok:true,diagnosticOnly:!review.strictSourceQualified,missingUpper:review.missing,candidate:{...candidate,items:candidate.items.map(x=>({...x,factors:map.get(x.id)}))},ms:r.ms,originalArrangement:test};
 }catch{return {ok:false,reason:'rebalance_projection'};}
}
export function verifyFactorChange(before,after,ctx,catalog,app){
 const b=ctx?.wire?.payload,m=b?.family?.portions?.length;if(!contextOK(b,ctx?.individualBounds,m)||!Array.isArray(before)||!Array.isArray(after)||before.length!==after.length||before.length!==b.days*b.meals||new Set(after.map(x=>x?.id)).size!==after.length||new Set(before.map(x=>x?.id)).size!==before.length||before.some(x=>!positionOK(x,b)||!sourceMassOK(x)||!Array.isArray(x.factors)||x.factors.length!==m||x.factors.some(f=>!fin(f)||f<=0))||after.some(x=>!positionOK(x,b)||!sourceMassOK(x)||!Array.isArray(x.factors)||x.factors.length!==m||x.factors.some(f=>!fin(f)||f<=0))||new Set(before.map(x=>x.day+':'+x.slot)).size!==before.length||new Set(after.map(x=>x.day+':'+x.slot)).size!==after.length)return {ok:false,reason:'rebalance_recipe_count_or_bounds'};
 try{const map=new Map(before.map(x=>[x.id,x]));for(let x of after){const o=map.get(x.id);
  if(!o||o.meal!==x.meal||o.day!==x.day||o.slot!==x.slot||JSON.stringify(o.dish)!==JSON.stringify(x.dish)||x.dish?.id!==undefined&&x.dish.id!==x.id||!Array.isArray(x.dish?.ing)||x.dish.ing.length!==x.ingredients.length||x.dish.ing.some((g,i)=>g.id!==x.ingredients[i].id||!fin(g.g)||Math.abs(g.g-x.ingredients[i].adjustedG)>E)||o.ingredients.length!==x.ingredients.length||o.ingredients.some((g,i)=>g.id!==x.ingredients[i].id||g.adjustedG!==x.ingredients[i].adjustedG||g.baseG!==x.ingredients[i].baseG||g.flex!==x.ingredients[i].flex)||o.factors.length!==m||x.factors.length!==m||Math.abs(sum(o.factors)-sum(x.factors))>EPS)return {ok:false,reason:'rebalance_invariant'};
  const lim=Math.min(CAP[x.meal]/sum(x.ingredients.map(g=>g.baseG)),1.1*CAP[x.meal]/sum(x.ingredients.map(g=>g.adjustedG)));
  const unchanged=x.factors.every((f,j)=>f===o.factors[j]);
  if(x.factors.some((f,j)=>!fin(f)||f<=0||f>lim+EPS||!unchanged&&(f<Math.max(.01,.5*o.factors[j])-EPS||f>1.6*o.factors[j]+EPS)))return {ok:false,reason:'rebalance_portion'};
 }
 return nativeReview(after,ctx,catalog,app);
 }catch{return {ok:false,reason:'rebalance_native_review'};}
}
