/* Chaos City: Dog Days online rooms. Game/chat data is synchronized by a bounded HTTPS service.
   No owner's private key is shipped with this file or sent to other players. */
(() => {
'use strict';
const OWNER_PUBLIC = {"kty":"EC","crv":"P-256","x":"suznMEF2aSd087My5-mt-2dC5PKgxCY9yBWlSkAcAfM","y":"zo-ivrGwSZ56dM_QsgTlp2hwckyCYJXfIOvo_U76OXQ","ext":true};
const MAX_PLAYERS=4, VERSION=1, ENC=new TextEncoder();
const clean=(s,n=24)=>String(s||'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,n);
const random=(n=12)=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join('');
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
class Online {
 constructor(){
  this.events=[];this.peer=null;this.links=new Map();this.players=new Map();this.roles=new Map();this.challenges=new Map();this.connected=false;this.room='';this.id='';this.name='';this.isHost=false;this.ownerKey=null;this.special=false;this.sequence=0;this.chatTimes=[];this.generation=0;this.typing=false;this.gameMenu=true;
  this.publicKey=crypto.subtle.importKey('jwk',OWNER_PUBLIC,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  this.token="";this.cursor=0;this.pendingChats=[];this.pendingEffects=[];this.localState=null;this.syncing=false;this.failures=0;this.restoreOwner().catch(()=>{});this.makeUI();
 }
 event(value){this.events.push(value);if(this.events.length>120)this.events.shift();}
 poll(){return JSON.stringify(this.events.splice(0));}
 message(text,name='Stadtfunk',type='system'){
  const line=document.createElement('div');line.className='gcd-chat-line '+type;
  const who=document.createElement('b');who.textContent=name+': ';line.append(who,document.createTextNode(clean(text,280)));
  this.feed.append(line);while(this.feed.children.length>60)this.feed.firstChild.remove();this.feed.scrollTop=this.feed.scrollHeight;
 }
 status(text){this.statusText.textContent=text;this.event({kind:'status',text,connected:this.connected,room:this.room,count:this.players.size});}
 makeUI(){
  const style=document.createElement('style');style.textContent=`
  #gcd-online-ui{font:15px/1.4 system-ui,sans-serif;color:#f0f5f7;position:fixed;inset:0;z-index:30;pointer-events:none}#gcd-online-ui *{box-sizing:border-box}
  #gcd-online-ui button,#gcd-online-ui input{font:inherit;border-radius:10px;border:1px solid #55727f;padding:10px;color:#eff6fa;background:#203745}#gcd-online-ui button{cursor:pointer}#gcd-online-ui button:hover{background:#345366}#gcd-online-ui input:focus{outline:2px solid #edc56d}
  #gcd-chat-toggle{position:absolute;right:16px;bottom:12px;pointer-events:auto;padding:6px 12px!important;background:#172e3bea!important}
  #gcd-chat{position:absolute;right:16px;bottom:57px;width:min(390px,calc(100vw - 32px));background:#102330ed;border:1px solid #45616d;border-radius:16px;box-shadow:0 16px 60px #0006;pointer-events:auto;padding:14px}
  #gcd-chat[hidden],#gcd-lobby[hidden]{display:none}#gcd-chat-head{display:flex;justify-content:space-between;align-items:center}#gcd-chat-head button{padding:3px 10px}#gcd-chat-feed{height:190px;overflow:auto;margin:10px 0;overflow-wrap:anywhere;font-size:14px}.gcd-chat-line{margin:6px 0}.gcd-chat-line.system{color:#a4c8d7}.gcd-chat-line.own{color:#f0d387}#gcd-chat-form{display:flex;gap:6px}#gcd-chat-input{min-width:0;width:100%}#gcd-chat-form button{padding:8px}#gcd-chat-status{font-size:12px;color:#a9c1ce;margin:5px 0}#gcd-lobby{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(470px,calc(100vw - 24px));background:#132b3a;box-shadow:0 25px 100px #0009;border:1px solid #5b7480;border-radius:22px;padding:26px;pointer-events:auto}#gcd-lobby h2{margin:0 0 8px;font-size:27px}#gcd-lobby p{color:#bdd0db}#gcd-lobby label{display:block;margin:14px 0 5px}#gcd-lobby input{width:100%}#gcd-lobby-actions{display:grid;gap:9px;margin-top:16px}#gcd-lobby .primary{background:#ebc271;color:#172e3b;font-weight:750}#gcd-room-code{font-size:13px;color:#efd18e;margin:5px 0}#gcd-lobby small{display:block;color:#a9c1ce;margin-top:14px}
  `;document.head.append(style);
  this.ui=document.createElement('div');this.ui.id='gcd-online-ui';this.ui.innerHTML=`
   <button id="gta-online-toggle" type="button" style="position:absolute;right:16px;top:16px;pointer-events:auto">Online mit Freunden</button><button id="gcd-chat-toggle" type="button">Chat · T</button>
   <section id="gcd-chat" hidden aria-label="Spielchat"><div id="gcd-chat-head"><strong>Crew-Chat</strong><button id="gcd-chat-close" type="button" aria-label="Chat schließen">×</button></div><div id="gcd-chat-status">Offline · T öffnet den Chat</div><div id="gcd-room-code"></div><div id="gcd-chat-feed" aria-live="polite"></div><form id="gcd-chat-form"><input id="gcd-chat-input" maxlength="280" placeholder="Nachricht …" autocomplete="off" aria-label="Chatnachricht"><button type="submit">Senden</button></form></section>
   <section id="gcd-lobby" hidden aria-label="Online-Spielraum"><h2>Eine Stadt. Eure Crew.</h2><p>Bis zu vier Spieler. Eine Stadt. Euer Chat.</p><label for="gcd-player-name">Dein Rufname</label><input id="gcd-player-name" maxlength="20" autocomplete="nickname" placeholder="Zum Beispiel: Keks"><label for="gcd-join-code">Raumcode von deinen Freunden</label><input id="gcd-join-code" maxlength="6" placeholder="ABC123" autocomplete="off"><div id="gcd-lobby-actions"><button class="primary" id="gcd-create-room" type="button">Online-Stadt eröffnen</button><button id="gcd-join-room" type="button">Mit Raumcode beitreten</button><button id="gcd-copy-room" type="button" hidden>Einladungslink kopieren</button><button id="gcd-leave-room" type="button" hidden>Raum verlassen</button><button id="gcd-close-lobby" type="button">Zurück zum Spiel</button></div><p id="gcd-lobby-status" role="status">Lade Freunde mit deinem Raumcode ein.</p><small>Der Gastgeber muss im Spiel bleiben. Spielerbewegungen und Chat werden über den Revierdienst geteilt. Verkehr und Missionen laufen auf jedem Gerät separat.</small></section>`;
  document.body.append(this.ui);const $=id=>document.getElementById(id);
  this.feed=$('gcd-chat-feed');this.chat=$('gcd-chat');this.input=$('gcd-chat-input');this.lobby=$('gcd-lobby');this.statusText=$('gcd-lobby-status');this.nameInput=$('gcd-player-name');this.roomInput=$('gcd-join-code');
  try{this.nameInput.value=localStorage.getItem('gta7-online-name')||'';}catch{}
  this.roomInput.value=(new URLSearchParams(location.search).get('room')||'').replace(/[^A-Z0-9]/gi,'').slice(0,6).toUpperCase();
  $('gta-online-toggle').onclick=()=>this.openLobby();$('gcd-chat-toggle').onclick=()=>this.openChat();$('gcd-chat-close').onclick=()=>this.closeChat();
  $('gcd-chat-form').onsubmit=e=>{e.preventDefault();const text=this.input.value;this.input.value='';this.sendChat(text).catch(()=>this.message('Nachricht konnte nicht gesendet werden.'));};
  $('gcd-create-room').onclick=()=>this.createRoom(this.nameInput.value);
  $('gcd-join-room').onclick=()=>this.joinRoom(this.nameInput.value,this.roomInput.value);
  $('gcd-close-lobby').onclick=()=>this.closeLobby();$('gcd-copy-room').onclick=()=>this.copyInvite();$('gcd-leave-room').onclick=()=>this.disconnect();
  for(const section of [this.lobby,this.chat])for(const type of ['keydown','keyup','keypress','mousedown','mouseup','wheel'])section.addEventListener(type,e=>e.stopPropagation());
  window.addEventListener('keydown',e=>{
   if(this.ownerPane&&!this.ownerPane.hidden){e.stopImmediatePropagation();if(e.key==='Escape'){e.preventDefault();this.closeOwner();}return;}
   if(!this.lobby.hidden){e.stopImmediatePropagation();if(e.key==='Escape'){e.preventDefault();this.closeLobby();}return;}
   if(!this.chat.hidden){e.stopImmediatePropagation();if(e.key==='Escape'){e.preventDefault();this.closeChat();}return;}
   if(!e.repeat&&(e.key.toLowerCase()==='t'||e.key==='Enter'||e.key==='/')){e.preventDefault();e.stopImmediatePropagation();this.openChat(e.key==='/'?'/':'');}
  },true);
  window.addEventListener('keyup',e=>{if(!this.lobby.hidden||!this.chat.hidden)e.stopImmediatePropagation();},true);
  this.ui.addEventListener('pointerdown',e=>e.stopPropagation());
  this.message('T oder Enter: Chat öffnen. ESC: zurück zum Spiel.');this.updateHUD();
 }
 openChat(value=''){this.chat.hidden=false;this.typing=true;document.exitPointerLock?.();if(value)this.input.value=value;this.input.focus();this.event({kind:'typing',active:true});}
 closeChat(){this.chat.hidden=true;this.typing=false;this.input.blur();this.event({kind:'typing',active:false});this.capture();}
 openLobby(){this.lobby.hidden=false;this.typing=true;document.exitPointerLock?.();this.nameInput.focus();this.updateHUD();this.event({kind:'typing',active:true});}
 closeLobby(){this.lobby.hidden=true;this.typing=false;this.event({kind:'typing',active:false});this.capture();}
 setMenu(value){this.gameMenu=!!value;}
 capture(){const canvas=document.getElementById('canvas');if(!canvas)return;canvas.focus({preventScroll:true});if(this.gameMenu)return;canvas.requestPointerLock?.().catch?.(()=>{});}
 updateHUD(){
  document.getElementById('gcd-chat-status').textContent=this.connected?`${this.players.size}/${MAX_PLAYERS} Spieler online`:'Offline · Raum im Startmenü eröffnen';
  document.getElementById('gcd-room-code').textContent=this.connected?'Raum '+this.room:'';
  document.getElementById('gcd-copy-room').hidden=!this.connected;document.getElementById('gcd-leave-room').hidden=!this.connected;
  document.getElementById('gcd-create-room').disabled=!!this.peer;document.getElementById('gcd-join-room').disabled=!!this.peer;
 }
 async copyInvite(){const u=new URL(location.href);u.searchParams.set('room',this.room);try{await navigator.clipboard.writeText(u.href);this.status('Einladungslink kopiert.');}catch{this.status('Dein Raumcode: '+this.room);}}
 startName(name){this.name=clean(name,20)||'Spieler '+random(2).toUpperCase();try{localStorage.setItem('gta7-online-name',this.name);}catch{}return this.name;}
 async api(path,data={},token=this.token){
  if(!window.WebgamesMultiplayer)try{await import("https://jpk-hash.github.io/damiancraft-downloads/site-assets/multiplayer-config.js?v=1")}catch{}
  const response=await fetch((window.WebgamesMultiplayer?.enabled?window.WebgamesMultiplayer.baseUrl+'/v1/gta/api/':'https://webgames-multiplayer.onrender.com/v1/gta/api/')+path,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data),signal:AbortSignal.timeout(90000)});
  let result;try{result=await response.json();}catch{throw Error('Der Raumdienst antwortet gerade nicht.');}
  if(!response.ok)throw Object.assign(Error(result.error||'Verbindung fehlgeschlagen.'),{status:response.status});return result;
 }
 createRoom(name){return this.connectRoom('create',{name:this.startName(name)});}
 joinRoom(name,room){room=clean(room,6).toUpperCase();if(!/^[A-Z2-9]{6}$/.test(room)){this.status('Bitte einen sechsstelligen Raumcode eingeben.');return;}return this.connectRoom('join',{name:this.startName(name),room});}
 async connectRoom(action,body){
  if(this.peer)return;this.peer={};this.updateHUD();this.status('Verbinde mit dem Revierdienst …');
  const generation=++this.generation;
  try{
   const result=await this.api(action,body,'');if(generation!==this.generation)return;
   this.id=result.session;this.token=result.token;this.room=result.room;this.challenge=result.challenge;this.isHost=result.host===result.session;this.connected=true;this.cursor=0;this.sequence=0;this.failures=0;
   this.applySnapshot(result);this.event({kind:'joined',room:this.room,id:this.id,host:this.isHost});
   this.roomInput.value=this.room;this.status(this.isHost?'Revier offen! Raumcode: '+this.room:'Du bist im Revier '+this.room+'.');this.message(this.isHost?'Dein Revier ist offen. Teile den Raumcode mit Freunden.':'Verbunden! Ihr seht euch als Menschen in derselben Stadt.');
   if(this.ownerKey){const desired=this.special;this.special=false;await this.proveSelf();if(desired)await this.setSpecial(true);}
   this.updateHUD();this.scheduleSync(0);
  }catch(error){this.disconnect(false);this.status(clean(error.message,180));this.message(clean(error.message,180));}
 }
 applySnapshot(data){
  if(!Array.isArray(data.players)||data.players.length>MAX_PLAYERS)return;
  const present=new Set();
  for(const player of data.players){
   if(typeof player.id!=='string')continue;present.add(player.id);
   const name=clean(player.name,20);if(!this.players.has(player.id)&&player.id!==this.id){this.event({kind:'player',id:player.id,name});this.message(name+' ist da. ');}
   this.players.set(player.id,{id:player.id,name});
   if(player.owner)this.roles.set(player.id,true);else this.roles.delete(player.id);
   if(player.id!==this.id){const state=this.validateState(player.state,player.owner&&player.special);if(state)this.event({kind:'state',id:player.id,name,...state});}
  }
  for(const id of this.players.keys())if(!present.has(id)){this.players.delete(id);this.roles.delete(id);this.event({kind:'left',id});}
  for(const event of data.events||[]){
   if(!Number.isSafeInteger(event.id)||event.id<=this.cursor)continue;
   if(event.kind==='chat')this.message(clean(event.payload?.text,280),clean(event.name,20),event.player===this.id?'own':'normal');
   else if(event.player!==this.id&&['bark','shot','blast'].includes(event.kind)&&Array.isArray(event.payload?.p))this.event({kind:'fx',id:event.player,action:event.kind,p:event.payload.p});
   this.cursor=event.id;
  }
  this.cursor=Math.max(this.cursor,Number(data.cursor)||0);this.updateHUD();
 }
 scheduleSync(delay=200){clearTimeout(this.syncTimer);if(this.connected)this.syncTimer=setTimeout(()=>this.sync(),delay);}
 async sync(){
  if(!this.connected||this.syncing)return;this.syncing=true;
  const generation=this.generation;const chat=this.pendingChats.shift()||'';const effects=this.pendingEffects.splice(0,2);
  try{
   const data=await this.api('sync',{session:this.id,state:this.localState,chat,effects,since:this.cursor});
   if(generation!==this.generation)return;this.failures=0;this.applySnapshot(data);
  }catch(error){
   if(generation!==this.generation)return;
   if(chat)this.message('Nachricht konnte nicht bestätigt werden. Bitte bei Bedarf erneut senden.');
   if([401,403,404,410].includes(error.status)||++this.failures>=3){this.disconnect(false);this.status(clean(error.message,180));this.message(clean(error.message,180));return;}
   this.message('Verbindung stockt. Wir versuchen es erneut.');
  }finally{this.syncing=false;if(generation===this.generation)this.scheduleSync(this.failures?1500:200);}
 }
 validateState(s,owner){
  if(!s||!Array.isArray(s.p)||s.p.length!==3||!s.p.every(Number.isFinite)||!Number.isFinite(s.yaw))return null;
  if(Math.abs(s.p[0])>2200||Math.abs(s.p[2])>2200||s.p[1]<110||s.p[1]>700)return null;
  return {p:s.p.map(x=>Math.round(x*100)/100),yaw:s.yaw%(Math.PI*2),skin:Math.max(0,Math.min(11,Number(s.skin)|0)),moving:!!s.moving,ride:['car','bike','bus','fire','police'].includes(s.ride)?s.ride:'',fly:owner&&!!s.fly};
 }
 publish(text){try{this.localState=this.validateState(JSON.parse(text),!!this.ownerKey&&this.special);}catch{}}
 effect(text){
  let effect;try{effect=JSON.parse(text);}catch{return;}
  if(!this.connected||!effect||!['bark','shot','blast'].includes(effect.action)||!Array.isArray(effect.p)||effect.p.length!==3||!effect.p.every(Number.isFinite))return;
  if(effect.action==='blast'&&!this.special)return;if(this.pendingEffects.length<4)this.pendingEffects.push(effect);
 }
 allowChat(times){const now=Date.now();while(times.length&&now-times[0]>10000)times.shift();if(times.length>=5)return false;times.push(now);return true;}
 async sendChat(value){
  const text=clean(value,280);if(!text)return;
  if(text.startsWith('/')){
   if(text!=='/BOU'||!this.ownerKey){this.message('Unbekannter Befehl.');return;}
   try{await this.setSpecial(!this.special);}catch(error){this.message('Besitzeraktion fehlgeschlagen: '+clean(error.message,120));}return;
  }
  if(!this.connected){this.message('Du bist offline. Öffne im Startmenü ein Online-Revier.');return;}
  if(!this.allowChat(this.chatTimes)){this.message('Kurz durchatmen – bitte nicht so schnell schreiben.');return;}
  this.pendingChats.push(text);if(!this.syncing)this.scheduleSync(0);
 }
 async setSpecial(enabled){
  if(!this.ownerKey)return;
  if(this.connected){
   await this.proveSelf();
   const payload={session:this.id,room:this.room,challenge:this.challenge,action:'special-toggle',enabled,sequence:++this.sequence,time:Date.now()};
   const signature=b64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},this.ownerKey,ENC.encode(JSON.stringify(payload))));
   const result=await this.api('special',{...payload,signature});enabled=result.enabled;
  }else{
   const payload=ENC.encode(random());const signature=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},this.ownerKey,payload);
   if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},await this.publicKey,signature,payload))return;
  }
  this.special=enabled;this.event({kind:'special',enabled});this.message(enabled?'Besitzermodus aktiv. Leertaste: hoch · STRG: runter · 6/7: Spezialausrüstung.':'Besitzermodus beendet.');
 }
 async proveSelf(){
  if(!this.ownerKey||!this.connected)return;
  const payload={session:this.id,room:this.room,challenge:this.challenge,action:'owner',time:Date.now()};
  const signature=b64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},this.ownerKey,ENC.encode(JSON.stringify(payload))));
  await this.api('owner',{...payload,signature});this.event({kind:'owner',authorized:true});
 }
 disconnect(notifyServer=true){
  if(notifyServer&&this.connected)this.api('leave',{session:this.id}).catch(()=>{});
  ++this.generation;clearTimeout(this.syncTimer);this.peer=null;this.connected=false;this.token='';this.players.clear();this.roles.clear();this.room='';this.id='';this.pendingChats=[];this.pendingEffects=[];this.localState=null;
  this.event({kind:'disconnected'});this.updateHUD();this.status('Offline · Dein Einzelspieler-Spielstand bleibt erhalten.');
 }
 database(){return new Promise((resolve,reject)=>{const req=indexedDB.open('gcd1-owner',1);req.onupgradeneeded=()=>req.result.createObjectStore('keys');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
 async restoreOwner(){const db=await this.database();const key=await new Promise((resolve,reject)=>{const req=db.transaction('keys').objectStore('keys').get('owner');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});db.close();if(key){this.ownerKey=key;this.event({kind:'owner',authorized:true});}}
 importOwner(){this.showOwnerPicker();}
 async importOwnerText(text){
  if(typeof text!=='string'||text.length>8192)throw Error('Der Schlüssel ist zu groß oder ungültig.');
  let doc;try{doc=JSON.parse(text.trim());}catch{throw Error('Bitte den vollständigen Dateiinhalt kopieren – mit „Copy file contents“.');}
  const key=doc?.key;
  if(doc?.format!=='gcd1-owner-v1'||!key||key.x!==OWNER_PUBLIC.x||key.y!==OWNER_PUBLIC.y||key.crv!=='P-256'||typeof key.d!=='string')throw Error('Dieser Schlüssel passt nicht zu deinem Spiel.');
  const imported=await crypto.subtle.importKey('jwk',key,{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
  const test=ENC.encode(random());const signature=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},imported,test);
  if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},await this.publicKey,signature,test))throw Error('Schlüsselprüfung fehlgeschlagen.');
  const db=await this.database();await new Promise((resolve,reject)=>{const tx=db.transaction('keys','readwrite');tx.objectStore('keys').put(imported,'owner');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});db.close();
  this.ownerKey=imported;this.event({kind:'owner',authorized:true});if(this.connected)await this.proveSelf();
  this.clearOwnerPane();this.message('Besitzer angemeldet. Schlüssel bleibt in diesem Browser.');this.openChat();
 }
 clearOwnerPane(){
  if(this.ownerPane){for(const input of this.ownerPane.querySelectorAll('textarea,input'))input.value='';this.ownerPane.remove();}
  this.ownerPane=null;
 }
 closeOwner(){if(this.ownerImportBusy)return;this.clearOwnerPane();this.typing=false;this.event({kind:'typing',active:false});this.capture();}
 showOwnerPicker(){
  if(this.ownerImportBusy)return;this.clearOwnerPane();
  const pane=document.createElement('section');this.ownerPane=pane;
  pane.setAttribute('role','dialog');pane.setAttribute('aria-label','Besitzer anmelden');
  pane.style.cssText='position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(520px,calc(100vw - 24px));max-height:calc(100dvh - 32px);overflow:auto;padding:26px;border-radius:20px;background:#173343;border:1px solid #577581;pointer-events:auto;box-shadow:0 20px 80px #0009;z-index:4';
  const title=document.createElement('h2');title.textContent='Besitzer anmelden';title.style.marginTop='0';
  const info=document.createElement('p');info.textContent='Du musst keine Datei speichern. Kopiere mit „Copy file contents“ den vollständigen Schlüssel und füge ihn hier ein.';
  const label=document.createElement('label');label.htmlFor='gcd-owner-text';label.textContent='Kopierten Schlüssel hier einfügen';label.style.display='block';label.style.marginBottom='7px';
  const input=document.createElement('textarea');input.id='gcd-owner-text';input.rows=5;input.maxLength=8192;input.autocomplete='off';input.spellcheck=false;input.setAttribute('autocapitalize','off');input.setAttribute('aria-describedby','gcd-owner-note');input.placeholder='Hier mit ⌘ + V (Mac) oder Strg + V einfügen …';
  input.style.cssText='box-sizing:border-box;width:100%;resize:vertical;min-height:100px;border:1px solid #6a8795;border-radius:10px;background:#0f2430;color:#eef5f7;padding:12px;font:14px/1.45 ui-monospace,monospace;';
  const note=document.createElement('p');note.id='gcd-owner-note';note.textContent='Der Schlüssel bleibt in deinem Browser.';note.style.cssText='color:#bdd0db;font-size:14px;margin:8px 0 12px';
  const submit=document.createElement('button');submit.id='gcd-owner-submit';submit.textContent='Anmelden';submit.type='button';submit.style.cssText='width:100%;background:#edc474;color:#142c3a;border:0;font-weight:750';
  const error=document.createElement('p');error.id='gcd-owner-error';error.setAttribute('role','alert');error.style.cssText='color:#ffcca9;margin:10px 0;';error.hidden=true;
  const alternative=document.createElement('label');alternative.textContent='Oder eine vorhandene Schlüsseldatei auswählen:';alternative.htmlFor='gcd-owner-file';alternative.style.cssText='display:block;margin:18px 0 7px;font-size:14px;color:#bdd0db';
  const file=document.createElement('input');file.id='gcd-owner-file';file.type='file';file.accept='.json,application/json';file.setAttribute('aria-label','Private Schlüsseldatei auswählen');file.style.width='100%';
  const close=document.createElement('button');close.textContent='Abbrechen';close.type='button';close.style.marginTop='16px';close.onclick=()=>this.closeOwner();
  const load=async getText=>{
   if(this.ownerImportBusy)return;this.ownerImportBusy=true;submit.disabled=true;file.disabled=true;close.disabled=true;error.hidden=true;submit.textContent='Wird geprüft …';
   try{await this.importOwnerText(await getText());}
   catch(e){error.textContent=e instanceof SyntaxError?'Bitte den vollständigen Dateiinhalt einfügen.':'Anmeldung fehlgeschlagen: '+clean(e.message,140);error.hidden=false;}
   finally{this.ownerImportBusy=false;submit.disabled=false;file.disabled=false;close.disabled=false;submit.textContent='Anmelden';}
  };
  submit.onclick=()=>load(()=>input.value);
  file.onchange=()=>{const selected=file.files[0];if(!selected)return;load(()=>{if(selected.size>8192)throw Error('Datei ist zu groß.');return selected.text();});};
  pane.append(title,info,label,input,note,submit,error,alternative,file,close);this.ui.append(pane);document.exitPointerLock?.();this.typing=true;this.event({kind:'typing',active:true});input.focus();
 }
 forgetOwner(){if(this.connected)this.api('logout',{session:this.id}).catch(()=>{});this.ownerKey=null;this.special=false;this.event({kind:'special',enabled:false});this.event({kind:'owner',authorized:false});this.database().then(db=>{const tx=db.transaction('keys','readwrite');tx.objectStore('keys').delete('owner');tx.oncomplete=()=>db.close();}).catch(()=>{});this.message('Besitzer in diesem Browser abgemeldet.');}
}
globalThis.GCDOnline=new Online();
})();
