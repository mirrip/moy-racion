// Canonical groups and anchor thresholds retained from the existing client.
const staples=/^(buckwheat|rice|oat|millet|bulgur|couscous|barley|pearl_barley|corn_grits|semolina|quinoa|spelt|pasta|noodles_egg|rice_noodles|soba|udon|potato)(_|$)/;
export function groupKey(p){if(!p)return null;const a=p.id,i=p.section_id;return a==='potato_starch'?null:staples.test(a)?/^(pasta|noodles_egg|soba|udon|rice_noodles)/.test(a)?'staple:pasta':/^(pearl_barley|barley)/.test(a)?'staple:barley':'staple:'+a.split('_')[0]:i==='legume'?'staple:'+a.split('_')[0]:['meat','poultry','fish','seafood','soy'].includes(i)||['fruit','berry','veg','mush','eggs','cottage'].includes(i)&&!['garlic','onion','ginger','lemon','lime'].includes(a)?'main:'+a.split('_')[0]:null;}
export function principalAnchors(ingredients,pm){const a=new Map();let total=0;for(const x of ingredients){const g=groupKey(pm.get(x.id)),n=x.adjustedG??x.baseG??x.g??0;if(!g||!(n>0))continue;total+=n;a.set(g,(a.get(g)||0)+n);}const s=[...a].filter(([g,n])=>g.startsWith('staple:')?n>=20&&n>=total*.1:n>=45&&n>=total*.25).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));return [s.find(([g])=>g.startsWith('staple:'))?.[0],s.find(([g])=>g.startsWith('main:'))?.[0]].filter(Boolean);}
// The application already sends ALL compatible short-lived stock in mandatoryUse,
 // not just the lots ending this week. priorityUse adds the weekly medium-term share.
 // Ordinary long-term stock never acquires an exception just because it is abundant.
export function urgentTarget(body,id){const stock=body.stock?.[id]||0,mandatory=body.mandatoryUse?.[id]||0,priority=body.priorityUse?.[id]||0;return Number.isFinite(stock)&&Number.isFinite(mandatory)&&Number.isFinite(priority)?Math.max(0,Math.min(stock,Math.max(mandatory,priority))):0;}
export function dueInGroup(body,pm,group,id){return groupKey(pm.get(id))===group?urgentTarget(body,id):0;}
// User-approved V500: 5 total, at most 3 per meal category, no date scheduling.
export function caps(body){return {week:Math.min(5,body.days),perMeal:Math.min(3,body.days)};}
export function forcedUrgency(body,pm,group,id,allGrams){const due=dueInGroup(body,pm,group,id);if(due<=1e-5)return false;const {week,perMeal}=caps(body),groups=new Map();for(const g of allGrams){const m=g.__meal||'unknown';let list=groups.get(m)||[];if((g[id]||0)>0)list.push(g[id]);groups.set(m,list)}const portions=[...groups].flatMap(([m,list])=>list.sort((a,b)=>b-a).slice(0,m==='unknown'?week:perMeal)).sort((a,b)=>b-a);return due>portions.slice(0,week).reduce((a,b)=>a+b,0)+1e-5;}
export function necessaryUrgent(body,pm,group,grams,total,allGrams){return Object.entries(grams).some(([id,g])=>id!=='__meal'&&g>1e-5&&forcedUrgency(body,pm,group,id,allGrams)&&(total[id]||0)-g<dueInGroup(body,pm,group,id)-1e-5);}
export function strictDiversityReview(items,body,pm){
 const days=body.days,issues=[],exceptions=[],total={},groups=new Map();
 if(!Array.isArray(items)||!Number.isInteger(days)||days<1||days>7)return {ok:false,issues:[{reason:'invalid_collection'}],exceptions};
 const {week,perMeal}=caps(body);
 for(const item of items){if(!['b','l','d','s'].includes(item.meal)||!Array.isArray(item.ingredients)||!Array.isArray(item.factors)||item.factors.some(f=>!Number.isFinite(f)||f<=0))return {ok:false,issues:[{reason:'invalid_meal_or_amount'}],exceptions};const factor=item.factors.reduce((a,b)=>a+b,0),grams={};for(const x of item.ingredients){if(!pm.has(x.id)||!Number.isFinite(x.adjustedG)||x.adjustedG<0)return {ok:false,issues:[{reason:'invalid_ingredient'}],exceptions};grams[x.id]=(grams[x.id]||0)+x.adjustedG*factor;total[x.id]=(total[x.id]||0)+x.adjustedG*factor;}for(const group of principalAnchors(item.ingredients,pm)){let a=groups.get(group)||[];a.push({id:item.id,meal:item.meal,grams});groups.set(group,a);}}
 for(const [group,rows] of groups){const exempt=[],ordinary=[],allGrams=rows.map(x=>({...x.grams,__meal:x.meal}));for(const row of rows){if(necessaryUrgent(body,pm,group,row.grams,total,allGrams))exempt.push(row);else ordinary.push(row);}
 if(ordinary.length>week)issues.push({group,reason:'weekly_cap',count:ordinary.length,cap:week});
 for(const meal of ['b','l','d','s']){const count=ordinary.filter(x=>x.meal===meal).length;if(count>perMeal)issues.push({group,meal,reason:'meal_weekly_cap',count,cap:perMeal});}
 if(rows.length>week||['b','l','d','s'].some(m=>rows.filter(x=>x.meal===m).length>perMeal))for(const row of exempt)exceptions.push({group,dishId:row.id,meal:row.meal,products:Object.keys(row.grams).filter(id=>row.grams[id]>1e-5&&forcedUrgency(body,pm,group,id,allGrams)&&(total[id]||0)-row.grams[id]<dueInGroup(body,pm,group,id)-1e-5)});
 }
 return {ok:issues.length===0,issues,exceptions};
}

