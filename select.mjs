export const meals='blds';
export const cuts=[15,30,60,null];
// Keep 60 for already-installed clients; new UI only offers 100/150/220/350/unlimited.
export const prices=[60,100,150,220,350,null];
export const difficulty=[2,5,7,null];
export const densities=['light','medium','dense'];
export const diets={all:0,no_pork:32,pescatarian:1,no_fish:2,vegetarian:3,vegan:31,no_dairy:4,no_eggs:8};
const valid=(xs,v)=>xs.includes(v);
export function options(x, knownProducts){
 if(!x||!x.time||Object.keys(x.time).length!==4||!Array.from(meals).every(m=>Object.hasOwn(x.time,m)&&valid(cuts,x.time[m])))throw Error('time');
 if(!valid(prices,x.price)||!valid(difficulty,x.difficulty)||!(x.density==='any'||valid(densities,x.density))||!Object.hasOwn(diets,x.diet)||typeof x.oven!=='boolean'||x.stove!==true)throw Error('filters');
 if(!Number.isInteger(x.allergens)||x.allergens<0||x.allergens>2047)throw Error('allergens');
 if(!Array.isArray(x.forbid)||x.forbid.length>40||x.forbid.some(id=>typeof id!=='string'||!knownProducts.has(id)))throw Error('forbid');
 if(x.preference!==undefined&&!['balanced','meat','fish','plant'].includes(x.preference))throw Error('filters');
 if(x.variant!==undefined&&(!Number.isInteger(x.variant)||x.variant<0||x.variant>9))throw Error('variant');
 return {...x,forbid:[...new Set(x.forbid)].sort(),variant:x.variant??0,preference:x.preference??'balanced'};
}
const fits=(val,cap)=>cap===null||val<=cap;
export function getPools(rows,x){
 const sets=[[],[],[],[]],prefer=[[],[],[],[]],forbid=new Set(x.forbid);
 for(const r of rows){
  if((r.review_reasons?.length??0)||(x.density!=='any'&&r.density_class!==x.density)||!Number.isInteger(r.equipment)||(r.equipment&~(x.oven?3:1))||!Number.isInteger(r.allergens)||(r.allergens&x.allergens)||!Number.isInteger(r.flags)||(r.flags&diets[x.diet])||!Number.isFinite(r.difficulty)||!fits(r.difficulty,x.difficulty)||!Number.isFinite(r.cook_minutes)||!Array.isArray(r.products)||!r.products.length||r.products.some(p=>forbid.has(p)))continue;
  const ahead=x.preference==='meat'?r.flags&1:x.preference==='fish'?r.flags&2:x.preference==='plant'?!(r.flags&3):false;
  for(let n=0;n<4;n++){const m=meals[n],p=r.per_meal[m];if(p&&Number.isInteger(p.price_band)&&p.price_band>=0&&p.price_band<5&&(x.price===null||(x.price===350?Number.isFinite(p.cost)&&p.cost<=350:p.price_band<=prices.indexOf(x.price)))&&fits(r.cook_minutes,x.time[m]))(ahead?prefer[n]:sets[n]).push(r.id);}
 }
 return sets.map((v,i)=>prefer[i].concat(v));
}
const rotated=(a,n)=>a.length?a.slice(n%a.length).concat(a.slice(0,n%a.length)):[];
function chooseOffset(sets,variant=0){
 const [B,L,D,S]=sets.map((p,i)=>rotated(p,variant*(1+i*2)));
 if(sets.some(s=>s.length<50))return null;
 const lunch=new Set(L), dinner=new Set(D), l=L.filter(id=>!dinner.has(id)).slice(0,50),d=D.filter(id=>!lunch.has(id)).slice(0,50);
 const common=L.filter(id=>dinner.has(id)).slice(0,100-l.length-d.length);
 if(l.length+d.length+common.length!==100)return null;
 const n=50-l.length;
 const items=[B.slice(0,50),l.concat(common.slice(0,n)),d.concat(common.slice(n)),S.slice(0,50)].flatMap((ids,m)=>ids.map((id,i)=>({id,meal:meals[m],cycle:i<30?1:2})));
 if(items.length!==200||new Set(items.map(x=>x.id)).size!==200)throw Error('pack_integrity');
 return items;
}
export function choose(sets,variant=0){
 const base=chooseOffset(sets);
 if(!base||!variant)return base;
 const considered=new Set();let n=0;
 const remember=items=>{const key=items.map(x=>x.id).sort().join(',');if(considered.has(key))return false;
  considered.add(key);return n++===variant;};
 remember(base);
 for(let i=1;i<=12;i++){const c=chooseOffset(sets,i);if(c&&remember(c))return c;}
 const existing=new Set(base.map(x=>x.id));
 for(let meal=0;meal<4;meal++)for(const id of sets[meal])if(!existing.has(id)){
  for(let n=0;n<50;n++){const pos=meal*50+n,c=base.slice();c[pos]={...c[pos],id};if(remember(c))return c;}
 }
 return null;
}
export function engine(snapshot){
 const {labels,cards,version,productVersion,products}=snapshot;
 const ids=new Set(),known=new Set(products.map(x=>x.id));
 for(const r of labels){
  if(typeof r.id!=='string'||ids.has(r.id))throw Error('snapshot_ids');ids.add(r.id);
  if(!r.review_reasons?.length){
   const c=Object.hasOwn(cards,r.id)&&cards[r.id];
   if(!c||c.id!==r.id||!Array.isArray(c.ing)||!c.ing.length||c.ing.some(i=>!known.has(i.id))||[...new Set(c.ing.map(i=>i.id))].sort().join()!==[...r.products].sort().join())throw Error('snapshot_card');
  }
 }
 return {
  match(input,method='pack'){
   const x=options(input,known),sets=getPools(labels,x),items=choose(sets,x.variant);
   if(method==='pack')return {version,productVersion,counts:sets.map(x=>x.length),items:items?.map(x=>({...x,dish:cards[x.id]}))??null};
   if(method!=='list')throw Error('method');
   const unique=new Set(sets.flat());
   return {version,productVersion,counts:sets.map(x=>x.length),sets,cards:Object.fromEntries([...unique].map(id=>[id,cards[id]]))};
  }
 };
}
