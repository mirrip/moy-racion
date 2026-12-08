(()=>{
 if(new URLSearchParams(location.search).get('install')!=='ios'||navigator.standalone||matchMedia('(display-mode: standalone)').matches)return;
 const hint=document.createElement('aside');hint.setAttribute('role','region');hint.setAttribute('aria-label','Установка на iPhone');
 hint.style.cssText='position:fixed;z-index:9999;inset:auto 10px max(10px,env(safe-area-inset-bottom));max-width:460px;margin:auto;padding:22px;border:1px solid #ddc17e;border-radius:22px;background:#10382a;color:#f4eee0;box-shadow:0 12px 64px #0009;font:16px/1.5 system-ui';
 hint.innerHTML='<strong style="font-size:21px">Установить на iPhone</strong><p style="margin:12px 0">В Safari нажмите <b>«Поделиться» → «На экран “Домой”» → «Добавить»</b>. Если есть пункт «Открывать как веб-приложение», включите его.</p><p style="margin:0 0 16px;color:#c1d5bc">Если сайт открыт внутри Telegram, сначала откройте его в Safari через меню браузера.</p><button type="button" style="font:inherit;width:100%;min-height:48px;border:0;border-radius:14px;background:#ddc17e;color:#163729;font-weight:650">Понятно</button>';
 hint.querySelector('button').addEventListener('click',()=>hint.remove());document.body.append(hint);
})();
