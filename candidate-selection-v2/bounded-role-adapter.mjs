// Candidate-only bounded proposal; final selectWeek must independently call validateAdaptation.
// No nutrition targets, new portion limits, recipe modification, or stock are manufactured here.
const GRID=Object.freeze([1,.9,1.1,.8,1.2,.7,1.3]);
const ROLES=['breakfast','lunch','dinner','snack'];
const key=(id,unit)=>JSON.stringify([id,unit]);
const finite=Number.isFinite;
function *roleVectors(roles,i=0,v={}){
 if(i===roles.length-1){yield {...v,[roles[i]]:1};return;}
 for(const f of GRID) yield*roleVectors(roles,i+1,{...v,[roles[i]]:f});
}
function base(index,pack,keys){
 return pack.days.map(d=>d.meals.map(m=>{
  const r=index.getRecipe(m.recipeId),totals=Array(keys.length).fill(0);
  for(const ing of r.ingredients){
   const food=index.getProduct(ing.productId),nut=new Map(food.nutrients.map(n=>[key(n.id,n.unit),n.valuePer100g]));
   keys.forEach((k,i)=>{const v=nut.get(k); if(!finite(v)||v<0)throw Error('unknown required nutrient');totals[i]+=v*ing.grams/100;});
  }
  if(!finite(totals[0])||totals[0]<=0)throw Error('invalid energy');
  return {role:m.role,totals,min:r.portionScale.min,max:r.portionScale.max};
 }));
}
function tryVector(rows,member,keys,vector,weekUniform){
 const dayEnergy=rows.map(d=>d.reduce((a,m)=>a+m.totals[0]*vector[m.role],0));
 const weekly=Array(keys.length).fill(0),scaleRows=[];
 const common=7*member.energyTargetKcal/dayEnergy.reduce((a,b)=>a+b,0);
 const limits=member.limits.map(l=>({...l,i:keys.indexOf(key(l.id,l.unit))}));
 function valid(a,period){return limits.every(l=>l.period!==period||finite(a[l.i])&&(l.min===undefined||a[l.i]>=l.min)&&(l.max===undefined||a[l.i]<=l.max));}
 for(let i=0;i<rows.length;i++){
  const factors=[],day=Array(keys.length).fill(0);
  for(const m of rows[i]){
   const f=vector[m.role]*(weekUniform?common:member.energyTargetKcal/dayEnergy[i]);
   if(!finite(f)||f<m.min||f>m.max||f<=0)return null;
   factors.push(f);for(let n=0;n<keys.length;n++){const q=m.totals[n]*f;day[n]+=q;weekly[n]+=q;}
  }
  if(!valid(day,'day'))return null;
  scaleRows.push(factors);
 }
 return valid(weekly,'week')?scaleRows:null;
}
export function boundedRolePortionAdapter(index,pack,profile){
 const result=Object.create(null),roles=ROLES.slice(0,pack.mealsPerDay);
 const uniform=Object.fromEntries(roles.map(r=>[r,1]));
 for(const member of profile.members){
  if(!finite(member.energyTargetKcal)||member.energyTargetKcal<=0||typeof member.energyTargetSource!=='string'||!member.energyTargetSource)throw Error('trusted energy required');
  const keys=[...new Set([key('kcal','kcal'),...member.limits.map(l=>key(l.id,l.unit))])];
  const rows=base(index,pack,keys);
  let proposal=tryVector(rows,member,keys,uniform,true);
  // One common weekly factor first, then <=7^(meals-1) deterministic per-role vectors.
  // Daily energy normalization is not a heavy optimizer, nor proof that no other solution exists.
  if(!proposal)for(const vector of roleVectors(roles)){
   proposal=tryVector(rows,member,keys,vector,false);if(proposal)break;
  }
  if(!proposal)throw Error('bounded portion proposals exhausted');
  result[member.id]=proposal;
 }
 return result;
}
