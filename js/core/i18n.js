// i18n runtime. Every player-facing text is looked up by key: T('key') or T('key',[arg0,arg1]) where {0},{1}... in the
// text are replaced by the arguments. Texts live in js/i18n/<lang>/*.js (I18N.dict.<lang> = {key: text}). English is the
// source language (the fallback); a key missing in the current language falls back to English, then to the key itself.
// The language comes from ?lang=xx, then localStorage('gcsLang'), then the browser language. Changing it reloads the page
// (texts are resolved when the scripts load), see setLang().
const I18N={langs:['en','es'],names:{en:'English',es:'Español'},dict:{en:{},es:{}},lang:'en',dec:'.'};
(()=>{let l=null;
 try{const q=new URLSearchParams(location.search).get('lang');if(q&&I18N.langs.includes(q))l=q}catch(_){}
 if(!l)try{const s=localStorage.getItem('gcsLang');if(s&&I18N.langs.includes(s))l=s}catch(_){}
 if(!l)try{l=String(navigator.language||'').toLowerCase().startsWith('es')?'es':'en'}catch(_){l='en'}
 I18N.lang=l;I18N.dec=l=='es'?',':'.';try{document.documentElement.lang=l}catch(_){}})();
const tl=(key,a)=>{const D=I18N.dict;let s=D[I18N.lang][key];if(s==null)s=D.en[key];if(s==null)return key;
 return a?s.replace(/\{(\d+)\}/g,(_,i)=>String(a[i])):s};
function setLang(l){if(!I18N.langs.includes(l)||l==I18N.lang)return;try{localStorage.setItem('gcsLang',l)}catch(_){}
 try{const u=new URL(location.href);u.searchParams.delete('lang');location.href=u.href}catch(_){location.reload()}}
// Static HTML text: data-t (text), data-t-ph (placeholder), data-t-al (aria-label), data-t-ti (title).
function applyStatic(){const q=(a,f)=>document.querySelectorAll('['+a+']').forEach(e=>f(e,tl(e.getAttribute(a))));
 q('data-t',(e,s)=>{e.textContent=s});q('data-t-ph',(e,s)=>e.setAttribute('placeholder',s));
 q('data-t-al',(e,s)=>e.setAttribute('aria-label',s));q('data-t-ti',(e,s)=>e.setAttribute('title',s));shareMeta()}
// Page title + Open Graph/Twitter tags. On a room link (?room=CODE&mode=coop|ffa|teams) they announce the room. Crawlers don't run JS,
// so the static tags in index.html are the fallback and this only keeps the live tab and in-browser share sheets in sync.
function shareMeta(){const u=new URLSearchParams(location.search),code=(u.get('room')||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,NET_CODE_LEN),mk=['coop','ffa','teams'].includes(u.get('mode'))?u.get('mode'):null;
 const room=code.length==NET_CODE_LEN&&mk,title=room?tl('ui.share_room_title',[code]):tl('ui.page_title'),desc=room?tl('ui.share_mode_'+mk):tl('ui.page_desc');
 const set=(sel,v)=>{const e=document.querySelector(sel);if(e)e.setAttribute('content',v)};
 document.title=title;set('meta[property="og:title"]',title);set('meta[name="twitter:title"]',title);set('meta[property="og:description"]',desc);set('meta[name="twitter:description"]',desc);set('meta[name="description"]',desc)}
document.addEventListener('DOMContentLoaded',applyStatic);
