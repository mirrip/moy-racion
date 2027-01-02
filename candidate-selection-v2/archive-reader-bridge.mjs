// Candidate-only reader-first helper. No IDB writes, no external data, no migration.
import {createIncrementalV2Archive} from './incremental-archive-r3.mjs';
import {selectionV2NativeStructural,selectionV2NativeSeal,selectionV2NativeClose} from './native-plan.mjs';
const KEY='selectionV2CompactArchive';
export async function prepareSelectionArchiveReader({store,stateKey,analytics}){
 if(!store||typeof store.getDurableRaw!=='function'||typeof store.getItem!=='function'||typeof store.status!=='function'||typeof store.checkLegacy!=='function'||!analytics)throw Error('Archive reader dependency missing');
 const codec=createIncrementalV2Archive({validatePlan:selectionV2NativeStructural,sealPlan:selectionV2NativeSeal,closeNative:(state,today)=>selectionV2NativeClose(state,today,analytics)});
 function snapshot(){
  const status=store.status(),raw=store.getDurableRaw();
  if(!status.durable||status.critical||status.fatal||status.pending||!Number.isSafeInteger(status.rev)||store.getItem(stateKey)!==raw||!store.checkLegacy())throw Error('Archive state not durable');
  return {raw,rev:status.rev};
 }
 async function read(snap){
  const decoded=snap.raw===null?{}:JSON.parse(snap.raw),q=await codec.openState(decoded);
  if(!q.ok)throw Error('Archive integrity hold: '+q.code);
  const after=snapshot();if(after.raw!==snap.raw||after.rev!==snap.rev)throw Error('Archive changed during validation');
  return {handle:q.store,hadMarker:Object.hasOwn(decoded,KEY),rev:snap.rev};
 }
 const first=snapshot(),opened=await read(first);let claimed=false;
 return Object.freeze({codec,
  claim(raw){const now=snapshot();if(claimed||raw!==first.raw||now.raw!==raw||now.rev!==first.rev)throw Error('Archive startup claim mismatch');claimed=true;return opened;},
  async reopen(expectedRaw){const snap=snapshot();if(snap.raw!==expectedRaw)throw Error('Archive rollback snapshot mismatch');return read(snap);}
 });
}
