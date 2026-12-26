import {arrangeChronologyV521} from './placement-v533.mjs';
import {createChronologyScore,chronologyRankLess} from '../candidate-v528/chronology-arranger-v528.mjs';
const E=1e-5, fin=Number.isFinite;
// Search only same-meal slot permutations. Known partial sums are independent of
// source gaps. Missing source is NOT certified by this search or its witnesses.
export function riskPlacementSeeds(args,{restarts=40,steps=10000,maxSeeds=4}={}){
 const {items,days,upperDaily,productMap,nutrientUpper}=args;if(!Array.isArray(items)||!Array.isArray(upperDaily)||!Number.isInteger(days)||days<1||days>7)return {status:'unsupported',seeds:[]};
 const caps=upperDaily.flatMap((c,j)=>Object.entries(c).map(([k,cap])=>({j,k,cap})));if(caps.some(x=>!fin(x.cap)||x.cap<=0))return {status:'unsupported',seeds:[]};
 const vectors=items.map(x=>caps.map(({j,k,cap})=>x.ingredients.reduce((s,g)=>{const v=nutrientUpper(productMap.get(g.id),k==='d'?'vd':k);return s+(fin(v)&&v>=0?v*g.adjustedG*x.factors[j]/100:0)},0)/cap));
 if(vectors.some(v=>v.some(x=>!fin(x)||x<0)))return {status:'unsupported',seeds:[]};
 const pairs=[];for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++)if(items[i].meal===items[j].meal)pairs.push([i,j]);if(!pairs.length)return {status:'unsupported',seeds:[]};
 const totals=caps.map((_,k)=>vectors.reduce((s,v)=>s+v[k],0));if(totals.some((v,k)=>(v-days)*caps[k].cap>days*E)||vectors.some(v=>v.some((x,k)=>(x-1)*caps[k].cap>E)))return {status:'known_mass_infeasible',seeds:[]};
 const orig=items.map(x=>({day:x.day,slot:x.slot}));if(orig.some(x=>!Number.isInteger(x.day)||x.day<0||x.day>=days||!Number.isInteger(x.slot)))return {status:'unsupported',seeds:[]};
 let rngState=529;const rng=()=>{rngState=(Math.imul(rngState,1664525)+1013904223)|0;return(rngState>>>0)/4294967296};
 const dayScore=v=>{let bad=0,excess=0,balance=0;for(let k=0;k<v.length;k++){const x=v[k],e=x-1;if(e*caps[k].cap>E){bad++;excess+=e*e;}balance+=(x-totals[k]/days)**2;}return [bad,excess,balance]};
 // Exact-cover risk-only proof when each meal type has one slot per day.
 const groups=[...new Set(items.map(x=>x.meal))].map(m=>items.map((x,i)=>x.meal===m?i:-1).filter(i=>i>=0));
 if(items.length<=28&&groups.every(g=>g.length===days)&&groups.length<=4){
  const combos=[],byItem=items.map(()=>[]),load=new Float64Array(caps.length),stack=[];
  function enumerate(k,mask){if(k===groups.length){const ix=combos.length;combos.push({mask,ids:stack.slice()});for(const j of stack)byItem[j].push(ix);return;}for(const j of groups[k]){const v=vectors[j];let ok=true;for(let t=0;t<v.length;t++){load[t]+=v[t];if((load[t]-1)*caps[t].cap>E)ok=false;}if(ok){stack.push(j);enumerate(k+1,mask|(1<<j));stack.pop();}for(let t=0;t<v.length;t++)load[t]-=v[t];}}
  enumerate(0,0);const all=(1<<items.length)-1,selected=[],seeds=[],memo=new Set();let exactStates=0,limited=false;
  function cover(mask){if(++exactStates>200000){limited=true;return;}if(mask===all){const pos=orig.map(x=>({...x})),available=new Set(Array.from({length:days},(_,d)=>d));for(const ix of selected){const ids=combos[ix].ids,d=[...available].sort((a,b)=>ids.filter(j=>orig[j].day===b).length-ids.filter(j=>orig[j].day===a).length)[0];available.delete(d);for(const j of ids){pos[j].day=d;pos[j].slot=items.find((x,k)=>x.meal===items[j].meal&&orig[k].day===d).slot;}}seeds.push(items.map((x,i)=>({...x,...pos[i]})));return;}if(memo.has(mask))return;
   let options=null;for(let j=0;j<items.length;j++)if(!(mask&(1<<j))){const a=byItem[j].filter(ix=>!(combos[ix].mask&mask));if(!options||a.length<options.length)options=a;if(!a.length)break;}const before=seeds.length;for(const ix of options||[]){selected.push(ix);cover(mask|combos[ix].mask);selected.pop();if(limited||seeds.length>=maxSeeds)return;}if(seeds.length===before)memo.add(mask);}
  cover(0);if(seeds.length)return {status:'known_risk_only_witness',seeds,explored:exactStates,bestBad:0,method:'exact_cover',legalDailyGroups:combos.length};if(!limited)return {status:'known_risk_only_infeasible',seeds:[],explored:exactStates,bestBad:null,method:'exact_cover',legalDailyGroups:combos.length,unplaceableRecipes:byItem.map((a,i)=>a.length?null:items[i].id).filter(Boolean)};
 }
 const result=[],keys=new Set();let explored=0,bestBad=Infinity;const remember=(pos,bad)=>{bestBad=Math.min(bestBad,bad);if(bad!==0)return false;const key=pos.map(x=>x.day+':'+x.slot).join(',');if(!keys.has(key)){keys.add(key);result.push(items.map((x,i)=>({...x,...pos[i]})));}return result.length>=maxSeeds;};
 for(let trial=0;trial<restarts;trial++){
  const pos=orig.map(x=>({...x}));if(trial)for(const m of new Set(items.map(x=>x.meal))){const ix=items.map((x,i)=>x.meal===m?i:-1).filter(i=>i>=0);for(let n=ix.length-1;n>0;n--){const a=ix[n],b=ix[Math.floor(rng()*(n+1))];[pos[a],pos[b]]=[pos[b],pos[a]];}}
  const loads=Array.from({length:days},()=>new Float64Array(caps.length));for(let i=0;i<pos.length;i++)for(let k=0;k<caps.length;k++)loads[pos[i].day][k]+=vectors[i][k];let scores=loads.map(dayScore),bad=scores.reduce((s,a)=>s+a[0],0);if(remember(pos,bad))break;
  for(let n=0;n<steps;n++){
   const [i,j]=pairs[Math.floor(rng()*pairs.length)],a=pos[i].day,b=pos[j].day;if(a===b)continue;explored++;const va=vectors[i],vb=vectors[j],beforeA=scores[a],beforeB=scores[b];for(let k=0;k<caps.length;k++){const d=vb[k]-va[k];loads[a][k]+=d;loads[b][k]-=d;}
   const sa=dayScore(loads[a]),sb=dayScore(loads[b]),deltaBad=sa[0]+sb[0]-beforeA[0]-beforeB[0],deltaExcess=sa[1]+sb[1]-beforeA[1]-beforeB[1],deltaBalance=sa[2]+sb[2]-beforeA[2]-beforeB[2];
   // Annealing is an internal proposal heuristic only, not a safety relaxation.
   const delta=deltaBad*.25+deltaExcess*8+deltaBalance*.003,temp=.1*(1-n/steps)+.001;
   if(delta<=0||rng()<Math.exp(-delta/temp)){[pos[i],pos[j]]=[pos[j],pos[i]];scores[a]=sa;scores[b]=sb;bad+=deltaBad;if(remember(pos,bad))break;}else for(let k=0;k<caps.length;k++){const d=vb[k]-va[k];loads[a][k]-=d;loads[b][k]+=d;}
  }if(result.length>=maxSeeds)break;
 }
 return {status:result.length?'known_risk_only_witness':'search_exhausted_unknown',seeds:result,explored,bestBad};
}
export function arrangeChronologyV529(args){const base=arrangeChronologyV521(args);if(base.metrics.bad===0)return base;const search=riskPlacementSeeds({...args,items:base.items});const evaluate=createChronologyScore(args);let best=base,attempts=0;for(const seed of search.seeds){const s=evaluate(seed);attempts++;if(s.metrics.bad!==0)continue;const candidate={items:seed,...s,packageQualified:s.calendar.every(x=>x.ok)&&s.metrics.shortageEvents===0,knownDailyUpperQualified:s.metrics.bad===0&&s.metrics.unknown===0,requiresFinalAudit:true};if(chronologyRankLess(candidate.score,best.score))best=candidate;if(candidate.packageQualified)break;const refined=arrangeChronologyV521({...args,items:seed,maxRestarts:1,maxProductSeeds:1});if(chronologyRankLess(refined.score,best.score))best=refined;if(best.metrics.bad===0&&best.packageQualified)break;}
 return {...best,placementProofs:best.placementProofs??base.placementProofs??[],riskPlacement529:{status:search.status,explored:search.explored,bestBad:search.bestBad,seeds:search.seeds.length,attempts,knownRemaining:best.metrics.bad,packageQualified:best.packageQualified,method:search.method??"bounded_annealing",legalDailyGroups:search.legalDailyGroups??null,unplaceableRecipes:search.unplaceableRecipes??[]}};
}
