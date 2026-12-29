// Conservative upper bounds from exact full eligible engine labels/cards.
// No solver calls, no stock mutation. Product-specific and group bounds are
// necessary conditions only: a value below the upper is NOT proof of feasibility.
export const CAP_POLICY='V578-Pa-physical-shared-v1';
export const EXPECTED_ENGINE_SOURCE='01b52262d5b553269206ab140c9376bce161ae7ea4be142b5ba88560f1ffdcb4';
const M='blds',CAP=[450,550,550,250],BAND=[400,450,400,150],DENS=['any','light','medium','dense'];
const DIET={all:0,no_pork:32,pescatarian:1,no_fish:2,vegetarian:3,vegan:31,no_dairy:4,no_eggs:8};
const finite=Number.isFinite,up=x=>Math.ceil((x+1e-8)*1e6)/1e6;
const invalid=reason=>({ok:false,reason,products:{},groups:{},proofs:[]});
function decode64(s){
 const b=atob(s),a=Uint8Array.from(b,c=>c.charCodeAt(0));let pos=0;
 const read=()=>{let n=0,f=1;for(let i=0;i<8;i++){if(pos>=a.length)throw Error('truncated manifest');let k=a[pos++];n+=(k&127)*f;if(k<128){if(!Number.isSafeInteger(n))throw Error('invalid manifest value');return n}f*=128}throw Error('invalid manifest varint')};
 const rows=[];while(pos<a.length){let r=Array.from({length:9},read);r[5]--;let n=read();if(n>512)throw Error('bad ingredient count');r.push(Array.from({length:2*n},read));let m=read();if(m>512)throw Error('bad label product list');if(m)r.push(Array.from({length:m},read));rows.push(r)}return rows;
}
const rowCache=new WeakMap,privateDecodedRows=new WeakSet;
function manifestRows(m){
 if(rowCache.has(m))return rowCache.get(m);
 const compressed=m.encoding==='uvarint-row-v1',rows=compressed?decode64(m.data):m.rows;
 if(!Array.isArray(rows)||m.eligibleRows!==rows.length||m.invalid!==0||m.duplicate!==0)throw Error('incomplete manifest');
 for(const r of rows){if(!Array.isArray(r)||r.length<10||r.slice(0,9).some(x=>!finite(x))||!Number.isInteger(r[0])||!Number.isInteger(r[1])||!Number.isInteger(r[2])||r[7]<=0||r[8]<=0||!Number.isInteger(r[6])||r[6]<=0||r[6]>=16||!Array.isArray(r[9])||r[9].length%2!==0)throw Error('bad manifest row');const seen=new Set();for(let i=0;i<r[9].length;i+=2){const id=r[9][i],g=r[9][i+1];if(!Number.isInteger(id)||id<0||id>=m.products.length||seen.has(id)||!finite(g)||g<=0)throw Error('bad manifest ingredient');seen.add(id)}if(r[10]&&(!Array.isArray(r[10])||r[10].some(id=>!Number.isInteger(id)||id<0||id>=m.products.length)))throw Error('bad label list')}
 if(compressed)privateDecodedRows.add(rows);
 rowCache.set(m,rows);return rows;
}
function weeklyGroupMember(p,k){if(k==='red')return !!(p.flags&32||p.id==='beef'||/говяд|свинин|баранин|телят|ягнят/i.test(p.name));if(k==='egg')return !!(p.flags&8||p.id==='eggs'||/яйц|яич/i.test(p.name));return false}
export function computeInventoryCapacity({manifest,catalog,payload}){
 try{
  if(!manifest||manifest.catalogVersion!==catalog?.version||manifest.capPolicy!==CAP_POLICY||manifest.engineSourceSha!==EXPECTED_ENGINE_SOURCE)return invalid('manifest_version_unverified');
  if(!Array.isArray(catalog.products)||!Array.isArray(manifest.products)||new Set(manifest.products).size!==manifest.products.length||catalog.products.length!==manifest.products.length)return invalid('manifest_products_mismatch');
  const products=new Map(catalog.products.map(p=>[p.id,p])),index=new Map(manifest.products.map((id,i)=>[id,i]));if(manifest.products.some(id=>!products.has(id)))return invalid('manifest_products_mismatch');
  const p=payload,f=p?.filters,portions=p?.family?.portions,days=p?.days,meals=p?.meals;
  if(days!==7||![3,4,5].includes(meals)||!Array.isArray(portions)||!portions.length||portions.length>8||portions.some(x=>!finite(x.kcal)||x.kcal<=0)||!f||!Object.hasOwn(DIET,f.diet)||!DENS.includes(f.density)||f.stove!==true||typeof f.oven!=='boolean'||!Number.isInteger(f.allergens)||f.allergens<0||!Array.isArray(f.forbid)||f.forbid.some(id=>!index.has(id))||(f.difficulty!==null&&!finite(f.difficulty))||!f.time||M.split('').some(m=>f.time[m]!==null&&!finite(f.time[m])))return invalid('unsupported_capacity_context');
  const activeIds=Object.entries(p.stock||{}).filter(([id,g])=>finite(g)&&g>1e-5).map(([id])=>id);
  if(activeIds.some(id=>!index.has(id)))return invalid('unknown_product');
  const slots=[1,1,1,meals-3],familyTotal=portions.reduce((a,b)=>a+b.kcal,0),max=Math.max(...portions.map(x=>x.kcal)),familyRatio=familyTotal/max,main=p.legacySafety?.person,mainRatio=portions.length===1&&main===0?1:null;
  const forbids=new Set(f.forbid.map(id=>index.get(id))),wanted=new Map(activeIds.map(id=>[index.get(id),[[],[],[],[]]]));
  const rows=manifestRows(manifest);
  // Price deliberately NOT filtered: store-price weighting is extra restriction;
  // ignoring all price ceilings keeps this upper optimistic, never lower.
  // An empty wanted map cannot receive recipe bounds. Keep complete manifestRows validation above;
 // only decoded, privately owned compressed rows may skip this output-free scan.
 if(wanted.size||manifest.encoding!=='uvarint-row-v1'||!privateDecodedRows.has(rows))for(const r of rows){const [equip,allergens,flags,diff,time,density,mask,massMilli,kcalMilli,g]=r;
   if(equip&~(f.oven?3:1)||allergens&f.allergens||flags&DIET[f.diet]||f.density!=='any'&&density!==DENS.indexOf(f.density)||f.difficulty!==null&&diff>f.difficulty)continue;
   if(forbids.size){const labelIds=r[10]||g.filter((_,i)=>!(i%2));if(labelIds.some(i=>forbids.has(i)))continue}
   const mass=massMilli/1000,kcal=kcalMilli/1000;
   for(let m=0;m<4;m++){if(!slots[m]||!(mask&(1<<m))||f.time[M[m]]!==null&&time>f.time[M[m]])continue;
    // Entire client-accepted contract: omit Pa score scale and proportional shares.
    // Existing encoded g is an engine flex upper; multiply again by universal
    // 1.1000001 to cover any client flex classification difference.
    const maxScale=(CAP[m]+1e-5)/mass,factor=maxScale*portions.length;
    for(let i=0;i<g.length;i+=2){const a=wanted.get(g[i]);if(a)a[m].push(up(g[i+1]/1000*factor*1.1000001))}
   }
  }
  const totalPhysical=up(7*portions.length*(1.1*(450+550+550+250*(meals-3))+1e-5*meals));
  const totalPhysicalDeadline=Array.from({length:7},(_,i)=>up((i+1)*portions.length*(1.1*(450+550+550+250*(meals-3))+1e-5*meals)));
  const maxEnergy=finite(p.macroBounds?.kcal?.max)&&p.macroBounds.kcal.max>0?Math.min(p.macroBounds.kcal.max+1e-5,1.03*familyTotal*7+1e-5*portions.length):1.03*familyTotal*7+1e-5*portions.length;
  const groups={};for(const k of ['red','egg']){const lim=p.legacySafety?.weekly?.[k];if(mainRatio&&finite(lim)&&lim>=0){const upper=up((lim+1e-5)/mainRatio);groups[k]={members:activeIds.filter(id=>weeklyGroupMember(products.get(id),k)),weeklyUpper:upper,proof:{kind:'legacy_weekly_shared_'+k,upper,mainRatio,limit:lim}}}}
  const out={};for(const id of activeIds){const a=wanted.get(index.get(id));for(const entries of a)entries.sort((x,y)=>y-x);let deadlineUpper=Array.from({length:7},(_,d)=>up(a.reduce((z,entries,m)=>z+entries.slice(0,(d+1)*slots[m]).reduce((s,n)=>s+n,0),0)));
   // Across different meal categories the same recipe may appear in multiple top
   // lists. That only overstates capacity; true global distinctness is stricter.
   const proofs=deadlineUpper.map((upper,d)=>({kind:'full_catalog_distinct_meal_prefix',days:d+1,upper}));
   const q=products.get(id),energy=q.nutrients?.kcal;let globalUpper=totalPhysical;proofs.push({kind:'physical_total_mass',upper:totalPhysical});
   if(finite(energy)&&energy>0&&finite(maxEnergy)){let upper=up(maxEnergy*100/energy);globalUpper=Math.min(globalUpper,upper);proofs.push({kind:'product_energy_week_upper',upper,energyPer100g:energy,maxEnergy})}
   for(const g of Object.values(groups))if(g.members.includes(id)){globalUpper=Math.min(globalUpper,g.weeklyUpper);proofs.push(g.proof)}
   deadlineUpper=deadlineUpper.map((u,d)=>Math.min(u,globalUpper,totalPhysicalDeadline[d]));out[id]={weeklyUpper:deadlineUpper[6],deadlineUpper,proofs};
  }
  return {ok:true,catalogVersion:catalog.version,capPolicy:manifest.capPolicy,proofModel:'hydrator-mass-conservative-v2',manifestRows:rows.length,products:out,groups,totalPhysical,totalPhysicalDeadline,proofs:[]};
 } catch(e){return invalid('manifest_capacity_unavailable')}
}


