import {originalRoles,roleInfo,roleRules as R,influencePictures,shuffleRoles} from './roles.js';
import {closestVent} from './systems.js';
import {roomContains} from './rules.js';
export class RoleSystem{
 constructor(game,forcedRole='auto'){this.game=game;this.forcedRole=forcedRole;this.reset();}
 reset(){this.data=new Map();this.cases=[];this.alerts=[];this.effects=[];this.shields=new Map();this.ghosts=0;this.override=null;this.lastTime=this.game.clock();}
 enabled(){return this.game.s.rolesEnabled&&this.game.s.gameMode==='classic';}
 entry(p){if(!this.data.has(p.id))this.data.set(p.id,{id:p.role==='impostor'?'impostor':'crewmate',battery:R.scientistBattery,nextAbility:0,nextBot:0,hand:this.hand(),answers:{},notes:{}});return this.data.get(p.id);}
 hand(){return shuffleRoles(influencePictures.map(p=>p.id),this.game.rng).slice(0,6);}
 start(){this.reset();const g=this.game;if(!this.enabled())return;const crew=shuffleRoles(['scientist','engineer','tracker','noisemaker','detective','judge'],g.rng),imps=shuffleRoles(['shapeshifter','phantom','viper'],g.rng);for(const p of shuffleRoles(g.s.players,g.rng)){const d=this.entry(p);d.id=p.role==='impostor'?(imps.pop()||'impostor'):(crew.pop()||'crewmate');}
  const host=g.player(g.s.host),chosen=originalRoles.find(r=>r.id===this.forcedRole);if(host&&chosen){const d=this.entry(host);if(chosen.ghost){d.id='crewmate';d.afterDeath=chosen.id;}else if(chosen.team===host.role)d.id=chosen.id;}
 }
 effect(kind,p){this.effects.push({id:crypto.randomUUID(),kind,actor:p.id,x:p.x,z:p.z,at:this.game.clock()});this.effects=this.effects.slice(-24);}
 room(p){const map=this.game.map,r=map.rooms.reduce((a,b)=>this.game.distance(p,b)<this.game.distance(p,a)?b:a);return roomContains(r,p.x,p.z)?r.name:'Nähe '+r.name;}
 appearance(p){const d=this.entry(p);return this.enabled()&&d.disguise&&this.game.clock()>=(d.castUntil||0)&&this.game.clock()<d.shiftUntil?d.disguise:null;}
 invisible(p){return this.enabled()&&this.entry(p).invisibleUntil>this.game.clock();}
 casting(p){return this.enabled()&&(this.entry(p).castUntil||0)>this.game.clock();}
 engineer(p){return this.enabled()&&this.entry(p).id==='engineer';}
 onTask(p){if(!this.enabled())return;const d=this.entry(p);d.battery=Math.min(R.scientistBattery,d.battery+R.scientistRecharge);}
 onDeath(p,killer,body){if(!this.enabled())return;const g=this.game,now=g.clock(),d=this.entry(p);if(killer&&body){this.cases.push({id:body.id,victim:p.id,name:p.name,at:now,found:false,room:this.room(p),locations:Object.fromEntries(g.s.players.filter(q=>q.alive||q.id===p.id).map(q=>[q.id,this.room(q)]))});if(this.entry(killer).id==='viper'){body.acidAt=now;body.dissolveAt=now+R.acidTime;}if(d.id==='noisemaker')this.alerts.push({id:body.id,name:p.name,x:p.x,z:p.z,until:now+9000,kind:'noise'});}
  d.vitalsOpen=false;d.invisibleUntil=0;d.disguise=null;d.trackTarget=null;p.hiddenUntil=0;if(p.role==='crew'){const ghost=d.afterDeath||(['guardian','influencer'][this.ghosts++]||null);if(ghost){d.id=ghost;d.nextAbility=now+2000;d.hand=this.hand();d.notice={id:crypto.randomUUID(),text:'Du bist jetzt '+roleInfo(ghost).name+'. F: '+roleInfo(ghost).power,at:now};}}
 }
 onMeeting(body){if(!this.enabled())return;this.override=null;for(const c of this.cases)c.found=true;for(const p of this.game.s.players){const d=this.entry(p);d.vitalsOpen=false;d.disguise=null;d.invisibleUntil=0;d.castUntil=0;d.engineerUntil=0;p.hiddenUntil=0;}this.shields.clear();}
 judgeResult(){const choice=this.override;if(!choice)return null;const g=this.game,j=g.player(choice.judge),p=g.player(choice.target);if(!j?.alive||!p?.alive)return null;return {ejected:p.role==='impostor'?p.id:j.id,judge:j.id,target:p.id};}
 protectKill(v,killer){const shield=this.shields.get(v.id);if(!this.enabled()||!shield||shield.until<=this.game.clock())return false;this.shields.delete(v.id);killer.nextKill=Math.max(killer.nextKill,this.game.clock()+6500);this.effect('shield',v);for(const id of [v.id,killer.id,shield.owner]){const p=this.game.player(id);if(p)this.entry(p).notice={id:crypto.randomUUID(),text:'Ein Schutzengel hat den Angriff abgewehrt.',at:this.game.clock()};}return true;}
 use(p,a){const g=this.game,now=g.clock(),d=this.entry(p);if(!this.enabled())return;const target=g.player(a.target),near=target&&g.distance(p,target)<3.4&&g.canSee(p,target),meeting=g.s.phase==='meeting';
  if(a.power==='close'){d.vitalsOpen=false;return;}
  if(a.power==='caseNote'&&d.id==='detective'){const c=this.cases.find(c=>c.id===a.caseId&&c.found);if(c)d.notes[c.id]={room:g.map.rooms.some(r=>r.name===a.room)?a.room:'',suspect:g.player(a.suspect)?.id||null,kind:['impostor','shapeshifter','phantom','viper'].includes(a.kind)?a.kind:'impostor'};return;}
  if(meeting){if(d.id==='judge'&&p.alive&&now>=g.s.meetingVoteStarts&&a.power==='judge'&&p.tasks.length>=R.judgeTasks&&!d.judgeUsed&&!this.override&&target?.alive&&target.id!==p.id){d.judgeUsed=true;this.override={judge:p.id,target:target.id};d.notice={id:crypto.randomUUID(),text:'Dein Urteil wird am Ende dieser Abstimmung ausgeführt.',at:now};}return;}
  if(g.s.phase!=='playing')return;
  if(a.power==='appear'&&d.id==='phantom'&&p.alive&&d.invisibleUntil>now){d.invisibleUntil=0;d.castUntil=now+R.castTime;d.nextAbility=now+R.phantomCooldown;this.effect('appear',p);return;}
  if(a.power==='unshift'&&d.id==='shapeshifter'&&p.alive){d.disguise=null;d.shiftUntil=0;d.castUntil=now+R.castTime;this.effect('shift',p);return;}
  if(a.power==='vitals'&&d.id==='scientist'&&d.battery>0){d.vitalsOpen=true;return;}
  if(now<d.nextAbility||this.casting(p)||g.hidden(p))return;
  if(a.power==='track'&&d.id==='tracker'&&p.alive&&near&&target.alive&&target.id!==p.id){d.trackTarget=target.id;d.trackUntil=now+R.trackTime;d.nextTrack=0;d.nextAbility=now+R.trackCooldown;return;}
  if(a.power==='shift'&&d.id==='shapeshifter'&&p.alive&&target?.alive&&target.id!==p.id){d.disguise={sourceId:target.id,name:target.name,color:target.color,cosmetic:target.cosmetic};d.shiftUntil=now+R.shiftTime;d.castUntil=now+R.castTime;d.nextAbility=now+R.shiftCooldown;this.effect('shift',p);g.ai.observe('attack',p.id,p,crypto.randomUUID());return;}
  if(a.power==='vanish'&&d.id==='phantom'&&p.alive){d.invisibleUntil=now+R.phantomTime;d.castUntil=now+R.castTime;d.nextAbility=now+R.phantomCooldown;this.effect('vanish',p);return;}
  if(a.power==='protect'&&d.id==='guardian'&&!p.alive&&near&&target.alive&&target.id!==p.id){this.shields.set(target.id,{owner:p.id,until:now+R.protectTime});d.nextAbility=now+R.protectCooldown;return;}
  if(a.power==='interrogate'&&d.id==='detective'&&p.alive&&near&&target.alive&&target.id!==p.id){const c=this.cases.find(c=>c.id===a.caseId&&c.found);if(!c)return;d.answers[c.id]??={};if(Object.keys(d.answers[c.id]).length>=R.interrogations||d.answers[c.id][target.id])return;d.answers[c.id][target.id]={name:target.name,room:c.locations[target.id]||'Unbekannt'};d.nextAbility=now+1500;return;}
  if(a.power==='refresh'&&d.id==='influencer'&&!p.alive){d.hand=this.hand();d.nextAbility=now+5000;return;}
  if(a.power==='influence'&&d.id==='influencer'&&!p.alive&&target?.alive){const pictures=[...new Set(Array.isArray(a.pictures)?a.pictures:[])].filter(id=>d.hand.includes(id)).slice(0,3);if(!pictures.length)return;this.entry(target).influence={id:crypto.randomUUID(),pictures,at:now,until:now+12000};d.nextAbility=now+R.influenceCooldown;d.hand=this.hand();return;}
 }
 enterVent(p){if(!this.engineer(p))return false;const d=this.entry(p),now=this.game.clock();if(d.engineerUntil>now&&p.hiddenUntil>now)return true;if(now<p.nextVent)return false;d.engineerUntil=now+R.engineerTime;p.hiddenUntil=d.engineerUntil;p.nextVent=now+R.engineerTime+R.engineerCooldown;return true;}
 tick(now,dt){const elapsed=Math.max(0,(now-this.lastTime)/1000);this.lastTime=now;if(!this.enabled())return;const g=this.game;this.alerts=this.alerts.filter(a=>a.until>now);this.effects=this.effects.filter(a=>now-a.at<2500);for(const [id,s]of this.shields)if(s.until<=now)this.shields.delete(id);g.s.bodies=g.s.bodies.filter(b=>!b.dissolveAt||now<b.dissolveAt||b.reported);
  for(const p of g.s.players){const d=this.entry(p);if(d.vitalsOpen&&g.s.phase==='playing'){d.battery=Math.max(0,d.battery-elapsed*1000);if(!d.battery)d.vitalsOpen=false;}
   if(d.disguise&&now>=d.shiftUntil){d.disguise=null;d.castUntil=now+R.castTime;this.effect('shift',p);}
   if(d.invisibleUntil&&now>=d.invisibleUntil){d.invisibleUntil=0;d.castUntil=now+R.castTime;this.effect('appear',p);}
   if(d.trackTarget&&now<d.trackUntil&&now>=(d.nextTrack||0)){const t=g.player(d.trackTarget);d.trackPoint=t?.alive?{id:t.id,x:t.x,z:t.z,at:now}:null;d.nextTrack=now+R.trackRefresh;}else if(now>=d.trackUntil)d.trackPoint=null;
   if(p.isBot&&g.s.phase==='playing'&&now>d.nextBot){d.nextBot=now+1800+(p.lobbySlot%5)*200;this.botAbility(p,d,now);}
  }
 }
 botAbility(p,d,now){const g=this.game,near=g.s.players.filter(q=>q.id!==p.id&&q.alive&&g.distance(p,q)<3.3&&g.canSee(p,q)),a=g.ai.agent(p);
  if(d.id==='guardian'&&!p.alive){const target=near.find(q=>q.role==='crew');if(target)this.use(p,{power:'protect',target:target.id});}
  if(d.id==='influencer'&&!p.alive){const target=g.s.players.find(q=>q.alive&&q.role==='crew');if(target)this.use(p,{power:'influence',target:target.id,pictures:d.hand.slice(0,2)});}
  if(d.id==='tracker'&&p.alive&&near.length)this.use(p,{power:'track',target:near[0].id});
  if(d.id==='scientist'&&p.alive){d.vitalsOpen=d.battery>0;}
  if(d.id==='shapeshifter'&&p.alive&&p.nextKill-now<7000&&!d.disguise&&!near.length){const target=g.s.players.find(q=>q.alive&&q.role==='crew');if(target)this.use(p,{power:'shift',target:target.id});}
  if(d.id==='phantom'&&p.alive){if(d.invisibleUntil>now&&near.length)this.use(p,{power:'appear'});else if(!d.invisibleUntil&&p.nextKill-now>9000&&near.length)this.use(p,{power:'vanish'});}
  if(d.id==='engineer'&&p.alive&&a.fleeUntil>now&&closestVent(g.systems.vents,p)){const exit=[...g.systems.vents].sort((u,v)=>g.distance(v,a.fleeFrom)-g.distance(u,a.fleeFrom))[0];if(exit)g.act(p.id,{type:'vent',target:exit.id});}
  if(d.id==='detective'&&p.alive&&near.length){const c=this.cases.find(c=>c.found);if(c)this.use(p,{power:'interrogate',target:near[0].id,caseId:c.id});}
 }
 botJudge(now){if(!this.enabled()||this.game.s.phase!=='meeting'||now<this.game.s.meetingVoteStarts+22000)return;for(const p of this.game.s.players)if(p.isBot&&p.alive&&this.entry(p).id==='judge'){const choice=this.game.ai.agent(p).mind.decision(this.game.s.players);if(choice.confidence>=90)this.use(p,{power:'judge',target:choice.target});}}
 snapshot(p){if(!this.enabled())return {specialRole:p.role==='impostor'?'impostor':'crewmate'};const g=this.game,d=this.entry(p),now=g.clock();return {specialRole:d.id,nextAbility:d.nextAbility,battery:Math.round(d.battery),vitalsOpen:!!d.vitalsOpen,vitals:d.vitalsOpen&&d.battery>0?g.s.players.map(q=>({id:q.id,name:q.name,color:q.color,alive:q.alive})):null,track:d.trackPoint&&d.trackUntil>now?{...d.trackPoint,until:d.trackUntil}:null,disguised:!!this.appearance(p),shiftUntil:d.shiftUntil||0,invisibleUntil:d.invisibleUntil||0,castUntil:d.castUntil||0,shieldUntil:this.shields.get(p.id)?.until||0,judgeReady:d.id==='judge'&&!d.judgeUsed&&p.tasks.length>=R.judgeTasks,judgeUsed:!!d.judgeUsed,judgeCharge:Math.min(R.judgeTasks,p.tasks.length),hand:d.id==='influencer'?[...d.hand]:[],influence:d.influence?.until>now?d.influence:null,notice:d.notice&&now-d.notice.at<7000?d.notice:null,cases:d.id==='detective'?this.cases.filter(c=>c.found).map(c=>({id:c.id,name:c.name,at:c.at,notes:d.notes[c.id]||{},answers:d.answers[c.id]||{},remaining:R.interrogations-Object.keys(d.answers[c.id]||{}).length})):[]};}
}
