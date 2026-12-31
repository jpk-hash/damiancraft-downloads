import {RoleSystem} from './role-system.js';
import {roleInfo,originalRoles} from './roles.js';
import {cosmeticId} from './economy.js';
import {waitingSpawn,waitingFree,waitingSegment} from './lobby.js';
import {shipSystems,closestVent} from './systems.js';
import {MEETING_MS,MEETING_INTRO_MS,tallyVotes} from './meeting.js';
import {buildMap,canWalk} from './rules.js';
import {modeId,HUNT_RULES,hunter,movementSpeed,mapObstacles} from './modes.js';
import {RoomBots} from './room-bots.js';
import {crewName} from './crew-names.js';

export const suitColors=[0xf15e6c,0x64bdf4,0xa3d861,0xf1cd61,0xb39aee,0xef96bc,0xf49c61,0x81dbcb];
const extraColors=[0xffffff,0x699052,0x95684e,0xdc424a,0xd5a7e0,0x70b9a5,0xecad66];
const clean=v=>String(v||'Spieler').trim().replace(/[<>\x00-\x1f]/g,'').slice(0,16)||'Spieler';
export class RoomGame {
 constructor(hostId,name,color,map='skeld',clock=()=>Date.now(),rng=Math.random,options={}){
  this.clock=clock;this.rng=rng;this.events=[];this.map=buildMap(map);this.systems=shipSystems(this.map);this.obstacles=mapObstacles(this.map,this.systems);this.lastTick=clock();this.ticking=false;
  this.forcedHostRole=options.rolesEnabled&&modeId(options.gameMode)==='classic'&&originalRoles.some(r=>r.id===options.specialRole)?roleInfo(options.specialRole).team:options.hostRole;this.ai=new RoomBots(this);
  this.s={sessionId:crypto.randomUUID(),expectedPlayers:Math.min(8,Math.max(1,Math.floor(Number(options.expectedPlayers)||3))),botCount:Math.min(14,Math.max(0,Math.floor(Number(options.botCount)||0))),gameMode:modeId(options.gameMode),rolesEnabled:options.rolesEnabled===true,phase:'lobby',map:this.map.id,host:hostId,players:[],bodies:[],chat:[],sabotage:0,meetingEnds:0,votes:{},winner:null,result:'',round:0,pings:[]};
  this.roles=new RoleSystem(this,options.specialRole);this.add(hostId,name,color,options.cosmetic);
 }
 humans(){return this.s.players.filter(p=>!p.isBot);}
 player(id){return this.s.players.find(p=>p.id===id);}
 add(id,name,color,cosmetic='none'){
  if(this.s.phase!=='lobby')throw Error('Die Runde läuft bereits.');
  if(this.player(id))return;
  if(this.humans().length>=8)throw Error('Die Lobby ist voll (8 Spieler).');
  const humans=this.humans(),used=humans.map(p=>p.color),c=suitColors.includes(color)&&!used.includes(color)?color:suitColors.find(c=>!used.includes(c));
  const occupied=new Set(humans.map(p=>p.lobbySlot)),slot=Array.from({length:8},(_,i)=>i).find(i=>!occupied.has(i));
  this.s.players.push(this.makePlayer(id,clean(name),c,slot,false,cosmetic));this.s.expectedPlayers=Math.max(this.s.expectedPlayers,humans.length+1);this.syncBots();
 }
 makePlayer(id,name,color,slot,isBot,cosmetic='none'){
  return {id,name,color,cosmetic:cosmeticId(cosmetic),isBot,ready:isBot,lobbySlot:slot,...waitingSpawn(slot),yaw:0,alive:true,tasks:[],role:'crew',lastMove:this.clock(),nextKill:0,nextVent:0,ventUses:HUNT_RULES.ventUses,emergencies:1};
 }
 syncBots(){
  const humans=this.humans(),count=Math.min(this.s.botCount,15-humans.length),old=new Map(this.s.players.filter(p=>p.isBot).map(p=>[p.id,p]));
  this.s.players=[...humans];const colors=[...suitColors,...extraColors],used=new Set(humans.map(p=>p.color)),slots=new Set(humans.map(p=>p.lobbySlot));
  for(let i=0;i<count;i++){
   const id='bot:'+i,slot=Array.from({length:15},(_,j)=>j).find(j=>!slots.has(j));slots.add(slot);
   const color=colors.find(c=>!used.has(c))??colors[i%colors.length];used.add(color);
   const name=crewName(i,this.s.players.map(p=>p.name));
   const p=old.get(id)||this.makePlayer(id,name,color,slot,true,['none','cap','sprout','cheese','flower','crown'][i%6]);
   Object.assign(p,{lobbySlot:slot,name,color,ready:true,...waitingSpawn(slot)});this.s.players.push(p);
  }
  this.s.actualBots=count;
 }
 remove(id){this.s.players=this.s.players.filter(p=>p.id!==id);if(this.s.phase==='lobby')this.syncBots();if(this.s.phase==='meeting')this.resolveMeeting();this.checkWin();}
 message(name,text){this.s.chat.push({name:clean(name),text:String(text||'').replace(/[<>\x00-\x1f]/g,'').slice(0,180)});if(this.s.chat.length>35)this.s.chat.shift();}
 roomAt(p){return this.map.rooms.reduce((a,b)=>this.distance(p,b)<this.distance(p,a)?b:a).name;}
 distance(p,q){return Math.hypot(p.x-q.x,p.z-q.z);}
 canSee(p,q){if(q.id&&this.player(q.id)&&this.roles.invisible(q))return false;const n=Math.max(1,Math.ceil(this.distance(p,q)/.2));for(let i=0;i<=n;i++){const t=i/n;if(!canWalk(this.map.cells,p.x+(q.x-p.x)*t,p.z+(q.z-p.z)*t))return false;}return true;}
 hidden(p){return p.hiddenUntil>this.clock()||this.roles.invisible(p);}
 finalHunt(){return this.s.gameMode==='hide'&&this.s.huntEnds-this.clock()<=HUNT_RULES.finalMs;}
 start(id){
  if(id!==this.s.host)throw Error('Nur der Gastgeber kann starten.');
  if(this.s.phase!=='lobby')throw Error('Die Runde läuft bereits.');
  if(this.s.players.length<3)throw Error('Mindestens 3 Spieler werden gebraucht. Füge Bots hinzu.');
  if(this.humans().length<this.s.expectedPlayers)throw Error(`Warte auf alle ${this.s.expectedPlayers} Spieler.`);
  if(this.humans().some(p=>!p.ready))throw Error('Alle Spieler müssen BEREIT drücken.');
  const s=this.s,now=this.clock();s.phase='reveal';s.revealEnds=now+3600;s.round++;s.bodies=[];this.events=[];s.sabotage=0;s.winner=null;s.chat=[];s.result='';s.votes={};s.finalHunt=false;s.pings=[];s.pingAt=0;
  s.headStartEnds=s.revealEnds+(s.gameMode==='tag'?HUNT_RULES.tagHeadStartMs:HUNT_RULES.headStartMs);s.huntEnds=s.revealEnds+HUNT_RULES.roundMs;
  let imp=Math.floor(this.rng()*s.players.length);
  if(this.forcedHostRole==='impostor')imp=s.players.findIndex(p=>p.id===s.host);
  if(this.forcedHostRole==='crew'&&s.players[imp]?.id===s.host)imp=(imp+1)%s.players.length;
  this.ai.reset();
  s.players.forEach((p,i)=>{
   const role=i===imp?'impostor':'crew',spread=s.gameMode!=='classic'&&role==='crew',room=this.map.rooms[(i*3+1)%this.map.rooms.length];
   let x=spread?room.x:this.map.spawn.x+(i%3-1)*1.1,z=spread?room.z+2:this.map.spawn.z+Math.floor(i/3)*.7;
   if(s.actualBots||s.gameMode!=='classic'){const spawn=this.ai.nav().nearest(x,z);x=spawn.x;z=spawn.z;}
   Object.assign(p,{role,alive:true,tasks:[],x,z,yaw:0,nextKill:s.gameMode==='classic'?s.revealEnds+18000:s.headStartEnds,lastMove:now,emergencies:1,transportSeq:0,nextVent:0,ventUses:HUNT_RULES.ventUses,hiddenUntil:0,infectedAt:role==='impostor'?s.revealEnds:0,working:false});
  });this.roles.start();
 }
 meeting(p,body){
  if(this.s.gameMode!=='classic')throw Error('In diesem Modus gibt es keine Meetings.');
  if(!p.alive)throw Error('Geister dürfen keine Sitzung starten.');
  if(body){const b=this.s.bodies.find(b=>b.id===body&&!b.reported);if(!b||this.distance(p,b)>3.2)throw Error('Keine Leiche in Reichweite.');b.reported=true;}
  else {if(p.emergencies<1||this.distance(p,this.map.emergency)>3)throw Error('Kein Notfallknopf in Reichweite oder bereits benutzt.');if(this.s.sabotage)throw Error('Zuerst die Sabotage reparieren.');p.emergencies--;}
  const s=this.s;s.phase='meeting';s.meetingStarted=this.clock();s.meetingVoteStarts=this.clock()+MEETING_INTRO_MS;s.meetingEnds=s.meetingVoteStarts+MEETING_MS;s.meetingSeq=(s.meetingSeq||0)+1;s.meetingInfo={reporter:p.id,kind:body?'body':'emergency',victim:body?s.bodies.find(b=>b.id===body)?.player:null};s.votes={};this.roles.onMeeting(body);s.result=body?'Leiche gemeldet.':'Notfallsitzung.';this.message('Bordcomputer',p.name+' hat die Sitzung gestartet. Diskutiert und stimmt ab.');
 }
 resolveMeeting(){
  const s=this.s;if(s.phase!=='meeting'||this.clock()<s.meetingEnds)return;
  const {counts,ejected:ballot}=tallyVotes(s.players,s.votes),override=this.roles.judgeResult(),ejected=override?.ejected||ballot;let result='Niemand wurde rausgeworfen.';
  if(ejected){const p=this.player(ejected);if(p?.alive){p.alive=false;this.roles.onDeath(p,null,null);result=(override?'Richterurteil: ':'')+p.name+' wurde rausgeworfen. '+(hunter(p)?'Es war der Impostor!':'Unschuldig.');}}
  s.voteResult=counts;s.phase='playing';s.result=result;s.bodies.forEach(b=>b.reported=true);if(s.sabotage)s.sabotage+=this.clock()-s.meetingStarted;
  for(const p of s.players){p.nextKill=Math.max(p.nextKill,this.clock()+12000);p.lastMove=this.clock();}
  this.message('Bordcomputer',result);this.checkWin();
 }
 checkWin(){
  const s=this.s;if(!['playing','meeting'].includes(s.phase))return;
  const alive=s.players.filter(p=>p.alive),imps=alive.filter(hunter),crew=alive.filter(p=>!hunter(p));
  if(s.gameMode!=='classic'){
   if(!crew.length)this.end('impostor',s.gameMode==='tag'?'Alle wurden angesteckt! Die Fänger gewinnen.':'Alle Versteckten wurden gefunden.');
   else if(!imps.length)this.end('crew','Kein Fänger mehr an Bord.');
   else if(this.clock()>=s.huntEnds)this.end('crew','Zeit abgelaufen! Die Überlebenden gewinnen.');
   return;
  }
  if(!imps.length)this.end('crew','Der Impostor wurde entlarvt.');
  else if(crew.length<=imps.length)this.end('impostor','Der Impostor hat die Crew übernommen.');
  else {const workers=s.players.filter(p=>!hunter(p));if(workers.length&&workers.every(p=>p.tasks.length===4))this.end('crew','Alle Aufgaben erledigt. Schiff gerettet!');}
 }
 end(winner,result){this.s.phase='ended';this.s.winner=winner;this.s.result=result;this.s.sabotage=0;}
 tick(){
  if(this.ticking)return;this.ticking=true;
  try{
   const now=this.clock(),s=this.s,dt=Math.max(0,Math.min(.25,(now-this.lastTick)/1000));this.lastTick=now;
   if(s.phase==='reveal'&&now>=s.revealEnds){s.phase='playing';for(const p of s.players)p.lastMove=now;this.checkWin();}
   if(s.phase==='playing'&&s.gameMode!=='classic'){
    s.finalHunt=this.finalHunt();
    if(s.finalHunt&&now>=(s.pingAt||0)){s.pings=s.players.filter(p=>p.alive&&!hunter(p)).map(p=>({id:p.id,x:p.x,z:p.z}));s.pingAt=now+5000;}
    this.checkWin();
   }
   this.roles.tick(now,dt);if(s.phase==='meeting')this.roles.botJudge(now);if(s.actualBots&&dt>0)this.ai.update(now,dt);
   if(s.phase==='meeting'&&now>=s.meetingEnds)this.resolveMeeting();
   if(s.phase==='playing'&&s.sabotage&&now>s.sabotage)this.end('impostor','Der Reaktor wurde nicht rechtzeitig repariert.');
  }finally{this.ticking=false;}
 }
 act(id,a){
  this.tick();const p=this.player(id),s=this.s,now=this.clock();if(!p)throw Error('Du bist nicht in dieser Lobby.');if(!a||typeof a.type!=='string')return;
  if(a.type==='start')return this.start(id);
  if(a.type==='lobby'){
   if(id!==s.host||s.phase!=='ended')return;s.phase='lobby';s.winner=null;this.events=[];this.ai.reset();this.roles.reset();s.pings=[];
   for(const p of s.players)Object.assign(p,{ready:!!p.isBot,alive:true,hiddenUntil:0,...waitingSpawn(p.lobbySlot),lastMove:now});this.syncBots();return;
  }
  if(s.phase==='lobby'){
   if(a.type==='ready'){p.ready=a.ready===true;return;}
   if(a.type==='settings'){
    if(id!==s.host)return;
    const count=Number(a.expectedPlayers);if(Number.isInteger(count)&&count>=1&&count<=8&&count>=this.humans().length)s.expectedPlayers=count;
    const botCount=Number(a.botCount);if(Number.isInteger(botCount)&&botCount>=0&&botCount<=14){s.botCount=botCount;this.syncBots();}
    if(typeof a.gameMode==='string')s.gameMode=modeId(a.gameMode);if(typeof a.rolesEnabled==='boolean')s.rolesEnabled=a.rolesEnabled;return;
   }
   if(a.type==='cosmetic'){p.cosmetic=cosmeticId(a.id);return;}
   if(a.type==='move'){
    const dt=Math.min(1,Math.max(0,(now-p.lastMove)/1000));if(Number.isFinite(a.x)&&Number.isFinite(a.z)&&this.distance(p,a)<=5.5*dt+.3&&waitingFree(a.x,a.z)&&waitingSegment(p.x,p.z,a.x,a.z)){p.x=a.x;p.z=a.z;}p.lastMove=now;if(Number.isFinite(a.yaw))p.yaw=a.yaw;return;
   }
  }
  if(a.type==='chat'){
   if(!['lobby','meeting'].includes(s.phase)||(!p.alive&&s.phase==='meeting')||(s.phase==='meeting'&&now<s.meetingVoteStarts))return;
   if(p.lastChat&&now-p.lastChat<700)return;p.lastChat=now;this.message(p.name,a.text);if(s.phase==='meeting')this.ai.hear(p,String(a.text||''));return;
  }
  if(a.type==='vote'){
   if(s.phase!=='meeting'||now<s.meetingVoteStarts||!p.alive||Object.hasOwn(s.votes,id))return;
   if(a.target!=='skip'&&!this.player(a.target)?.alive)return;s.votes[id]=a.target;this.resolveMeeting();return;
  }
  if(a.type==='ability')return this.roles.use(p,a);
  if(s.phase!=='playing')return;
  if(a.type==='move'){
   const dt=Math.min(1,Math.max(0,(now-p.lastMove)/1000)),speed=movementSpeed(s.gameMode,p.role,s.finalHunt);
   const headBlocked=s.gameMode!=='classic'&&hunter(p)&&now<s.headStartEnds;
   if(!headBlocked&&!(p.hiddenUntil>now)&&!this.roles.casting(p)&&Number.isFinite(a.x)&&Number.isFinite(a.z)&&this.distance(p,a)<=(speed+.3)*dt+.3&&canWalk(this.map.cells,a.x,a.z,.2)){
    const steps=Math.max(1,Math.ceil(this.distance(p,a)/.15));let clear=true;for(let i=1;i<=steps;i++){const t=i/steps;if(!canWalk(this.map.cells,p.x+(a.x-p.x)*t,p.z+(a.z-p.z)*t,.2)){clear=false;break;}}
    if(clear){p.x=a.x;p.z=a.z;}
   }
   p.lastMove=now;if(Number.isFinite(a.yaw))p.yaw=a.yaw;return;
  }
  if(a.type==='task'){
   const task=this.map.tasks[a.index];if(s.gameMode==='tag'||!task||this.hidden(p)||!p.alive&&s.gameMode!=='classic')return;
   if(!hunter(p)&&!p.tasks.includes(a.index)&&this.distance(p,task)<3.5){p.tasks.push(a.index);this.roles.onTask(p);if(s.gameMode==='hide')s.huntEnds=Math.max(now,s.huntEnds-HUNT_RULES.taskReductionMs);this.checkWin();}return;
  }
  if(!p.alive)return;
  if(a.type==='exitVent'){p.hiddenUntil=0;if(this.roles.engineer(p))this.roles.entry(p).engineerUntil=0;return;}
  if(a.type==='vent'){
   const source=closestVent(this.systems.vents,p),target=this.systems.vents.find(v=>v.id===a.target),hiding=s.gameMode==='hide'&&!hunter(p),engineer=this.roles.engineer(p),inside=engineer&&this.roles.entry(p).engineerUntil>now&&p.hiddenUntil>now;
   if(s.gameMode==='tag'||(!hiding&&!hunter(p)&&!engineer)||s.gameMode==='hide'&&hunter(p)||!source||!target||(!engineer&&source.id===target.id)||(!inside&&p.nextVent>now)||(this.hidden(p)&&!inside)||!canWalk(this.map.cells,target.x,target.z,.3)||hiding&&p.ventUses<=0)return;
   if(engineer&&!this.roles.enterVent(p))return;const engineerCooldown=p.nextVent;p.x=target.x;p.z=target.z;p.lastMove=now;p.transportSeq=(p.transportSeq||0)+1;p.nextVent=engineer?engineerCooldown:now+(hiding?HUNT_RULES.ventCooldownMs:8000);p.nextKill=Math.max(p.nextKill,now+2500);
   if(hiding){p.ventUses--;p.hiddenUntil=now+HUNT_RULES.ventHideMs;}else if(!this.roles.enabled())this.ai.observe('vent',p.id,p,crypto.randomUUID());return;
  }
  if(a.type==='kill'){
   const v=this.player(a.target);if(!hunter(p)||this.hidden(p)||this.roles.casting(p)||p.nextKill>now||!v?.alive||hunter(v)||this.hidden(v)||s.gameMode!=='classic'&&now<s.headStartEnds||this.distance(p,v)>2.8||!this.canSee(p,v))return;
   if(this.roles.protectKill(v,p))return;const eventId=crypto.randomUUID();
   if(s.gameMode==='tag'){
    Object.assign(v,{role:'impostor',infectedAt:now,nextKill:now+HUNT_RULES.tagGraceMs});p.nextKill=now+900;this.ai.agent(v).path=[];
    this.events.push({id:eventId,kind:'infect',killer:p.id,victim:v.id,x:v.x,z:v.z,at:now});this.message('Bordcomputer',v.name+' ist jetzt ebenfalls Fänger!');
   }else {
    v.alive=false;p.nextKill=now+(s.gameMode==='hide'?1600:25000);s.bodies.push({id:eventId,player:v.id,name:v.name,color:v.color,x:v.x,z:v.z,reported:false});this.events.push({id:eventId,kind:'kill',killer:p.id,victim:v.id,x:v.x,z:v.z,at:now});this.roles.onDeath(v,p,s.bodies.at(-1));this.ai.observe('attack',this.roles.appearance(p)?.sourceId||p.id,v,eventId);
   }
   this.events=this.events.slice(-20);this.checkWin();return;
  }
  if(s.gameMode!=='classic')return;
  if(a.type==='sabotage'){if(hunter(p)&&!s.sabotage&&(!p.nextSab||now>p.nextSab)){s.sabotage=now+55000;p.nextSab=now+80000;}return;}
  if(a.type==='fix'){if(s.sabotage&&this.distance(p,this.map.fix)<3.3)s.sabotage=0;return;}
  if(a.type==='meeting')return this.meeting(p,a.body);
 }
 snapshot(id){
  this.tick();const s=this.s,me=this.player(id),now=this.clock();
  const events=this.events.filter(e=>now-e.at<4000).map(e=>{const visible=me&&(me.id===e.killer||me.id===e.victim||this.distance(me,e)<8&&this.canSee(me,e));return {id:e.id,kind:e.kind,at:e.at,victim:e.victim,x:e.x,z:e.z,...(visible?{killer:e.killer}:{})};});
  const players=s.players.map(p=>{const appearance=s.phase==='playing'?this.roles.appearance(p):null;return {id:p.id,name:appearance?.name||p.name,color:appearance?.color??p.color,cosmetic:appearance?.cosmetic||p.cosmetic,isBot:!!p.isBot,ready:p.ready,x:p.x,z:p.z,yaw:p.yaw,alive:p.alive,hidden:this.hidden(p),working:!!p.working,completed:p.tasks.length,slimy:s.gameMode!=='classic'&&hunter(p)&&p.alive&&!appearance,...(s.gameMode!=='classic'?{hunter:hunter(p),infectedAt:p.infectedAt}:{}),...(s.phase==='ended'?{role:p.role,specialRole:this.roles.snapshot(p).specialRole}:{})};});
  return {...s,players,pings:s.gameMode==='hide'&&me&&hunter(me)&&s.finalHunt?s.pings:[],events,me:me?{id:me.id,role:me.role,alive:me.alive,tasks:[...me.tasks],nextKill:me.nextKill,transportSeq:me.transportSeq||0,nextVent:me.nextVent||0,ventUses:me.ventUses,hiddenUntil:me.hiddenUntil,infectedAt:me.infectedAt,emergencies:me.emergencies,...this.roles.snapshot(me)}:null,roleAlerts:this.roles.enabled()?this.roles.alerts:[],roleEffects:this.roles.enabled()?this.roles.effects.filter(e=>me&&this.distance(me,e)<18&&this.canSee(me,e)):[],now,votes:Object.keys(s.votes),voted:!!(me&&Object.hasOwn(s.votes,me.id))};
 }
}
