/* Visual layer: original SVG glyphs and views over the existing nutrition model.
   No requests, credentials, subscription logic or medical inference. */
globalThis.RacionAtelier=(()=>{
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const icons={
  plan:'<rect x="3" y="5" width="18" height="16" rx="5"/><path d="M7 3v4m10-4v4M3 10h18m-13 5 3 3 5-6"/>',
  stream:'<path d="M6 3h9l4 4v13a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5M8 16v-3m4 3v-5m4 5v-2"/>',
  shop:'<path d="M4 8h16l-1.6 11a2 2 0 0 1-2 2H7.6a2 2 0 0 1-2-2L4 8Z"/><path d="M8 8V6a4 4 0 0 1 8 0v2m-7 5v3m6-3v3"/>',
  analytics:'<path d="M4 20V4m0 16h16M8 16l4-6 4 2 4-7"/><circle cx="12" cy="10" r="1.3" fill="currentColor" stroke="none"/><circle cx="20" cy="5" r="1.3" fill="currentColor" stroke="none"/>',
  collect:'<path d="M4 12h16a8 8 0 0 1-16 0Zm2 9h12M8 8c-3-3 3-3 0-6m8 6c-3-3 3-3 0-6M2 12h20"/>',
  gear:'<path d="m9 3 1-1h4l1 3 3 1 3 3-1 3 1 3-3 3-3 1-1 3h-4l-1-3-3-1-3-3 1-3-1-3 3-3 3-1Z" transform="translate(0 -.5) scale(1 .98)"/><circle cx="12" cy="11.5" r="3"/>',
  family:'<circle cx="9" cy="8" r="3.5"/><path d="M2 21v-2a7 7 0 0 1 14 0v2m0-16a3.5 3.5 0 0 1 0 7m3 9v-2a7 7 0 0 0-2-5"/>',
  dish:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3.7"/><path d="M2 3v7m-1-7v4a1 1 0 0 0 2 0V3m-1 7v11m20-18v18m0-18c-3 3-3 6 0 7"/>',
  heart:'<path d="M20 5c-3-3-7-1-8 2-1-3-5-5-8-2-4 4 1 10 8 15 7-5 12-11 8-15Z"/>',
  leaf:'<path d="M20 3C10 2 4 6 5 13s9 9 13 3c3-4 2-9 2-13ZM3 22 15 10m-7 7 1-6m0 6 6-1"/>',
  shield:'<path d="M12 2c3 3 6 3 8 4v7c0 4-5 8-8 9-3-1-8-5-8-9V6c2-1 5-1 8-4Z"/><path d="m8 12 3 3 5-6"/>',
  fridge:'<rect x="5" y="2" width="14" height="20" rx="4"/><path d="M5 10h14m-4-5v2m0 7v3"/>',
  history:'<path d="M3 8a9 9 0 1 1-1 7M3 3v5h5m4-2v6l4 2"/>',
  data:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v13c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',
  look:'<path d="M12 3a9 9 0 1 0 0 18h2c2 0 3-2 1-4-1-1 0-2 1-2h2c5 0 5-12-6-12Z"/><path d="M7 8h.01M12 6h.01m5 3h.01M6 13h.01" stroke-width="3"/>',
  key:'<circle cx="16" cy="8" r="5"/><path d="m12 12-9 9v-4h3v-3h3m8-8h.01"/>',
  back:'<path d="m14 5-7 7 7 7M7 12h14"/>',chev:'<path d="m9 5 7 7-7 7"/>',down:'<path d="m5 9 7 7 7-7"/>',plus:'<path d="M5 12h14M12 5v14"/>',code:'<path d="m7 6-6 6 6 6m10-12 6 6-6 6m-3-15-4 18"/>'
 };
 const groups={vitamin:'<path d="M12 3C5 7 5 12 8 16a5 5 0 0 0 8 0c3-4 3-9-4-13Z"/><path d="m9 13 3-5 3 5m-6 0h6"/>',mineral:'<path d="m12 2 8 5v10l-8 5-8-5V7Z"/><path d="m4 7 8 5 8-5m-8 5v10"/>',amino:'<circle cx="5" cy="12" r="3"/><circle cx="17" cy="5" r="3"/><circle cx="17" cy="19" r="3"/><path d="m8 10 6-4m-6 8 6 4"/>',fat:'<path d="M12 2C8 8 5 11 5 15a7 7 0 0 0 14 0c0-4-3-7-7-13Z"/><path d="M9 15c0 2 1 3 3 3"/>',macro:'<path d="M5 20V9h3v11m3 0V4h3v16m3 0V12h3v8"/>',carb:'<path d="M12 22V4m0 8C4 13 4 5 4 5s8-1 8 7Zm0 6c8 1 8-7 8-7s-8-1-8 7Z"/>',energy:'<path d="m14 2-9 12h6l-1 8 9-12h-6Z"/>',other:'<circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-35 12 12)"/>'};
 const svg=(body,cls='')=>`<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
 const tileMap={vitamin:0,mineral:1,amino:2,fat:3,energy:4,macro:5,carb:6,other:7,whisk:8,mix:9,flip:10,rest:11,chop:12,boil:13,bake:14,serve:15};
 const controlMap={heart:0,dis:1,take:2,skip:3,remove:4,shop:5,fridge:6,stream:7,plan:8,budget:9,gear:10,family:11,chev:12,history:13,bookmark:14,leaf:15};
 const navigationMap={analytics:0,collect:1,dish:2,key:3,shield:4,look:5,data:6,code:7,plus:8,down:9,back:10,time:11,weight:12,price:13,bell:14,help:15};
 const nutrientAtlases=[{"id":"vitamins","keys":["ret","car","va","vd","ve","vk","vc","b1","b2","b3","b5","b6","b7","fol","b12","choline"]},{"id":"minerals","keys":["salt","ca","ph","mg","k","na","cl","s","fe","zn","cu","mn","se","iod","fl","cr"]},{"id":"macros-lipids","keys":["kcal","p","f","c","fib","water","sugars","sugar_add","starch","sfa","mufa","pufa","n3","n6","trans","chol"]},{"id":"amino","keys":["trp","thr","ile","leu","lys","met","cys","phe","tyr","val","his","arg","ala","asp","glu","gly"]},{"id":"details-features","keys":["mo","pro","ser","met_cys","phe_tyr"],"features":["work","training","goal","height","age","breakfast","lunch","dinner","snack","pantry","cooking"]}];
 const extendedMap=Object.fromEntries(nutrientAtlases.flatMap(at=>[...at.keys.map(id=>'nutrient:'+id),...(at.features||[])].map((id,index)=>[id,{index,cls:'art-'+at.id}])));
 function art(name,cls=''){name=({mark:'bookmark'})[name]||name;const extended=extendedMap[name],nav=name in navigationMap,controls=name in controlMap,index=extended?extended.index:nav?navigationMap[name]:controls?controlMap[name]:tileMap[name];if(index==null)return art('leaf',cls);return `<span class="art-icon ${extended?extended.cls:nav?'art-navigation':controls?'art-controls':'art-components'} ${cls}" data-art="${esc(name)}" style="--sx:${index%4*100/3}%;--sy:${Math.floor(index/4)*100/3}%" aria-hidden="true"></span>`;}
 function componentArt(n,cls=''){return art(extendedMap['nutrient:'+n.id]?'nutrient:'+n.id:n.group,cls);}
 function componentMark(n,symbol){return componentArt(n)+`<strong>${esc(symbol)}</strong>`;}
 function artCatalog(){return [...Object.keys(tileMap),...Object.keys(controlMap),...Object.keys(navigationMap),...Object.keys(extendedMap)];}
 function sourceFoods(n){const products=RacionAnalytics.data.products,names=typeof ING!=='undefined'?ING:{},extra=typeof TT_NAMES!=='undefined'?TT_NAMES:{};return Object.entries(products).map(([id,p])=>({id,name:names[id]?.name||extra[id],value:Number(n.id==='met_cys'?(p.met||0)+(p.cys||0):n.id==='phe_tyr'?(p.phe||0)+(p.tyr||0):p[n.id])})).filter(p=>p.name&&p.value>0&&Number.isFinite(p.value)).sort((a,b)=>b.value-a.value||a.id.localeCompare(b.id)).filter((p,i,all)=>all.findIndex(q=>q.name===p.name)===i).slice(0,3);}
 function foodSources(n){const foods=sourceFoods(n);return foods.length?`<section class="component-sources"><div class="source-heading">${componentArt(n)}<div><h3>В каких продуктах</h3><p>Примеры из справочника приложения</p></div></div><ul>${foods.map(p=>`<li>${esc(p.name)}</li>`).join('')}</ul><p class="source-caption">Состав зависит от продукта и приготовления. Это примеры наличия компонента, а не рекомендация увеличить его потребление.</p></section>`:'';}
 function stateFor(a,n){return RacionAnalytics.assess(a.values[n.id]||0,a.ranges[n.id]||{},a.missing[n.id]).state;}
 // Display-only reference assessment; never edits stored strict values or missing flags.
 function referenceRating689DisplayR1(a,n){
  const api=RacionAnalytics,k=n.id,r=a?.ranges?.[k]||{},strict=api.assess(a?.values?.[k]||0,r,a?.missing?.[k]);
  if(!['vitamin','mineral'].includes(n.group))return {...strict,value:a?.values?.[k]||0,estimated:false};
  const amount=typeof api.displayAmount612==='function'?api.displayAmount612(a,k):null,c=a?.coverage670;
  const hasMin=Number.isFinite(r.min)&&r.min>0,hasMax=Number.isFinite(r.max)&&r.max>0;
  if(!a?.days||!amount||!Number.isFinite(amount.value)||amount.value<0||amount.partial!==false||c?.unresolved||
      (c&&!hasMin&&hasMax&&(c.days<c.expected||c.reference==='current-matching'||c.incompleteUpperOnly?.includes(k))))return {...api.assess(0,r,true),value:null,estimated:!!amount?.estimated};
  const rating=api.assess(amount.value,r,false);
  return {...rating,value:amount.value,estimated:!!amount.estimated};
 }
 function ringRating717(a,n){
  if(!['vitamin','mineral'].includes(n.group))return referenceRating689DisplayR1(a,n);
  const api=RacionAnalytics,k=n.id,stored=a?.ranges?.[k]||{},r={...stored,min:stored.minKnown===false?null:stored.min,max:stored.maxKnown===false?null:stored.max},amount=api.displayAmount612?.(a,k),c=a?.coverage670;
  const hasMin=Number.isFinite(r.min)&&r.min>0,hasMax=Number.isFinite(r.max)&&r.max>0;
  if(!a?.days||!amount||!Number.isFinite(amount.value)||amount.value<0||(amount.partial&&amount.value===0)||c?.unresolved||(hasMin&&hasMax&&r.min>r.max)||
      (!hasMin&&hasMax&&(amount.partial&&amount.value<=r.max||c&&(c.days<c.expected||c.reference==='current-matching'||c.incompleteUpperOnly?.includes(k)))))return {...api.assess(0,r,true),value:null,estimated:!!amount?.estimated};
  return {...api.assess(amount.value,r,false),value:amount.value,estimated:!!(amount.estimated||amount.partial)};
 }
 function referenceCounts689DisplayR1(a,scope='all'){
  if(scope!=='micro')return counts(a,scope);
  const c={normal:0,low:0,high:0,unknown:0,unrated:0,estimated:0};
  for(const n of RacionAnalytics.data.nutrients.filter(n=>inScope(n,scope))){
   const r=ringRating717(a,n);c[r.state]++;
   if(r.estimated&&['normal','low','high'].includes(r.state))c.estimated++;
  }
  const rated=c.normal+c.low+c.high;
  return {...c,rated,percent:rated?Math.round(c.normal/rated*100):null,neutral:0};
 }
 const cookingActions=[{"id":"whisk","label":"Взбить","stems":"взбить|взбей|взбива"},{"id":"mix","label":"Смешать","stems":"размеш|развед|развести|приготовить|приготовьте|смеш|перемеш|соедин|вмеш|помеш"},{"id":"flip","label":"Перевернуть","stems":"перевер"},{"id":"rest","label":"Дать постоять","stems":"замарин|посто|отдох|остав|насто"},{"id":"chop","label":"Нарезать","stems":"нареж|нарез|пореж|порез|поруб|наруб|разреж|разрез"},{"id":"boil","label":"Готовить","stems":"варит|варить|отвар|свар|кипяти|кипятит|вскип|бланшир|ошпар|готовь|готовит|пропар|довед|довес"},{"id":"bake","label":"Запечь","stems":"пекит|испеч|запе|выпе"},{"id":"serve","label":"Подать","stems":"подай|подава|подать|подавать|разлож|разлей|разлить"},{"id":"wash","label":"Промыть","stems":"обдай|обдать|промой|промыть|вымой|вымыть|помой|помыть"},{"id":"peel","label":"Очистить","stems":"очист|удали|удалить|разбер|разобр"},{"id":"grate","label":"Натереть","stems":"натри|натер"},{"id":"shred","label":"Нашинковать","stems":"нашинк"},{"id":"mince","label":"Измельчить","stems":"смел|смолот|измель|пропуст|пропус|раздав"},{"id":"fry","label":"Обжарить","stems":"спассер|пассер|пожар|обжар|жарь|жари"},{"id":"simmer","label":"Тушить","stems":"потуш|туш|томи|припуст|припус"},{"id":"heat","label":"Разогреть","stems":"включ|растоп|разогр|прогр|нагре|подогр"},{"id":"add","label":"Добавить","stems":"добав|всып|полож|введ|ввест|засып|высып|помести|вбей|вбит|слож|опуст"},{"id":"pour","label":"Влить","stems":"долей|долить|налей|налить|влей|влить|залей|залить"},{"id":"season","label":"Приправить","stems":"посол|поперч|приправ"},{"id":"sprinkle","label":"Посыпать","stems":"укрась|украси|посып|присып"},{"id":"dress","label":"Заправить","stems":"заправ|сбрыз|полей|полить"},{"id":"transfer","label":"Переложить","stems":"распредел|собрат|постав|перестав|поднять|отлож|выкладыв|перелей|перелить|пересып|собери|убрат|убери|перелож|вылож|улож|верни|верну|сними|снять|вынь|вынут|достань|достать"},{"id":"drain","label":"Слить","stems":"процед|процеж|просей|просея|слей|слить|откин|откину"},{"id":"cool","label":"Остудить","stems":"остуд|охлажд|охлад|остыт"},{"id":"cover","label":"Крышка","stems":"накрой|накрыть|прикрой|прикрыть|открой|открыть|сняв"},{"id":"repeat","label":"Повторить","stems":"повтор"},{"id":"mash","label":"Размять","stems":"протри|протер|растолк|растолоч|истол|раскрош|разомн|размя|помни|помять|разотр|растер|распуш|разрых"},{"id":"blend","label":"Пробить блендером","stems":"пробей|пробить|пюрир"},{"id":"soak","label":"Замочить","stems":"замочи|замач"},{"id":"thaw","label":"Разморозить","stems":"размороз"},{"id":"dry","label":"Обсушить","stems":"обсуш|просуш"},{"id":"grease","label":"Смазать","stems":"смазыв|промазыв|смажь|смаза|намаж|намаза"},{"id":"shape","label":"Сформировать","stems":"наниз|нанизы|заполн|наполн|скатай|скатат|сделай|сделать|слепи|сформ|начини|нафарши"},{"id":"knead","label":"Замесить","stems":"замеси|вымеси|вымеш|обомн|обмя"},{"id":"roll","label":"Раскатать","stems":"раскат|раскру|сверни|сверну|скру"},{"id":"seal","label":"Защипнуть","stems":"защип|защеп|скреп"},{"id":"coat","label":"Обвалять","stems":"обмак|обмок|обвал|запанир|панир|окун"},{"id":"press","label":"Отжать","stems":"выжат|выжми|выдав|отож|отжа|приж|придав"},{"id":"divide","label":"Разделить","stems":"отдел|выбер|освобод|нарват|раздел|порв|разорв|отлом|разлом|разбей"},{"id":"toast","label":"Подсушить","stems":"подсуш|подрумя|поджар"}];
 const cookingGlyphs={"whisk":"M7 3l8 8m-7-5c-6 2-4 8 0 10 4 2 9-2 7-6M6 9l6 6M5 12l5 4m5-5 5 5","mix":"M3 12h18c-1 6-4 9-9 9S4 18 3 12ZM9 12l8-9M4 5c2-3 6-3 8-1m0-2v3H9","flip":"M3 14h13c0 5-12 5-13 0Zm13 1h6M5 7c1-5 9-5 10 0m-3-1 3 2 2-3","rest":"M6 2h12M6 22h12M7 2v4l10 12v4M17 2v4L7 18v4M9 17h6","chop":"M3 19h18v3H3zM4 4l10 10-4 3L2 6m12 8 7 6M5 14h3m8-6 3-3","boil":"M4 10h16v10H4zM1 12h3m16 0h3M7 6c-3-3 3-3 0-5m5 5c-3-3 3-3 0-5m5 5c-3-3 3-3 0-5","bake":"M3 3h18v19H3zM3 8h18M7 5h.01M12 5h.01M17 5h.01M6 11h12v8H6zM9 14h6","serve":"M2 19h20M4 17a8 8 0 0 1 16 0ZM12 9V6m-2 0h4","wash":"M4 7V4h10v4m-4-4V2M3 11h18l-3 9H6zM6 14h.01m4 0h.01m4 0h.01m4 0h.01M14 8l-1 2m4-2 1 2","peel":"M6 3h12l-2 5H8zM10 8v12h4V8M8 5h8M3 10c6 0 6 8 0 10","grate":"M7 4h10l3 17H4zM9 4V2h6v2M8 9h1m4 0h1m-6 4h1m4 0h1m-6 4h1m4 0h1","shred":"M4 4l12 9-4 4L2 6m14 7 5 5M3 20h17M4 12h4m-5 3h6m-6 3h7","mince":"M5 9h9v7H5zM6 9l9-7 3 3-5 4m1 3 7 6M4 16h11M6 19h.01m4 0h.01m4 0h.01","fry":"M3 13h13c0 7-13 7-13 0Zm13 1h7M5 7l1 3m4-4v4m4-3-1 3","simmer":"M4 10h16v10H4zM3 9h18M9 8V6h6v2M1 13h3m16 0h3M7 4V2m10 2V2","heat":"M12 2c1 5 6 6 6 11a6 6 0 0 1-12 0c0-3 2-5 4-7 0 4 2 5 2 5s2-4 0-9ZM4 22h16","add":"M3 13h18c-1 6-17 6-18 0ZM8 6h8m-4-4v8m-2-2 2 2 2-2","pour":"M5 3h8v9a4 4 0 0 1-8 0V3Zm8 2h3v5h-3M4 5H2M16 12c0 4 4 4 4 7M14 21h8","season":"M5 5h6v5l2 10H3L5 10V5ZM6 3h4M7 7h.01M16 8h5m-4 3 2 4m-5-3 1 5m6-4v5","sprinkle":"M4 4l8 2-1 6-8-2zM13 11l1 2m3-3 1 2m-4 4h.01m5-1h.01m-2 4h.01M3 22h18","dress":"M8 2h5v5l3 4v10H5V11l3-4V2ZM8 5h5m5 8 3 5a2 2 0 0 1-4 0l1-5","transfer":"M2 15h8c0 6-8 6-8 0Zm12 0h8c0 6-8 6-8 0ZM6 8h12m-3-3 3 3-3 3","drain":"M3 8h18l-3 10H6L3 8Zm-1 2h2m16 0h2M7 11h.01m4 0h.01m4 0h.01m-6 3h.01m4 0h.01M8 20v2m4-2v2m4-2v2","cool":"M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3m-6 16 3-3 3 3M4 10l4-1-1-4m10 14-1-4 4-1M4 14l4 1-1 4m10-14-1 4 4 1","cover":"M4 14h16v7H4zM2 13h20M9 12v-2h6v2M12 2v5m-3-2 3 3 3-3","uncover":"M4 14h16v7H4zM2 9h20M9 8V6h6v2M12 4V1m-3 2 3-3 3 3","mash":"M10 2h4v11h-4zM4 13h16v5H4zM7 13v5m5-5v5m5-5v5M3 22h18","blend":"M7 3h10l-2 11H9L7 3ZM6 2h12M7 15h10l3 7H4l3-7Zm5 3v1M9 7l6 3m-6 0 6-3","soak":"M3 5h18v16H3zM3 12c3-3 6 3 9 0s6 3 9 0M6 8h2m7 0h2M8 17h.01m7 0h.01","thaw":"M4 4h11v11H4zM7 7h5v5H7zM18 10l3 6a3 3 0 0 1-6 0l3-6M2 21h12","dry":"M3 5h15v14H3zM5 7h11M5 17h11M20 3l2 4m-2 4 2 4m-2 4 2 3","grease":"M3 15h14v6H3zM17 17h6M8 3l4 1-2 8-5-1 3-8Zm-3 8-1 3m3-2-1 2m3-2v2","shape":"M5 7a3 3 0 1 1 0 6 3 3 0 0 1 0-6Zm14 0a3 3 0 1 1 0 6 3 3 0 0 1 0-6ZM9 17a3 3 0 1 1 6 0 3 3 0 0 1-6 0M9 3h6m-2-2 2 2-2 2","knead":"M4 18c0-7 16-7 16 0v3H4v-3ZM8 2v8m-3-3 3 3 3-3m5-5v8m-3-3 3 3 3-3","roll":"M6 8h12v8H6zM2 10h4v4H2zm16 0h4v4h-4M7 3h10M7 21h10","seal":"M3 16 12 7l9 9c-6 6-12 6-18 0ZM6 16l2 2m1-5 2 2m1-5 2 2m1 1 2-2m0 7 2-2","coat":"M3 14h18v7H3zM8 6h8v8H8zM5 17h.01m4 0h.01m4 0h.01m4 0h.01M12 2v3","press":"M4 10h16v4H4zM5 18h14M12 2v5m-3-3 3 3 3-3M12 22v-3m-3 2 3-3 3 3","divide":"M3 3h18v18H3zM12 3v18M3 12h18M6 6h3m6 0h3m-12 9h3m6 0h3","toast":"M4 10h16v11H4zM7 10V4h4v6m2 0V4h4v6M20 15h3M8 1V0m8 1V0M8 18h8"};
 cookingGlyphs.repeat='M20 7a9 9 0 1 0 1 8M20 2v5h-5';
 function cookingMatches(text){const raw=String(text).toLowerCase(),found=[];for(const a of cookingActions){const regex=new RegExp('(^|[^а-яё])('+a.stems+')[а-яё]*(?=$|[^а-яё])','giu');let m;while((m=regex.exec(raw))){if(/(?:^|\s)не$/u.test(raw.slice(0,m.index+m[1].length).trim())||/(?:анный|анную|анные|анный|енного|енную|енный|енные|ённый|ённые|итый|итые|итую|того|тыми)$/u.test(m[0].trim()))continue;found.push({...a,index:m.index});break;}}return found.sort((a,b)=>a.index-b.index);}
 // V731: product art is chosen only from ingredients actually present in the step's primary clause.
 const cookingIngredientRules731=[
  ['onion','лук(?:а|у|ом|е)?','green_onion leek','зел[её]н|порей|порея|шалот|красн'],
  ['sunoil','(?:подсолнечн(?:ое|ого|ым|ом)|растительн(?:ое|ого|ым|ом))\\s+масл(?:о|а|ом|е)|масл(?:о|а|ом|е)\\s+подсолнечн(?:ое|ого|ым|ом)','',''],
  ['herbs','(?:укроп(?:а|ом|е)?|петрушк(?:а|у|и|ой|е)|зелен(?:ь|и|ью))','cilantro dill_dried','сушен|сушён|кинз'],
  ['potato','картоф(?:ель|еля|елю|елем|еле)|картошк(?:а|у|и|ой)','potato_starch','крахмал'],
  ['garlic','чеснок(?:а|у|ом|е)?','',''],
  ['carrot','морков(?:ь|и|ью)|морковк(?:а|у|и|ой)','',''],
  ['eggs','яйц(?:о|а|у|ом|е|ами|ах)|яиц','','перепел'],
  ['oliveoil','оливков(?:ое|ого|ым|ом)\\s+масл(?:о|а|ом|е)|масл(?:о|а|ом|е)\\s+оливков(?:ое|ого|ым|ом)','',''],
  ['tomato_paste','томатн(?:ая|ую|ой|ую)\\s+паст(?:а|у|ы|ой|е)|паст(?:а|у|ы|ой|е)\\s+томатн(?:ая|ую|ой)','',''],
  ['paprika','паприк(?:а|у|и|ой|е)','pepper chili_fresh','свеж'],
  ['cinnamon','кориц(?:а|у|ы|ей|е)','',''],
  ['cilantro','кинз(?:а|у|ы|ой|е)','',''],
  ['honey','мед(?:а|у|ом|е)?','',''],
  ['pepper','(?:болгарск(?:ий|ого|им|ом)|сладк(?:ий|ого|им|ом))\\s+пер(?:ец|ца|цу|цем|це)|пер(?:ец|ца|цу|цем|це)\\s+(?:болгарск(?:ий|ого|им|ом)|сладк(?:ий|ого|им|ом))','',''],
  ['mushrooms','шампиньон(?:ы|ов|ами|ам|ах|а)?','mushrooms_canned','консерв|марин'],
  ['pasta_durum','макарон(?:ы|ов|ами|ам|ах)?|спагетти|вермишел(?:ь|и|ью)','pasta noodles_egg rice_noodles soba udon','рисов|гречнев|цельнозернов|яичн'],
  ['ginger','имбир(?:ь|я|ем|е)','ginger_ground','молот|сушен'],
  ['apple','яблок(?:о|а|и|ам|ами|ах)?','dried_apples applesauce','сушен|сушён|пюре'],
  ['tomato','помидор(?:ы|ов|ами|ам|ах|а)?|томат(?:ы|ов|ами|ам|ах|а)?','cherry_tomato ctomato sundried_tomato tomato_paste tomato_puree','черри|вялен|паст|пюре|консерв|соку'],
  ['wheat_flour','мук(?:а|у|и|ой|е)','rice_flour rye_flour chickpea_flour flour_wholewheat','рисов|ржан|нутов|цельнозернов'],
  ['beef','говядин(?:а|у|ы|ой|е)','beef_chuck beef_stew_canned mince_mixed','лопатк|ше(?:я|ю|и)|тушенк|консерв|фарш'],
  ['rice','рис(?:а|у|ом|е)?','rice_basmati rice_brown rice_flakes rice_flour rice_milk rice_noodles rice_parboiled rice_round','басмати|бур|кругл|пропар|хлоп|мук|молок|лапш'],
  ['buckwheat','гречк(?:а|у|и|ой|е)|гречнев(?:ая|ую|ой)\\s+круп(?:а|у|ы|ой)','buckwheat_green','зелен'],
  ['milk','молок(?:о|а|у|ом|е)','almond_milk coconut_milk milk_05 milk_15 milk_32 milk_baked milk_evaporated oat_milk rice_milk soy_milk','миндаль|кокос|овсян|рисов|соев|топлен|обезжир|концентр'],
  ['lemon','лимон(?:ы|ов|а|у|ом|е)?','','']
 ];
 const cookingNorm731=s=>String(s??'').toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim();
 const cookingLiteral731=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const cookingGenericFamilies731=[
  ['лук(?:а|у|ом|е)?','onion green_onion leek','зелен|порей|порея|шалот|красн'],
  ['масл(?:о|а|у|ом|е)','butter butter_70 oliveoil sunoil sesame_oil mustard_oil pumpkin_oil avocado_oil camelina_oil coconut_oil corn_oil grapeseed_oil linseed_oil rapeseed_oil','сливоч|оливков|подсолнеч|растительн|кунжут|горчич|тыквен|кокос|кукуруз|льня|виноград|рапс|авокад|рыжик'],
  ['молок(?:о|а|у|ом|е)','milk milk_05 milk_15 milk_32 milk_baked milk_evaporated almond_milk coconut_milk oat_milk rice_milk soy_milk','миндаль|кокос|овсян|рисов|соев|топлен|обезжир|концентр|\\d'],
  ['пер(?:ец|ца|цу|цем|це)','pepper chili_fresh black_pepper allspice paprika','болгар|сладк|черн|душист|чили|молот|горошк|остр|красн'],
  ['рис(?:а|у|ом|е)?','rice rice_basmati rice_brown rice_parboiled rice_round','басмати|бур|кругл|пропар|хлоп|мук|молок|лапш'],
  ['мук(?:а|у|и|ой|е)','wheat_flour rice_flour rye_flour chickpea_flour flour_wholewheat','пшенич|рисов|ржан|нутов|цельнозернов'],
  ['куриц(?:а|у|ы|ей|е)|курятин(?:а|у|ы|ой|е)','chicken chicken_drumstick chicken_thigh chicken_thigh_fillet chicken_mince chicken_whole chicken_leg chicken_wings liver chicken_gizzards chicken_hearts','грудк|бедр|голен|печен|фарш|сердеч|желудк|крыл|кож'],
  ['индейк(?:а|у|и|ой|е)','turkey turkey_thigh turkey_mince','филе|бедр|фарш|кож'],
  ['говядин(?:а|у|ы|ой|е)','beef beef_chuck beef_tenderloin beef_mince beef_brisket beef_stew_canned mince_mixed','лопатк|ше(?:я|ю|и)|вырезк|тушенк|консерв|фарш|грудин'],
  ['свинин(?:а|у|ы|ой|е)','pork_loin pork_shoulder pork_mince pork_tenderloin pork_ribs pork_stew_canned mince_mixed','лопатк|ше(?:я|ю|и)|корейк|вырезк|ребр|фарш|консерв'],
  ['салмон|лосос(?:ь|я|ем|е)|семг(?:а|у|и|ой)','salmon','слабосолен|копчен|консерв'],
  ['форел(?:ь|и|ью)','trout','свеж|заморож|копчен'],
  ['горбуш(?:а|у|и|ей|е)','pink_salmon pink_salmon_can','сыро|сыр[аую]|свеж|заморож|консерв'],
  ['скумбри(?:я|ю|и|ей)','mackerel mackerel_canned','сыро|сыр[аую]|свеж|заморож|консерв'],
  ['тун(?:ец|ца|цу|цом|це)','tuna tuna_oil','сыро|сыр[аую]|свеж|заморож|масл|консерв'],
  ['сельд(?:ь|и|ью)|селедк(?:а|у|и|ой|е)','herring_salted','свеж|заморож|копчен'],
  ['сыр(?:а|у|ом|е)?','cheese cheese_russian cheddar feta cream_cheese cheese_brie parmesan mozzarella mascarpone ricotta','российск|чеддер|бри|фета|творож|сливоч|пармезан|моцарел|маскарпон|рикотт|\\d'],
  ['творог(?:а|у|ом|е)?','cottage cottage_0 cottage_2 cottage_9 cottage_grain','обезжир|зернен|\\d'],
  ['сметан(?:а|у|ы|ой|е)','sourcream sourcream_10 sourcream_20','\\d'],
  ['сливк(?:и|ам|ами|ах)|сливок','cream_10 cream_20 cream_33','\\d'],
  ['кефир(?:а|у|ом|е)?','kefir kefir_25 kefir_32','\\d'],
  ['йогурт(?:а|у|ом|е)?','yogurt yogurt_greek0 yogurt_plain','греческ|натуральн|\\d'],
  ['капуст(?:а|у|ы|ой|е)','cabbage cauliflower chinese_cabbage sauerkraut seaweed red_cabbage','белокочан|цветн|пекин|квашен|морск|краснокочан'],
  ['фасол(?:ь|и|ью)','beans beans_dry beans_tomato green_beans beans_white','красн|бел|стручк|заморож|консерв|томат'],
  ['чечевиц(?:а|у|ы|ей|е)','lentils lentils_green','красн|зелен'],
  ['горош(?:ек|ка|ку|ком|ке)|горох(?:а|у|ом|е)?','peas peas_canned peas_split','зелен|колот|заморож|консерв'],
  ['яйц(?:о|а|у|ом|е|ами|ах)|яиц','eggs quail_eggs','перепел|курин'],
  ['яблок(?:о|а|и|ам|ами|ах)?','apple dried_apples applesauce','сушен|пюре'],
  ['томат(?:ы|ов|ами|ам|ах|а)?|помидор(?:ы|ов|ами|ам|ах|а)?','tomato cherry_tomato ctomato sundried_tomato','черри|вялен|паст|пюре|консерв|соку'],
  ['огур(?:ец|ца|цу|цом|це|цы|цов|цами|цам|цах)','cucumber pickles','солен|марин'],
  ['гриб(?:ы|ов|ами|ам|ах|а)?','mushrooms mushrooms_canned oyster_mush','шампиньон|вешен|консерв|марин'],
  ['чеснок(?:а|у|ом|е)?','garlic garlic_powder','сушен|молот'],
  ['имбир(?:ь|я|ем|е)','ginger ginger_ground','молот|сушен'],
  ['макарон(?:ы|ов|ами|ам|ах)?|спагетти|вермишел(?:ь|и|ью)|паст(?:а|у|ы|ой|е)','pasta_durum pasta noodles_egg rice_noodles soba udon','рисов|гречнев|цельнозернов|яичн|томат|удон|соба'],
  ['сахар(?:а|у|ом|е)?','sugar vanilla_sugar brown_sugar','ваниль|коричнев|тростник'],
  ['манго','mango dried_mango','сушен'],
  ['хлеб(?:а|у|ом|е)?','bread bread_rye bread_white crispbread','ржан|цельнозернов|батон|хлебц'],
  ['гречк(?:а|у|и|ой|е)|гречнев(?:ая|ую|ой)\\s+круп(?:а|у|ы|ой)','buckwheat buckwheat_green','зелен']
 ];
 const cookingSpecificAliases731={
  chicken:'курин(?:ая|ую|ой|ые|ых)\\s+грудк(?:а|у|и|ой|е)|грудк(?:а|у|и|ой|е)\\s+курин(?:ая|ую|ой)|курин(?:ое|ого|ым)\\s+филе',
  chicken_thigh:'курин(?:ое|ого|ым|ом)\\s+бедр(?:о|а|у|ом|е)\\s+с\\s+кож(?:ей|ей)|бедр(?:о|а|у|ом|е)\\s+куриц(?:ы|ей)\\s+с\\s+кож(?:ей|ей)',
  chicken_thigh_fillet:'филе\\s+курин(?:ого|ых)\\s+бедр(?:а|о|ер)|курин(?:ое|ого)\\s+филе\\s+бедр(?:а|о|ер)',
  turkey:'филе\\s+индейк(?:и|а|у|ой)|индейк(?:и|а|у|ой)\\s+филе',
  turkey_mince:'фарш(?:а|у|ем|е)?\\s+из\\s+индейк(?:и|а)|индюшин(?:ый|ого|ым)\\s+фарш(?:а|у|ем|е)?',
  beef_chuck:'говяж(?:ья|ью|ьей)\\s+(?:лопатк(?:а|у|и|ой|е)|ше(?:я|ю|и|ей))',
  pork_shoulder:'свин(?:ая|ую|ой)\\s+(?:лопатк(?:а|у|и|ой|е)|ше(?:я|ю|и|ей))',
  herbs:'укроп(?:а|ом|е)?|петрушк(?:а|у|и|ой|е)',
  clams:'вонголе',
  jam:'варень(?:е|я|ем|и)|джем(?:а|у|ом|е)?',
  tomato_puree:'пассат(?:а|у|ы|ой|е)|томатн(?:ое|ого|ым|ом)\\s+пюре',
  dark_chocolate:'горьк(?:ий|ого|им|ом)\\s+шоколад(?:а|у|ом|е)?|темн(?:ый|ого|ым|ом)\\s+шоколад(?:а|у|ом|е)?',
  salt:'сол(?:ь|и|ью)|поваренн(?:ая|ую|ой)\\s+сол(?:ь|и|ью)',
  pasta_durum:'макарон(?:ы|ов|ами|ам|ах)?\\s+из\\s+тверд(?:ых|ого)\\s+сорт(?:ов|а)',
  seaweed:'морск(?:ая|ую|ой)\\s+капуст(?:а|у|ы|ой|е)',
  pearl_barley:'перлов(?:ая|ую|ой)\\s+круп(?:а|у|ы|ой|е)',
  bread_white:'батон(?:а|у|ом|е)?',
  yeast:'дрожж(?:и|ей|ам|ами|ах)',
  sourcream:'сметан(?:а|у|ы|ой|е)\\s+15\\s*%',
  sourcream_10:'сметан(?:а|у|ы|ой|е)\\s+10\\s*%',
  yogurt:'греческ(?:ий|ого|им|ом)\\s+йогурт(?:а|у|ом|е)?\\s*2\\s*%'
 };
 const cookingLockedTokens731=new Set('из в на с без по и или для под вонголе чиа чили черри басмати фета авокадо киви помело какао кофе манго филе пюре спагетти кешью брокколи хумус моцарелла'.split(' '));
 function cookingWordPattern731(word){
  const literal=cookingLiteral731(word);
  if(cookingLockedTokens731.has(word)||word.length<4||!/^[а-я]+$/.test(word))return literal;
  const adj=word.match(/^(.{3,})(?:ый|ий|ой|ая|яя|ое|ее|ые|ие|ого|его|ому|ему|ую|юю|ыми|ими|ых|их|ым|им|ом|ем|ей)$/);
  if(adj)return '(?:'+literal+'|'+cookingLiteral731(adj[1])+'(?:ый|ий|ой|ая|яя|ое|ее|ые|ие|ого|его|ому|ему|ую|юю|ыми|ими|ых|их|ым|им|ом|ем|ей))';
  let stem=word,ends='';
  const last=word.at(-1);
  if(last==='а'){stem=word.slice(0,-1);ends='а|у|ы|е|ой|ою|ам|ами|ах|';}
  else if(last==='я'){stem=word.slice(0,-1);ends='я|ю|и|е|ей|ею|ям|ями|ях';}
  else if(last==='ь'||last==='й'){stem=word.slice(0,-1);ends='ь|й|я|ю|и|е|ем|ей|ью|ям|ями|ях';}
  else if(last==='ы'||last==='и'){stem=word.slice(0,-1);ends='ы|и|а|я|о|у|ов|ев|ей|ам|ям|ами|ями|ах|ях|';}
  else if(last==='о'||last==='е'){stem=word.slice(0,-1);ends='о|е|а|я|у|ю|ом|ем';}
  else if(/[бвгджзклмнпрстфхцчшщ]/.test(last)){ends='|а|я|у|ю|ом|ем|е|ы|и|ов|ев|ам|ям|ами|ями|ах|ях';}
  return ends&&stem.length>=3?'(?:'+literal+'|'+cookingLiteral731(stem)+'(?:'+ends+'))':literal;
 }
 function cookingNamePattern731(name){
  const tokens=name.match(/[а-я]+|[0-9]+|[^а-я0-9]+/g)||[];
  return tokens.map(t=>/^[а-я]+$/.test(t)?cookingWordPattern731(t):/^\s+$/.test(t)?'\\s+':cookingLiteral731(t).replace(/\s+/g,'\\s*')).join('');
 }
 const cookingPatternCache731=new WeakMap();
 function cookingCatalogPatterns731(rows){
  if(cookingPatternCache731.has(rows))return cookingPatternCache731.get(rows);
  const familyBases=new Map();
  for(const [pattern,ids] of cookingGenericFamilies731)for(const id of ids.split(' '))familyBases.set(id,pattern);
  const entries=[];
  for(const p of rows){
   const name=cookingNorm731(p.name);if(!name)continue;
   const generic=familyBases.get(p.id);
   // A bare family name is not a specific variant; handle through recipe uniqueness.
   if(generic&&new RegExp('^(?:'+generic+')$','iu').test(name))continue;
   entries.push({id:p.id,pattern:cookingLiteral731(name).replace(/\s+/g,'\\s+'),rank:3});
   entries.push({id:p.id,pattern:cookingNamePattern731(name),rank:2});
   const words=name.split(' ');
   if(words.length===2&&words.every(w=>/^[а-я]+$/.test(w)))entries.push({id:p.id,pattern:cookingNamePattern731(words.reverse().join(' ')),rank:2});
   else if(words.length>=3&&words.length<=4&&words.every(w=>/^[а-я]+$/.test(w)&&!cookingLockedTokens731.has(w)))entries.push({id:p.id,pattern:cookingNamePattern731(words.slice(1).concat(words[0]).join(' ')),rank:2});
  }
  for(const [id,pattern] of Object.entries(cookingSpecificAliases731))entries.push({id,pattern,rank:2});
  // Specific terms with their constraints handled locally below.
  const compiled=entries.map(e=>({...e,re:new RegExp('(^|[^а-яa-z0-9])('+e.pattern+')(?=$|[^а-яa-z0-9])','giu')}));
  cookingPatternCache731.set(rows,compiled);return compiled;
 }
 function cookingIngredientMatches731(text,ingredients){
  if(!Array.isArray(ingredients)||!ingredients.length)return [];
  const raw=String(text??'').toLowerCase().replace(/ё/g,'е');
  const byId=new Map();for(const x of ingredients){if(typeof x?.id==='string'&&typeof x.name==='string'&&x.name.trim())byId.set(x.id,x);}
  if(!byId.size)return [];
  const rows=typeof RacionStockIndex!=='undefined'&&Array.isArray(RacionStockIndex.catalog?.products)?RacionStockIndex.catalog.products:[...byId.values()];
  const hits=[],add=(re,id,rank)=>{re.lastIndex=0;let q;while((q=re.exec(raw)))hits.push({id,start:q.index+q[1].length,end:re.lastIndex,rank});};
  for(const e of cookingCatalogPatterns731(rows))add(e.re,e.id,e.rank);
  // Known ingredient names may contain words also recognized as cooking verbs; don't mistake those words for an action.
  const actions=cookingMatches(raw).filter(a=>!hits.some(h=>h.rank>=2&&a.index+1>=h.start&&a.index+1<h.end));
  const first=actions[0];if(!first)return [];
  const sep=/[;.!?\n]/g;let start=0,end=raw.length,m;
  const protectedAt=i=>hits.some(h=>h.rank>=2&&i>=h.start&&i<h.end);
  while((m=sep.exec(raw))){if(protectedAt(m.index))continue;if(m.index<=first.index)start=m.index+1;else{end=m.index;break;}}
  const local=actions.filter(a=>a.index>=start-1&&a.index<end);
  if(local.length>1){
   const commas=[...raw.matchAll(/,/g)].map(q=>q.index).filter(i=>i>first.index&&i<=local[1].index&&i>=start&&i<end&&!protectedAt(i));
   if(!commas.length)return [];
   end=commas.at(-1);
  }
  if(actions.filter(a=>a.index>=start-1&&a.index<end).length!==1)return [];
  const clause=raw.slice(start,end);
  // A negative instruction must never attach the excluded ingredient as a positive visual.
  // "без" is allowed only inside an exact, real catalog name (e.g. apple puree without sugar).
  for(const n of clause.matchAll(/(^|[^а-яa-z0-9])(не|без)(?=$|[^а-яa-z0-9])/giu)){
   const at=start+n.index+n[1].length;
   if(n[2]==='без'&&hits.some(h=>h.rank===3&&byId.has(h.id)&&h.start<at&&h.end>at+3))continue;
   return [];
  }
  for(const [id,pattern,alts,forbid] of cookingIngredientRules731){
   if(!byId.has(id)||alts.split(' ').some(x=>x&&byId.has(x))||forbid&&new RegExp(forbid,'iu').test(clause))continue;
   add(new RegExp('(^|[^а-яa-z0-9])('+pattern+')(?=$|[^а-яa-z0-9])','giu'),id,1);
  }
  for(const [pattern,ids,forbid] of cookingGenericFamilies731){
   const candidates=ids.split(' ').filter(id=>byId.has(id));
   if(candidates.length!==1||forbid&&new RegExp(forbid,'iu').test(clause))continue;
   add(new RegExp('(^|[^а-яa-z0-9])('+pattern+')(?=$|[^а-яa-z0-9])','giu'),candidates[0],0);
  }
  const found=hits.filter(h=>h.start>=start&&h.end<=end);
  found.sort((a,b)=>a.start-b.start||b.end-a.end||b.rank-a.rank);
  const result=[];
  for(const h of found){
   if(!byId.has(h.id))continue;
   const conflict=found.some(g=>g.id!==h.id&&g.start<h.end&&g.end>h.start&&(g.rank>h.rank&&g.end-g.start>=h.end-h.start||g.rank>=h.rank&&g.end-g.start>h.end-h.start||g.rank===h.rank&&g.end-g.start===h.end-h.start));
   if(conflict)continue;
   if(!result.includes(h.id))result.push(h.id);
  }
  return result;
 }
 function cookingArt(id){return `<svg class="cooking-glyph" data-action-id="${esc(id)}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${cookingGlyphs[id]||cookingGlyphs.serve}"/></svg>`;}
 function cookingStep(text){const a=cookingMatches(text)[0];return `<div class="step-content">${a?`<span class="step-cue">${cookingArt(a.id)}<b>${a.label}</b></span>`:''}<p>${esc(text)}</p></div>`;}
 // Verified manifest is injected only after the actual assets have been inspected.
 const cookingAssets731={"actions":{"whisk":{"url":"images/cooking-v732/A.avif","grid":4,"row":1,"col":1},"mix":{"url":"images/cooking-v732/A.avif","grid":4,"row":1,"col":2},"flip":{"url":"images/cooking-v732/A.avif","grid":4,"row":1,"col":3},"rest":{"url":"images/cooking-v732/A.avif","grid":4,"row":1,"col":4},"chop":{"url":"images/cooking-v732/A.avif","grid":4,"row":2,"col":1},"boil":{"url":"images/cooking-v732/A.avif","grid":4,"row":2,"col":2},"bake":{"url":"images/cooking-v732/A.avif","grid":4,"row":2,"col":3},"serve":{"url":"images/cooking-v732/A.avif","grid":4,"row":2,"col":4},"wash":{"url":"images/cooking-v732/A.avif","grid":4,"row":3,"col":1},"peel":{"url":"images/cooking-v732/A.avif","grid":4,"row":3,"col":2},"grate":{"url":"images/cooking-v732/A.avif","grid":4,"row":3,"col":3},"shred":{"url":"images/cooking-v732/A.avif","grid":4,"row":3,"col":4},"mince":{"url":"images/cooking-v732/A.avif","grid":4,"row":4,"col":1},"fry":{"url":"images/cooking-v732/A.avif","grid":4,"row":4,"col":2},"simmer":{"url":"images/cooking-v732/A.avif","grid":4,"row":4,"col":3},"heat":{"url":"images/cooking-v732/A.avif","grid":4,"row":4,"col":4},"add":{"url":"images/cooking-v732/B.avif","grid":4,"row":1,"col":1},"pour":{"url":"images/cooking-v732/B.avif","grid":4,"row":1,"col":2},"season":{"url":"images/cooking-v732/B.avif","grid":4,"row":1,"col":3},"sprinkle":{"url":"images/cooking-v732/B.avif","grid":4,"row":1,"col":4},"dress":{"url":"images/cooking-v732/B.avif","grid":4,"row":2,"col":1},"transfer":{"url":"images/cooking-v732/B.avif","grid":4,"row":2,"col":2},"drain":{"url":"images/cooking-v732/B.avif","grid":4,"row":2,"col":3},"cool":{"url":"images/cooking-v732/B.avif","grid":4,"row":2,"col":4},"cover":{"url":"images/cooking-v732/B.avif","grid":4,"row":3,"col":1},"repeat":{"url":"images/cooking-v732/B.avif","grid":4,"row":3,"col":2},"mash":{"url":"images/cooking-v732/B.avif","grid":4,"row":3,"col":3},"blend":{"url":"images/cooking-v732/B.avif","grid":4,"row":3,"col":4},"soak":{"url":"images/cooking-v732/B.avif","grid":4,"row":4,"col":1},"thaw":{"url":"images/cooking-v732/B.avif","grid":4,"row":4,"col":2},"dry":{"url":"images/cooking-v732/B.avif","grid":4,"row":4,"col":3},"grease":{"url":"images/cooking-v732/B.avif","grid":4,"row":4,"col":4},"shape":{"url":"images/cooking-v732/C.avif","grid":4,"row":1,"col":1},"knead":{"url":"images/cooking-v732/C.avif","grid":4,"row":1,"col":2},"roll":{"url":"images/cooking-v732/C.avif","grid":4,"row":1,"col":3},"seal":{"url":"images/cooking-v732/C.avif","grid":4,"row":1,"col":4},"coat":{"url":"images/cooking-v732/C.avif","grid":4,"row":2,"col":1},"press":{"url":"images/cooking-v732/C.avif","grid":4,"row":2,"col":2},"divide":{"url":"images/cooking-v732/C.avif","grid":4,"row":2,"col":3},"toast":{"url":"images/cooking-v732/C.avif","grid":4,"row":2,"col":4}},"products":{"onion":{"url":"images/cooking-v732/C.avif","grid":4,"row":3,"col":1},"sunoil":{"url":"images/cooking-v732/C.avif","grid":4,"row":3,"col":2},"herbs":{"url":"images/cooking-v732/C.avif","grid":4,"row":3,"col":3},"potato":{"url":"images/cooking-v732/C.avif","grid":4,"row":3,"col":4},"garlic":{"url":"images/cooking-v732/C.avif","grid":4,"row":4,"col":1},"carrot":{"url":"images/cooking-v732/C.avif","grid":4,"row":4,"col":2},"eggs":{"url":"images/cooking-v732/C.avif","grid":4,"row":4,"col":3},"oliveoil":{"url":"images/cooking-v732/C.avif","grid":4,"row":4,"col":4},"tomato_paste":{"url":"images/cooking-v732/R1.avif","grid":5,"row":1,"col":1},"paprika":{"url":"images/cooking-v732/R1.avif","grid":5,"row":1,"col":2},"cinnamon":{"url":"images/cooking-v732/R1.avif","grid":5,"row":1,"col":3},"cilantro":{"url":"images/cooking-v732/R1.avif","grid":5,"row":1,"col":4},"honey":{"url":"images/cooking-v732/R1.avif","grid":5,"row":1,"col":5},"pepper":{"url":"images/cooking-v732/R1.avif","grid":5,"row":2,"col":1},"mushrooms":{"url":"images/cooking-v732/R1.avif","grid":5,"row":2,"col":2},"pasta_durum":{"url":"images/cooking-v732/R1.avif","grid":5,"row":2,"col":3},"ginger":{"url":"images/cooking-v732/R1.avif","grid":5,"row":2,"col":4},"apple":{"url":"images/cooking-v732/R1.avif","grid":5,"row":2,"col":5},"tomato":{"url":"images/cooking-v732/R1.avif","grid":5,"row":3,"col":1},"wheat_flour":{"url":"images/cooking-v732/R1.avif","grid":5,"row":3,"col":2},"beef":{"url":"images/cooking-v732/R1.avif","grid":5,"row":3,"col":3},"rice":{"url":"images/cooking-v732/R1.avif","grid":5,"row":3,"col":4},"milk":{"url":"images/cooking-v732/R1.avif","grid":5,"row":4,"col":1},"lemon":{"url":"images/cooking-v732/R1.avif","grid":5,"row":4,"col":2},"lentils":{"url":"images/cooking-v732/R1.avif","grid":5,"row":4,"col":3},"bay_leaf":{"url":"images/cooking-v732/R1.avif","grid":5,"row":4,"col":4},"bread_rye":{"url":"images/cooking-v732/R1.avif","grid":5,"row":4,"col":5},"cabbage":{"url":"images/cooking-v732/R1.avif","grid":5,"row":5,"col":1},"chili_fresh":{"url":"images/cooking-v732/R1.avif","grid":5,"row":5,"col":2},"milk_15":{"url":"images/cooking-v732/R1.avif","grid":5,"row":5,"col":3},"oat":{"url":"images/cooking-v732/R1.avif","grid":5,"row":5,"col":4},"sesame":{"url":"images/cooking-v732/R2.avif","grid":5,"row":1,"col":1},"sourcream_10":{"url":"images/cooking-v732/R2.avif","grid":5,"row":1,"col":2},"spinach":{"url":"images/cooking-v732/R2.avif","grid":5,"row":1,"col":3},"walnuts":{"url":"images/cooking-v732/R2.avif","grid":5,"row":1,"col":4},"zucchini":{"url":"images/cooking-v732/R2.avif","grid":5,"row":1,"col":5},"banana":{"url":"images/cooking-v732/R2.avif","grid":5,"row":2,"col":1},"beans":{"url":"images/cooking-v732/R2.avif","grid":5,"row":2,"col":2},"beef_chuck":{"url":"images/cooking-v732/R2.avif","grid":5,"row":2,"col":4},"beet_boiled":{"url":"images/cooking-v732/R2.avif","grid":5,"row":2,"col":5},"chicken":{"url":"images/cooking-v732/R2.avif","grid":5,"row":3,"col":1},"couscous":{"url":"images/cooking-v732/R2.avif","grid":5,"row":3,"col":2},"cucumber":{"url":"images/cooking-v732/R2.avif","grid":5,"row":3,"col":3},"eggplant":{"url":"images/cooking-v732/R2.avif","grid":5,"row":3,"col":4},"green_onion":{"url":"images/cooking-v732/R2.avif","grid":5,"row":3,"col":5},"kefir_25":{"url":"images/cooking-v732/R2.avif","grid":5,"row":4,"col":1},"millet":{"url":"images/cooking-v732/R2.avif","grid":5,"row":4,"col":2},"radish":{"url":"images/cooking-v732/R2.avif","grid":5,"row":4,"col":3},"rice_basmati":{"url":"images/cooking-v732/R2.avif","grid":5,"row":4,"col":4},"semolina":{"url":"images/cooking-v732/R2.avif","grid":5,"row":4,"col":5},"sugar":{"url":"images/cooking-v732/R2.avif","grid":5,"row":5,"col":1},"tomato_puree":{"url":"images/cooking-v732/R2.avif","grid":5,"row":5,"col":2},"turkey_mince":{"url":"images/cooking-v732/R2.avif","grid":5,"row":5,"col":3},"yogurt":{"url":"images/cooking-v732/R2.avif","grid":5,"row":5,"col":4},"avocado":{"url":"images/cooking-v732/R2.avif","grid":5,"row":5,"col":5},"beef_heart":{"url":"images/cooking-v732/R3.avif","grid":5,"row":1,"col":2},"beet":{"url":"images/cooking-v732/R3.avif","grid":5,"row":1,"col":3},"black_pepper":{"url":"images/cooking-v732/R3.avif","grid":5,"row":1,"col":4},"bread":{"url":"images/cooking-v732/R3.avif","grid":5,"row":1,"col":5},"bread_white":{"url":"images/cooking-v732/R3.avif","grid":5,"row":2,"col":1},"broccoli":{"url":"images/cooking-v732/R3.avif","grid":5,"row":2,"col":2},"cauliflower":{"url":"images/cooking-v732/R3.avif","grid":5,"row":2,"col":3},"celery":{"url":"images/cooking-v732/R3.avif","grid":5,"row":2,"col":4},"cherry_tomato":{"url":"images/cooking-v732/R3.avif","grid":5,"row":2,"col":5},"chicken_drumstick":{"url":"images/cooking-v732/R3.avif","grid":5,"row":3,"col":1},"chicken_thigh_fillet":{"url":"images/cooking-v732/R3.avif","grid":5,"row":3,"col":2},"coconut_milk":{"url":"images/cooking-v732/R3.avif","grid":5,"row":3,"col":3},"corn":{"url":"images/cooking-v732/R3.avif","grid":5,"row":3,"col":4},"cottage_2":{"url":"images/cooking-v732/R3.avif","grid":5,"row":3,"col":5},"crispbread":{"url":"images/cooking-v732/R3.avif","grid":5,"row":4,"col":1},"ctomato":{"url":"images/cooking-v732/R3.avif","grid":5,"row":4,"col":2},"dried_apricots":{"url":"images/cooking-v732/R3.avif","grid":5,"row":4,"col":3},"herbs_italian":{"url":"images/cooking-v732/R3.avif","grid":5,"row":4,"col":4},"herring_salted":{"url":"images/cooking-v732/R3.avif","grid":5,"row":4,"col":5},"hummus":{"url":"images/cooking-v732/R3.avif","grid":5,"row":5,"col":1},"kefir":{"url":"images/cooking-v732/R3.avif","grid":5,"row":5,"col":2},"khmeli_suneli":{"url":"images/cooking-v732/R3.avif","grid":5,"row":5,"col":3},"mango":{"url":"images/cooking-v732/R3.avif","grid":5,"row":5,"col":4},"mustard":{"url":"images/cooking-v732/R3.avif","grid":5,"row":5,"col":5},"noodles_egg":{"url":"images/cooking-v732/R4.avif","grid":5,"row":1,"col":1},"parmesan":{"url":"images/cooking-v732/R4.avif","grid":5,"row":1,"col":2},"peas_canned":{"url":"images/cooking-v732/R4.avif","grid":5,"row":1,"col":3},"peas_split":{"url":"images/cooking-v732/R4.avif","grid":5,"row":1,"col":4},"pink_salmon_can":{"url":"images/cooking-v732/R4.avif","grid":5,"row":1,"col":5},"pomegranate":{"url":"images/cooking-v732/R4.avif","grid":5,"row":2,"col":1},"pork_loin":{"url":"images/cooking-v732/R4.avif","grid":5,"row":2,"col":2},"pumpkin":{"url":"images/cooking-v732/R4.avif","grid":5,"row":2,"col":3},"raisins":{"url":"images/cooking-v732/R4.avif","grid":5,"row":2,"col":4},"rice_round":{"url":"images/cooking-v732/R4.avif","grid":5,"row":2,"col":5},"sauerkraut":{"url":"images/cooking-v732/R4.avif","grid":5,"row":3,"col":1},"sesame_oil":{"url":"images/cooking-v732/R4.avif","grid":5,"row":3,"col":2},"shrimp":{"url":"images/cooking-v732/R4.avif","grid":5,"row":3,"col":3},"sourcream":{"url":"images/cooking-v732/R4.avif","grid":5,"row":3,"col":5},"soy_sauce":{"url":"images/cooking-v732/R4.avif","grid":5,"row":4,"col":1},"strawberry":{"url":"images/cooking-v732/R4.avif","grid":5,"row":4,"col":2},"trout":{"url":"images/cooking-v732/R4.avif","grid":5,"row":4,"col":3},"vegmix":{"url":"images/cooking-v732/R4.avif","grid":5,"row":4,"col":4},"allspice":{"url":"images/cooking-v732/R4.avif","grid":5,"row":5,"col":1},"almond_milk":{"url":"images/cooking-v732/R4.avif","grid":5,"row":5,"col":2},"almonds":{"url":"images/cooking-v732/R4.avif","grid":5,"row":5,"col":3},"arugula":{"url":"images/cooking-v732/R4.avif","grid":5,"row":5,"col":4},"barley_groats":{"url":"images/cooking-v732/R5.avif","grid":5,"row":1,"col":1},"beans_tomato":{"url":"images/cooking-v732/R5.avif","grid":5,"row":1,"col":2},"beef_kidney":{"url":"images/cooking-v732/R5.avif","grid":5,"row":1,"col":3},"beef_liver":{"url":"images/cooking-v732/R5.avif","grid":5,"row":1,"col":4},"beef_mince":{"url":"images/cooking-v732/R5.avif","grid":5,"row":1,"col":5},"beef_tenderloin":{"url":"images/cooking-v732/R5.avif","grid":5,"row":2,"col":1},"beef_tripe":{"url":"images/cooking-v732/R5.avif","grid":5,"row":2,"col":2},"berries":{"url":"images/cooking-v732/R5.avif","grid":5,"row":2,"col":3},"breadcrumbs":{"url":"images/cooking-v732/R5.avif","grid":5,"row":2,"col":4},"buckwheat_flakes":{"url":"images/cooking-v732/R5.avif","grid":5,"row":2,"col":5},"bulgur":{"url":"images/cooking-v732/R5.avif","grid":5,"row":3,"col":1},"butter":{"url":"images/cooking-v732/R5.avif","grid":5,"row":3,"col":2},"cashews":{"url":"images/cooking-v732/R5.avif","grid":5,"row":3,"col":4},"cheddar":{"url":"images/cooking-v732/R5.avif","grid":5,"row":3,"col":5},"cheese":{"url":"images/cooking-v732/R5.avif","grid":5,"row":4,"col":1},"cheese_russian":{"url":"images/cooking-v732/R5.avif","grid":5,"row":4,"col":2},"cherry_sour":{"url":"images/cooking-v732/R5.avif","grid":5,"row":4,"col":3},"chia":{"url":"images/cooking-v732/R5.avif","grid":5,"row":4,"col":4},"chicken_gizzards":{"url":"images/cooking-v732/R5.avif","grid":5,"row":4,"col":5},"chicken_hearts":{"url":"images/cooking-v732/R5.avif","grid":5,"row":5,"col":1},"chicken_mince":{"url":"images/cooking-v732/R5.avif","grid":5,"row":5,"col":2},"chicken_thigh":{"url":"images/cooking-v732/R5.avif","grid":5,"row":5,"col":3},"chinese_cabbage":{"url":"images/cooking-v732/R5.avif","grid":5,"row":5,"col":4},"clams":{"url":"images/cooking-v732/R5.avif","grid":5,"row":5,"col":5},"cod_liver":{"url":"images/cooking-v732/R6.avif","grid":5,"row":1,"col":1},"coffee_instant":{"url":"images/cooking-v732/R6.avif","grid":5,"row":1,"col":2},"corn_grits":{"url":"images/cooking-v732/R6.avif","grid":5,"row":1,"col":3},"cottage":{"url":"images/cooking-v732/R6.avif","grid":5,"row":1,"col":4},"cottage_0":{"url":"images/cooking-v732/R6.avif","grid":5,"row":1,"col":5},"cream_10":{"url":"images/cooking-v732/R6.avif","grid":5,"row":2,"col":1},"cream_20":{"url":"images/cooking-v732/R6.avif","grid":5,"row":2,"col":2},"cream_cheese":{"url":"images/cooking-v732/R6.avif","grid":5,"row":2,"col":3},"daikon":{"url":"images/cooking-v732/R6.avif","grid":5,"row":2,"col":4},"dark_chocolate":{"url":"images/cooking-v732/R6.avif","grid":5,"row":2,"col":5},"dates":{"url":"images/cooking-v732/R6.avif","grid":5,"row":3,"col":1},"dill_dried":{"url":"images/cooking-v732/R6.avif","grid":5,"row":3,"col":2},"dried_mango":{"url":"images/cooking-v732/R6.avif","grid":5,"row":3,"col":3},"duck_breast":{"url":"images/cooking-v732/R6.avif","grid":5,"row":3,"col":4},"feta":{"url":"images/cooking-v732/R6.avif","grid":5,"row":3,"col":5},"garlic_powder":{"url":"images/cooking-v732/R6.avif","grid":5,"row":4,"col":1},"gelatin":{"url":"images/cooking-v732/R6.avif","grid":5,"row":4,"col":2},"grapefruit":{"url":"images/cooking-v732/R6.avif","grid":5,"row":4,"col":3},"grapes":{"url":"images/cooking-v732/R6.avif","grid":5,"row":4,"col":4},"green_beans":{"url":"images/cooking-v732/R6.avif","grid":5,"row":4,"col":5},"hazelnuts":{"url":"images/cooking-v732/R6.avif","grid":5,"row":5,"col":1},"horseradish":{"url":"images/cooking-v732/R6.avif","grid":5,"row":5,"col":2},"jam":{"url":"images/cooking-v732/R6.avif","grid":5,"row":5,"col":3},"kefir_32":{"url":"images/cooking-v732/R6.avif","grid":5,"row":5,"col":4},"ketchup":{"url":"images/cooking-v732/R6.avif","grid":5,"row":5,"col":5},"kiwi":{"url":"images/cooking-v732/R7.avif","grid":5,"row":1,"col":1},"lavash_thin":{"url":"images/cooking-v732/R7.avif","grid":5,"row":1,"col":2},"lentils_green":{"url":"images/cooking-v732/R7.avif","grid":5,"row":1,"col":3},"lettuce":{"url":"images/cooking-v732/R7.avif","grid":5,"row":1,"col":4},"lime":{"url":"images/cooking-v732/R7.avif","grid":5,"row":1,"col":5},"liver":{"url":"images/cooking-v732/R7.avif","grid":5,"row":2,"col":1},"mackerel_canned":{"url":"images/cooking-v732/R7.avif","grid":5,"row":2,"col":2},"mandarin":{"url":"images/cooking-v732/R7.avif","grid":5,"row":2,"col":3},"mascarpone":{"url":"images/cooking-v732/R7.avif","grid":5,"row":2,"col":4},"milk_32":{"url":"images/cooking-v732/R7.avif","grid":5,"row":2,"col":5},"milk_baked":{"url":"images/cooking-v732/R7.avif","grid":5,"row":3,"col":1},"mince_mixed":{"url":"images/cooking-v732/R7.avif","grid":5,"row":3,"col":2},"mozzarella":{"url":"images/cooking-v732/R7.avif","grid":5,"row":3,"col":3},"mustard_oil":{"url":"images/cooking-v732/R7.avif","grid":5,"row":3,"col":4},"olives_black":{"url":"images/cooking-v732/R7.avif","grid":5,"row":3,"col":5},"olives_green":{"url":"images/cooking-v732/R7.avif","grid":5,"row":4,"col":1},"orange":{"url":"images/cooking-v732/R7.avif","grid":5,"row":4,"col":2},"oyster_mush":{"url":"images/cooking-v732/R7.avif","grid":5,"row":4,"col":3},"peanuts":{"url":"images/cooking-v732/R7.avif","grid":5,"row":4,"col":4},"pear":{"url":"images/cooking-v732/R7.avif","grid":5,"row":4,"col":5},"pearl_barley":{"url":"images/cooking-v732/R7.avif","grid":5,"row":5,"col":1},"persimmon":{"url":"images/cooking-v732/R7.avif","grid":5,"row":5,"col":2},"pickles":{"url":"images/cooking-v732/R7.avif","grid":5,"row":5,"col":3},"pineapple_canned":{"url":"images/cooking-v732/R7.avif","grid":5,"row":5,"col":4},"pollock_liver_canned":{"url":"images/cooking-v732/R7.avif","grid":5,"row":5,"col":5},"pomelo":{"url":"images/cooking-v732/R8.avif","grid":5,"row":1,"col":1},"poppy_seeds":{"url":"images/cooking-v732/R8.avif","grid":5,"row":1,"col":2},"pork_heart":{"url":"images/cooking-v732/R8.avif","grid":5,"row":1,"col":3},"pork_kidney":{"url":"images/cooking-v732/R8.avif","grid":5,"row":1,"col":4},"pork_mince":{"url":"images/cooking-v732/R8.avif","grid":5,"row":1,"col":5},"pork_shoulder":{"url":"images/cooking-v732/R8.avif","grid":5,"row":2,"col":1},"pork_tongue":{"url":"images/cooking-v732/R8.avif","grid":5,"row":2,"col":2},"potato_starch":{"url":"images/cooking-v732/R8.avif","grid":5,"row":2,"col":3},"prunes":{"url":"images/cooking-v732/R8.avif","grid":5,"row":2,"col":4},"pumpkin_oil":{"url":"images/cooking-v732/R8.avif","grid":5,"row":2,"col":5},"quail_eggs":{"url":"images/cooking-v732/R8.avif","grid":5,"row":3,"col":1},"rice_brown":{"url":"images/cooking-v732/R8.avif","grid":5,"row":3,"col":2},"rice_flakes":{"url":"images/cooking-v732/R8.avif","grid":5,"row":3,"col":3},"rice_flour":{"url":"images/cooking-v732/R8.avif","grid":5,"row":3,"col":4},"rice_noodles":{"url":"images/cooking-v732/R8.avif","grid":5,"row":3,"col":5},"rice_parboiled":{"url":"images/cooking-v732/R8.avif","grid":5,"row":4,"col":1},"ricotta":{"url":"images/cooking-v732/R8.avif","grid":5,"row":4,"col":2},"rye_bran":{"url":"images/cooking-v732/R8.avif","grid":5,"row":4,"col":3},"rye_flour":{"url":"images/cooking-v732/R8.avif","grid":5,"row":4,"col":4},"salt":{"url":"images/cooking-v732/R8.avif","grid":5,"row":4,"col":5},"sardine_oil":{"url":"images/cooking-v732/R8.avif","grid":5,"row":5,"col":1},"saury_canned":{"url":"images/cooking-v732/R8.avif","grid":5,"row":5,"col":2},"scallop":{"url":"images/cooking-v732/R8.avif","grid":5,"row":5,"col":3},"seaweed":{"url":"images/cooking-v732/R8.avif","grid":5,"row":5,"col":4},"seeds":{"url":"images/cooking-v732/R8.avif","grid":5,"row":5,"col":5},"sprats_canned":{"url":"images/cooking-v732/R9.avif","grid":4,"row":1,"col":1},"sundried_tomato":{"url":"images/cooking-v732/R9.avif","grid":4,"row":1,"col":2},"sunflower_seeds":{"url":"images/cooking-v732/R9.avif","grid":4,"row":1,"col":3},"sweet_potato":{"url":"images/cooking-v732/R9.avif","grid":4,"row":1,"col":4},"tilapia":{"url":"images/cooking-v732/R9.avif","grid":4,"row":2,"col":1},"tuna":{"url":"images/cooking-v732/R9.avif","grid":4,"row":2,"col":2},"turkey":{"url":"images/cooking-v732/R9.avif","grid":4,"row":2,"col":3},"vanilla_sugar":{"url":"images/cooking-v732/R9.avif","grid":4,"row":3,"col":1},"vanillin":{"url":"images/cooking-v732/R9.avif","grid":4,"row":3,"col":2},"vinegar_apple":{"url":"images/cooking-v732/R9.avif","grid":4,"row":3,"col":3},"watermelon":{"url":"images/cooking-v732/R9.avif","grid":4,"row":3,"col":4},"yeast":{"url":"images/cooking-v732/R9.avif","grid":4,"row":4,"col":2},"buckwheat":{"url":"images/cooking-v732/Q.avif","grid":4,"row":1,"col":1},"pollock":{"url":"images/cooking-v732/Q.avif","grid":4,"row":1,"col":2},"beans_dry":{"url":"images/cooking-v732/Q.avif","grid":4,"row":1,"col":3},"baking_soda":{"url":"images/cooking-v732/Q.avif","grid":4,"row":1,"col":4},"vinegar_table":{"url":"images/cooking-v732/Q.avif","grid":4,"row":2,"col":1},"baking_powder":{"url":"images/cooking-v732/Q.avif","grid":4,"row":2,"col":2},"skyr":{"url":"images/cooking-v732/Q.avif","grid":4,"row":2,"col":3},"turkey_thigh":{"url":"images/cooking-v732/Q.avif","grid":4,"row":2,"col":4},"capers":{"url":"images/cooking-v732/Q.avif","grid":4,"row":3,"col":1},"wheat_groats":{"url":"images/cooking-v732/Q.avif","grid":4,"row":3,"col":2}}};
 function cookingSprite731(entry,cls){
  if(!entry||typeof entry.url!=='string'||!/^(?:\.\/)?images\/[a-z0-9._\/-]+\.(?:webp|avif|png)$/i.test(entry.url)||entry.url.split('/').includes('..')||
    ![1,4,5].includes(entry.grid)||!Number.isInteger(entry.row)||!Number.isInteger(entry.col)||entry.row<1||entry.col<1||entry.row>entry.grid||entry.col>entry.grid)return '';
  const n=entry.grid,x=n===1?0:(entry.col-1)*100/(n-1),y=n===1?0:(entry.row-1)*100/(n-1);
  return '<span class="'+cls+'" aria-hidden="true" style="background-image:url(\''+esc(entry.url)+'\');background-size:'+(n*100)+'% '+(n*100)+'%;background-position:'+x+'% '+y+'%"></span>';
 }
 function cookingArtwork731(id,text,ingredients){
  const legacy=cookingArt(id),sprite=cookingSprite731(cookingAssets731.actions[id],'cooking-action-sprite731');
  const badges=cookingIngredientMatches731(text,ingredients).map(pid=>{
   const ing=ingredients.find(p=>p?.id===pid),image=cookingSprite731(cookingAssets731.products[pid],'cooking-product-sprite731');
   return ing&&image?{name:ing.name,html:'<span class="cooking-product-badge731" title="'+esc(ing.name)+'" aria-label="'+esc(ing.name)+'" role="img">'+image+'</span>'}:null;
  }).filter(Boolean);
  const remaining=badges.slice(2),moreNames=remaining.map(p=>p.name).join(', ');
  const products=badges.slice(0,2).map(p=>p.html).join('')+(remaining.length?'<small class="cooking-product-more732" title="'+esc(moreNames)+'" aria-label="'+esc(moreNames)+'">+'+remaining.length+'</small>':'');
  if(!sprite&&!products)return legacy;
  return '<span class="cooking-artwork731"><span class="cooking-action731">'+(sprite||legacy)+'</span>'+(products?'<span class="cooking-product-stack731">'+products+'</span>':'')+'</span>';
 }
 function cookingGuide(steps,ingredients=null){return `<div class="cooking-map">${steps.map((text,i)=>{const actions=cookingMatches(text),first=actions[0];return `<article class="cooking-tile"><span class="cooking-number">${i+1}</span>${Array.isArray(ingredients)?cookingArtwork731(first?.id||'serve',text,ingredients):(first?cookingArt(first.id):cookingArt('serve'))}<h5>${first?first.label:'По рецепту'}</h5>${actions.length>1?`<p>${actions.slice(1).map(a=>a.label).join(' · ')}</p>`:''}</article>`}).join('')}</div><h5 class="cooking-detail-title">Подробные шаги</h5><ol class="steps cooking-instructions">${steps.map(text=>`<li><p>${esc(text)}</p></li>`).join('')}</ol>`;}

 function inScope(n,scope){return scope==='all'||(scope==='micro'?['vitamin','mineral'].includes(n.group):!['vitamin','mineral'].includes(n.group));}
 function counts(a,scope='all'){const c={normal:0,low:0,high:0,unknown:0,unrated:0,dailyHigh:0};for(const n of RacionAnalytics.data.nutrients.filter(n=>inScope(n,scope))){const state=stateFor(a,n);if(a.excursions[n.id]?.highDays>0)c.dailyHigh++;c[state]++;}const rated=c.normal+c.low+c.high;return {...c,rated,percent:rated?Math.round(c.normal/rated*100):null};}
 const categories=[{id:'macro',label:'Энергия и БЖУ',groups:['energy','macro']},{id:'vitamin',label:'Витамины',groups:['vitamin']},{id:'mineral',label:'Минералы',groups:['mineral']},{id:'amino',label:'Аминокислоты',groups:['amino']},{id:'fat',label:'Жирные кислоты',groups:['fat']},{id:'carb',label:'Клетчатка и сахара',groups:['carb']},{id:'other',label:'Другие компоненты',groups:['other']}];
 function overview(a,{dates=[],menu={},selected='all',mode='overview',scope='micro',trendOffset=0}={}){
  const c=a.days?counts(a,scope):{normal:0,low:0,high:0,unknown:0,unrated:0,rated:0,percent:null};
  const total=c.rated||1,normal=c.normal/total*100,low=c.low/total*100;
  const daily=a.days?`<div class="insight-daily"><p>В среднем за день · ${selected==='all'?'семья':'участник'}</p><div>${(scope==='macro'?[['kcal','Энергия','ккал'],['p','Белки','грамм'],['f','Жиры','грамм'],['c','Углеводы','грамм']]:[['vc','Витамин C','мг'],['vd','Витамин D','мкг'],['ca','Кальций','мг'],['fe','Железо','мг']]).map(([id,label,unit])=>{const amount=typeof RacionAnalytics.formatDisplay612==='function'&&typeof RacionAnalytics.displayAmount612==='function'?RacionAnalytics.formatDisplay612(RacionAnalytics.displayAmount612(a,id,a.days),unit):(()=>{const v=a.values[id],missing=a.missing[id];return !Number.isFinite(v)||(missing&&!v)?{text:'—',note:'Нет данных'}:{text:(missing?'≈ ':'')+new Intl.NumberFormat('ru-RU',{maximumFractionDigits:3}).format(v/a.days)+' '+unit,note:missing?'По известной части состава':''};})();return `<span data-daily="${id}"><small>${art('nutrient:'+id)}${label}</small><b title='${esc(amount.note||label)}'>${esc(amount.text==='—'?'—':amount.text.slice(0,-(unit.length+1)))}<em>${amount.text==='—'?'':unit}</em></b>${amount.note==='По известной части состава'?'<small>Часть состава</small>':''}</span>`}).join('')}</div></div>`:'';
  const cards=categories.map(({id:group,label,groups})=>{
   const ns=RacionAnalytics.data.nutrients.filter(n=>groups.includes(n.group)),states=a.days?ns.map(n=>stateFor(a,n)):[],available=states.filter(x=>['normal','low','high'].includes(x)),ok=available.filter(x=>x==='normal').length;
   return `<button class="insight-group" data-insight-group="${group}"${a.days?'':' disabled'}>${art(group)}<span>${label}<small>${available.length?`${ok} из ${available.length} в диапазоне`:'Пока нет оценки'}</small></span>${art('chev')}</button>`;
  }).join('');
  const offset=Math.min(Math.max(0,Number(trendOffset)||0),Math.max(0,dates.length-1)),end=dates.length-offset,start=Math.max(0,end-30),visibleDates=dates.slice(start,end);
  const bars=mode==='trend'?visibleDates.map(date=>{const day=RacionAnalytics.aggregate({[date]:menu[date]},'0000-01-01','9999-12-31',selected),count=counts(day,scope);return `<div class="trend-column" data-trend-date="${esc(date)}"><span class="trend-value">${count.percent==null?'—':count.percent+'%'}</span><span class="trend-track"><i style="height:${count.percent==null?0:Math.max(3,count.percent)}%"></i></span><b>${Number(date.slice(-2))}<small>${['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'][Number(date.slice(5,7))-1]}</small></b><span class="sr-only">${esc(date)}: ${count.percent==null?'нет оценки':count.percent+'% показателей в диапазоне'}</span></div>`;}).join(''):'';
  return `<section class="insight-card"><div class="insight-tabs insight-mode-tabs" role="group" aria-label="Вид сводки"><button data-insight-view="overview" aria-pressed="${mode!=='trend'}">Обзор</button><button data-insight-view="trend" aria-pressed="${mode==='trend'}">Динамика</button></div><div class="insight-top"><h2>${a.days?`${a.days} ${a.days%10===1&&a.days%100!==11?'день':a.days%10>=2&&a.days%10<=4&&!(a.days%100>=12&&a.days%100<=14)?'дня':'дней'} меню`:'Пока нет рациона'}</h2><span class="insight-total">${c.rated} с оценкой</span></div><div class="insight-tabs insight-scope-tabs" role="group" aria-label="Группа нутриентов"><button data-insight-scope="micro" aria-pressed="${scope==='micro'}">Микро</button><button data-insight-scope="macro" aria-pressed="${scope==='macro'}">Макро</button></div>
   ${mode==='trend'?`<div class="insight-trend" aria-label="Доля показателей в диапазоне по дням">${bars||'<p>Добавьте блюда в рацион — здесь появится динамика.</p>'}</div><div class="trend-nav"><button data-trend-step="30"${start===0?' disabled':''} aria-label="Более ранние дни">‹ Ранее</button><span>${visibleDates.length?esc(visibleDates[0])+' — '+esc(visibleDates.at(-1)):'Нет дат'}</span><button data-trend-step="-30"${offset===0?' disabled':''} aria-label="Более поздние дни">Позже ›</button></div><p class="insight-caption">Показатели в диапазоне · листайте дни по горизонтали</p>`:`<div class="insight-orbit"><div class="insight-ring" style="--normal:${normal}%;--low:${normal+low}%;--ring-fill:${c.rated?'1':'0'}"><div><b>${c.percent==null?'—':c.percent+'<small>%</small>'}</b><span>${c.rated?'в диапазоне':'Нет оценки'}</span></div></div><div class="insight-legend"><button class="insight-state" data-insight-state="normal"><i class="dot normal"></i><span>В диапазоне</span><b>${c.normal}</b></button><button class="insight-state" data-insight-state="low"><i class="dot low"></i><span>Ниже ориентира</span><b>${c.low}</b></button><button class="insight-state" data-insight-state="high"><i class="dot high"></i><span>Выше границы</span><b>${c.high}</b></button></div></div>`}
   ${daily}<p class="insight-caption">${c.rated?`Показателей с данными и границами: ${c.rated}.${c.unknown?' Неполные данные: '+c.unknown+'.':''}`:a.days?'Состав рассчитан по справочнику; полная оценка норм пока недоступна.':'Добавьте блюда, чтобы увидеть состав меню.'} ${a.days?'≈ — справочная оценка или известная часть состава; — нет данных. ':''}Это сводка рациона, не оценка здоровья.</p></section><div class="insight-groups">${cards}</div>`;
 }
 function analyticsWeeks664(dates,menu=null,selected='all',weekAnchors={}){
  const iso=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
  const plus=(x,n)=>{const d=new Date(x+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
  const groups=new Map();let fallback=null,prev=null;
  for(const date of [...new Set(dates)].filter(iso).sort()){
   if(menu&&!menu[date])continue;
   const a=Object.hasOwn(weekAnchors,date)?weekAnchors[date]:null;let start,anchored;
   if(a&&iso(a.start)&&date>=a.start&&date<=plus(a.start,6)){start=a.start;anchored=a.anchored===true;fallback=null;}
   else{if(!fallback||!prev||date>plus(fallback,6))fallback=date;start=fallback;anchored=false;}
   const prior=groups.get(start);
   if(prior&&prior.anchored!==anchored){start=date;anchored=false;}
   if(!groups.has(start))groups.set(start,{days:[],anchored});groups.get(start).days.push(date);prev=date;
  }
  return [...groups].sort(([a],[b])=>a.localeCompare(b)).map(([start,{days,anchored}])=>({start,end:plus(start,6),days,dates:days,anchored,...(menu?{a:RacionAnalytics.aggregate(Object.fromEntries(days.map(date=>[date,menu[date]])),'0000-01-01','9999-12-31',selected)}:{})}));
 }
 function visualProgress671(a,scope='all'){
  // Display only: normalized coverage of known menu composition against the full lower targets.
  // Never infer consumption, turn unknown composition into zero, or use an upper limit as a goal.
  let sum=0,comparable=0,targeted=0,partial=0,estimated=0;
  if(a?.days&&!a.coverage670?.unresolved)for(const n of RacionAnalytics.data.nutrients.filter(n=>inScope(n,scope))){
   const r=a.ranges[n.id]||{};
   if(r.minKnown===false||!Number.isFinite(r.min)||r.min<=0)continue;
   targeted++;
   const amount=RacionAnalytics.displayAmount612(a,n.id);
   if(!Number.isFinite(amount?.value)||amount.value<0||(amount.partial&&amount.value===0))continue;
   sum+=Math.min(1,amount.value/r.min);comparable++;
   if(amount.partial)partial++;
   if(amount.estimated)estimated++;
  }
  return {value:comparable?Math.min(100,100*sum/comparable):null,comparable,targeted,partial,estimated,unknown:targeted-comparable};
 }
 function progressLabel671(p){
  if(p.value==null)return '—';
  if(p.value>0&&p.value<.5)return '<1%';
  return Math.round(p.value)+'%';
 }
 function progressText671(p){
  if(p.value==null)return 'нет сопоставимых данных и нижних ориентиров';
  return progressLabel671(p)+' нижних ориентиров периода по составу меню, средняя доля по '+p.comparable+' сопоставимым показателям, не фактическое потребление'+(p.partial?' · по известной части состава: '+p.partial:'')+(p.estimated?' · справочные оценки: '+p.estimated:'')+(p.unknown?' · без состава: '+p.unknown:'');
 }
 function progressCenter671(p){
  if(p.value==null)return '—';
  return (p.partial||p.estimated?'≈':'')+(p.value>0&&p.value<.5?'&lt;1':Math.round(p.value))+'<small>%</small>';
 }
 // Ring sectors show available reference assessments; no separate data-completeness visual.
 // V722: annular wedges keep the original angular shares, tiny optical seams and corner-only rounding.
 function analyticsRingSegments722(items,total=null){
  const valid=items.filter(x=>Number.isFinite(x.value)&&x.value>0),sum=valid.reduce((n,x)=>n+x.value,0);
  if(!valid.length||!Number.isFinite(sum)||sum<=0)return '';
  const denominator=Number.isFinite(total)&&total>=sum?total:sum,closed=sum===denominator,turn=2*Math.PI;
  const ro=49,ri=39,r=44,seam=1.4/r,round=2.4;
  const attr=x=>'class="analytics-ring-sector722" data-ring-tone722="'+esc(x.key)+'" data-ring-share722="'+(100*x.value/denominator)+'"';
  if(valid.length===1&&closed){const x=valid[0];return '<circle '+attr(x)+' cx="50" cy="50" r="44" fill="none" stroke="'+esc(x.color)+'" stroke-width="10"/>';}
  const spans=valid.map(x=>turn*x.value/denominator);
  const gap=(left,right)=>Math.min(seam,.3*left,.3*right);
  const fmt=v=>String(Number(v.toFixed(9)));
  const xy=(radius,angle)=>fmt(50+radius*Math.cos(angle))+' '+fmt(50+radius*Math.sin(angle));
  let offset=-Math.PI/2;
  return valid.map((x,i)=>{
   const span=spans[i],before=offset;offset+=span;
   const prev=i?spans[i-1]:closed?spans.at(-1):0,next=i+1<spans.length?spans[i+1]:closed?spans[0]:0;
   const start=before+gap(prev,span)/2,end=offset-gap(span,next)/2,width=end-start;
   if(!(width>0))return '';
   const corner=Math.min(round,.27*ri*width),outer=corner/ro,inner=corner/ri;
   const path='M '+xy(ro,start+outer)+' A 49 49 0 '+(width-2*outer>Math.PI?1:0)+' 1 '+xy(ro,end-outer)
    +' Q '+xy(ro,end)+' '+xy(ro-corner,end)+' L '+xy(ri+corner,end)+' Q '+xy(ri,end)+' '+xy(ri,end-inner)
    +' A 39 39 0 '+(width-2*inner>Math.PI?1:0)+' 0 '+xy(ri,start+inner)+' Q '+xy(ri,start)+' '+xy(ri+corner,start)
    +' L '+xy(ro-corner,start)+' Q '+xy(ro,start)+' '+xy(ro,start+outer)+' Z';
   return '<path '+attr(x)+' d="'+path+'" fill="'+esc(x.color)+'"/>';
  }).join('');
 }
 function analyticsRingSvg668(c,fallback=null){
  const total=(c.rated+(c.neutral||0))||1;
  const sectors=c.rated?analyticsRingSegments722([['normal','#a6c59a'],['low','#dfc384'],['high','#cc9587']].map(([key,color])=>({key,color,value:c[key]})),total):fallback&&fallback.arc>0?'<circle cx="50" cy="50" r="44" fill="none" stroke="#b9c4a7" stroke-width="10" pathLength="100"'+(fallback.arc>=100?'':' stroke-dasharray="'+fallback.arc+' '+(100-fallback.arc)+'"')+' transform="rotate(-90 50 50)"/>':'';
  return '<svg class="analytics-ring-svg668" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false"><circle cx="50" cy="50" r="49" fill="#16382b"/><circle cx="50" cy="50" r="44" fill="none" stroke="#b9c4a7" stroke-opacity=".22" stroke-width="10"/>'+sectors+'</svg>';
 }
 function analyticsRingCountTitle722(c){return ' · в диапазоне: '+c.normal+', ниже: '+c.low+', выше: '+c.high;}
 function analyticsRingCenter724(c,scope){
  const value=c.percent==null?'—':c.percent,estimate=c.percent!=null&&scope==='micro'&&c.estimated;
  return `<span class="analytics-ring-center665" aria-hidden="true"><b class="analytics-ring-number724">${estimate?'<small class="analytics-ring-prefix724">≈</small>':''}${value}${c.percent==null?'':'<small class="analytics-ring-suffix724">%</small>'}</b></span>`;
 }
 function analyticsRingDetail665(a,scope,filter='all'){
  if(scope!=='macro'&&scope!=='micro')return '';
  const c=a.days?referenceCounts689DisplayR1(a,scope):{normal:0,low:0,high:0,unknown:0,unrated:0,rated:0,percent:null};
  const label=scope==='macro'?'Макро':'Микро',description=c.percent==null?'нет оценки':(scope==='micro'&&c.estimated?'примерно ':'')+c.percent+'% показателей в диапазоне, сопоставлено '+c.rated;
  const statuses=[['low','Ниже'],['normal','В диапазоне'],['high','Выше']];
  return `<section class="analytics-ring-detail720"><div class="insight-ring analytics-svg-ring668" role="img" aria-label="${label}: ${esc(description+analyticsRingCountTitle722(c))}">${analyticsRingSvg668(c)}${analyticsRingCenter724(c,scope)}</div><div class="analytics-ring-counts720">${statuses.map(([key,title])=>`<div class="analytics-ring-count720"><i class="dot ${key}" aria-hidden="true"></i><span>${title}</span><b>${c[key]}</b></div>`).join('')}</div></section>${scope==='micro'?`<div class="analytics-ring-segments720" role="group" aria-label="Показатели по диапазону">${[['all','Все'],...statuses].map(([key,title])=>`<button type="button" data-ring-filter720="${key}" aria-pressed="${filter===key}">${title}</button>`).join('')}</div>`:''}`;
 }
 // V687: show actual reference amounts already computed for the same selected summary as the rings.
 function analyticsMicroAmounts687(a){
  const api=RacionAnalytics;
  if(!a?.days||typeof api.displayAmount612!=='function'||typeof api.formatDisplay612!=='function')return '';
  const ns=api.data.nutrients.filter(n=>inScope(n,'micro')),units={g:'г',mg:'мг',mcg:'мкг',kcal:'ккал'};
  const amounts=new Map(ns.map(n=>[n.id,api.displayAmount612(a,n.id)]));
  const known=[...amounts.values()].filter(x=>Number.isFinite(x?.value)&&x.value>=0).length;
  const cells=['vc','vd','ca','fe'].map(id=>{
   const n=ns.find(x=>x.id===id);if(!n)return '';
   const u=units[n.unit]||n.unit,result=api.formatDisplay612(amounts.get(id),u);
   return '<span data-micro-amount687="'+esc(id)+'"><small>'+esc(n.name)+'</small><b title="'+esc(result.note||n.name)+'">'+esc(result.text==='—'?'—':result.text.slice(0,-(u.length+1)))+'<em>'+esc(result.text==='—'?'':u)+'</em></b></span>';
  }).join('');
  return '<div class="insight-daily" aria-label="Количество микроэлементов по меню за сводку · '+known+' из '+ns.length+' с данными"><p>Микроэлементы · сумма по меню</p><div>'+cells+'</div></div>';
 }
 function dynamicsOptions720(scope){
 const data=RacionAnalytics.data.nutrients;
 if(scope==='macro')return [['all','Все'],['p','Белки'],['f','Жиры'],['c','Углеводы'],['fib','Клетчатка'],['kcal','Энергия']].map(([id,label])=>({id,label,n:data.find(x=>x.id===id)||null}));
 if(scope==='micro')return [{id:'all',label:'Все',n:null},...data.filter(n=>inScope(n,'micro')).map(n=>({id:n.id,label:n.name,n}))];
 return [];
}
 function dynamicsSeries720(visible,scope,id){
 const all=id==='all',n=all?null:RacionAnalytics.data.nutrients.find(x=>x.id===id),unit=n?({g:'г',mg:'мг',mcg:'мкг',kcal:'ккал'}[n.unit]||n.unit):'';
 if(all)return {raw:false,mode:'percent',normLabel:'',normDescription:'',rows:visible.map(w=>{const q=visualProgress671(w.a,scope);return {p:q.value,approx:!!(q.partial||q.estimated),color:dynamicsColor720(q.value,false),text:q.value==null?'—':(q.partial||q.estimated?'≈ ':'')+dynamicsPercentText724(q.value,false)};})};
 const bound=(a,key)=>{const r=a?.ranges?.[id];return !!a?.days&&!a.coverage670?.unresolved&&r?.[key+'Known']!==false&&Number.isFinite(r?.[key])&&r[key]>0?r[key]:null;};
 const amount=a=>{const q=n&&a?.days?RacionAnalytics.displayAmount612(a,id):null;return Number.isFinite(q?.value)&&q.value>=0&&!(q.partial&&q.value===0)?q:null;};
 const points=visible.map(w=>({w,q:amount(w.a),min:bound(w.a,'min'),max:bound(w.a,'max')}));
 // One common axis for known values. A bound on a missing-value period cannot discard actual values elsewhere.
 const known=points.filter(p=>p.q!==null),comparable=known.length?known:points.filter(p=>p.w.a?.days);
 const mode=comparable.length&&comparable.every(p=>p.min!==null)?'percent':comparable.length&&comparable.every(p=>p.max!==null)?'upper':'raw',raw=mode==='raw';
 const hasNorm=points.some(p=>p.min!==null||p.max!==null),normLabel=raw?(hasNorm?'Нет общей нормы':'Нет нормы'):'',normDescription=raw?(hasNorm?'Нет единой сопоставимой нормы для показанных периодов':'Нет доступной нормы для показанных периодов'):'';
 const max=raw?known.reduce((m,p)=>Math.max(m,p.q.value),0):0;
 const rows=points.map(({w,q,min,max:upper})=>{
  const target=mode==='upper'?upper:min,ratio=q&&!raw&&target!==null?q.value/target*100:null,p=q?(raw?(max>0?q.value/max*100:0):ratio===null?null:Math.min(100,ratio)):null;
  const shown=q?RacionAnalytics.formatDisplay612(q,unit).text:'—',approx=!!(q?.partial||q?.estimated),cov=w.a?.coverage670,upperIncomplete=!!(q?.partial||cov&&(cov.days<cov.expected||cov.reference==='current-matching'||cov.incompleteUpperOnly?.includes(id)));
  const color=mode==='upper'?(p===null?'gray':ratio>100+1e-8?'red':upperIncomplete?'gray':'green'):dynamicsColor720(p,raw);
  const text=raw||p===null?shown:(approx?'≈ ':'')+dynamicsPercentText724(mode==='upper'?ratio:p,mode==='upper')+(mode==='upper'?' верхней границы':'')+' · '+shown;
  return {p,approx,text,color};
 });
 return {raw,mode,rows,normLabel,normDescription};
}
 // V727: graph choices only. Stable split by the actual rendered series colors.
 // Each immutable render snapshot has its own cache, reused by local chart selection.
 const dynamicsRenderSeries727=new WeakMap();
 function dynamicsCachedSeries727(visible,scope,id){
  const cache=dynamicsRenderSeries727.get(visible)?.get(scope);
  if(!cache)return dynamicsSeries720(visible,scope,id);
  if(!cache.has(id))cache.set(id,dynamicsSeries720(visible,scope,id));
  return cache.get(id);
 }
 function dynamicsOrderedChoices727(visible,scope){
  const choices=dynamicsOptions720(scope),byScope=dynamicsRenderSeries727.get(visible)||new Map();
  dynamicsRenderSeries727.set(visible,byScope);byScope.set(scope,new Map());
  if(!visible.length)return choices;
  const front=[],gray=[];
  for(const choice of choices){
   if(choice.id==='all'){front.push(choice);continue;}
   const rows=dynamicsCachedSeries727(visible,scope,choice.id).rows;
   (rows.length&&rows.every(row=>row.color==='gray')?gray:front).push(choice);
  }
  return front.concat(gray);
 }
 function dynamicsPercentText724(value,upper){
 if(upper&&(!Number.isFinite(value)||(value>100+1e-8&&Math.round(value)<=100)))return '>100%';
 if(!upper&&value<25&&Math.round(value)>=25)return '<25%';
 if(!upper&&value<50&&Math.round(value)>=50)return '<50%';
 return progressLabel671({value});
}
 function dynamicsColor720(p,raw){
 return raw||p==null?'gray':p<25?'red':p<50?'orange':'green';
}
 function analyticsOverview664(a,{dates=[],menu={},selected='all',trendOffset=0,weekAnchors={},units=null,unitDays=7,dynamics720={}}={}){
  const empty={normal:0,low:0,high:0,unknown:0,unrated:0,rated:0,percent:null};
  const scopes=[['macro','Макро'],['micro','Микро']];
  const coverageText=x=>{const c=x?.coverage670;return c&&Number.isInteger(c.expected)&&c.expected>0&&Number.isInteger(c.days)?` · ${c.periodCount673?'Периодов в сводке: '+c.periodCount673+' (до 10) · ':''}${c.days} из ${c.expected} дней меню${c.unresolved?' · неполный исторический ориентир':c.reference==='current-matching'?(c.periodCount673?' · сохранённые нормы; полный ориентир текущего периода, состав меню':' · полная норма периода, состав записанного меню'):''}`:'';};
  const ring=(scope,label)=>{
   const c=a.days?referenceCounts689DisplayR1(a,scope):empty;
   return `<section class="insight-card analytics-ring-block664 analytics-ring-card670"><h3>${label}</h3><button type="button" class="insight-ring analytics-ring-button665 analytics-svg-ring668" data-analytics-ring665="${scope}" aria-label="${label}: ${c.percent==null?'нет оценки':(scope==='micro'&&c.estimated?'примерно ':'')+c.percent+'% показателей в диапазоне'+(scope==='micro'?' по справочным значениям, сопоставлено '+c.rated:'')}${scope==='macro'?` · ${c.rated} с оценкой${c.unknown?' · неполные данные: '+c.unknown:''}${c.estimated?' · справочные оценки: '+c.estimated:''}${coverageText(a)}`:''}${esc(analyticsRingCountTitle722(c))}">${analyticsRingSvg668(c)}${analyticsRingCenter724(c,scope)}</button></section>`;
  };
  const visible=Array.isArray(units)?units:analyticsWeeks664(dates,menu,selected,weekAnchors);
  const span=[1,7,30].includes(unitDays)?unitDays:7;
  const monthStarts679=new Map();
  if(span===30)for(const {start} of visible)if(typeof start==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(start)){
   const month=start.slice(0,7);monthStarts679.set(month,(monthStarts679.get(month)||0)+1);
  }
  const dateLabel671=(start,end)=>{
   const valid=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x);
   if(!valid(start)||!valid(end))return '';
   const d=x=>x.slice(8,10),m=x=>x.slice(5,7),y=x=>x.slice(0,4),dm=x=>d(x)+'.'+m(x);
   if(span===1)return dm(start);
   if(span===7)return y(start)===y(end)&&m(start)===m(end)?d(start)+'–'+d(end):dm(start)+'–'+dm(end);
   const names=['январь','февраль','март','апрель','май','июнь','июль','август','сентябрь','октябрь','ноябрь','декабрь'];
   if((monthStarts679.get(start.slice(0,7))||0)>1){
    const short=['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'];
    return Number(d(start))+' '+(short[Number(m(start))-1]||m(start))+' '+y(start).slice(-2);
   }
   return (names[Number(m(start))-1]||m(start))+' '+y(start).slice(-2);
  };
  const grid671='<div class="analytics-chart-grid671" aria-hidden="true">'+[90,75,50,25,15].map(p=>'<div class="analytics-grid-line671" style="--analytics-grid-top671:'+(100-p)+'%"><span>'+p+'%</span><span>'+p+'%</span></div>').join('')+'</div>';
  const trend=function(scope,label){
 const choices=dynamicsOrderedChoices727(visible,scope),state=dynamics720?.[scope],selectedId=choices.some(x=>x.id===state?.id)?state.id:'all',series=dynamicsCachedSeries727(visible,scope,selectedId),raw=series.raw;
 const bars=visible.map(({start:date,end:last},i)=>{
  const progress=series.rows[i],p=progress.p,description=`${date} — ${last}: ${progress.text}`;
  return `<div class="trend-column analytics-week-point664" role="img" tabindex="0" data-trend-date="${esc(date)}" data-dynamics-open720="${esc(scope)}" data-trend-state="${p==null?'unknown':p===0?'zero':'rated'}" data-trend-color720="${progress.color}" aria-label="${esc(description)}" title="${esc(description)}"><span class="trend-track" aria-hidden="true"><i style="height:${p==null?0:Math.min(100,Math.max(0,p))}%"></i></span><span class="analytics-trend-date671" aria-hidden="true">${esc(dateLabel671(date,last))}</span></div>`;
 }).join('');
 const referenceTrend=scope==='micro'&&series.rows.some(x=>x.p!=null&&x.approx),panel='analytics-dynamics-options720-'+scope;
 const pageSize=scope==='micro'?12:choices.length,pageCount=Math.ceil(choices.length/pageSize),buttons=choices.map(({id,label,n})=>`<button type="button" class="analytics-dynamic-choice720" data-dynamics-filter720="${esc(scope+':'+id)}" data-nutrient-kind720="${esc(n?.group||scope)}" data-nutrient-id720="${esc(id)}" aria-pressed="${id===selectedId}">${n?componentArt(n,'analytics-choice-art720'):art(scope==='macro'?'macro':'vitamin','analytics-choice-art720')}<span class="analytics-choice-label720">${esc(label)}</span></button>`);
 const pages=Array.from({length:pageCount},(_,i)=>`<div class="analytics-choice-page722" data-dynamics-choice-page722="${i}">${buttons.slice(i*pageSize,(i+1)*pageSize).join('')}</div>`).join('');
 const dots=pageCount>1?`<div class="analytics-choice-dots722" aria-label="Страницы показателей">${Array.from({length:pageCount},(_,i)=>`<button type="button" class="analytics-choice-dot722" data-dynamics-page722="${i}" aria-label="Страница ${i+1} из ${pageCount}"${i===0?' aria-current="true"':''}></button>`).join('')}</div>`:'';
 return `<section class="insight-card analytics-dynamics664" data-dynamics-scope720="${esc(scope)}"><h3><span class="analytics-chart-title722">${label}${referenceTrend?' ≈':''}</span></h3><span class="analytics-no-norm720" title="${esc(series.normDescription)}" aria-label="${esc(series.normDescription)}"${raw&&visible.length?'':' hidden'}>${esc(series.normLabel)}</span><div class="analytics-chart-frame671" data-unit-days="${span}" data-chart-mode720="${series.mode}">${grid671}<div class="insight-trend" aria-label="${label}: ${raw?'значения состава меню':series.mode==='upper'?'доля верхней границы по составу меню':'доля нижних ориентиров по составу меню'} за ${span} дн.">${bars||'<p class="hint">Пока нет данных рациона.</p>'}</div></div><div class="analytics-dynamic-choices720" id="${panel}" data-expanded722="true"><div class="analytics-choice-inner722"><div class="analytics-choice-pages722" data-dynamics-pages722>${pages}</div>${dots}</div></div></section>`;
};
  return `<div class="analytics-overview664 analytics-rings664">${scopes.map(([s,l])=>ring(s,l)).join('')}</div>${scopes.map(([s,l])=>trend(s,l)).join('')}`;
 }
 function analyticsGroups664(a,dayReference=false){
  return `<div class="insight-groups">${categories.map(({id:group,label,groups})=>{
   const ns=RacionAnalytics.data.nutrients.filter(n=>groups.includes(n.group)),states=a.days?ns.map(n=>referenceRating689DisplayR1(a,n).state):[],available=states.filter(x=>['normal','low','high'].includes(x)),ok=available.filter(x=>x==='normal').length;
   return `<button class="insight-group" data-insight-group="${group}"${a.days?'':' disabled'}>${art(group)}<span>${label}<small>${dayReference?'Значения за день':available.length?ok+' из '+available.length+' в диапазоне':'Пока нет оценки'}</small></span>${art('chev')}</button>`;
  }).join('')}</div>`;
 }
 function reports(){return `<section class="reports-hero"><p class="eyebrow">Личное пространство</p><h2>Больше понимания.<br>Больше заботы.</h2><p>Разборы вашего рациона —<br>в одном спокойном месте.</p></section><section class="report-empty"><span class="report-emblem">${art('stream')}</span><p class="eyebrow">Ваши отчёты</p><h3>История начинается с вас</h3><p>Персональных разборов пока нет. Уже сейчас можно посмотреть состав собранного меню в аналитике.</p><button class="btn primary wide" id="reports-analytics">Открыть аналитику ${art('chev')}</button><details><summary>Как появятся персональные разборы</summary><p>Здесь планируется чат с отчётами по вашему запросу. Сервис разборов и лимиты обращений ещё не подключены.</p></details></section>`;}
 return {icons,art,artCatalog,componentArt,componentMark,sourceFoods,foodSources,stateFor,referenceRating689DisplayR1,ringRating717,referenceCounts689DisplayR1,inScope,cookingActions,cookingMatches,cookingIngredientMatches731,cookingGuide,cookingStep,categories,counts,overview,analyticsWeeks664,analyticsOverview664,analyticsGroups664,analyticsRingDetail665,visualProgress671,dynamicsOptions720,dynamicsSeries720:dynamicsCachedSeries727,analyticsRingSegments722,reports};
})();
