import {TaskDispatch} from './task-dispatch.js';
import {choosePursuit} from './pursuit.js';
import {Navigation} from './navigation.js';
import {BotMind,canObserve,escapePoint} from './brain.js';
import {sillyAlibis} from './reactions.js';
import {HUNT_RULES,hunter,movementSpeed} from './modes.js';

export {crewNames as botNames} from './crew-names.js';
export class RoomBots {
 constructor(game){this.game=game;this.navigation=null;this.agents=new Map();this.meetingKey=-1;this.dispatch=new TaskDispatch();}
 reset(){this.agents.clear();this.meetingKey=-1;this.dispatch.reset();}
 agent(p){
  if(!this.agents.has(p.id))this.agents.set(p.id,{id:p.id,x:p.x,z:p.z,path:[],speed:3.4,planAt:0,work:0,goal:-1,mind:new BotMind(p.id,p.role),visible:[],senseAt:0,goalPlanAt:0,visits:new Map(),pursuit:null,targetChoice:{},fleeUntil:0,retreatUntil:0});
  return this.agents.get(p.id);
 }
 nav(){return this.navigation??=new Navigation(this.game.map.cells,this.game.obstacles,.38);}
 observe(kind,actor,point,event){
  const g=this.game;
  for(const p of g.s.players)if(p.isBot&&p.alive&&p.id!==actor&&g.distance(p,point)<12&&g.canSee(p,point))this.agent(p).mind.observe(kind,actor,g.clock()/1000,g.roomAt(point),event);
 }
 hear(speaker,text){
  const g=this.game,value=text.toLowerCase();
  const target=g.s.players.find(p=>p.id!==speaker.id&&value.includes(p.name.toLowerCase()));
  if(target)for(const p of g.s.players)if(p.isBot)this.agent(p).mind.hearClaim(speaker.id,target.id,/kill|getötet|angriff|mord/.test(value)?'attack':/vent|lüft|schacht/.test(value)?'vent':'claim');
 }
 meeting(now){
  const g=this.game,s=g.s,bots=s.players.filter(p=>p.isBot&&p.alive);
  if(this.meetingKey!==s.meetingSeq){
   this.meetingKey=s.meetingSeq;this.voteTarget=null;
   bots.forEach((p,i)=>{const a=this.agent(p);a.speakAt=s.meetingVoteStarts+1200+i*650;a.spoken=false;a.voteAt=s.meetingVoteStarts+23500+(i%5)*100;a.voted=false;});
  }
  if(now<s.meetingVoteStarts)return;
  const roster=s.players.filter(p=>p.alive);
  for(const [i,p]of bots.entries()){
   const a=this.agent(p);
   if(!a.spoken&&now>=a.speakAt){a.spoken=true;const statement=a.mind.statement(roster);g.message(p.name,statement.text+' '+sillyAlibis[i%sillyAlibis.length]);if(statement.claim)for(const b of bots)this.agent(b).mind.hearClaim(p.id,statement.claim.target,statement.claim.kind);}
  }
  if(!this.voteTarget&&now>s.meetingVoteStarts+20500){
   const ranked=roster.map(p=>({p,score:bots.reduce((n,b)=>n+this.agent(b).mind.score(p.id),0)})).sort((a,b)=>b.score-a.score);
   this.voteTarget=ranked[0]?.score?ranked[0].p.id:roster[Math.floor(g.rng()*roster.length)]?.id;
  }
  for(const p of bots){const a=this.agent(p);if(!a.voted&&now>=a.voteAt){a.voted=true;const decision=a.mind.decision(roster,{recommendation:this.voteTarget,decisive:true});g.act(p.id,{type:'vote',target:decision.target});}}
 }
 search(p,a,now){
  const g=this.game,nav=this.nav();if(a.searchRoom!==undefined&&now<a.searchUntil)return nav.nearest(g.map.rooms[a.searchRoom].x,g.map.rooms[a.searchRoom].z);
  let best=null;for(const [i,r]of g.map.rooms.entries()){const node=nav.nearest(r.x,r.z),distance=nav.distanceTo(p.x,p.z,node);if(distance<3||!Number.isFinite(distance))continue;const last=a.visits.get(i),recent=last===undefined?0:Math.max(0,45-(now-last)/1000)*1.5,crowd=[...this.agents.values()].filter(other=>other!==a&&other.searchRoom===i&&other.searchUntil>now).length*35,taskCrowd=[...this.dispatch.jobs.values()].filter(job=>g.map.tasks[job.task]?.room===r.name).length*12,score=distance+recent+crowd+taskCrowd+((i+p.lobbySlot*3)%7);if(!best||score<best.score)best={i,node,score};}
  if(!best)return null;a.searchRoom=best.i;a.searchUntil=now+5000;a.visits.set(best.i,now);return best.node;
 }
 sense(p,a,alive,now){
  const g=this.game,observer={...p,yaw:p.yaw+Math.PI},range=g.s.gameMode==='classic'?14:24;
  a.visible=alive.filter(q=>canObserve(observer,q,(u,v)=>g.canSee(u,v),range)).map(q=>({...q}));a.senseAt=now+300;
  for(const q of a.visible){const appearance=g.roles.appearance(g.player(q.id));a.mind.see(appearance?{...q,id:appearance.sourceId,name:appearance.name}:q,now/1000,g.roomAt(q));}
  if(g.s.gameMode==='classic')for(const q of a.visible){if(!q.isBot||g.distance(p,q)>4)continue;const other=this.agent(q);for(const clue of other.mind.evidence.filter(e=>['attack','vent'].includes(e.kind)&&now/1000-e.at<40).slice(-2))a.mind.hearClaim(q.id,clue.actor,clue.kind);}
 }
 update(now,dt){
  const g=this.game,s=g.s;if(s.phase==='meeting'){this.meeting(now);return;}if(s.phase!=='playing')return;
  const bots=s.players.filter(p=>p.isBot),nav=this.nav(),alive=s.players.filter(p=>p.alive&&!g.hidden(p)),hunt=s.gameMode!=='classic';
  for(const p of bots){
   if(s.phase!=='playing')break;if(!p.alive&&hunt||p.hiddenUntil>now||g.roles.casting(p))continue;
   const a=this.agent(p);a.x=p.x;a.z=p.z;a.mind.role=p.role;a.mind.lastRoom=g.roomAt(p);if(now>=a.senseAt)this.sense(p,a,alive,now);p.working=false;
   const isHunter=hunter(p);if(hunt&&isHunter&&now<s.headStartEnds)continue;
   let target=null,planDelay=1000,threat=null;
   if(isHunter){
    const victims=a.visible.filter(q=>g.player(q.id)?.alive&&!hunter(q)&&!g.hidden(g.player(q.id)));
    const rank=q=>{const witnesses=!hunt?a.visible.filter(w=>w.id!==q.id&&g.distance(w,q)<8&&g.canSee(w,q)).length:0,assigned=hunt?[...this.agents.values()].filter(other=>other!==a&&other.pursuit?.id===q.id&&now-other.pursuit.at<1200).length:0;return g.distance(p,q)+witnesses*22+assigned*6;};victims.sort((u,v)=>rank(u)-rank(v));
    const victim=choosePursuit(p,victims,a.targetChoice,now,{score:rank,rng:g.rng});if(victim){if(a.pursuit?.id!==victim.id)a.huntSince=now;a.pursuit={id:victim.id,x:victim.x,z:victim.z,at:now};
     const witnesses=!hunt?a.visible.filter(w=>w.id!==victim.id&&g.distance(w,victim)<8&&g.canSee(w,victim)).length:0,safe=hunt||witnesses===0||alive.length<=3||now-a.huntSince>18000&&witnesses<=1;
     if(g.distance(p,victim)<2.55&&p.nextKill<=now&&safe){g.act(p.id,{type:'kill',target:victim.id});a.path=[];a.pursuit=null;if(!hunt){a.retreatUntil=now+4500;a.retreatFrom={x:victim.x,z:victim.z};}if(s.phase!=='playing')break;}
     if(hunt||p.nextKill-now<3500){target=nav.nearest(victim.x,victim.z);planDelay=400;}
    }else if(a.pursuit&&now-a.pursuit.at<5000){target=nav.nearest(a.pursuit.x,a.pursuit.z);if(g.distance(p,a.pursuit)<1.2)a.pursuit=null;}
    else if(s.gameMode==='hide'&&s.finalHunt){const ping=[...(s.pings||[])].sort((u,v)=>g.distance(p,u)-g.distance(p,v))[0];if(ping)target=nav.nearest(ping.x,ping.z);}
    if(now<a.retreatUntil){this.dispatch.release(p.id);a.goal=-1;if(now>=a.planAt||!a.path.length){a.path=escapePoint(nav,p,a.retreatFrom);a.planAt=now+800;}if(a.path.length){this.move(p,a,dt,alive);continue;}}
   }else if(p.alive){
    if(!hunt){const corpse=s.bodies.find(b=>!b.reported&&g.distance(p,b)<12&&g.canSee(p,b));if(corpse){a.mind.rememberBody(corpse,now/1000);if(g.distance(p,corpse)<3){g.meeting(p,corpse.id);break;}target=nav.nearest(corpse.x,corpse.z);planDelay=600;}}
    threat=a.visible.filter(q=>(hunt?hunter(q):a.mind.score(q.id)>60)&&g.player(q.id)?.alive).sort((u,v)=>g.distance(p,u)-g.distance(p,v))[0];
    if(threat&&g.distance(p,threat)<(hunt?18:8)){a.fleeFrom={...threat};a.fleeUntil=now+3500;}else if(now<a.fleeUntil)threat=a.fleeFrom;
    if(threat&&!(target&&s.bodies.some(b=>!b.reported&&g.distance(p,b)<4))){this.dispatch.release(p.id);a.goal=-1;a.work=0;
     if(s.gameMode==='hide'&&p.ventUses>0&&now>=p.nextVent){const source=g.systems.vents.find(v=>g.distance(p,v)<2.2);if(source){const exit=[...g.systems.vents].filter(v=>v.id!==source.id).sort((u,v)=>g.distance(v,threat)-g.distance(u,threat))[0];if(exit){g.act(p.id,{type:'vent',target:exit.id});a.path=[];a.fleeUntil=0;continue;}}}
     if(now>=a.planAt||!a.path.length){a.path=escapePoint(nav,p,threat,a.visible.filter(q=>!hunter(q)),hunt?a.visible.filter(hunter):[]);a.planAt=now+700;}if(a.path.length){this.move(p,a,dt,alive);continue;}
    }
    if(!hunt&&!target){
     if(s.sabotage){const responders=bots.filter(q=>q.alive&&!hunter(q)).map(q=>({q,d:nav.distanceTo(q.x,q.z,nav.nearest(g.map.fix.x,g.map.fix.z))})).sort((u,v)=>u.d-v.d).slice(0,3);if(responders.some(r=>r.q.id===p.id)||s.sabotage-now<14000){if(g.distance(p,g.map.fix)<3.2){this.dispatch.release(p.id);a.goal=-1;a.repair=(a.repair||0)+dt;if(a.repair>=3)g.act(p.id,{type:'fix'});continue;}target=nav.nearest(g.map.fix.x,g.map.fix.z);}}
     else if(p.emergencies>0&&a.mind.decision(alive).confidence>=85){if(g.distance(p,g.map.emergency)<2.8){g.meeting(p);break;}const slots=nav.approaches(g.map.emergency.x,g.map.emergency.z);target=slots[p.lobbySlot%Math.max(1,slots.length)]||nav.nearest(g.map.emergency.x,g.map.emergency.z);}
    }
   }
   if(target){this.dispatch.release(p.id);a.goal=-1;a.work=0;}
   if(!target&&s.gameMode!=='tag'&&!(s.gameMode==='hide'&&isHunter)){
    const unfinished=g.map.tasks.map((t,i)=>({t,i})).filter(({i})=>!p.tasks.includes(i));
    if(unfinished.length){
     if(now>=a.goalPlanAt||p.tasks.includes(a.goal)){a.goalPlanAt=now+1200+(p.lobbySlot%4)*130;const previous=a.goal,visibleWorkers=a.visible.map(q=>({...q,goal:this.agents.get(q.id)?.goal}));a.goal=this.dispatch.plan(a.mind,p,g.map.tasks,p.tasks,visibleWorkers,now/1000,(t,i)=>nav.distanceTo(p.x,p.z,nav.nearest(t.x,t.z)),a.goal);if(a.goal!==previous){a.path=[];a.planAt=0;a.work=0;a.searchUntil=0;}}
     this.dispatch.touch(p.id,now/1000);
     const task=g.map.tasks[a.goal];if(task){if(g.distance(p,task)<2.6){a.work+=dt;p.working=true;a.path=[];if(a.work>=6){g.act(p.id,{type:'task',index:a.goal});this.dispatch.finish(p.id,now/1000);a.work=0;a.goal=-1;a.goalPlanAt=now+600;}continue;}
      const slots=nav.approaches(task.x,task.z),reserved=[...this.agents.values()].filter(other=>other!==a&&other.goal===a.goal).map(other=>other.slot);const candidate=[...slots].sort((u,v)=>g.distance(p,u)+(reserved.includes(u.k)?7:0)-g.distance(p,v)-(reserved.includes(v.k)?7:0))[0];a.slot=candidate?.k;target=candidate||nav.nearest(task.x,task.z);}
    }
   }
   if(now>=a.planAt||!a.path.length){target??=this.search(p,a,now);if(target){a.path=nav.path(p.x,p.z,target,[],{crowd:alive.filter(q=>q.id!==p.id&&g.distance(p,q)<4)});a.planAt=now+planDelay;}else a.path=[];}
   const before={x:p.x,z:p.z};this.move(p,a,dt,alive);a.stuck=a.path.length&&g.distance(before,p)<dt*.1?(a.stuck||0)+dt:0;if(a.stuck>1){a.path=[];a.planAt=0;a.searchUntil=0;a.stuck=0;}
  }
 }

 move(p,a,dt,neighbors){
  const g=this.game;a.speed=g.s.gameMode==='classic'?(hunter(p)?4.8:3.6):movementSpeed(g.s.gameMode,p.role,g.s.finalHunt)*(g.s.gameMode==='hide'&&hunter(p)?.94:.96);
  this.nav().move(a,dt,neighbors);p.x=a.x;p.z=a.z;if(Number.isFinite(a.yaw))p.yaw=a.yaw-Math.PI;
 }
}
