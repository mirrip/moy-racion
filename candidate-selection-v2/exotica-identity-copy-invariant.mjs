export function runSyntheticExoticaInvariant(){
// COPY-ONLY synthetic invariant; no D1 connection, real IDs, user or production changes.
// No digest or source-completeness certification: use independently pinned complete source export before any real migration.
const canonical=x=>x===null||typeof x!=='object'?JSON.stringify(x):Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
const clone=x=>JSON.parse(canonical(x)),eq=(a,b)=>canonical(a)===canonical(b),assert=(x,code)=>{if(!x)throw Error(code)},key=x=>typeof x==='string'&&x.length>0;
const unique=(xs,code)=>{assert(xs.every(key)&&new Set(xs).size===xs.length,code);return new Set(xs)};
function stageCopy({legacy,pinnedInventory,fresh,acceptedNativeSnapshots}){
 const before=canonical({legacy,acceptedNativeSnapshots});
 assert(legacy.snapshotId===pinnedInventory.snapshotId,'wrong source snapshot');
 const ids=unique(legacy.records.map(r=>r.id),'legacy duplicate'),pin=unique(pinnedInventory.dishIds,'pin duplicate');
 assert(ids.size===pin.size&&[...ids].every(id=>pin.has(id)),'incomplete old inventory');
 assert(legacy.records.length===pinnedInventory.count,'wrong legacy count');
 assert(eq(legacy.records.map(r=>r.id).sort(),pinnedInventory.dishIds.slice().sort()),'legacy identity mismatch');
 // Preserve all statuses, item order, media IDs/URLs including explicit nulls. Category is a sidecar, not destructive edit.
 const archive={snapshotId:legacy.snapshotId,category:'Exotica',rows:legacy.records.map(r=>({legacyId:r.id,category:'Exotica',record:clone(r),selectionEligible:false}))};
 assert(archive.rows.every(r=>eq(r.record,legacy.records.find(old=>old.id===r.legacyId))),'archive fidelity');
 assert(fresh.releaseId&&/^[a-z0-9][a-z0-9-]*$/.test(fresh.releaseId),'new release ID');
 const prefix='fresh-v2-'+fresh.releaseId+'-',newIds=unique(fresh.recipes.map(r=>r.id),'new duplicate');
 assert([...newIds].every(id=>id.startsWith(prefix)&&id.length>prefix.length&&!ids.has(id)),'new ID collision or namespace mismatch');
 for(const r of fresh.recipes){
  // Provenance is a required independent review record, never inferred from renamed IDs or a title.
  assert(r.origin==='independently-authored-fresh'&&key(r.reviewId)&&!Object.hasOwn(r,'legacyRecipeId')&&!Object.hasOwn(r,'legacyTemplateRef'),'old or unreviewed recipe provenance');
  assert(Array.isArray(r.variantRecipeIds)&&r.variantRecipeIds.every(id=>newIds.has(id)&&!ids.has(id)),'old or wrong-release variant');
 }
 unique(fresh.packs.map(p=>p.id),'pack duplicate');
 const used=new Set();
 for(const pack of fresh.packs){assert(pack.releaseId===fresh.releaseId&&Array.isArray(pack.recipeIds)&&pack.recipeIds.length>0,'wrong pack release');for(const id of pack.recipeIds){assert(newIds.has(id)&&!ids.has(id),'old or missing pack recipe');used.add(id);}}
 assert(used.size===newIds.size,'unreferenced fresh record cannot be part of approved executable manifest');
 // Existing accepted data remains in its source; reader uses original ID lookup and never new manifest fallback.
 for(const snap of acceptedNativeSnapshots){assert(ids.has(snap.legacyDishId),'accepted history recipe missing');assert(Object.hasOwn(snap,'mealSnapshot'),'accepted snapshot missing');}
 const out={archive,newManifest:clone(fresh),acceptedNativeSnapshots:clone(acceptedNativeSnapshots),activationAllowed:false,canPersist:false};
 assert(canonical({legacy,acceptedNativeSnapshots})===before,'original mutated');
 assert(eq(out.acceptedNativeSnapshots,acceptedNativeSnapshots),'history altered');
 return out;
}
const old={snapshotId:'fixture-snapshot',records:[{id:'legacy-a',status:'ok',imageRef:'https://fixture.invalid/a.avif',items:[{pos:1,id:'ingredient-x',g:100}],alreadyArchived:false},{id:'legacy-b',status:'hidden',imageRef:null,items:[],alreadyArchived:true},{id:'legacy-c',status:'ok',imageRef:'https://fixture.invalid/c.avif',items:[{pos:2,id:'ingredient-y',g:9},{pos:3,id:'ingredient-x',g:19}],alreadyArchived:true}]};
const inventory={snapshotId:'fixture-snapshot',count:3,dishIds:['legacy-a','legacy-b','legacy-c']};
const fresh={releaseId:'r1',recipes:[{id:'fresh-v2-r1-a',origin:'independently-authored-fresh',reviewId:'r-a',variantRecipeIds:[]},{id:'fresh-v2-r1-b',origin:'independently-authored-fresh',reviewId:'r-b',variantRecipeIds:['fresh-v2-r1-a']}],packs:[{id:'p-r1',releaseId:'r1',recipeIds:['fresh-v2-r1-a','fresh-v2-r1-b']}]};
const accepted=[{legacyDishId:'legacy-b',mealSnapshot:{title:'historical synthetic',g:123,actualEaten:true}}];
const base={legacy:old,pinnedInventory:inventory,fresh,acceptedNativeSnapshots:accepted};
let checks=0;function check(x){assert(x,'fixture test');checks++}function fail(fn,code){try{fn()}catch(e){check(e.message===code);return}throw Error('expected failure '+code)}
const before=canonical(base),out=stageCopy(base);check(out.archive.rows.length===3);check(out.archive.rows.every(r=>r.selectionEligible===false));check(out.archive.rows[1].record.status==='hidden');check(eq(out.archive.rows[2].record.items,old.records[2].items));check(out.archive.rows[0].record.imageRef===old.records[0].imageRef);check(out.archive.rows[1].record.imageRef===null);check(eq(out.acceptedNativeSnapshots,accepted));check(out.activationAllowed===false&&out.canPersist===false);check(canonical(base)===before);
fail(()=>stageCopy({...base,legacy:{...old,records:old.records.slice(0,2)}}),'incomplete old inventory');
fail(()=>stageCopy({...base,legacy:{...old,records:[old.records[0],old.records[0],old.records[2]]}}),'legacy duplicate');
fail(()=>stageCopy({...base,pinnedInventory:{...inventory,snapshotId:'other'}}),'wrong source snapshot');
fail(()=>stageCopy({...base,pinnedInventory:{...inventory,dishIds:['legacy-a','legacy-b','other']}}),'incomplete old inventory');
fail(()=>stageCopy({...base,fresh:{...fresh,recipes:[{...fresh.recipes[0],id:'legacy-a'},fresh.recipes[1]]}}),'new ID collision or namespace mismatch');
fail(()=>stageCopy({...base,fresh:{...fresh,recipes:[{...fresh.recipes[0],id:'fresh-v2-r2-a'},fresh.recipes[1]]}}),'new ID collision or namespace mismatch');
fail(()=>stageCopy({...base,fresh:{...fresh,recipes:[{...fresh.recipes[0],legacyTemplateRef:'legacy-a'},fresh.recipes[1]]}}),'old or unreviewed recipe provenance');
fail(()=>stageCopy({...base,fresh:{...fresh,recipes:[{...fresh.recipes[0],origin:'renamed-old'},fresh.recipes[1]]}}),'old or unreviewed recipe provenance');
fail(()=>stageCopy({...base,fresh:{...fresh,recipes:[{...fresh.recipes[0],variantRecipeIds:['legacy-c']},fresh.recipes[1]]}}),'old or wrong-release variant');
fail(()=>stageCopy({...base,fresh:{...fresh,packs:[{...fresh.packs[0],recipeIds:['legacy-b']}]}}),'old or missing pack recipe');
fail(()=>stageCopy({...base,fresh:{...fresh,packs:[{...fresh.packs[0],releaseId:'r2'}]}}),'wrong pack release');
fail(()=>stageCopy({...base,fresh:{...fresh,packs:[{...fresh.packs[0],recipeIds:['fresh-v2-r1-a']}]}}),'unreferenced fresh record cannot be part of approved executable manifest');
fail(()=>stageCopy({...base,acceptedNativeSnapshots:[{legacyDishId:'missing',mealSnapshot:{}}]}),'accepted history recipe missing');
check(canonical(base)===before);
// Synthetic rollback: do not switch active pointer until archive+fresh qualification. Even rollback cannot mix lane IDs.
let pointer=null;const staged=out;check(pointer===null&&staged.activationAllowed===false);const hypotheticalApproved='new-reviewed-r1';pointer=hypotheticalApproved;check(pointer===hypotheticalApproved);pointer=null;check(pointer===null&&canonical(base)===before);
return {checks,syntheticOnly:true,activationAllowed:false,canPersist:false};
}
console.log(JSON.stringify(runSyntheticExoticaInvariant()));
