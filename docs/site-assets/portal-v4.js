(async()=>{'use strict';
const BASE='https://jpk-hash.github.io/damiancraft-downloads/site-assets/';
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const asset=p=>new URL(p,BASE).href;
const safeURL=s=>{try{const u=new URL(s);return u.protocol==='https:'?u.href:null}catch{return null}};
if(document.body.dataset.portalVersion!=='4'){
 if(!/^(www\.)?damiancraft\.com$/.test(location.hostname)||!/^\/(index\.html)?$/.test(location.pathname))return;
 let portalStyle;
 try{
  const response=await fetch(BASE+'../setup/damiancraft-modern.html',{cache:'no-cache'});if(!response.ok)throw Error('Portal page unavailable');
  const page=new DOMParser().parseFromString(await response.text(),'text/html');if(page.body.dataset.portalVersion!=='4')throw Error('Invalid portal page');
  const css=portalStyle=document.createElement('link');css.rel='stylesheet';css.href=BASE+'portal-v4.css?v=toni3';
  await new Promise((resolve,reject)=>{css.onload=resolve;css.onerror=reject;document.head.append(css)});
  if(document.documentElement.dataset.portalFallback==='1'){css.remove();return}
  page.body.querySelectorAll('script:not([type="application/json"])').forEach(s=>s.remove());
  document.head.querySelectorAll('style,link[rel=stylesheet]').forEach(n=>{if(n!==css)n.remove()});
  document.body.className='portal';document.body.dataset.portal='1';document.body.dataset.portalVersion='4';
  document.body.replaceChildren(...Array.from(page.body.childNodes,n=>document.importNode(n,true)));
  document.title=page.title;
  for(const selector of ['meta[name=description]','meta[name=theme-color]','meta[name=application-name]','meta[property="og:title"]','meta[property="og:site_name"]','meta[property="og:description"]','script[type="application/ld+json"]','link[rel="icon"]']){document.head.querySelectorAll(selector).forEach(n=>n.remove());page.head.querySelectorAll(selector).forEach(n=>document.head.append(document.importNode(n,true)))}
  document.dispatchEvent(new Event('webgames:portal-mounted'));
 }catch{portalStyle?.remove();document.dispatchEvent(new Event('webgames:portal-failed'));return}
}
document.documentElement.classList.add('js');
if(document.body.dataset.portalReady==='4')return;document.body.dataset.portalReady='4';
const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s));
const grid=$('#game-grid'),search=$('#game-search'),dialog=$('#game-dialog'),content=$('#dialog-content');
const icons={heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',play:'<path d="m8 5 11 7-11 7Z"/>'};
const icon=n=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[n]}</svg>`;
const read=key=>{try{const v=JSON.parse(localStorage.getItem('dc-portal-'+key));return Array.isArray(v)?v.filter(x=>typeof x==='string').slice(0,100):[]}catch{return[]}};
const save=(key,value)=>{try{localStorage.setItem('dc-portal-'+key,JSON.stringify(value))}catch{}};
let favorites=new Set(read('favorites')),recent=read('recent'),games=[],filter='all',active=null,timer=0,toastTimer=0,catalogMediaVersion=0;
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),hover=matchMedia('(hover: hover) and (pointer: fine)');
function toast(message){const e=$('#toast');e.textContent=message;e.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.classList.remove('visible'),2500)}
const previewCache=[];
let previewGeneration=0,leaveTimer=0;
function stopPreview(){
 clearTimeout(timer);clearTimeout(leaveTimer);previewGeneration++;
 if(!active)return;
 const card=active;active=null;card.querySelector('video')?.pause();
 card.classList.remove('is-previewing','preview-loading');
 card.querySelector('[data-preview]')?.setAttribute('aria-pressed','false');
}
function releasePreviewCache(){for(const video of previewCache){video.pause();video.removeAttribute('src');video.load()}previewCache.length=0}
function cacheVideo(video){
 const index=previewCache.indexOf(video);if(index!==-1)previewCache.splice(index,1);previewCache.push(video);
 while(previewCache.length>3){const old=previewCache.shift();old.pause();old.removeAttribute('src');old.load()}
}
function firstVideoFrame(video){
 if(!video.requestVideoFrameCallback)return Promise.resolve();
 return new Promise(resolve=>{let frame;const timeout=setTimeout(()=>{if(video.cancelVideoFrameCallback)video.cancelVideoFrameCallback(frame);resolve()},350);frame=video.requestVideoFrameCallback(()=>{clearTimeout(timeout);resolve()})});
}
function preview(card,manual=false){
 clearTimeout(timer);clearTimeout(leaveTimer);
 if(active===card){if(manual)stopPreview();return}
 if(!manual&&(reduced.matches||navigator.connection?.saveData||!hover.matches))return;
 timer=setTimeout(async()=>{
  stopPreview();if(document.hidden||!card.isConnected)return;
  const game=games.find(g=>g.id===card.dataset.game);if(!game?.preview)return;
  active=card;const generation=previewGeneration;
  const video=card.querySelector('video');video.muted=true;video.preload='auto';
  const source=asset(card.clientWidth>420&&game.previewLarge&&!navigator.connection?.saveData?game.previewLarge:game.preview);
  card.classList.add('preview-loading');card.querySelector('.preview-state').textContent='Vorschau lädt …';
  if(video.getAttribute('src')!==source){video.src=source;video.load()}
  cacheVideo(video);
  try{
   await video.play();
   if(active!==card||generation!==previewGeneration){if(active!==card)video.pause();return}
   await firstVideoFrame(video);
   if(active!==card||generation!==previewGeneration)return;
   card.classList.remove('preview-loading');card.classList.add('is-previewing');
   card.querySelector('.preview-state').textContent='Gameplay · ohne Ton';
   card.querySelector('[data-preview]').setAttribute('aria-pressed','true');
  }catch{if(active===card&&generation===previewGeneration){stopPreview();if(manual)toast('Die Vorschau ist gerade nicht verfügbar. Du kannst direkt spielen.')}}
 },manual?0:180);
}
function leavePreview(card){clearTimeout(timer);if(active===card)leaveTimer=setTimeout(()=>{if(active===card)stopPreview()},110)}
const playLabel=g=>g.external?'Extern':g.online?`${g.online.min}–${g.online.max} Spieler`:g.partyUrl?'Daily & Party':'Solo';
const externalAttrs=g=>g.external?' target="_blank" rel="noopener noreferrer"':'';
function cardMarkup(g){const title=escape(g.title),o=g.online,isFavorite=favorites.has(g.id),hasPreview=!!g.preview;return `<article class="game-card" data-game="${escape(g.id)}" data-party="${!!o?.party||!!g.partyUrl}" data-external="${!!g.external}" style="--game-accent:${/^#[a-f\d]{6}$/i.test(g.accent)?g.accent:'#a58bff'}"><a class="game-link" href="${escape(g.url)}" data-play="${escape(g.id)}"${externalAttrs(g)}><div class="game-media"><img src="${escape(asset(g.image))}" alt="${title}" width="640" height="360" ${g.id==='sunset-district'?'fetchpriority="high"':'loading="lazy"'}>${hasPreview?'<video muted loop playsinline preload="none" aria-hidden="true" disablepictureinpicture></video><span class="preview-state" aria-hidden="true">Vorschau</span>':''}</div><div class="game-copy"><h3>${title}</h3><div class="game-facts"><span>${escape(playLabel(g))}</span></div></div></a><div class="card-tools"><span>${g.external?'Externes Spiel':o?.party?'Party':o?'Online':'Solo'}</span>${hasPreview?`<button data-preview="${escape(g.id)}" aria-label="Vorschau für ${title}" aria-pressed="false">${icon('play')}<span>Vorschau</span></button>`:''}<button data-info="${escape(g.id)}" aria-label="Infos zu ${title}">Info</button><button class="favorite" data-favorite="${escape(g.id)}" aria-label="${title} ${isFavorite?'aus der Merkliste entfernen':'merken'}" aria-pressed="${isFavorite}">${icon('heart')}</button></div></article>`}

const names={party:'Partyspiele',new:'Neue Spiele',rennen:'Rennen',fliegen:'Fliegen',all:'Alle Spiele',mehrspieler:'Multiplayer',worlds:'Erkunden',solo:'Alleine spielen',favorites:'Favoriten'};
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function matchesFilter(g,f){return f==='all'||(f==='new'?!!g.isNew:f==='party'?(!!g.online?.party||!!g.partyUrl):f==='mehrspieler'?(!!g.online||!!g.partyUrl):f==='worlds'?!!g.online&&!g.online.party:f==='solo'?g.solo!==false:f==='favorites'?favorites.has(g.id):g.categories.includes(f))}
function filtered(){const q=fold(search.value.trim()),n=Number($('#group-size').value);const list=games.filter(g=>matchesFilter(g,filter)&&(!n||g.online&&g.online.min<=n&&g.online.max>=n)&&(!q||fold([g.title,g.subtitle,g.description,...g.categories].join(' ')).includes(q)));const sort=$('#game-sort')?.value;if(sort==='az')list.sort((a,b)=>a.title.localeCompare(b.title,'de'));if(sort==='recent')list.sort((a,b)=>(recent.includes(a.id)?recent.indexOf(a.id):999)-(recent.includes(b.id)?recent.indexOf(b.id):999));return list}
function updateCounts(){for(const b of $$('[data-filter]'))b.setAttribute('aria-pressed',String(b.dataset.filter===filter));for(const c of $$('[data-count]'))c.textContent=games.filter(g=>matchesFilter(g,c.dataset.count)).length}
const observer='IntersectionObserver' in window?new IntersectionObserver(entries=>{for(const e of entries)if(!e.isIntersecting&&active===e.target)stopPreview()},{threshold:.1}):null;
function render(){
 stopPreview();releasePreviewCache();observer?.disconnect();const list=filtered();grid.dataset.view=filter;grid.innerHTML=list.map(cardMarkup).join('');
 $('#collection-title').textContent=search.value.trim()?`Suche: „${search.value.trim()}“`:names[filter]||names.all;
 const n=Number($('#group-size').value);$('#collection-description').textContent=n?`${list.length} ${list.length===1?'Spiel für':'Spiele für'} ${n} Spieler.`:filter==='party'&&!search.value.trim()?`${list.length} Spiele für gemeinsame Runden.`:`${list.length} ${list.length===1?'Spiel passt':'Spiele passen'} zu deiner Auswahl.`;
 $('#result-status').textContent=`${list.length} Spiele angezeigt`;
 $('#empty-state').hidden=list.length>0;$('#empty-title').textContent=filter==='favorites'&&!favorites.size?'Keine Favoriten':n?'Für diese Auswahl ist gerade kein Spiel dabei':'Kein Spiel gefunden';$('#empty-description').textContent=filter==='favorites'&&!favorites.size?'Tippe auf ein Herz, um ein Spiel für später zu merken.':n?'Wähle eine andere Gruppengröße oder schau bei den Onlinewelten vorbei.':'Versuch einen anderen Namen oder eine andere Kategorie.';
 $('#surprise').disabled=!list.length;updateCounts();
 for(const card of $$('.game-card')){observer?.observe(card);card.addEventListener('pointerenter',()=>preview(card));card.addEventListener('pointerleave',()=>leavePreview(card));card.addEventListener('focusin',e=>{if(e.target.matches('.game-link'))preview(card)});card.addEventListener('focusout',e=>{if(!card.contains(e.relatedTarget)){clearTimeout(timer);if(active===card)stopPreview()}})}
 if(!document.body.dataset.catalogReady){grid.classList.add('toni-grid-enter');[...grid.children].forEach((e,i)=>e.style.setProperty('--i',Math.min(i,12)));setTimeout(()=>grid.classList.remove('toni-grid-enter'),600);}renderRecent();document.body.dataset.catalogReady='1';
}
function renderRecent(){const list=recent.map(id=>games.find(g=>g.id===id)).filter(Boolean).slice(0,4);$('#recent-section').hidden=!list.length;$('#recent-grid').innerHTML=list.map(g=>`<a class="recent-link" href="${escape(g.url)}" data-play="${escape(g.id)}"${externalAttrs(g)}><img src="${escape(asset(g.image))}" alt="" loading="lazy" width="60" height="45"><span>${escape(g.title)}</span></a>`).join('')}
function remember(g){recent=[g.id,...recent.filter(id=>id!==g.id)].slice(0,4);save('recent',recent);renderRecent()}
function open(markup){stopPreview();content.innerHTML=markup;if(!dialog.open)dialog.showModal();document.body.style.overflow='hidden'}
function showGame(g){const o=g.online;open(`<img class="dialog-hero" src="${escape(asset(g.image))}" alt="${escape(g.title)}"><div class="dialog-body"><div class="dialog-tags"><span>${escape(playLabel(g))}</span><span>${g.external?'Externes Spiel · '+escape(g.provider||new URL(g.url).hostname):'Im Browser'}</span></div><h2 id="dialog-title">${escape(g.title)}</h2><p>${escape(g.description)}</p>${o?`<section class="join-guide"><h3>So kommt ihr zusammen</h3><p>${escape(o.guide)}</p><small>Der Gastgeber bleibt im Spiel. Der erste Serverstart kann etwa eine Minute dauern.</small></section>`:''}<p class="dialog-controls">${escape(g.controls)}</p><div class="dialog-actions"><a class="primary-button" href="${escape(g.url)}" data-play="${escape(g.id)}"${externalAttrs(g)}>${g.external?'Auf '+escape(g.provider||new URL(g.url).hostname)+' spielen':'Spiel öffnen'}</a>${g.partyUrl?`<a class="secondary-button" href="${escape(g.partyUrl)}" target="_blank" rel="noopener noreferrer">Puffer Party spielen</a>`:''}<button class="secondary-button" data-share="${escape(g.id)}">Spiel-Link kopieren</button></div><label class="share-fallback" hidden>Link markieren und kopieren<input id="share-url" readonly aria-label="Spiel-Link"></label><div class="dialog-gallery">${(g.gallery||[]).map((p,i)=>`<img src="${escape(asset(p))}" alt="Spielbild ${i+1} aus ${escape(g.title)}" loading="lazy" width="640" height="400">`).join('')}</div>${g.id==='sus-station'?'<p><small>SUS STATION ist ein eigener 3D-Nachbau und kein offizielles Among-Us-Spiel.</small></p>':''}</div>`)}
function selectFilter(value){filter=value;if(value==='solo')$('#group-size').value='0';render();$('#sidebar').classList.remove('is-open');$('#mobile-menu').setAttribute('aria-expanded','false')}
$('#close-dialog').addEventListener('click',()=>dialog.close());dialog.addEventListener('click',e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()}});dialog.addEventListener('close',()=>{document.body.style.overflow=''});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPreview()});reduced.addEventListener('change',stopPreview);window.addEventListener('pagehide',stopPreview);window.addEventListener('blur',stopPreview);
function normalizeCatalog(data){if(data?.catalogVersion!==4)return [];const ids=new Set();return (Array.isArray(data?.games)?data.games:[]).filter(g=>{if(!g||['damiancraft','gta7-dog','gta7-human','tokyo-drift','crystal-rush','sky-dash','bomb-bump','aftershift','worldglitch'].includes(g.id)||typeof g.id!=='string'||!/^[-a-z0-9]{1,64}$/.test(g.id)||ids.has(g.id)||typeof g.title!=='string'||!safeURL(g.url)||typeof g.image!=='string'||!Array.isArray(g.categories))return false;ids.add(g.id);if(g.partyUrl&&!safeURL(g.partyUrl))delete g.partyUrl;if(g.online&&(!Number.isInteger(g.online.min)||!Number.isInteger(g.online.max)||g.online.min<2||g.online.max>16||g.online.min>g.online.max))delete g.online;return true})}
try{const embedded=JSON.parse($('#portal-catalog').textContent);games=normalizeCatalog(embedded);catalogMediaVersion=Number(embedded.mediaVersion)||0}catch{}
if(!games.length){document.documentElement.classList.remove('js');$('#result-status').textContent='Die Spieleliste konnte nicht geladen werden. Die direkten Spielelinks funktionieren weiterhin.';document.dispatchEvent(new Event('webgames:portal-failed'));return}
favorites=new Set([...favorites].filter(id=>games.some(g=>g.id===id)));recent=recent.filter(id=>games.some(g=>g.id===id));save('favorites',[...favorites]);save('recent',recent);
for(const button of $$('[data-filter]'))button.addEventListener('click',()=>selectFilter(button.dataset.filter));
$('#group-size').addEventListener('change',render);$('#game-sort')?.addEventListener('change',render);
search.addEventListener('input',()=>{if(search.value.trim())filter='all';render()});search.addEventListener('keydown',e=>{if(e.key==='Escape'&&search.value){e.preventDefault();search.value='';render()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#sidebar').classList.contains('is-open')){$('#sidebar').classList.remove('is-open');$('#mobile-menu').setAttribute('aria-expanded','false');$('#mobile-menu').focus()}if(e.key==='/'&&!dialog.open&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)&&!document.activeElement.isContentEditable){e.preventDefault();search.focus()}});
for(const brand of $$('.brand,.footer-brand'))brand.addEventListener('click',()=>{search.value='';$('#group-size').value='0';selectFilter('all')});
$('#reset-filters').addEventListener('click',()=>{search.value='';$('#group-size').value='0';selectFilter('all')});
$('#mobile-menu').addEventListener('click',()=>{const on=$('#sidebar').classList.toggle('is-open');$('#mobile-menu').setAttribute('aria-expanded',String(on))});
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-favorite],[data-preview],[data-info],[data-play],[data-share]');if(!b)return;
 const id=b.dataset.favorite||b.dataset.preview||b.dataset.info||b.dataset.play||b.dataset.share,g=games.find(g=>g.id===id);if(!g)return;
 if(b.dataset.favorite){e.preventDefault();if(favorites.has(id))favorites.delete(id);else favorites.add(id);save('favorites',[...favorites]);const on=favorites.has(id);b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',`${g.title} ${on?'aus der Merkliste entfernen':'merken'}`);updateCounts();if(filter==='favorites')render();toast(on?'Zu Favoriten hinzugefügt':'Aus der Merkliste entfernt')}
 else if(b.dataset.preview){e.preventDefault();preview(b.closest('.game-card'),true)}
 else if(b.dataset.info){e.preventDefault();showGame(g)}
 else if(b.dataset.share){e.preventDefault();try{await navigator.clipboard.writeText(g.url);toast('Spiel-Link kopiert. ')}catch{const field=$('#share-url');field.value=g.url;field.parentElement.hidden=false;field.focus();field.select()}}
 else if(b.dataset.play)remember(g);
});
$('#surprise').addEventListener('click',()=>{const choices=filtered();if(!choices.length)return;const g=choices[Math.floor(Math.random()*choices.length)];remember(g);if(g.external)window.open(g.url,'_blank','noopener,noreferrer');else location.assign(g.url)});
$('#clear-recent').addEventListener('click',()=>{recent=[];save('recent',[]);renderRecent();toast('Verlauf auf diesem Gerät gelöscht')});
$('#privacy-button').addEventListener('click',()=>open('<div class="dialog-body"><h2 id="dialog-title">Lokale Daten</h2><p>Merkliste und Spielverlauf bleiben im lokalen Speicher dieses Browsers. Toni Coins und kosmetische Gegenstände werden ebenfalls auf diesem Gerät gespeichert. Es gibt keine geräteübergreifende Geldbörse.</p><p>Spielstände gehören zum jeweiligen Spiel. Vorschauen laden erst auf Wunsch und spielen ohne Ton. Online-Spiele und Revolut verwenden ihre jeweiligen Dienste.</p><button class="primary-button" id="clear-local">Merkliste & Verlauf löschen</button></div>'));
content.addEventListener('click',e=>{if(e.target.closest('#clear-local')){favorites.clear();recent=[];save('favorites',[]);save('recent',[]);render();dialog.close();toast('Merkliste und Verlauf gelöscht. Spielstände bleiben erhalten.')}});
function hashRoute(){const map={'#amongus':'sus-station','#bankingcity':'gta7-dog','#subcraftica-details':'subcraftica','#worldglitch':'worldglitch','#aftershift':'aftershift'};const id=location.hash.startsWith('#game=')?decodeURIComponent(location.hash.slice(6)):map[location.hash];if(id){const g=games.find(g=>g.id===id);if(g)showGame(g)}}
window.addEventListener('hashchange',hashRoute);render();hashRoute();
import(BASE+'toni.js?v=3').then(m=>m.initToni({getGames:()=>games,stopPreviews:stopPreview,showCatalog:()=>{search.value='';$('#group-size').value='0';selectFilter('all')}})).catch(()=>document.body.dataset.toniView='solo');
try{const response=await fetch(BASE+'games.json',{cache:'no-cache'});if(response.ok){const data=await response.json(),fresh=normalizeCatalog(data),mediaVersion=Number(data.mediaVersion)||0;if(mediaVersion>=catalogMediaVersion&&fresh.length&&JSON.stringify(fresh)!==JSON.stringify(games)){games=fresh;catalogMediaVersion=mediaVersion;render()}}}catch{}
try{const response=await fetch(BASE+'support-config.json',{cache:'no-store'});if(response.ok){const config=await response.json(),url=safeURL(config.url);if(url){$('#support-button').href=url;$('#header-donate').href=url;if(typeof config.label==='string'&&config.label.length<=60)$('#support-button').textContent=config.label;$('#support').hidden=false}}}catch{}
})().catch(()=>{document.documentElement.classList.remove('js');document.dispatchEvent(new Event('webgames:portal-failed'))});
