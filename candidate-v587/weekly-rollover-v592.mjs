import {isUndatedDryLot,hasUndatedDryMarker} from './undated-dry-stock.mjs';
// Natural week closure is a local archival transition, never a consumption,
// purchase, expiry reset, or quota recalculation. No server interaction.
const EPS=1e-5, PATTERNS={3:'bld',4:'blsd',5:'bslsd'};
const bad=(code)=>{throw Object.assign(Error(code),{code});};
function dateDay(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return NaN;const n=Date.parse(s+'T00:00:00Z');return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===s?n/864e5:NaN;}
const dateAdd=(s,n)=>new Date((dateDay(s)+n)*864e5).toISOString().slice(0,10),positive=n=>Number.isFinite(n)&&n>0;
export function isExpiredWeekly(state,today){const p=state?.plan;return Boolean(p&&(p.weekRequestId||state.weeklyForecast)&&Number.isInteger(p.len)&&Number.isFinite(dateDay(p.start))&&Number.isFinite(dateDay(today))&&dateDay(today)>=dateDay(p.start)+p.len);}
// Raw ledger checks BEFORE helper functions that may normalize/rebuild a legacy
// ledger. A genuine duplicate, negative or mismatched physical lot is not
// permission to discard a week or fabricate an actual status.
export function validateRolloverLedger(fridge,plan,{knownIds=null,knownUnits=null}={}){
 if(!fridge||fridge.v!==2||!Array.isArray(fridge.items)||!Number.isSafeInteger(fridge.revision)||fridge.revision<0)bad('rollover_invalid_fridge');
 // Legacy identity-only rows are valid physical cards but have no proven quantity.
 // Do not turn them into stock or invent mass. Native lot/positive consistency checks below still apply.
 const physical=new Map();for(const x of fridge.items){if(!x||x.amount!==null&&(!Number.isFinite(x.amount)||x.amount<0))bad('rollover_invalid_item');if(x.amount===null){if(typeof x.name!=='string'||!x.name.trim())bad('rollover_invalid_item');continue;}if(typeof x.id==='string'&&x.id)physical.set(x.id,(physical.get(x.id)||0)+x.amount);}
 const raw=fridge.weeklyLots,hasEaten=plan.days.some(d=>d.slots.some(s=>s?.status==='eaten'));
 const typed=id=>knownIds?knownIds.has(id):true;
 if(raw==null){if(hasEaten)bad('rollover_missing_actual_ledger');if([...physical].some(([id,g])=>g>EPS&&typed(id)))bad('rollover_missing_typed_lot');return {events:new Set(),lots:[]};}
 if(raw.v!==1||!Array.isArray(raw.lots)||!Array.isArray(raw.eventIds))bad('rollover_invalid_ledger');
 const receipts=new Set();for(const r of fridge.receipts||[]){if(!r||typeof r.id!=='string'||!r.id||receipts.has(r.id)||!Array.isArray(r.lines)||r.lines.some(x=>x?.buy!==undefined&&(!Number.isFinite(x.buy)||x.buy<0)))bad('rollover_invalid_or_duplicate_receipt');receipts.add(r.id);}
 const ids=new Set(),events=new Set(),sum=new Map();for(const k of raw.eventIds){if(typeof k!=='string'||!k||events.has(k))bad('rollover_duplicate_event');events.add(k);}
 for(const l of raw.lots){
  if(!l||typeof l.lotId!=='string'||!l.lotId||ids.has(l.lotId)||typeof l.id!=='string'||!l.id||!Number.isFinite(l.g)||l.g<0||typeof l.verified!=='boolean'||l.consumedG!==undefined&&(!Number.isFinite(l.consumedG)||l.consumedG<0))bad('rollover_invalid_or_duplicate_lot');ids.add(l.lotId);
  if(hasUndatedDryMarker(l)&&!isUndatedDryLot(l))bad('rollover_invalid_undated_provenance');
  if(l.verified&&!isUndatedDryLot(l)&&(!Number.isInteger(l.usableThroughDay)||(Number.isInteger(l.acquiredDay)&&l.acquiredDay>l.usableThroughDay)||(Number.isInteger(l.enteredDay)&&l.enteredDay>l.usableThroughDay)||(Number.isInteger(l.openedDay)&&l.openedDay>l.usableThroughDay)||(Number.isInteger(l.labelThroughDay)&&l.usableThroughDay>l.labelThroughDay)))bad('rollover_invalid_verified_dates');
  sum.set(l.id,(sum.get(l.id)||0)+l.g);
 }
 for(const [id,g] of sum)if(Math.abs(g-(physical.get(id)||0))>EPS)bad('rollover_physical_mass_mismatch');
 // Known canonical item quantities that have no corresponding positive lot
 // cannot be silently rebuilt when a finalized week was being tracked. Legacy
 // unverified unknown entries may remain without a recognized canonical ID.
 for(const [id,g] of physical)if(g>EPS&&typed(id)){if(!sum.has(id)){
  // V650 native inventory quarantines a known ID with an incompatible mass/volume unit.
  // A sole identity with no raw lot is not available stock; retain this old physical card
  // unchanged during closure, just as native inventory does. Never waive a true typed lot.
  const rows=fridge.items.filter(x=>x.id===id),unit=knownUnits?.get(id),held=rows.length===1&&['g','ml','pcs'].includes(unit)&&['g','ml','pcs'].includes(rows[0].unit)&&(unit==='ml')!==(rows[0].unit==='ml');
  if(held)continue;bad('rollover_missing_typed_lot');
 }if(Math.abs(g-sum.get(id))>EPS)bad('rollover_physical_mass_mismatch');}
 return {events,lots:raw.lots};
}
function validateWeek(state,today){
 const plan=state.plan,draft=state.weeklyForecast,id=plan?.weekRequestId,pattern=PATTERNS[plan?.meals];
 if(!isExpiredWeekly(state,today)||typeof id!=='string'||!id||draft?.requestId!==id||draft.start!==plan.start||draft.len!==plan.len||draft.meals!==plan.meals||plan.len!==7||!pattern||!Array.isArray(plan.days)||plan.days.length!==7||!Array.isArray(draft.days)||draft.days.length!==7||draft.physicalQualified!==true||draft.simulationOnly===true)bad('rollover_invalid_week');
 const recipes=new Set(),statuses=[];for(let di=0;di<7;di++){const a=plan.days[di],b=draft.days[di];if(!Array.isArray(a?.slots)||a.slots.length!==pattern.length||!Array.isArray(b?.slots)||b.slots.length!==pattern.length)bad('rollover_invalid_slots');for(let si=0;si<pattern.length;si++){
   const sl=a.slots[si],ref=b.slots[si];if(!sl?.dish||!ref?.dish||typeof sl.dish.id!=='string'||!sl.dish.id||recipes.has(sl.dish.id)||sl.dish.id!==ref.dish.id||sl.weekRequestId!==id||!Array.isArray(sl.plannedFactors)||sl.plannedFactors.length!==state.people?.length||sl.plannedFactors.some(f=>!positive(f))||!Array.isArray(ref.plannedFactors)||ref.plannedFactors.length!==sl.plannedFactors.length||ref.plannedFactors.some((f,j)=>Math.abs(f-sl.plannedFactors[j])>EPS)||![null,undefined,'eaten','skipped'].includes(sl.status))bad('rollover_invalid_meal');recipes.add(sl.dish.id);statuses.push({day:di,slot:si,status:sl.status??null});
 }}
 const products=Array.isArray(state.productCatalog?.products)?state.productCatalog.products:null,knownIds=products?new Set(products.map(p=>p.id)):null,knownUnits=products&&knownIds.size===products.length?new Map(products.map(p=>[p.id,p.unit])):null;const ledger=validateRolloverLedger(state.fridge,plan,{knownIds,knownUnits});for(const s of statuses){const actual=ledger.events.has('consume:'+id+':'+s.day+':'+s.slot);if(actual!==(s.status==='eaten'))bad('rollover_actual_event_mismatch');}
 return {plan,draft,id,pattern,ledger};
}
// snapshot receives cloned planned-only or confirmed-only slots. It must not
// mutate raw state or invent a nutritional value from an unconfirmed meal.
export function closeExpiredWeekly(state,today,{snapshot,isRare=()=>false}={}){
 if(typeof snapshot!=='function')bad('rollover_snapshot_required');const {plan,draft,id,pattern,ledger}=validateWeek(state,today),fridge=state.fridge,before=JSON.stringify(fridge);if(state.closedWeeklyHistory?.[id])bad('rollover_duplicate_closed_week');
 const analytics=structuredClone(state.analytics||{v:1,days:{}});analytics.days||={};analytics.plannedDays||={};analytics.closedWeeklyDays||={};const closedDays=[],rareLog=new Set(state.rareLog||[]),counts={planned:0,eaten:0,skipped:0,unconfirmed:0};
 for(let di=0;di<7;di++){
  const date=dateAdd(plan.start,di),src=plan.days[di],previous=analytics.days[date]||null,dayCounts={planned:pattern.length,eaten:0,skipped:0,unconfirmed:0};
  const history=structuredClone(src);for(const sl of history.slots){const k=sl.status==='eaten'?'eaten':sl.status==='skipped'?'skipped':'unconfirmed';dayCounts[k]++;if(k==='eaten'&&isRare(sl.dish))rareLog.add(date);if(k==='unconfirmed')sl.closureStatus='unconfirmed';}
  // Planned nutrition uses the accepted forecast, not user status or skipped
  // portions. Actual nutrition uses only meals with confirmed consume events.
  const planned={...structuredClone(draft.days[di]),slots:draft.days[di].slots.map((sl,i)=>{const copy={...structuredClone(sl),status:null};if(src.slots[i].dish.weeklyFactors)copy.dish.weeklyFactors=structuredClone(src.slots[i].dish.weeklyFactors);return copy;})};
  // Current settings may flag even an already eaten recipe as unsafe later.
  // Its confirmed consumption is still historical fact, so the temporary
  // actual nutrition snapshot includes that event (not as a permission to eat).
  const ate={...structuredClone(src),slots:src.slots.map(sl=>{if(sl.status!=='eaten')return null;const copy=structuredClone(sl);delete copy.unsafe;return copy;})};
  const plannedSnapshot=snapshot(plan,planned,di,previous,'planned',draft);if(!plannedSnapshot||typeof plannedSnapshot!=='object')bad('rollover_planned_history_failed');analytics.plannedDays[date]={...plannedSnapshot,historyKind:'planned',weekRequestId:id};
  if(dayCounts.eaten){const actualSnapshot=snapshot(plan,ate,di,previous,'actual',draft);if(!actualSnapshot||typeof actualSnapshot!=='object')bad('rollover_actual_history_failed');analytics.days[date]={...actualSnapshot,historyKind:'confirmed_consumed',weekRequestId:id};}else delete analytics.days[date];
  const meta={requestId:id,date,closedOn:today,...dayCounts};analytics.closedWeeklyDays[date]=meta;history.closedWeekly=meta;closedDays.push(history);for(const k of Object.keys(counts))counts[k]+=dayCounts[k];
 }
 // An actual expired lot remains physically present and identified by the
 // original expiry; this summary is diagnostic only and never deletes it.
 const expired=ledger.lots.filter(l=>l.verified&&l.g>EPS&&Number.isInteger(l.usableThroughDay)&&l.usableThroughDay<dateDay(today)).map(l=>({id:l.id,grams:l.g,usableThroughDay:l.usableThroughDay}));
 const closedWeeks={...(state.closedWeeklyHistory||{}),[id]:{requestId:id,start:plan.start,end:dateAdd(plan.start,6),closedOn:today,...counts,expiredG:expired.reduce((n,x)=>n+x.grams,0)}};
 const next={...state,analytics,closedWeeklyHistory:closedWeeks,lastWeek:{start:plan.start,len:7,meals:plan.meals,days:closedDays},rareLog:[...rareLog].filter(x=>typeof x==='string'&&x>=dateAdd(today,-40)).sort(),plan:null,feed:null,shop:{...state.shop,checked:{},itemPurchases:{},lastBought:null,receiptId:null,range:'all',bought:{...(state.shop?.bought||{})}},ui:{...state.ui,day:0,off:0}};
 // Old purchase undo is no longer applicable to the newly closed week. Actual
 // receipts/request-scoped purchase records and confirmation history are kept.
 delete next.weeklyForecast;delete next.weeklyPurchaseUndo;delete next.weeklyLastConnection;delete next.ui.autoProgress;delete next.ui.autoResult;
 if(JSON.stringify(next.fridge)!==before||next.fridge!==fridge)bad('rollover_physical_mutation');return next;
}
