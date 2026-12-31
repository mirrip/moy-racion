/* Isolated independent-portion transport and bounded fixed-mass fallback.
 * Same recipe per family/slot, independent positive quantities. No live release.
 * V26 stays schema-compatible; server may still be proportional. Aggregate
 * bounds are necessary only, never enough for acceptance. No receipt editing.
 */
const E=1e-5,EPS=1e-8,KEYS=['kcal','p','f','c'],CAP={b:450,l:550,d:550,s:250},PAT={3:'bld',4:'blsd',5:'bslsd'},sum=a=>a.reduce((n,x)=>n+x,0),fin=Number.isFinite,plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
const fail=reason=>({ok:false,reason,completeDomain:false}),copy=x=>JSON.parse(JSON.stringify(x));
const canonical=x=>Array.isArray(x)?'['+x.map(canonical).join(',')+']':plain(x)?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}':JSON.stringify(x);
const equal=(a,b)=>canonical(a)===canonical(b),close=(a,b,t=E)=>fin(a)&&fin(b)&&Math.abs(a-b)<=t;
export function independentFamilyBounds(bounds,portions,days=7){
 if(!Number.isInteger(days)||days<1||days>7||!Array.isArray(bounds)||!Array.isArray(portions)||bounds.length<1||bounds.length>8||bounds.length!==portions.length||portions.some(p=>!plain(p)||!fin(p.kcal)||p.kcal<=0||p.childSensitive===true))return fail('invalid_independent_profile');
 if(bounds.some(b=>!plain(b)||Object.keys(b).sort().join(',')!=='c,f,kcal,p'||KEYS.some(k=>!plain(b[k])||!fin(b[k].min)||!fin(b[k].max)||b[k].min<0||b[k].max<b[k].min)))return fail('invalid_individual_bounds');
 const family=Object.fromEntries(KEYS.map(k=>[k,{min:sum(bounds.map(b=>b[k].min)),max:sum(bounds.map(b=>b[k].max))}]));
 if(KEYS.some(k=>!fin(family[k].min)||!fin(family[k].max)))return fail('invalid_family_bounds');
 return {ok:true,individualBounds:copy(bounds),familyMacroBounds:family,necessaryOnly:true};
}
export function prepareIndependentMacroContext(ctx,bounds){
 const p=ctx?.wire?.payload;if(!plain(p)||!plain(p.family)||!Array.isArray(p.family.portions))return fail('invalid_wire');
 const x=independentFamilyBounds(bounds,p.family.portions,p.days);if(!x.ok)return x;
 // This is a new local proposal, made before request and combined stock proof.
 // The existing V26 wire has no new personal field; backend capabilities must
 // be explicitly negotiated before sending per-person macro ranges.
 return {ok:true,ctx:{...ctx,individualBounds:x.individualBounds,wire:{...ctx.wire,payload:{...p,macroBounds:x.familyMacroBounds}}},necessaryOnly:true};
}
function realResult(r){return r?.ok===true&&r.qualified===false&&r.operationalQualified===true&&r.boundedCompleted===true&&r.simulationOnly!==true&&!r.feedback&&!r.diagnosticOnly&&Array.isArray(r.items)&&Array.isArray(r.ledger)&&Array.isArray(r.calendar)&&r.calendar.every(x=>x.ok===true)&&Array.isArray(r.audit?.issues)&&r.audit.issues.every(x=>x.reason==='unknown_nutrient_upper')&&Number.isSafeInteger(r.unknownUpperCount)&&r.unknownUpperCount===r.audit.issues.length&&r.macroUncertainty?.inside===true;}
function nativeReview(items,ctx,catalog,app){
 const p=ctx.wire.payload,pm=new Map(catalog.products.map(x=>[x.id,x])),draft=Array.from({length:p.days},(_,d)=>({slots:items.filter(x=>x.day===d).map(x=>({dish:x.dish,plannedFactors:x.factors}))}));
 const family=app.sourceMacroRangeQA(app.sourceMacroIntervalQA(draft,pm),p.macroBounds,p.family.weekly.kcal);
 const individual=ctx.individualBounds.map((b,j)=>app.sourceMacroRangeQA(app.sourceMacroIntervalQA(draft,pm,j),b,p.family.portions[j].kcal*p.days));
 const upper=app.sourceEnvelopeAuditQA(items,p,pm),legacy=app.legacySafetyAuditQA({items},p.legacySafety,catalog,p.days);
 return {ok:family.inside&&individual.every(x=>x.inside)&&upper.qualified&&legacy,family,individual,upper,legacy};
}
function massAndCost(items,p,pm){
 const daily=Array.from({length:p.days},()=>Object.create(null));let cost=0;
 for(const x of items){const f=sum(x.factors);for(const g of x.ingredients){const pr=p.storePrices?.[g.id]??pm.get(g.id)?.price;if(!fin(pr)||pr<0)throw Error('price');const n=g.adjustedG*f;daily[x.day][g.id]=(daily[x.day][g.id]||0)+n;cost+=n*pr/1000;}}
 return {daily,cost};
}
function fixedMass(before,after,p,pm,{factorExact=false}={}){
 if(before.length!==after.length)return false;
 const byId=new Map(before.map(x=>[x.id,x]));if(byId.size!==before.length||new Set(after.map(x=>x.id)).size!==after.length)return false;
 for(const x of after){const y=byId.get(x.id);if(!y||y.meal!==x.meal||y.day!==x.day||y.slot!==x.slot||!equal(y.ingredients,x.ingredients)||!equal(y.dish,x.dish)||!close(sum(y.factors),sum(x.factors),EPS)||factorExact&&!equal(y.factors,x.factors))return false;}
 const a=massAndCost(before,p,pm),b=massAndCost(after,p,pm);
 return close(a.cost,b.cost,EPS)&&a.daily.every((d,i)=>Object.keys(d).length===Object.keys(b.daily[i]).length&&Object.entries(d).every(([k,v])=>close(v,b.daily[i][k],EPS)));
}
/** Bounded continuous fixed-total projection. Hard rows from exact native
 * macro intervals + risk policy. A failed search is not infeasibility proof.
 * Dykstra rows normalized for numerical stability; final native audit mandatory.
 */
export function projectIndependentPortions({result,ctx,catalog,app,hydrateRecipe,maxMs=500,maxSweeps=3000,clock=()=>performance.now()}={}){
 try{
 if(!realResult(result)||typeof hydrateRecipe!=='function'||!fin(maxMs)||maxMs<=0||maxMs>700||!Number.isInteger(maxSweeps)||maxSweeps<16||maxSweeps>3000)return fail('projection_contract');
 const p=ctx.wire.payload,profile=independentFamilyBounds(ctx.individualBounds,p.family.portions,p.days),m=p.family.portions.length,n=result.items.length,pattern=PAT[p.meals],pm=new Map(catalog.products.map(x=>[x.id,x]));
 if(!profile.ok||m<2||!pattern||n!==p.days*p.meals||!equal(p.macroBounds,profile.familyMacroBounds)||p.riskCaps?.length!==m||!p.legacySafety||!Number.isInteger(p.legacySafety.person)||p.legacySafety.person<0||p.legacySafety.person>=m)return fail('projection_profile');
 const original=result.items,slots=new Set,ids=new Set,rows=[],initial=original.flatMap(x=>x.factors),c=Float64Array.from(initial),ix=(i,j)=>i*m+j,missing=new Set;
 const validCap=v=>fin(v)&&v>=0;
 const legacy=p.legacySafety;
 if(!p.riskCaps.every(x=>plain(x)&&Object.values(x).every(validCap))||!plain(legacy.daily)||!Object.values(legacy.daily).every(validCap)||!validCap(legacy.mealSugar)||!Object.values(legacy.mealNa||{}).every(validCap)||!Object.values(legacy.mealSfa||{}).every(validCap)||!['egg','red','fish','rare'].every(k=>validCap(legacy.weekly?.[k])))return fail('projection_risk_contract');
 const riskKeys=[...new Set([...p.riskCaps.flatMap(Object.keys),...Object.keys(legacy.daily),'na','sfa','sugar_add'])],data=[];
 const add=(terms,lo=-Infinity,hi=Infinity)=>{
  if(!(fin(lo)||lo===-Infinity)||!(fin(hi)||hi===Infinity)||lo>hi||terms.some(([i,v])=>!Number.isInteger(i)||i<0||i>=n*m||!fin(v)))throw Error('row');
  const z=terms.filter(x=>Math.abs(x[1])>1e-12),norm=Math.hypot(...z.map(x=>x[1]));if(!norm){if(lo>0||hi<0)throw Error('constant');return;}
  rows.push({ix:Int32Array.from(z.map(x=>x[0])),a:Float64Array.from(z.map(x=>x[1]/norm)),lo:lo/norm,hi:hi/norm,norm,cor:0});
 };
 for(let i=0;i<n;i++){
  const x=original[i];if(typeof x.id!=='string'||ids.has(x.id)||!Number.isInteger(x.day)||x.day<0||x.day>=p.days||!Number.isInteger(x.slot)||pattern[x.slot]!==x.meal||slots.has(x.day+':'+x.slot)||!Array.isArray(x.factors)||x.factors.length!==m||x.factors.some(f=>!fin(f)||f<=0)||!Array.isArray(x.ingredients)||!x.ingredients.length||!hydrateRecipe(x,{prepared:ctx,catalog})?.ok)return fail('projection_item');ids.add(x.id);slots.add(x.day+':'+x.slot);
  const base=sum(x.ingredients.map(g=>g.baseG)),mass=sum(x.ingredients.map(g=>g.adjustedG)),limit=Math.min(CAP[x.meal]/base,1.1*CAP[x.meal]/mass);
  if(!fin(limit)||limit<=0||x.factors.some(f=>f>limit+E))return fail('projection_physical_cap');
  const macro=app.sourceMacroIntervalQA([{slots:[{dish:x.dish,plannedFactors:[1]}]}],pm,0);
  if(KEYS.some(k=>!fin(macro.min?.[k])||!fin(macro.max?.[k])||macro.min[k]<0||macro.max[k]<macro.min[k]))return fail('projection_macro_source');
  let egg=0,red=0;const risk=Object.fromEntries(riskKeys.map(k=>[k,0]));
  for(const g of x.ingredients){const q=pm.get(g.id);if(!q||!fin(g.baseG)||g.baseG<=0||!fin(g.adjustedG)||g.adjustedG<=0)return fail('projection_ingredient');
   if(q.flags&8||q.id==='eggs'||/яйц|яич/i.test(q.name))egg+=g.adjustedG;if(q.flags&32||q.id==='beef'||/говяд|свинин|баранин|телят|ягнят/i.test(q.name))red+=g.adjustedG;
   for(const k of riskKeys){if(!app.hasUpperSourceQA(q,k))missing.add(q.id+':'+k);const v=app.nutrientUpperQA(q,k);if(!fin(v)||v<0)return fail('projection_risk_source');risk[k]+=v*g.adjustedG/100;}
  }
  data.push({macro,risk,egg,red,limit});const total=sum(x.factors);add(x.factors.map((_,j)=>[ix(i,j),1]),total,total);
  // No fixed calorie ratio. Positive shared portions and authoritative cap.
  // .01 is existing V530 practical minimum; never increase an already valid
  // smaller positive portion merely to satisfy the fallback.
  for(let j=0;j<m;j++)add([[ix(i,j),1]],Math.min(.01,x.factors[j]),limit);
 }
 const prior=nativeReview(original,ctx,catalog,app);
 if(prior.ok)return {ok:true,changed:false,items:original,review:prior,strictSourceQualified:missing.size===0,missingUpperCount:missing.size};
 const terms=(j,fn,day=null)=>data.flatMap((v,i)=>day===null||original[i].day===day?[[ix(i,j),fn(v)]]:[]);
 for(let j=0;j<m;j++){
  const b=ctx.individualBounds[j];
  for(const k of KEYS){const lo=k==='kcal'?Math.max(b[k].min,.97*p.family.portions[j].kcal*p.days):b[k].min,hi=k==='kcal'?Math.min(b[k].max,1.03*p.family.portions[j].kcal*p.days):b[k].max;add(terms(j,v=>v.macro.min[k]),lo);add(terms(j,v=>v.macro.max[k]),-Infinity,hi);}
  for(const [k,q,lo,hi] of [['p',4,.1,.35],['f',9,.2,.35],['c',4,.45,.65]]){add(terms(j,v=>q*v.macro.min[k]-lo*v.macro.max.kcal),0);add(terms(j,v=>q*v.macro.max[k]-hi*v.macro.min.kcal),-Infinity,0);}
  for(let d=0;d<p.days;d++)for(const [k,cap] of Object.entries(p.riskCaps[j]))add(terms(j,v=>v.risk[k],d),-Infinity,cap);
 }
 const j=legacy.person;
 for(let d=0;d<p.days;d++)for(const [k,cap] of Object.entries(legacy.daily))add(terms(j,v=>v.risk[k],d),-Infinity,cap);
 for(let i=0;i<n;i++)for(const [k,cap] of [['na',legacy.mealNa[original[i].meal]],['sfa',legacy.mealSfa[original[i].meal]],['sugar_add',legacy.mealSugar]])add([[ix(i,j),data[i].risk[k]]],-Infinity,cap);
 for(const k of ['egg','red'])add(terms(j,v=>v[k]),-Infinity,legacy.weekly[k]);
 const started=clock();let residual=Infinity;
 for(let iter=0;iter<maxSweeps;iter++){
  for(const r of rows){let a=0;for(let k=0;k<r.ix.length;k++)a+=r.a[k]*c[r.ix[k]];let y=a+r.cor,z=Math.max(r.lo,Math.min(r.hi,y)),d=z-a;r.cor=y-z;if(d)for(let k=0;k<r.ix.length;k++)c[r.ix[k]]+=d*r.a[k];}
  if(iter%16===15){
   residual=0;for(const r of rows){let a=0;for(let k=0;k<r.ix.length;k++)a+=r.a[k]*c[r.ix[k]];residual=Math.max(residual,(r.lo-a)*r.norm,(a-r.hi)*r.norm);}
   if(residual<2e-7){
    const next=original.map((x,i)=>{const factors=Array.from(c.slice(i*m,(i+1)*m));factors[m-1]=sum(x.factors)-sum(factors.slice(0,-1));return {...x,factors};});
    if(next.some((x,i)=>x.factors.some((f,j)=>!fin(f)||f<Math.min(.01,original[i].factors[j])-EPS||f>data[i].limit+EPS)||!hydrateRecipe(x,{prepared:ctx,catalog})?.ok)||!fixedMass(original,next,p,pm))return fail('projection_mass_or_hydration');
    const review=nativeReview(next,ctx,catalog,app);
    if(!review.ok)return fail('projection_native_recheck');
    return {ok:true,changed:true,items:next,review,strictSourceQualified:missing.size===0,missingUpperCount:missing.size,iterations:iter+1,rows:rows.length,residual,elapsedMs:clock()-started};
   }
   if(clock()-started>maxMs)break;
  }
 }
 return {...fail('bounded_independent_portion_no_witness'),rows:rows.length,residual,elapsedMs:clock()-started};
 }catch{return fail('projection_contract_or_arithmetic');}
}
/** Local-only fallback after native-admitted physical result. Re-admit full
 * candidate through original connector, keep recipe identity/grams/calendar/
 * ledger exact. Do not alter source reply or recovery receipt. Never promote
 * prior unknown or rejected result. Any failure returns baseline untouched.
 */
export function tryIndependentPortionReAdmission({candidate,result,ctx,catalog,app,hydrateRecipe,reAdmit,options}={}){
 if(!realResult(result)||candidate?.weeklyCandidateOnly!==true||candidate?.simulationOnly===true||candidate?.calendarQualified===true||typeof reAdmit!=='function')return {accepted:false,result,reason:'baseline_not_admitted'};
 const projected=projectIndependentPortions({result,ctx,catalog,app,hydrateRecipe,maxMs:options?.maxMs??500,maxSweeps:options?.maxSweeps??3000,clock:options?.clock??(()=>performance.now())});
 if(!projected.ok||!projected.changed)return {accepted:false,result,reason:projected.reason||'already_individual',projection:projected};
 try{
  const p=ctx.wire.payload,pm=new Map(catalog.products.map(x=>[x.id,x])),byId=new Map(projected.items.map(x=>[x.id,x])),prior=new Map(result.items.map(x=>[x.id,x]));
  if(!Array.isArray(candidate.items)||candidate.items.length!==result.items.length||new Set(candidate.items.map(x=>x.id)).size!==candidate.items.length)return {accepted:false,result,reason:'source_candidate_identity'};
  const retry=copy(candidate);const replacement=retry.items.map(x=>{const y=byId.get(x.id),z=prior.get(x.id);if(!y||x.meal!==z.meal||x.factors.length!==z.factors.length||!close(sum(x.factors),sum(z.factors),EPS)||x.ingredients.length!==z.ingredients.length||x.ingredients.some((g,i)=>g.id!==z.ingredients[i].id||g.adjustedG!==z.ingredients[i].adjustedG||g.baseG!==z.ingredients[i].baseG||g.flex!==z.ingredients[i].flex))throw Error('source_candidate_mass');return {...x,factors:[...y.factors]};});
  retry.items=replacement;const next=reAdmit(retry);
  if(!realResult(next)||!fixedMass(projected.items,next.items,p,pm,{factorExact:true})||!equal(next.ledger,result.ledger)||!equal(next.calendar,result.calendar)||next.unknownUpperCount!==result.unknownUpperCount||!equal(next.audit.issues.map(x=>[x.reason,x.person,x.day,x.id,x.key]).sort(),result.audit.issues.map(x=>[x.reason,x.person,x.day,x.id,x.key]).sort())||!close(next.rationCost,result.rationCost,EPS)||!nativeReview(next.items,ctx,catalog,app).ok)return {accepted:false,result,reason:'independent_native_readmission_refused'};
  return {accepted:true,result:next,reason:'independent_verified',projection:{iterations:projected.iterations,rows:projected.rows,elapsedMs:projected.elapsedMs,strictSourceQualified:projected.strictSourceQualified,missingUpperCount:projected.missingUpperCount}};
 }catch{return {accepted:false,result,reason:'independent_readmission_error'};}
}
