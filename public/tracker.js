(function () {
  'use strict';
  const script = document.currentScript;
  const site = script && script.dataset.site;
  if (!site || !/^[a-f0-9-]{36}$/i.test(site) || window.WebSignal || window.Kontur) return;
  const endpoint = new URL('/api/collect/' + site, script.src).href;
  const key = 'kontur:' + site + ':';
  let active = false, visitor, previous, banner, memoryConsent;
  function read(k) { try { return localStorage.getItem(key+k); } catch { return null; } }
  function save(k,v) { try { v===null ? localStorage.removeItem(key+k) : localStorage.setItem(key+k,v); } catch {} }
  function uuid() {
    const bytes = crypto.getRandomValues(new Uint8Array(16)); bytes[6]=bytes[6]&15|64; bytes[8]=bytes[8]&63|128;
    const h=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
    return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join('-');
  }
  async function track(force) {
    if (!active || navigator.globalPrivacyControl === true || (read('consent') || memoryConsent) !== 'yes') return;
    if (!force && previous === location.pathname) return;
    previous=location.pathname;
    const event={event:uuid(), visitor, path:location.pathname, consent:true};
    try {
      const result=await fetch(endpoint,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify(event)});
      window.dispatchEvent(new CustomEvent('kontur:result',{detail:{ok:result.ok}}));
    } catch { window.dispatchEvent(new CustomEvent('kontur:result',{detail:{ok:false}})); }
  }
  function setConsent(allowed) {
    if(allowed !== true || navigator.globalPrivacyControl === true) {
      memoryConsent='no';active=false;visitor=null;previous=null;save('consent','no');save('visitor',null);
    } else {
      memoryConsent='yes';save('consent','yes');
      if(!active){visitor=read('visitor')||uuid();save('visitor',visitor);active=true;track(true);}
    }
    banner?.remove();
  }
  window.WebSignal={setConsent, getConsent:()=>active};
  window.Kontur=window.WebSignal; // Compatibility with consent buttons on existing sites.
  function prompt() {
    if(navigator.globalPrivacyControl===true){setConsent(false);return;}
    const choice=read('consent');
    if(choice==='yes'){setConsent(true);return;}
    if(choice==='no'||script.dataset.consent==='manual')return;
    banner=document.createElement('div');const shadow=banner.attachShadow({mode:'closed'});
    const box=document.createElement('section');box.setAttribute('aria-label','Согласие на аналитику');
    box.innerHTML='<style>section{position:fixed;bottom:16px;left:16px;max-width:min(360px,calc(100vw - 64px));z-index:2147483647;padding:18px;border:1px solid #cdd7cb;border-radius:12px;background:white;color:#1c3023;font:15px/1.45 system-ui;box-shadow:0 6px 25px #0002}p{margin:0 0 12px}button{padding:9px 14px;border:1px solid #b8c5b7;border-radius:6px;color:#183522;background:#fff;cursor:pointer;margin-right:8px;font:inherit}button:first-of-type{background:#193e28;color:white}</style><p>Разрешить анонимную статистику посещений? Сайт сохранит случайный идентификатор в этом браузере.</p><button>Разрешить</button><button>Отказаться</button>';
    const buttons=box.querySelectorAll('button');buttons[0].onclick=()=>setConsent(true);buttons[1].onclick=()=>setConsent(false);
    shadow.append(box);document.body.append(banner);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',prompt,{once:true});else prompt();
  for(const name of ['pushState','replaceState']){
    const original=history[name];
    history[name]=function(){const result=original.apply(this,arguments);track(false);return result;};
  }
  addEventListener('popstate',()=>track(false));
  addEventListener('pageshow',e=>{if(e.persisted)track(true);});
  addEventListener('storage',e=>{if(e.key===key+'consent'){if(e.newValue==='yes')setConsent(true);else{active=false;previous=null;visitor=null;banner?.remove();}}});
})();
