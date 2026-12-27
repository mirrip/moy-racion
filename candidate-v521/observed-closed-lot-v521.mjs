// A user-confirmed closed old lot is observed available now; its actual historic
// acquisition date remains null in fridge. Calendar-only projection is explicit.
// A date-free manually entered stock lot is known available only from its real
// entry observation. Project a conservative already-opened lot for FEFO; actual
// acquisition/opening dates stay unknown in the persisted stock record. This
// cannot extend a storage deadline or revive an expired lot.
export function observedClosedLot(l,startDay){
 if(l&&Number.isInteger(startDay)&&l.verified===true&&l.acquiredDay===null&&l.opened===null&&l.openedDay===null&&l.availabilitySource==='manual_usable_today'&&Number.isInteger(l.enteredDay)&&l.enteredDay<=startDay&&Number.isInteger(l.usableThroughDay)&&l.usableThroughDay>=startDay&&(!Number.isInteger(l.labelThroughDay)||l.usableThroughDay<=l.labelThroughDay)&&Number.isFinite(l.g)&&l.g>0&&typeof l.lotId==='string'&&l.lotId.length){
  const finiteToday=l.dateSource==='manual_usable_today'&&l.usableThroughDay===l.enteredDay&&l.afterOpenDays===1;
  const noExpiry=l.dateSource==='no_auto_expiry'&&['soy_sauce','salt','sugar'].includes(l.id)&&Number.isInteger(l.afterOpenDays)&&l.afterOpenDays>=1&&l.usableThroughDay>=l.enteredDay;
  if(finiteToday||noExpiry)return {...l,acquiredDay:l.enteredDay,actualAcquiredDay:null,acquiredDayObservedOnly:true,opened:true,openedDay:l.enteredDay,actualOpenedDay:null,openedDayObservedOnly:true};
 }
 if(!l||!Number.isInteger(startDay)||l.acquiredDay!==null||l.verified!==true||l.opened!==false||l.openedDay!==null||l.dateSource!=='user_label_closed'||!Number.isInteger(l.labelThroughDay)||l.labelThroughDay!==l.usableThroughDay||l.usableThroughDay<startDay||!Number.isInteger(l.afterOpenDays)||l.afterOpenDays<1||!Number.isFinite(l.g)||l.g<=0||typeof l.lotId!=='string'||!l.lotId)return l;return {...l,acquiredDay:startDay,actualAcquiredDay:null,acquiredDayObservedOnly:true};
}
