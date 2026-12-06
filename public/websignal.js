const root=document.querySelector('#app');
const icons={
  activity:'<path d="M2 13h5l3-9 4 16 3-9h5"/>',dashboard:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>', mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',eyeoff:'<path d="m3 3 18 18M10 5c6-1 10 5 12 7l-4 5M6 7l-4 5s5 8 13 7"/>',
  user:'<circle cx="12" cy="8" r="3.5"/><path d="M5 21v-3a7 7 0 0 1 14 0v3"/>',users:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m2 3c3 0 4 2 4 5"/>',
  layers:'<path d="m3 8 9-5 9 5-9 5-9-5Zm0 5 9 5 9-5M3 17l9 5 9-5"/>',globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',code:'<path d="m7 7-5 5 5 5m10-10 5 5-5 5m-4-14-2 18"/>',copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3"/>',
  logout:'<path d="M10 4H4v16h6m4-13 5 5-5 5m-6-5h11"/>',trash:'<path d="M3 6h18M9 6V3h6v3M6 6l1 14h10l1-14M10 9v8m4-8v8"/>',check:'<path d="m4 12 5 5L20 6"/>',chevron:'<path d="m9 5 7 7-7 7"/>',chart:'<path d="M3 3v18h18M7 15l4-6 4 3 5-7"/>',login:'<path d="M11 3h8v18h-8M2 12h12m-5-5 5 5-5 5"/>',shield:'<path d="m12 3 8 3v6c0 5-5 8-8 10-3-2-8-5-8-10V6l8-3Z"/><path d="m8 12 3 3 5-6"/>',terminal:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m5 9 3 3-3 3m6 0h5"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',file:'<path d="M5 2h9l5 5v15H5zM14 2v6h5"/>',close:'<path d="m5 5 14 14m0-14L5 19"/>'
};
const ico=(k,n=18)=>'<svg width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[k]+'</svg>';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const brand='<img src="/favicon.svg" width="35" height="35" alt=""><b>WebSignal</b>';
let user=null,sites=[],generation=0,statsPage=1,period=7,range=null,lastSite=null,metric='visits';
const names={visits:'Визиты',visitors:'Посетители',views:'Просмотры'};
const day=86400000, iso=n=>new Date(n).toISOString().slice(0,10), fmt=n=>Number(n).toLocaleString('ru-RU');
const stamp=(n,short=false)=>new Intl.DateTimeFormat('ru-RU',{timeZone:'UTC',day:'2-digit',month:short?'2-digit':'short',...(short?{}:{hour:'2-digit',minute:'2-digit'})}).format(new Date(n));
async function api(path,method='GET',data){
  const res=await fetch('/api/'+path,{method,headers:method==='GET'?{}:{'Content-Type':'application/json'},body:method==='GET'?undefined:JSON.stringify(data||{}),cache:'no-store'});
  const b=await res.json().catch(()=>({error:'Сервис временно недоступен.'}));
  if(!res.ok){if(res.status===401 && user){user=null;location.hash='login';}throw new Error(b.error||'Не удалось выполнить запрос.');}
  return b;
}
const current=()=>location.hash.replace(/^#\/?/,'')||(user?'sites':'login');
const go=r=>{if(current()===r)render();else location.hash=r;};
function header(auth=false,reg=false){
 return '<header class="topbar"><div class="top-inner"><a class="brand" href="'+(auth?'#sites':'#login')+'">'+brand+'</a><span class="division"></span><span class="product">Веб-аналитика</span><div class="top-end">'+(auth?'<span class="account">'+ico('user')+esc(user.email)+'</span><button class="quiet" id="logout" title="Выйти">'+ico('logout')+'<span>Выйти</span></button>':'<span class="hint">'+(reg?'Уже есть аккаунт?':'Нет аккаунта?')+'</span><a class="quiet" href="#'+(reg?'login':'register')+'">'+(reg?'Войти':'Регистрация')+'</a>')+'</div></div></header>';
}
const footer='<footer><span><span class="footmark">▥</span> WebSignal</span><span>Сервис веб-аналитики</span></footer>';
function hero(){return '<section class="hero"><div class="hero-grid"></div><div class="hero-copy"><div class="hero-tag">'+ico('activity',15)+' Веб-аналитика</div><h1>Посещаемость<br><em>под контролем.</em></h1><p>Наблюдайте за трафиком ваших сайтов<br class="wide"> в одном личном кабинете.</p></div><div class="terrain"><img src="/terrain.svg" alt="" /><i class="cross c1"></i><i class="cross c2"></i></div><div class="hero-bottom"><span>'+ico('activity',16)+' Визиты</span><span>'+ico('users',16)+' Посетители</span><span>'+ico('layers',16)+' Просмотры</span></div></section>';}
function mount(html){root.innerHTML=html;root.setAttribute('aria-busy','false');const b=document.querySelector('#logout');if(b)b.onclick=async()=>{try{await api('logout','POST');user=null;sites=[];go('login');}catch(e){toast(e.message);}};}
const by=id=>document.getElementById(id);
function toast(msg){document.querySelector('.toast')?.remove();const el=document.createElement('div');el.className='toast';el.setAttribute('role','status');el.textContent=msg;document.body.append(el);setTimeout(()=>el.remove(),4000);}
function formError(f,text){const el=f.querySelector('.error');el.textContent=text;el.hidden=!text;}
function authPage(reg){
 document.title=(reg?'Регистрация':'Вход в кабинет')+' · WebSignal';
 mount(header(false,reg)+'<div class="auth-wrap"><div class="auth-grid">'+hero()+'<section class="auth-card"><div class="form-wrap"><div class="icon-tile">'+ico(reg?'user':'login',23)+'</div><h2>'+(reg?'Создать аккаунт':'Вход в кабинет')+'</h2><p class="muted">'+(reg?'Зарегистрируйтесь, чтобы подключить свой сайт.':'Войдите, чтобы посмотреть статистику сайтов.')+'</p><form id="auth"><label>Электронная почта<div class="field">'+ico('mail')+'<input type="email" name="email" autocomplete="email" required maxlength="254" placeholder="you@example.com"></div></label><label>Пароль<div class="field">'+ico('lock')+'<input name="password" id="pwd" type="password" autocomplete="'+(reg?'new-password':'current-password')+'" required maxlength="256" minlength="'+(reg?10:1)+'" placeholder="'+(reg?'Минимум 10 символов':'Введите пароль')+'"><button type="button" class="eye" aria-label="Показать пароль" id="eye">'+ico('eye')+'</button></div></label><p class="error" role="alert" hidden></p><button class="primary full">'+(reg?'Зарегистрироваться':'Войти в кабинет')+'</button></form><div class="switch">'+(reg?'Есть аккаунт? <a href="#login">Войти</a>':'Нет аккаунта? <a href="#register">Зарегистрироваться</a>')+'</div></div></section></div></div>'+footer);
 by('eye').onclick=()=>{const show=by('pwd').type==='password';by('pwd').type=show?'text':'password';by('eye').setAttribute('aria-label',show?'Скрыть пароль':'Показать пароль');by('eye').innerHTML=ico(show?'eyeoff':'eye');};
 by('auth').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,btn=f.querySelector('.primary');btn.disabled=true;formError(f,'');try{user=await api(reg?'register':'login','POST',Object.fromEntries(new FormData(f)));go('sites');}catch(x){formError(f,x.message);}finally{btn.disabled=false;}};
}
function workspace(html,crumb=''){mount(header(true)+'<div class="workspace">'+(crumb?'<nav class="crumb"><a href="#sites">Мои сайты</a>'+ico('chevron',13)+esc(crumb)+'</nav>':'')+html+'</div>'+footer);}
function sitesPage(){
 document.title='Мои сайты · WebSignal';
 workspace('<div class="pagehead"><div class="eyebrow">'+ico('dashboard',15)+' Рабочее пространство</div><div class="title-row"><h1>Мои сайты</h1><a class="primary" href="#add">'+ico('plus')+'Добавить сайт</a></div></div>'+(sites.length?'<div class="panel site-list"><h2>Подключённые сайты <small>'+sites.length+'</small></h2>'+sites.map(s=>'<a class="site-row" href="#stats/'+s.id+'"><div class="icon-tile">'+ico('globe',23)+'</div><div class="grow"><b>'+esc(s.name)+'</b><span>'+esc(s.origin)+'</span></div><div class="rowmeta"><b>'+fmt(s.views)+'</b><span>Просмотры</span></div>'+ico('chevron')+'</a>').join('')+'</div>':'<section class="welcome"><div><div class="hero-tag">'+ico('globe',15)+' Подключение сайта</div><h2>Добавьте свой<br><em>первый сайт.</em></h2><p>Укажите адрес и установите трекер, чтобы увидеть первые посещения.</p><a class="light-btn" href="#add">'+ico('plus')+'Подключить сайт</a></div><img src="/terrain.svg" alt=""></section>'));
}
function addPage(){
 document.title='Подключить сайт · WebSignal';
 workspace('<h1>Подключить сайт</h1><section class="panel narrow"><div class="icon-tile">'+ico('globe',24)+'</div><h2>Данные сайта</h2><p class="muted">Укажите домен, с которого будут поступать события.</p><form id="add"><label>Название<input name="name" required maxlength="80" placeholder="Мой сайт"></label><label>URL сайта<input name="url" type="url" required placeholder="https://example.ru"></label><p class="error" role="alert" hidden></p><div class="actions"><button class="primary">Получить код</button><a class="quiet" href="#sites">Отмена</a></div></form></section>','Подключение');
 by('add').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,btn=f.querySelector('button');btn.disabled=true;formError(f,'');try{const s=await api('sites','POST',Object.fromEntries(new FormData(f)));go('code/'+s.id);}catch(x){formError(f,x.message);}finally{btn.disabled=false;}};
}
function siteHeading(s,tab){
 return '<div class="eyebrow">'+ico('globe',15)+esc(s.origin)+'</div><div class="title-row"><h1>'+esc(s.name)+'</h1></div><nav class="tabs"><a class="'+(tab==='stats'?'selected':'')+'" href="#stats/'+s.id+'">'+ico('chart')+'Статистика</a><a class="'+(tab==='code'?'selected':'')+'" href="#code/'+s.id+'">'+ico('code')+'Код подключения</a></nav>';
}
function codePage(s){
 document.title='Код подключения · '+s.name;
 const snippet='<script defer referrerpolicy="no-referrer" src="'+location.origin+'/tracker.js"\n  data-site="'+s.id+'"><'+'/script>';
 workspace(siteHeading(s,'code')+'<section class="panel setup"><div class="title-row"><h2>Код подключения</h2><button class="quiet" id="copy">'+ico('copy')+'Копировать</button></div><pre><code>'+esc(snippet)+'</code></pre><h3>Как установить</h3><ol><li>Скопируйте код и вставьте перед закрывающим тегом <code>&lt;/head&gt;</code> на страницах сайта.</li><li>Откройте страницу и разрешите аналитику в запросе трекера. До согласия события не отправляются.</li><li>Откройте вкладку «Статистика», чтобы увидеть первый просмотр.</li></ol><details><summary>Управление согласием</summary><p>Для собственного баннера добавьте к скрипту <code>data-consent="manual"</code>. После загрузки скрипта используйте <code>window.WebSignal.setConsent(true)</code> для согласия и <code>window.WebSignal.setConsent(false)</code> для его отзыва. В строке адреса сохраняется только путь страницы.</p></details></section><section class="panel test-panel"><div><h2>Тестовая HTML-страница</h2><p class="muted">Скачайте файл, разместите на '+esc(s.origin)+' и откройте в браузере.</p></div><button class="quiet" id="download">'+ico('file')+'Скачать HTML</button></section><div class="danger-row"><button id="delete" class="danger">'+ico('trash',16)+'Удалить сайт</button></div>',s.name);
 by('copy').onclick=async()=>{try{await navigator.clipboard.writeText(snippet);toast('Код скопирован');}catch{const r=document.createRange();r.selectNodeContents(document.querySelector('pre code'));const sel=getSelection();sel.removeAllRanges();sel.addRange(r);toast('Код выделен. Скопируйте его с клавиатуры.');}};
 by('download').onclick=async()=>{try{const r=await fetch('/test.html');if(!r.ok)throw Error();const t=(await r.text()).replace("config.get('service')||location.origin",JSON.stringify(location.origin)).replace("config.get('site')||''",JSON.stringify(s.id));const u=URL.createObjectURL(new Blob([t],{type:'text/html'}));const a=document.createElement('a');a.href=u;a.download='websignal-test.html';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}catch{toast('Не удалось скачать страницу. Попробуйте ещё раз.');}};
 by('delete').onclick=()=>{const d=document.createElement('dialog');d.innerHTML='<h2>Удалить сайт?</h2><p>Сайт «'+esc(s.name)+'» и вся его статистика будут удалены без возможности восстановления.</p><form method="dialog" class="actions"><button class="quiet">Отмена</button><button type="button" class="danger solid">Удалить</button></form>';document.body.append(d);d.showModal();d.onclose=()=>d.remove();d.querySelector('.solid').onclick=async e=>{e.target.disabled=true;try{await api('sites/'+s.id,'DELETE');d.close();go('sites');}catch(x){e.target.disabled=false;toast(x.message);}};};
}
function dates(){if(period==='custom'&&range)return range;return {from:iso(Date.now()-(Number(period)-1)*day),to:iso(Date.now())};}
function graph(data){
 const bounds=dates(),start=Date.parse(bounds.from),count=1+(Date.parse(bounds.to)-start)/day;
 const mapping=new Map(data.daily.map(d=>[d.day,d[metric]]));
 const values=Array.from({length:count},(_,i)=>mapping.get(iso(start+i*day))||0);
 const max=Math.max(2,...values),top=Math.ceil(max/2)*2,left=45,w=920,h=150;
 const x=i=>left+(count===1?.5:i/(count-1))*w,y=n=>20+h*(1-n/top);
 const points=values.map((n,i)=>x(i).toFixed(2)+','+y(n).toFixed(2)).join(' ');
 const grid=[top,top/2,0].map(n=>'<line x1="'+left+'" x2="965" y1="'+y(n)+'" y2="'+y(n)+'" stroke="#dce4dc" stroke-dasharray="4 5"/><text x="32" y="'+(y(n)+4)+'" text-anchor="end">'+n+'</text>').join('');
 const ticks=[...new Set(Array.from({length:Math.min(count,6)},(_,i)=>Math.round(i*(count-1)/Math.max(1,Math.min(count,6)-1))))];
 const labels=ticks.map(i=>'<text x="'+x(i)+'" y="198" text-anchor="middle">'+stamp(start+i*day,true)+'</text>').join('');
 return '<svg class="plot" viewBox="0 0 1000 210" role="img" aria-label="'+names[metric]+' по дням, максимум '+Math.max(...values)+'"><defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#75bc6c" stop-opacity=".36"/><stop offset="1" stop-color="#75bc6c" stop-opacity=".02"/></linearGradient></defs>'+grid+'<polygon points="'+x(0)+',170 '+points+' '+x(count-1)+',170" fill="url(#area)"/><polyline points="'+points+'" fill="none" stroke="#427c48" stroke-width="3"/>'+values.map((v,i)=>'<circle cx="'+x(i)+'" cy="'+y(v)+'" r="'+(count<=31?3:1.5)+'" fill="#427c48"><title>'+iso(start+i*day)+' · '+v+'</title></circle>').join('')+labels+'</svg>';
}
function stats(data){
 const s=data.site,r=dates();document.title=s.name+' · Статистика';
 workspace(siteHeading(s,'stats')+'<div class="filter-row"><div class="period"><label for="period">'+ico('calendar',16)+' Период</label><select id="period">'+[[1,'Сегодня'],[7,'7 дней'],[30,'30 дней'],[90,'90 дней'],['custom','Свой период']].map(([v,n])=>'<option value="'+v+'" '+(String(period)===String(v)?'selected':'')+'>'+n+'</option>').join('')+'</select></div><span class="muted">Календарные дни по UTC</span></div><form id="range" class="range" '+(period==='custom'?'':'hidden')+'><label>С <input name="from" type="date" required value="'+r.from+'"></label><label>По <input name="to" type="date" required value="'+r.to+'"></label><button class="quiet">Применить</button></form><div class="metrics">'+Object.entries(names).map(([k,n])=>'<div class="panel metric"><span>'+ico({visits:'activity',visitors:'users',views:'layers'}[k])+' '+n+'</span><strong>'+fmt(data.total[k])+'</strong></div>').join('')+'</div><section class="panel graph"><div class="title-row"><h2>Динамика посещаемости</h2><select aria-label="Показатель графика" id="metric">'+Object.entries(names).map(([k,n])=>'<option value="'+k+'" '+(metric===k?'selected':'')+'>'+n+'</option>').join('')+'</select></div><div id="chart">'+graph(data)+'</div></section><section class="panel journal"><div class="title-row"><h2>Журнал посещений</h2><button id="refresh" class="quiet">Обновить</button></div><div class="table-wrap"><table><thead><tr><th>Дата и время (UTC)</th><th>Страница</th><th>Посетитель</th></tr></thead><tbody>'+data.events.map(v=>'<tr><td>'+stamp(v.time)+'</td><td class="urlcell" title="'+esc(s.origin+v.path)+'">'+esc(v.path)+'</td><td><code>'+esc(v.visitor.slice(0,8))+'</code></td></tr>').join('')+'</tbody></table></div>'+(data.total.views===0?'<div class="empty"><b>За этот период просмотров нет</b><p>Проверьте период или <a href="#code/'+s.id+'">подключение трекера</a>.</p></div>':'<div class="pagination"><span>Страница '+statsPage+' из '+Math.ceil(data.total.views/20)+'</span><button class="quiet" id="prev" '+(statsPage===1?'disabled':'')+'>Назад</button><button class="quiet" id="next" '+(statsPage*20>=data.total.views?'disabled':'')+'>Далее</button></div>')+'</section>',s.name);
 by('period').onchange=e=>{const val=e.target.value;if(val==='custom'){range=dates();period=val;by('range').hidden=false;}else{period=+val;statsPage=1;render();}};
 by('range').onsubmit=e=>{e.preventDefault();const b=Object.fromEntries(new FormData(e.target)),span=(Date.parse(b.to)-Date.parse(b.from))/day;if(span<0||span>=366){toast('Выберите период от 1 до 366 дней.');return;}range=b;statsPage=1;render();};
 by('metric').onchange=e=>{metric=e.target.value;by('chart').innerHTML=graph(data);};by('refresh').onclick=render;
 if(by('prev')){by('prev').onclick=()=>{statsPage--;render();};by('next').onclick=()=>{statsPage++;render();};}
}
async function render(){
 const id=++generation,[route,sid]=current().split('/');
 if(!user){authPage(route==='register');return;}
 try{
  if(route==='add'){addPage();return;}
  if(['stats','code'].includes(route)&&sid){
   if(lastSite!==sid){lastSite=sid;statsPage=1;}
   if(route==='stats'){
    const d=await api('sites/'+sid+'/stats?'+new URLSearchParams({...dates(),page:statsPage}));if(id===generation)stats(d);return;
   }
   sites=await api('sites');if(id!==generation)return;const s=sites.find(x=>x.id===sid);if(!s)throw Error('Сайт не найден.');codePage(s);return;
  }
  sites=await api('sites');if(id===generation)sitesPage();
 }catch(e){if(id!==generation)return;workspace('<section class="panel"><h2>'+esc(e.message)+'</h2><div class="actions"><button class="quiet" id="retry">Повторить</button><a href="#sites">Мои сайты</a></div></section>');by('retry').onclick=render;}
}
addEventListener('hashchange',()=>{scrollTo(0,0);render();});
try {user=(await api('me')).user;}catch(e){toast(e.message);}
render();
