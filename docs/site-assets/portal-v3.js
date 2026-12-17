(async()=>{'use strict';
const BASE='https://jpk-hash.github.io/damiancraft-downloads/site-assets/';
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const asset=p=>new URL(p,BASE).href;
const safeURL=s=>{try{const u=new URL(s);return u.protocol==='https:'?u.href:null}catch{return null}};
if(!document.querySelector('[data-portal]')){
 if(!/^(www\.)?damiancraft\.com$/.test(location.hostname)||!/^\/(index\.html)?$/.test(location.pathname))return;
 let portalStyle;
 try{
  const response=await fetch('https://jpk-hash.github.io/damiancraft-downloads/setup/damiancraft-modern.html',{cache:'no-cache'});if(!response.ok)throw Error('Portal page unavailable');
  const page=new DOMParser().parseFromString(await response.text(),'text/html');if(!page.body.matches('[data-portal]'))throw Error('Invalid portal page');
  const css=portalStyle=document.createElement('link');css.rel='stylesheet';css.href=BASE+'portal-v3.css?v=11';
  await new Promise((resolve,reject)=>{css.onload=resolve;css.onerror=reject;document.head.append(css)});
  if(document.documentElement.dataset.portalFallback==='1'){css.remove();return}
  page.body.querySelectorAll('script').forEach(s=>s.remove());
  document.head.querySelectorAll('style,link[rel=stylesheet]').forEach(n=>{if(n!==css)n.remove()});
  document.body.className='portal';document.body.dataset.portal='1';
  document.body.replaceChildren(...Array.from(page.body.childNodes,n=>document.importNode(n,true)));
  document.title=page.title;const desc=document.querySelector('meta[name=description]');if(desc)desc.content=page.querySelector('meta[name=description]').content;
  for(const selector of ['link[rel=icon]','link[rel=apple-touch-icon]','meta[name=theme-color]','meta[property="og:title"]','meta[property="og:site_name"]']){document.head.querySelectorAll(selector).forEach(n=>n.remove());page.head.querySelectorAll(selector).forEach(n=>document.head.append(document.importNode(n,true)))}
  document.dispatchEvent(new Event('webgames:portal-mounted'));
 }catch{portalStyle?.remove();document.dispatchEvent(new Event('webgames:portal-failed'));return}
}
if(document.body.dataset.portalReady)return;document.body.dataset.portalReady='1';
const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s));
const grid=$('#game-grid'),search=$('#game-search'),dialog=$('#game-dialog'),content=$('#dialog-content');

// Accounts load independently so a provider outage never blocks the game portal.
if(!document.querySelector('link[href*="account-v1.css"]')){const accountStyle=document.createElement('link');accountStyle.rel='stylesheet';accountStyle.href=BASE+'account-v1.css?v=1';document.head.append(accountStyle)}
const accountButton=$('#account-button');let accountLoading=false;
async function loadAccount(openAfter=false){
 if(!accountButton||accountLoading||accountButton.dataset.accountMounted)return;
 accountLoading=true;accountButton.disabled=true;
 try{const module=await import(BASE+'account-v1.js?v=1');await module.mountAccount();if(openAfter)accountButton.click()}
 catch{toast('Die Anmeldung ist gerade nicht erreichbar. Du kannst weiter ohne Konto spielen.');accountButton.addEventListener('click',loadAccountClick,{once:true})}
 finally{accountLoading=false;accountButton.disabled=false}
}
function loadAccountClick(){loadAccount(true)}
accountButton?.addEventListener('click',loadAccountClick,{once:true});
try{if(localStorage.getItem('webgames-account-v1')||new URLSearchParams(location.search).has('code')||/^#access_token=/.test(location.hash))loadAccount()}catch{}
const icons={heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',play:'<path d="m8 5 11 7-11 7Z"/>',arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>'};
const icon=n=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[n]}</svg>`;
const read=(key)=>{try{const v=JSON.parse(localStorage.getItem('dc-portal-'+key));return Array.isArray(v)?v.filter(x=>typeof x==='string').slice(0,100):[]}catch{return[]}};
const save=(key,value)=>{try{localStorage.setItem('dc-portal-'+key,JSON.stringify(value))}catch{}};
let favorites=new Set(read('favorites')),recent=read('recent'),games=[],filter='all',active=null,timer=0,toastTimer=0;
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),hover=matchMedia('(hover: hover) and (pointer: fine)');
function toast(message){const e=$('#toast');e.textContent=message;e.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.classList.remove('visible'),2500)}
const previewCache=[];
let previewGeneration=0,leaveTimer=0;
function stopPreview(){
 clearTimeout(timer);clearTimeout(leaveTimer);previewGeneration++;
 if(!active)return;
 const card=active;active=null;card.querySelector('video').pause();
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
function cardMarkup(g){const title=escape(g.title),isFavorite=favorites.has(g.id);return `<article class="game-card ${g.id===(games.find(x=>x.featured)?.id||'subcraftica')?'featured':''}" data-game="${escape(g.id)}" style="--game-accent:${/^#[a-f\d]{6}$/i.test(g.accent)?g.accent:'#8c72c7'}"><a class="game-link" href="${escape(g.url)}" data-play="${escape(g.id)}"><div class="game-media"><img src="${escape(asset(g.image))}" alt="${title}" width="640" height="360" ${g.id==='subcraftica'?'fetchpriority="high"':'loading="lazy"'}><video muted loop playsinline preload="none" aria-hidden="true" disablepictureinpicture></video><span class="game-badge">${escape(g.badge)}</span><span class="preview-state" aria-hidden="true">Vorschau</span></div><div class="game-copy"><div><h2>${title}</h2><p>${escape(g.subtitle)}</p></div><span class="play-dot">${icon('arrow')}</span></div></a><button class="favorite" data-favorite="${escape(g.id)}" aria-label="${title} ${isFavorite?'aus der Merkliste entfernen':'merken'}" aria-pressed="${isFavorite}">${icon('heart')}</button><div class="card-tools"><span>${g.platform==='download'?'Download':'● Im Browser'}</span><button data-preview="${escape(g.id)}" aria-label="Vorschau für ${title}" aria-pressed="false">${icon('play')}<span>Vorschau</span></button><button data-info="${escape(g.id)}" aria-label="Infos zu ${title}">Info ${icon('arrow')}</button></div></article>`}
const names={all:'Entdecke dein nächstes Spiel',browser:'Direkt im Browser',favorites:'Deine gemerkten Spiele',mehrspieler:'Zusammen macht’s mehr Spaß',abenteuer:'Auf ins nächste Abenteuer',bauen:'Platz für deine Ideen',action:'Bereit für etwas Action?',download:'Spiele zum Herunterladen'};
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function matchesFilter(g,f){return f==='all'||(f==='favorites'?favorites.has(g.id):f==='browser'||f==='download'?g.platform===f:g.categories.includes(f))}
function filtered(){const q=fold(search.value.trim());return games.filter(g=>matchesFilter(g,filter)&&(!q||fold([g.title,g.subtitle,g.description,...g.categories].join(' ')).includes(q)))}
function updateCounts(){for(const b of $$('[data-filter]'))b.setAttribute('aria-pressed',String(b.dataset.filter===filter));for(const c of $$('[data-count]'))c.textContent=games.filter(g=>matchesFilter(g,c.dataset.count)).length}
const observer='IntersectionObserver' in window?new IntersectionObserver(entries=>{for(const e of entries)if(!e.isIntersecting&&active===e.target)stopPreview()},{threshold:.1}):null;
function render(){
 stopPreview();releasePreviewCache();observer?.disconnect();const list=filtered();grid.innerHTML=list.map(cardMarkup).join('');grid.classList.toggle('filtered',filter!=='all'||!!search.value.trim());
 $('#collection-title').textContent=search.value.trim()?`Suche: „${search.value.trim()}“`:names[filter]||names.all;
 $('#collection-description').textContent=filter==='all'&&!search.value.trim()?`${games.length} Spiele. Jede Menge zu entdecken.`:`${list.length} ${list.length===1?'Spiel passt':'Spiele passen'} zu deiner Auswahl.`;
 $('#result-status').textContent=`${list.length} Spiele angezeigt`;
 $('#empty-state').hidden=list.length>0;$('#empty-title').textContent=filter==='favorites'&&!favorites.size?'Deine Merkliste wartet auf dich':'Kein Spiel gefunden';$('#empty-description').textContent=filter==='favorites'&&!favorites.size?'Tippe auf das Herz bei einem Spiel, das du dir merken möchtest.':'Versuch einen anderen Namen oder eine andere Kategorie.';
 $('#surprise').disabled=!list.some(g=>g.platform==='browser');updateCounts();
 for(const card of $$('.game-card')){
  observer?.observe(card);
  card.addEventListener('pointerenter',()=>preview(card));
  card.addEventListener('pointerleave',()=>leavePreview(card));
  card.addEventListener('focusin',e=>{if(e.target.matches('.game-link'))preview(card)});
  card.addEventListener('focusout',e=>{if(!card.contains(e.relatedTarget)){clearTimeout(timer);if(active===card)stopPreview()}});
 }
 renderRecent();
}
function renderRecent(){const list=recent.map(id=>games.find(g=>g.id===id)).filter(Boolean).slice(0,4);$('#recent-section').hidden=!list.length;$('#recent-grid').innerHTML=list.map(g=>`<a class="recent-link" href="${escape(g.url)}" data-play="${escape(g.id)}"><img src="${escape(asset(g.image))}" alt="" loading="lazy" width="60" height="45"><span>${escape(g.title)}</span></a>`).join('')}
function remember(g){recent=[g.id,...recent.filter(id=>id!==g.id)].slice(0,4);save('recent',recent);renderRecent()}
function open(markup){stopPreview();content.innerHTML=markup;if(!dialog.open)dialog.showModal();document.body.style.overflow='hidden'}
function showGame(g){open(`<img class="dialog-hero" src="${escape(asset(g.image))}" alt="${escape(g.title)}"><div class="dialog-body"><div class="dialog-tags"><span>${g.platform==='download'?'Windows & Mac · Download':'Im Browser · Tastatur & Maus'}</span>${g.categories.map(c=>`<span>${escape({mehrspieler:'Mit Freunden',bauen:'Bauen',abenteuer:'Abenteuer',action:'Action'}[c]||c)}</span>`).join('')}</div><h2 id="dialog-title">${escape(g.title)}</h2><p>${escape(g.description)}</p><p class="dialog-controls">${escape(g.controls)}</p><a class="primary-button" href="${escape(g.url)}" data-play="${escape(g.id)}">${g.platform==='download'?'Zu den Downloads':'Jetzt spielen'} →</a><div class="dialog-gallery">${(g.gallery||[]).map((p,i)=>`<img src="${escape(asset(p))}" alt="Spielbild ${i+1} aus ${escape(g.title)}" loading="lazy" width="640" height="400">`).join('')}</div>${g.id==='sus-station'?'<p><small>SUS STATION ist ein eigener 3D-Nachbau und kein offizielles Among-Us-Spiel.</small></p>':''}</div>`)}
function downloads(){open(`<div class="dialog-body" style="padding-top:38px"><span class="eyebrow">DAMIANCRAFT · 0.1 BETA</span><h2 id="dialog-title">Deine Welt zum Mitnehmen.</h2><p>Für Windows und Mac. Wähle die Version für deinen Computer.</p><div class="download-grid"><section class="download-option"><h3>Windows</h3><p>0.1 Beta · ZIP · 36,7 MB</p><ol><li>ZIP herunterladen und vollständig entpacken.</li><li>Die EXE im entpackten Ordner starten. Alle Spieldateien zusammenlassen.</li></ol><a class="primary-button" href="https://github.com/jpk-hash/damiancraft-downloads/releases/download/v0.1/Damiancraft_0.1_Beta.exe.2.1.zip">Windows herunterladen ↧</a></section><section class="download-option"><h3>Mac</h3><p>0.1 Beta · DMG · 72,0 MB</p><ol><li>DMG herunterladen und öffnen.</li><li>Damiancraft in den Programme-Ordner kopieren und von dort starten.</li></ol><a class="primary-button" href="https://github.com/jpk-hash/damiancraft-downloads/releases/download/v0.1/Damiancraft_0.1_Beta.4.dmg">Mac herunterladen ↧</a></section></div><p><small>Veröffentlicht am 11. November 2026. Die Beta kann Fehler enthalten.</small></p><a href="https://jpk-hash.github.io/damiancraft-downloads/downloads/">Installation, Dateiprüfung und Versionsverlauf →</a></div>`)}
function selectFilter(value){filter=value;render();$('#sidebar').classList.remove('is-open');$('#mobile-menu').setAttribute('aria-expanded','false')}
$('#close-dialog').addEventListener('click',()=>dialog.close());dialog.addEventListener('click',e=>{if(e.target===dialog){const b=dialog.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close()}});dialog.addEventListener('close',()=>{dialog.querySelectorAll('video').forEach(v=>v.pause());document.body.style.overflow=''});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPreview()});reduced.addEventListener('change',stopPreview);window.addEventListener('pagehide',stopPreview);
window.addEventListener('blur',stopPreview);
try{const response=await fetch(BASE+'games.json',{cache:'no-cache'});if(!response.ok)throw Error();const data=await response.json();const ids=new Set();games=data.games.filter(g=>{if(!g||typeof g.id!=='string'||ids.has(g.id)||!safeURL(g.url)||typeof g.image!=='string'||!Array.isArray(g.categories))return false;ids.add(g.id);return true});if(!games.length)throw Error()}catch{$('#result-status').textContent='Die Spieleliste konnte nicht geladen werden. Du kannst die Spiele direkt über ihre Karten öffnen.';toast('Spieleliste nicht geladen. Die Spielelinks funktionieren weiterhin.');return}
for(const button of $$('[data-filter]'))button.addEventListener('click',()=>selectFilter(button.dataset.filter));
search.addEventListener('input',render);search.addEventListener('keydown',e=>{if(e.key==='Escape'&&search.value){e.preventDefault();search.value='';render()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#sidebar').classList.contains('is-open')){$('#sidebar').classList.remove('is-open');$('#mobile-menu').setAttribute('aria-expanded','false');$('#mobile-menu').focus()}if(e.key==='/'&&!dialog.open&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)&&!document.activeElement.isContentEditable){e.preventDefault();search.focus()}});
for(const brand of $$('.brand,.footer-brand'))brand.addEventListener('click',()=>{search.value='';selectFilter('all')});
$('#reset-filters').addEventListener('click',()=>{search.value='';selectFilter('all')});
$('#mobile-menu').addEventListener('click',()=>{const open=$('#sidebar').classList.toggle('is-open');$('#mobile-menu').setAttribute('aria-expanded',String(open))});
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-favorite],[data-preview],[data-info],[data-play]');if(!b)return;
 const id=b.dataset.favorite||b.dataset.preview||b.dataset.info||b.dataset.play,g=games.find(g=>g.id===id);if(!g)return;
 if(b.dataset.favorite){e.preventDefault();if(favorites.has(id))favorites.delete(id);else favorites.add(id);save('favorites',[...favorites]);const on=favorites.has(id);b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',`${g.title} ${on?'aus der Merkliste entfernen':'merken'}`);updateCounts();if(filter==='favorites')render();toast(on?'Für später gemerkt':'Aus der Merkliste entfernt')}
 else if(b.dataset.preview){e.preventDefault();preview(b.closest('.game-card'),true)}
 else if(b.dataset.info){e.preventDefault();showGame(g)}
 else if(b.dataset.play){remember(g);if(g.platform==='download'&&e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();downloads()}}
});
$('#surprise').addEventListener('click',()=>{const choices=filtered().filter(g=>g.platform==='browser');if(!choices.length)return;const g=choices[Math.floor(Math.random()*choices.length)];remember(g);location.assign(g.url)});
$('#clear-recent').addEventListener('click',()=>{recent=[];save('recent',[]);renderRecent();toast('Verlauf auf diesem Gerät gelöscht')});
$('#show-trailer').addEventListener('click',()=>open(`<video class="dialog-trailer" controls playsinline preload="metadata" poster="${BASE}webgames-trailer-v5-poster.webp" src="${BASE}webgames-trailer-v5.mp4"></video><div class="dialog-body"><h2 id="dialog-title">Webgames · Der Trailer</h2><p>Neue Spielszenen, saubere Cuts und Phonk. Acht Spiele in 24 Sekunden.</p><p><small>Musik: „Phonk“ von APALONBeats · <a href="https://pixabay.com/music/phonk-phonk-633765/" target="_blank" rel="noopener noreferrer">Quelle & Lizenz</a></small></p></div>`));
$('#privacy-button').addEventListener('click',()=>open('<div class="dialog-body" style="padding-top:38px"><h2 id="dialog-title">Bleibt auf deinem Gerät.</h2><p>Die Merkliste und deine zuletzt geöffneten Spiele werden nur im lokalen Speicher dieses Browsers gespeichert. Dafür brauchst du kein Konto.</p><p>Wenn du ein Konto erstellst, verarbeitet Supabase deine E-Mail-Adresse und Anmeldedaten. Die Sitzung wird in deinem Browser gespeichert. Abmelden kannst du dich über „Mein Konto“.</p><p>Spielstände gehören zum jeweiligen Spiel. Online-Spiele und externe Zahlungsanbieter können eigene Dienste verwenden. Videovorschauen laufen ohne Ton und laden erst, wenn du sie anforderst.</p><button class="primary-button" id="clear-local">Merkliste & Verlauf löschen</button></div>'));
content.addEventListener('click',e=>{if(e.target.closest('#clear-local')){favorites.clear();recent=[];save('favorites',[]);save('recent',[]);render();dialog.close();toast('Merkliste und Verlauf gelöscht. Spielstände bleiben erhalten.')}});
function hashRoute(){const map={'#amongus':'sus-station','#bankingcity':'gta7-dog','#damiancraft':'damiancraft','#subcraftica-details':'subcraftica','#worldglitch':'worldglitch','#aftershift':'aftershift'};if(location.hash==='#download')downloads();else if(map[location.hash]){const g=games.find(g=>g.id===map[location.hash]);if(g)showGame(g)}}
window.addEventListener('hashchange',hashRoute);render();hashRoute();document.body.dataset.catalogReady='1';
try{const response=await fetch(BASE+'support-config.json',{cache:'no-store'});if(response.ok){const config=await response.json(),url=safeURL(config.url);if(url){$('#support-button').href=url;$('#header-donate')?.setAttribute('href',url);if(typeof config.label==='string'&&config.label.length<=60)$('#support-button').textContent=config.label;$('#support').hidden=false}}}catch{}
})().catch(()=>{});
