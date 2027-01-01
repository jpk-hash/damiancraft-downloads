import {OPTIONS,avatar,normalizeLook,coinIcon} from './toni-character.js?v=3';
import {ToniProfile} from './toni-profile.js?v=3';
export {avatar};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ASSETS='https://jpk-hash.github.io/damiancraft-downloads/site-assets/';
export function initToni({getGames,showCatalog,stopPreviews}) {
 if(window.__toniUI)return;window.__toniUI=true;
 const $=s=>document.querySelector(s),rail=$('#toni-rail'),stage=$('#toni-party-stage'),frame=$('#toni-game'),player=$('#toni-player'),dock=$('#toni-roster'),status=$('#toni-status');
 const profile=new ToniProfile(),reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let state=null,socket=null,session=null,connection=0,retry=null,frameRound='',nickname='',offset=0,previousPhase='',preferredVote=null,lastSettlement='',editorLook=normalizeLook(profile.look),pendingBuy=null,lastCoins=profile.coins;
 const endpoint=window.TONI_SERVER||'wss://webgames-multiplayer.onrender.com/v1/party';
 const games=()=>getGames(),getGame=id=>games().find(g=>g.id===id),me=()=>state?.members.find(p=>p.id===state.own),host=()=>state?.own===state?.host;
 try{session=JSON.parse(sessionStorage.getItem('toni-session')||'null');nickname=localStorage.getItem('toni-name')||'';}catch{}
 function setStatus(message,error=false){status.textContent=message;status.classList.toggle('error',error);}
 function send(m){if(socket?.readyState===1)socket.send(JSON.stringify(m));}
 function toggleRail(force){const on=force??!document.body.classList.contains('toni-rail-open');document.body.classList.toggle('toni-rail-open',on);$('#toni-party-toggle').setAttribute('aria-expanded',String(on));}
 function saveSession(value){session=value;try{if(value)sessionStorage.setItem('toni-session',JSON.stringify(value));else sessionStorage.removeItem('toni-session');}catch{}}
 function resetFrame(){if(frameRound){frame.src='about:blank';frameRound='';}player.hidden=true;document.body.classList.remove('toni-playing','toni-preparing');}
 function showCatalogView(){document.body.dataset.toniView='catalog';if(!state?.round)resetFrame();showCatalog();stopPreviews();}
 function syncProfile(){
  $('#toni-header-avatar').innerHTML=avatar(profile.look);$('#toni-wallet').innerHTML=coinIcon()+'<b>'+profile.coins.toLocaleString('de-CH')+'</b>';
  if(profile.coins!==lastCoins&&!reduced.matches)$('#toni-wallet').animate([{transform:'scale(1)'},{transform:'scale(1.12)'},{transform:'scale(1)'}],{duration:280});
  lastCoins=profile.coins;$('#toni-customize').setAttribute('aria-label','Mein Toni · '+profile.coins+' Toni Coins');
 }
 profile.onChange(syncProfile);syncProfile();
 function entry(){
  if(state){render();toggleRail(true);return;}
  $('#toni-party-head').innerHTML='';dock.hidden=true;$('#toni-finish-vote').hidden=true;
  stage.innerHTML=`<div class="toni-rail-intro">${avatar(profile.look)}<p>Bis zu 6 Spieler</p></div><form id="toni-create-form"><label>Dein Name<input id="toni-name" maxlength="12" minlength="2" autocomplete="nickname" value="${esc(nickname)}" placeholder="Spielername" required></label><button class="toni-action primary" id="toni-create">Party erstellen</button></form><div class="toni-or"><span>oder beitreten</span></div><form id="toni-join-form"><label>Partycode<input id="toni-join-code" class="toni-code-input" maxlength="6" minlength="6" autocomplete="off" placeholder="ABC123" required></label><button class="toni-action" id="toni-join">Beitreten</button></form>${session?'<button class="toni-text-button" id="toni-resume">Letzte Party fortsetzen</button>':''}<p class="toni-note">Namen eingeben, Code teilen und gemeinsam ein Spiel auswählen.</p>`;
  const invite=new URLSearchParams(location.search).get('party');if(invite)$('#toni-join-code').value=invite.toUpperCase().replace(/[^A-Z2-9]/g,'').slice(0,6);
  $('#toni-create-form').onsubmit=e=>{e.preventDefault();connect({type:'create',name:$('#toni-name').value,look:profile.look});};
  $('#toni-join-form').onsubmit=e=>{e.preventDefault();if(!$('#toni-name').reportValidity())return;connect({type:'join',name:$('#toni-name').value,code:$('#toni-join-code').value.toUpperCase().trim(),look:profile.look});};
  if($('#toni-resume'))$('#toni-resume').onclick=()=>connect({type:'resume',token:session.token});
 }
 async function connect(command){
  const attempt=++connection;clearTimeout(retry);socket?.close();
  if(command.name){nickname=command.name.trim();try{localStorage.setItem('toni-name',nickname);}catch{}}
  setStatus('Verbindung wird aufgebaut …');for(const b of stage.querySelectorAll('button'))b.disabled=true;
  try{
   if(command.type!=='resume'){const wake=new URL(endpoint);wake.protocol=wake.protocol==='wss:'?'https:':'http:';wake.pathname='/v1/party/wake';const r=await fetch(wake,{cache:'no-store',signal:AbortSignal.timeout(90000)});if(!r.ok)throw Error('offline');}
   if(attempt!==connection)return;
   const s=socket=new WebSocket(endpoint),timer=setTimeout(()=>{if(s.readyState===0)s.close();},20000);
   s.onopen=()=>{clearTimeout(timer);if(attempt===connection)s.send(JSON.stringify(command));else s.close();};
   s.onmessage=e=>{
    if(attempt!==connection)return;let m;try{m=JSON.parse(e.data);}catch{return;}
    if(m.type==='session')saveSession({code:m.code,token:m.token});
    if(m.type==='party'){
     state=m;offset=m.serverTime-Date.now();document.body.classList.add('toni-has-party');setStatus(m.message||'');
     if(m.phase==='finished'&&m.settlement){profile.claim(m.settlement,m.own);}
     render();
     if(preferredVote&&m.phase==='voting'){const id=preferredVote;preferredVote=null;send({type:'vote',game:id});}
    }
    if(m.type==='error'){
     setStatus(m.message,true);for(const b of stage.querySelectorAll('button'))b.disabled=false;
     if(command.type==='resume'&&/abgelaufen|neue/i.test(m.message)){state=null;saveSession(null);s.onclose=null;s.close();resetFrame();document.body.classList.remove('toni-has-party');entry();setStatus(m.message,true);}
    }
    if(m.type==='left'){state=null;saveSession(null);s.onclose=null;s.close();resetFrame();document.body.classList.remove('toni-has-party');entry();setStatus('');}
    if(m.type==='start-game'&&m.round===state?.round?.id)postFrame({type:'toni:start',round:m.round});
   };
   s.onerror=()=>setStatus('Verbindung nicht möglich.',true);
   s.onclose=()=>{clearTimeout(timer);if(attempt!==connection)return;if(session&&state){setStatus('Verbindung wird wiederhergestellt …');retry=setTimeout(()=>connect({type:'resume',token:session.token}),1800);}else{for(const b of stage.querySelectorAll('button'))b.disabled=false;setStatus('Verbindung beendet. Bitte erneut versuchen.',true);}};
  }catch{if(attempt!==connection)return;for(const b of stage.querySelectorAll('button'))b.disabled=false;setStatus('Der Server ist gerade nicht erreichbar. Bitte erneut versuchen.',true);}
 }
 function roster(){
  const before=new Map([...dock.querySelectorAll('[data-member]')].map(e=>[e.dataset.member,e.getBoundingClientRect()]));
  const sorted=[...state.members].sort((a,b)=>b.wins-a.wins||b.points-a.points);while(sorted.length<6)sorted.push(null);
  const best=Math.max(0,...state.members.map(p=>p.wins));
  dock.hidden=false;dock.innerHTML=sorted.map(p=>p?`<article role="listitem" class="toni-member ${p.id===state.own?'you':''} ${p.connected?'':'toni-offline'}" data-member="${p.id}"><span class="toni-position">${p.wins>0?1+state.members.filter(o=>o.wins>p.wins).length:'–'}</span>${avatar(p.look)}<div class="toni-member-data"><h3 title="${esc(p.name)}">${esc(p.name)}${p.id===state.host?'<span class="toni-host-dot" title="Host"></span>':''}</h3><strong>${p.points} <small>Punkte</small></strong><span>${p.wins} ${p.wins===1?'Sieg':'Siege'}${best>0&&p.wins===best?' · 1. Platz':''}</span></div></article>`:`<article role="listitem" class="toni-member empty">${avatar({body:'cocoa'})}<div class="toni-member-data"><h3>Platz frei</h3><span>–</span></div></article>`).join('');
  if(!reduced.matches)for(const e of dock.querySelectorAll('[data-member]')){const old=before.get(e.dataset.member);if(old){const now=e.getBoundingClientRect(),dx=old.x-now.x;if(Math.abs(dx)>2)e.animate([{transform:`translateX(${dx}px)`},{transform:'none'}],{duration:220,easing:'ease-out'});}}
 }
 function finishVote(){
  const el=$('#toni-finish-vote'),vote=state.finishVote;el.hidden=!vote;if(!vote)return;
  const voted=vote.yes.includes(state.own);
  el.innerHTML=`<div><strong>Party beenden?</strong><span>${vote.yes.length} / ${vote.threshold} Stimmen nötig${state.round?' · Aktuelle Runde ohne Wertung beenden.':''}</span></div><button class="toni-action" id="toni-finish-no" aria-pressed="${vote.no.includes(state.own)}">Weiterspielen</button><button class="toni-action primary" id="toni-finish-yes" aria-pressed="${vote.yes.includes(state.own)}">Beenden${voted?' ✓':''}</button>`;
  $('#toni-finish-yes').onclick=()=>send({type:'finish-vote',yes:true});$('#toni-finish-no').onclick=()=>send({type:'finish-vote',yes:false});
 }
 function render(){
  if(!me())return;
  const phaseChanged=previousPhase!==state.phase;previousPhase=state.phase;if(phaseChanged&&['preparing','playing'].includes(state.phase))toggleRail(false);
  $('#toni-party-head').innerHTML=`<div class="toni-party-code"><span>Partycode</span><strong>${esc(state.code)}</strong><button id="toni-copy-code" class="toni-icon-button" aria-label="Partycode kopieren">⧉</button></div><div class="toni-party-tools"><span>${state.members.length}/6 Spieler</span><button id="toni-copy-link" class="toni-text-button">Link teilen</button><button id="toni-leave" class="toni-text-button">Verlassen</button></div>`;
  $('#toni-copy-code').onclick=()=>copy(state.code);$('#toni-copy-link').onclick=()=>{const u=new URL(location.href);u.search=new URLSearchParams({party:state.code});u.hash='';copy(u.href);};
  $('#toni-leave').onclick=()=>{if(state.round&&!confirm('Party verlassen und die aktuelle Runde ohne Punkte beenden?'))return;send({type:'leave'});};
  $('#toni-party-toggle').textContent=`Party · ${state.members.length}`;
  roster();finishVote();
  const finishing=state.phase==='finished';
  if(state.phase==='lobby'){
   resetFrame();stage.innerHTML=`<div class="toni-party-summary"><h3>Spiel auswählen</h3><p>${state.members.length<2?'Teile den Code, damit deine Freunde beitreten können.':host()?'Starte die Abstimmung oder wähle ein Spiel aus der Übersicht.':'Der Host startet die Abstimmung.'}</p>${host()?`<button class="toni-action primary" id="toni-vote-start"${state.members.filter(p=>p.connected).length<2?' disabled':''}>Abstimmung starten</button>`:''}</div>`;
   if($('#toni-vote-start'))$('#toni-vote-start').onclick=()=>send({type:'vote-start'});
  }else if(state.phase==='voting'){
   resetFrame();const eligible=games().filter(g=>state.games[g.id]?.max>=state.members.length);
   stage.innerHTML=`<div class="toni-vote-heading"><h3>Abstimmung</h3><span id="toni-countdown"></span></div><div class="toni-game-grid">${eligible.map(g=>`<button class="toni-vote-card ${me().vote===g.id?'selected':''}" data-toni-vote="${g.id}" aria-pressed="${me().vote===g.id}"><img src="${ASSETS+esc(g.image)}" alt="" loading="lazy"><span><strong>${esc(g.title)}</strong><small>${state.members.filter(p=>p.vote===g.id).length} Stimmen</small></span></button>`).join('')}</div>`;
   for(const b of stage.querySelectorAll('[data-toni-vote]'))b.onclick=()=>send({type:'vote',game:b.dataset.toniVote});toggleRail(true);
  }else if(['preparing','playing'].includes(state.phase)){
   const g=getGame(state.round.game);if(!g){setStatus('Spiel nicht mehr verfügbar.',true);return;}
   const free=!state.games[g.id].ranked;
   stage.innerHTML=`<div class="toni-party-summary"><h3>${esc(g.title)}</h3><p>${free?'Freie Runde · ohne Siegpunkte':'Rundenwertung · 3 / 2 / 1 Punkte'}</p><button class="toni-action" id="toni-return-game">Zum Spiel</button></div>`;
   $('#toni-return-game').onclick=()=>player.scrollIntoView({behavior:reduced.matches?'instant':'smooth'});
   player.hidden=false;ensureFrame();
   document.body.classList.toggle('toni-playing',state.phase==='playing');document.body.classList.toggle('toni-preparing',state.phase==='preparing');
   $('#toni-frame-cover').hidden=state.phase==='playing';$('#toni-load-progress').textContent=`${state.members.filter(p=>p.ready).length} von ${state.members.length} Spielern verbunden`;
   $('#toni-player-toolbar').innerHTML=`<div><strong>${esc(g.title)}</strong><span>${free?'Freie Runde':'Gewertete Runde'}</span></div><div>${host()?`<button id="toni-end" class="toni-text-button">${free?'Zur Party':'Runde abbrechen'}</button>`:''}<button id="toni-player-finish" class="toni-action">Party beenden</button></div>`;
   if($('#toni-end'))$('#toni-end').onclick=()=>{if(state.phase==='playing'&&!free&&!confirm('Runde ohne Punkte abbrechen?'))return;send({type:'end-round',round:state.round.id});};
   $('#toni-player-finish').onclick=()=>send({type:'finish-propose'});
  }else if(state.phase==='results'){
   resetFrame();stage.innerHTML=`<h3>Rundenergebnis</h3><div class="toni-round-rows">${state.result.rows.map(p=>`<div><span>${p.rank}.</span><strong>${esc(p.name)}</strong><b>+${p.points}</b></div>`).join('')}</div>${host()?'<button class="toni-action primary" id="toni-next">Nächstes Spiel</button>':''}`;
   if($('#toni-next'))$('#toni-next').onclick=()=>send({type:'vote-start'});
  }else if(finishing){
   resetFrame();stage.innerHTML='<h3>Party beendet</h3><button class="toni-action" id="toni-open-final">Ergebnis anzeigen</button>'+(host()?'<button class="toni-action primary" id="toni-new-series">Neue Serie</button>':'');
   $('#toni-open-final').onclick=()=>openSettlement();if($('#toni-new-series'))$('#toni-new-series').onclick=()=>{send({type:'new-series'});$('#toni-end-dialog').close();};
   if(lastSettlement!==state.settlement.id){lastSettlement=state.settlement.id;openSettlement();}
  }
  if(!finishing)stage.insertAdjacentHTML('beforeend','<div class="toni-party-footer"><span>Platz 1: 3 · Platz 2: 2 · Platz 3: 1 Punkt</span><button class="toni-text-button" id="toni-party-finish">Party beenden</button></div>');
  if($('#toni-party-finish'))$('#toni-party-finish').onclick=()=>send({type:'finish-propose'});
  if(phaseChanged&&!reduced.matches)stage.animate([{opacity:.3,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:180,easing:'ease-out'});
 }
 function ensureFrame(){const r=state.round;if(!r)return;if(frameRound!==r.id){frameRound=r.id;const u=new URL(getGame(r.game).url);u.searchParams.set('toni','1');frame.src=u.href;}postConfig();}
 function postFrame(message){if(!frameRound||!state?.round)return;frame.contentWindow?.postMessage(message,new URL(getGame(state.round.game).url).origin);}
 function postConfig(){if(!state?.round||frameRound!==state.round.id||(state.own!==state.round.host&&!state.round.gameCode))return;postFrame({type:'toni:config',round:state.round.id,game:state.round.game,role:state.own===state.round.host?'host':'guest',name:me().name,players:state.members.length,code:state.round.gameCode,ticket:state.round.ticket,party:state.code,server:new URL(endpoint.replace(/^ws/,'http')).origin});}
 frame.onload=postConfig;
 window.addEventListener('message',e=>{if(!state?.round||e.source!==frame.contentWindow||e.origin!==new URL(getGame(state.round.game).url).origin)return;const m=e.data;if(m?.type==='toni:hello')return postConfig();if(m?.round!==state.round.id)return;if(m.type==='toni:room')send({type:'game-room',round:m.round,code:m.code});if(m.type==='toni:ready')send({type:'game-ready',round:m.round});if(m.type==='toni:error')send({type:'game-error',round:m.round});});
 function openSettlement(){
  const result=state?.settlement;if(!result)return;
  const own=result.rows.find(p=>p.id===state.own),winners=result.rows.filter(p=>p.winner),title=!winners.length?'Party-Ergebnis':winners.length>1?'Geteilter 1. Platz':'1. Platz: '+winners[0].name;
  $('#toni-end-content').innerHTML=`<div class="toni-final-heading">${avatar(winners[0]?.look||profile.look)}<div><span>${result.rounds} gewertete ${result.rounds===1?'Runde':'Runden'}</span><h2 id="toni-end-title">${esc(title)}</h2><p>Die meisten Siege entscheiden. Bei Gleichstand wird der Platz geteilt.</p></div></div><div class="toni-final-rows">${result.rows.map(p=>`<div class="${p.winner?'winner':''}"><b>${p.rank}.</b>${avatar(state.members.find(o=>o.id===p.id)?.look||p.look)}<strong>${esc(p.name)}<small>${p.wins} ${p.wins===1?'Sieg':'Siege'} · ${p.points} Punkte</small></strong><span>${coinIcon()}+${p.coins}</span></div>`).join('')}</div><div class="toni-receipt"><strong>+${own?.coins||0} Toni Coins</strong><span>Auf diesem Gerät gespeichert · Nur für kosmetische Gegenstände</span></div><div class="toni-dialog-actions"><button class="toni-action" id="toni-final-customize">Toni anpassen</button><button class="toni-action primary" id="toni-final-close">Zur Übersicht</button></div>`;
  $('#toni-final-customize').onclick=()=>{$('#toni-end-dialog').close();openEditor();};$('#toni-final-close').onclick=()=>{$('#toni-end-dialog').close();showCatalogView();};
  if(!$('#toni-end-dialog').open)$('#toni-end-dialog').showModal();
 }
 function openEditor(){editorLook=normalizeLook(profile.look);pendingBuy=null;renderEditor();if(!$('#toni-editor').open)$('#toni-editor').showModal();}
 function renderEditor(){
  const labels={body:'Farbe',eyes:'Augen',hat:'Kopfbedeckung',accessory:'Accessoire',shoes:'Schuhe'};
  const purchase=pendingBuy&&OPTIONS[pendingBuy.key].find(o=>o.id===pendingBuy.id);
  $('#toni-editor-content').innerHTML=`<div class="toni-editor-head"><h2 id="toni-editor-title">Mein Toni</h2><span class="toni-editor-coins">${coinIcon()}${profile.coins}</span></div><div class="toni-editor-layout"><div class="toni-editor-preview">${avatar(editorLook)}<span>Vorschau</span></div><div class="toni-editor-options">${Object.keys(OPTIONS.default).map(key=>`<fieldset><legend>${labels[key]}</legend><div class="toni-options">${OPTIONS[key].map(o=>`<button type="button" data-look-key="${key}" data-look-id="${o.id}" class="${editorLook[key]===o.id?'selected':''} ${profile.has(key,o.id)?'':'locked'}" aria-pressed="${editorLook[key]===o.id}">${o.color?`<i style="--swatch:${o.color}"></i>`:''}<span>${o.label}</span>${profile.has(key,o.id)?'':`<small>${coinIcon()}${o.price}</small>`}</button>`).join('')}</div></fieldset>`).join('')}</div></div><div class="toni-purchase"${purchase?'':' hidden'}>${purchase?`<span>${purchase.label} · ${purchase.price} Toni Coins</span><button id="toni-buy" class="toni-action primary"${profile.coins<purchase.price?' disabled':''}>Freischalten</button>${profile.coins<purchase.price?`<small>Noch ${purchase.price-profile.coins} Coins nötig</small>`:''}`:''}</div><div class="toni-dialog-actions"><span class="toni-note">${profile.persistent?'Coins und Gegenstände bleiben auf diesem Gerät.':'Speichern ist in diesem Browser deaktiviert.'}</span><button id="toni-equip" class="toni-action primary">Übernehmen</button></div>`;
  for(const b of $('#toni-editor-content').querySelectorAll('[data-look-key]'))b.onclick=()=>{const key=b.dataset.lookKey,id=b.dataset.lookId;if(profile.has(key,id)){editorLook[key]=id;pendingBuy=null;}else pendingBuy={key,id};renderEditor();};
  if($('#toni-buy'))$('#toni-buy').onclick=()=>{if(profile.buy(pendingBuy.key,pendingBuy.id)){editorLook[pendingBuy.key]=pendingBuy.id;pendingBuy=null;renderEditor();}};
  $('#toni-equip').onclick=()=>{if(profile.equip(editorLook)){if(state)send({type:'customize',look:profile.look});$('#toni-editor').close();if(!state)entry();}};
 }
 async function copy(value){try{await navigator.clipboard.writeText(value);setStatus('Kopiert.');}catch{setStatus('Zum Kopieren: '+value);}}
 $('#toni-customize').onclick=openEditor;$('#toni-party-toggle').onclick=()=>toggleRail();$('#toni-close-rail').onclick=()=>toggleRail(false);
 for(const b of document.querySelectorAll('[data-toni-close]'))b.onclick=()=>b.closest('dialog').close();
 for(const dialog of [$('#toni-editor'),$('#toni-end-dialog')])dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
 document.addEventListener('click',e=>{const link=e.target.closest('[data-play]');if(!link||!state||state.phase==='finished'||!state.games[link.dataset.play])return;e.preventDefault();e.stopImmediatePropagation();const id=link.dataset.play;toggleRail(true);if(state.phase==='voting')send({type:'vote',game:id});else if(['lobby','results'].includes(state.phase)&&host()&&state.members.length>=2){preferredVote=id;send({type:'vote-start'});}else setStatus(host()?'Warte auf weitere Spieler.':'Der Host startet die Abstimmung.');},true);
 document.querySelector('.brand').addEventListener('click',e=>{e.preventDefault();if(state?.round){toggleRail(true);return;}showCatalogView();});
 setInterval(()=>{const el=$('#toni-countdown');if(el&&state)el.textContent=Math.max(0,Math.ceil((state.deadline-Date.now()-offset)/1000))+' s';},250);
 showCatalogView();entry();if(new URLSearchParams(location.search).get('party'))toggleRail(true);
 window.__toni={get state(){return state;},get socket(){return socket;},get profile(){return profile;},send,entry:()=>toggleRail(true),show:showCatalogView,openEditor};
}
