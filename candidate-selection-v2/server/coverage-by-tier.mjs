// Explicit editorial target audit only. Target allocation must be passed, not inferred or approved here.
// Runtime pack selection/lane maximum untouched. Counts are actual reviewed index positions only.
const TIERS=['economy','basic','premium','vip'],ALLERGIES=['none','milk','egg','nuts','fish'];
export function coverageReportByTier(index,targetByTier){
 if(!index||!Array.isArray(index.coverage)||typeof index.getLane!=='function'||!targetByTier||Object.keys(targetByTier).length!==4||!TIERS.every(t=>Object.hasOwn(targetByTier,t)))throw new TypeError('explicit tier targets required');
 for(const t of TIERS){const x=targetByTier[t];if(!x||Object.keys(x).length!==2||!['classic','healthy'].every(s=>Object.hasOwn(x,s)&&Number.isInteger(x[s])&&x[s]>=0&&x[s]<=8))throw new TypeError('invalid style target');}
 const rows=[],ids=new Set(),fingerprints=new Set(),repeatClasses=new Set();
 for(const tier of TIERS)for(const mealsPerDay of [3,4])for(const allergy of ALLERGIES){
  const entries=index.getLane(tier,mealsPerDay,allergy);if(!Array.isArray(entries))throw new TypeError('invalid lane');
  const styles={classic:0,healthy:0},seen=new Set();for(const e of entries){if(!e?.pack||e.pack.tier!==tier||e.pack.mealsPerDay!==mealsPerDay||e.pack.allergy!==allergy||!Object.hasOwn(styles,e.pack.style)||typeof e.pack.id!=='string'||typeof e.fingerprint!=='string'||!e.fingerprint||typeof e.repeatClass!=='string'||!e.repeatClass||seen.has(e.pack.id))throw new TypeError('invalid indexed lane');seen.add(e.pack.id);styles[e.pack.style]++;ids.add(e.pack.id);fingerprints.add(e.fingerprint);repeatClasses.add(e.repeatClass);}
  const target={...targetByTier[tier]},missing={},extra={};for(const style of ['classic','healthy']){missing[style]=Math.max(0,target[style]-styles[style]);extra[style]=Math.max(0,styles[style]-target[style]);}
  rows.push({tier,mealsPerDay,allergy,target,styles,missing,extra});
 }
 const sum=(field)=>rows.reduce((z,r)=>z+r[field].classic+r[field].healthy,0),target=sum('target'),available=sum('styles'),missing=sum('missing'),extra=sum('extra');
 return {target,validatedPositions:available,positionsWithinTarget:available-extra,missingPositions:missing,overTargetPositions:extra,distinctPackIds:ids.size,distinctMenuFingerprints:fingerprints.size,distinctMenuRepeatClasses:repeatClasses.size,rows};
}
