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
 function componentMark(n,symbol){return svg(groups[n.group]||groups.other)+`<strong>${esc(symbol)}</strong>`;}
 function counts(a){const c={normal:0,low:0,high:0,unknown:0,unrated:0,dailyHigh:0};for(const n of RacionAnalytics.data.nutrients){let state=RacionAnalytics.assess(a.values[n.id]||0,a.ranges[n.id]||{},a.missing[n.id]).state;if(a.excursions[n.id]?.highDays>0){c.dailyHigh++;if(state!=='unknown'&&state!=='unrated')state='high';}c[state]++;}const rated=c.normal+c.low+c.high;return {...c,rated,percent:rated?Math.round(c.normal/rated*100):null};}
 function overview(a,{dates=[],menu={},selected='all',mode='overview'}={}){
  const c=a.days?counts(a):{normal:0,low:0,high:0,unknown:0,unrated:0,rated:0,percent:null};
  const total=c.rated||1,normal=c.normal/total*100,low=c.low/total*100;
  const cards=[['vitamin','Витамины'],['mineral','Минералы'],['amino','Аминокислоты'],['fat','Жирные кислоты']].map(([group,label])=>{
   const ns=RacionAnalytics.data.nutrients.filter(n=>n.group===group),states=a.days?ns.map(n=>{const state=RacionAnalytics.assess(a.values[n.id]||0,a.ranges[n.id]||{},a.missing[n.id]).state;return a.excursions[n.id]?.highDays>0&&state!=='unknown'&&state!=='unrated'?'high':state;}):[],available=states.filter(x=>['normal','low','high'].includes(x)),ok=available.filter(x=>x==='normal').length;
   return `<button class="insight-group" data-insight-group="${group}"${a.days?'':' disabled'}>${svg(groups[group])}<span>${label}<small>${available.length?`${ok} из ${available.length} в диапазоне`:'Пока нет оценки'}</small></span>${svg(icons.chev)}</button>`;
  }).join('');
  const bars=mode==='trend'?dates.slice(-14).map(date=>{const day=RacionAnalytics.aggregate({[date]:menu[date]},'0000-01-01','9999-12-31',selected),count=counts(day);return `<div class="trend-column"><span class="trend-track"><i style="height:${count.percent==null?0:Math.max(3,count.percent)}%"></i></span><b>${Number(date.slice(-2))}</b><span class="sr-only">${esc(date)}: ${count.percent==null?'нет оценки':count.percent+'% показателей в диапазоне'}</span></div>`;}).join(''):'';
  return `<section class="insight-card"><div class="insight-top"><p class="eyebrow">Состав вашего меню</p><div class="analytics-summary"><b>${a.days}</b><span>дн.</span></div></div><h2>Питание в равновесии</h2><div class="insight-tabs" role="group" aria-label="Вид сводки"><button data-insight-view="overview" aria-pressed="${mode!=='trend'}">Обзор</button><button data-insight-view="trend" aria-pressed="${mode==='trend'}">Динамика</button></div>
   ${mode==='trend'?`<div class="insight-trend" aria-label="Доля показателей в диапазоне по дням">${bars||'<p>Добавьте блюда в рацион — здесь появится динамика.</p>'}</div><p class="insight-caption">Показатели в диапазоне · до 14 последних дней меню</p>`:`<div class="insight-orbit"><div class="insight-ring" style="--normal:${normal}%;--low:${normal+low}%;--ring-fill:${c.rated?'1':'0'}"><div><b>${c.percent==null?'—':c.percent+'<small>%</small>'}</b><span>${c.rated?'в диапазоне':'Нет оценки'}</span></div></div><div class="insight-legend"><p><i class="dot normal"></i><span>В диапазоне</span><b>${c.normal}</b></p><p><i class="dot low"></i><span>Ниже ориентира</span><b>${c.low}</b></p><p><i class="dot high"></i><span>Выше границы</span><b>${c.high}</b></p></div></div>`}
   <p class="insight-caption">${c.rated?`Оценены ${c.rated} показателей с известными данными и границами.${c.unknown?' Неполные данные: '+c.unknown+'.':''}`:'Добавьте блюда, чтобы увидеть состав меню.'} ${c.dailyHigh?'Дневные превышения: '+c.dailyHigh+' показателей. ':''}Это сводка рациона, не оценка здоровья.</p></section><div class="insight-groups">${cards}</div>`;
 }
 function reports(){return `<section class="reports-hero"><p class="eyebrow">Личное пространство</p><h2>Больше понимания.<br>Больше заботы.</h2><p>Разборы вашего рациона —<br>в одном спокойном месте.</p></section><section class="report-empty"><span class="report-emblem">${svg(icons.stream)}</span><p class="eyebrow">Ваши отчёты</p><h3>История начинается с вас</h3><p>Персональных разборов пока нет. Уже сейчас можно посмотреть состав собранного меню в аналитике.</p><button class="btn primary wide" id="reports-analytics">Открыть аналитику ${svg(icons.chev)}</button><details><summary>Как появятся персональные разборы</summary><p>Здесь планируется чат с отчётами по вашему запросу. Сервис разборов и лимиты обращений ещё не подключены.</p></details></section>`;}
 return {icons,componentMark,counts,overview,reports};
})();
