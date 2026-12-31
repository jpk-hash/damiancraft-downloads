import {MeetingReactions,sillyAlibis} from './reactions.js';
import {BotMind} from './brain.js';
export const MEETING_MS=30000;
export const MEETING_INTRO_MS=2400;
const clean=(text,max=180)=>String(text??'').replace(/[<>\x00-\x1f]/g,'').trim().slice(0,max);
export function tallyVotes(players,votes){const alive=players.filter(p=>p.alive!==false),valid=new Set(alive.map(p=>p.id)),counts={};for(const p of alive){const chosen=votes[p.id],target=chosen==='skip'||valid.has(chosen)?chosen:'skip';counts[target]=(counts[target]||0)+1;}const ranked=Object.entries(counts).sort((a,b)=>b[1]-a[1]);const winner=ranked.length&&(ranked.length===1||ranked[0][1]>ranked[1][1])?ranked[0][0]:null;return {counts,ejected:winner&&winner!=='skip'?winner:null,tied:ranked.length>1&&ranked[0][1]===ranked[1][1]};}
export class SoloMeeting {
 constructor(players,now,rng=Math.random,context={}){
  this.players=players;this.rng=rng;this.context=context;
  for(const p of players)if(p.id!=='you'){
   p.brain??=new BotMind(p.id,p.isImpostor?'impostor':'crew');p.brain.lastRoom=p.room||p.brain.lastRoom;
   if(p.suspect&&!p.brain.evidence.some(e=>e.actor===p.suspect&&['attack','vent'].includes(e.kind)))p.brain.observe('attack',p.suspect,0,p.room);
  }
  this.started=now;this.ends=now+MEETING_MS;this.serial=0;this.reactions=new MeetingReactions(players,now,rng);
  this.votes={};this.chat=[];this.finished=false;this.lastChat=-Infinity;this.replies=[];
  this.publicClaims=new Map();this.alibis=new Map();this.recommendation=null;this.reviewed=false;this.consensus=false;
  this.decisive=rng()<.94;this.tieBreak=new Map(players.map(p=>[p.id,rng()]));
  const bots=players.filter(p=>p.id!=='you'&&p.alive!==false),n=Math.max(1,bots.length-1);
  this.pending=bots.map((p,i)=>({id:p.id,speakAt:now+1100+i/n*10800+rng()*150,voteAt:now+23500+Math.floor(i/5)*300+(i%5)*60,spoken:false,voted:false}));
 }
 addMessage(name,text,extra={}){const value=clean(text);if(!value)return;this.chat.push({name:clean(name,16),text:value,id:++this.serial,...extra});if(this.chat.length>60)this.chat.shift();}
 spreadClaim(reporter,target,kind){
  if(reporter===target||!this.players.some(p=>p.id===target&&p.alive!==false))return;
  const weights={attack:82,vent:78,scanner:78,contradiction:40,body:24,claim:18,alibi:-18},key=reporter+':'+target,weight=weights[kind]||18,old=this.publicClaims.get(key);
  if(!old||Math.abs(weight)>Math.abs(old.weight))this.publicClaims.set(key,{reporter,target,kind,weight});
  for(const p of this.players)if(p.id!=='you')p.brain.hearClaim(reporter,target,kind);
 }
 recordAlibi(player,room){
  this.alibis.set(player.id,room);const now=this.context.worldTime;if(!Number.isFinite(now))return;
  for(const witness of this.players){if(witness.id==='you'||witness.id===player.id)continue;const contradiction=witness.brain.verifyAlibi(player.id,room,now);
   if(contradiction){this.spreadClaim(witness.id,player.id,'contradiction');this.addMessage(witness.name,`Moment, ${player.name}: Ich habe dich gerade in ${witness.brain.sightings.get(player.id).room} gesehen. Dein Alibi passt nicht.`);}
  }
 }
 send(text,now){
  if(this.finished||now<this.started||now>=this.ends||now-this.lastChat<650||!this.players.some(p=>p.id==='you')||!clean(text))return false;
  this.lastChat=now;this.addMessage(this.players.find(p=>p.id==='you').name,text);
  const value=clean(text).toLowerCase(),others=this.players.filter(p=>p.id!=='you'),mentioned=others.find(p=>new RegExp('(^|[^a-zäöüß])'+p.name.toLowerCase()+'([^a-zäöüß]|$)','i').test(value));
  if(mentioned){
   const kind=/scanner|scan|ausweis/.test(value)?'scanner':/lüft|schacht|vent/.test(value)?'vent':/angriff|töt|getötet|mord|erwischt|kill/.test(value)?'attack':/bei mir|zusammen|alibi/.test(value)?'alibi':'claim';
   if(!/nicht .{0,12}(töt|angriff|lüft|schacht)/.test(value)){this.spreadClaim('you',mentioned.id,kind);if(['attack','vent','scanner'].includes(kind))this.reactions.accused(mentioned,now);}
  }
  const statedRoom=[...new Set(this.players.map(p=>p.room).filter(Boolean))].find(room=>value.includes(room.toLowerCase()));
  if(statedRoom&&/ich|war|bin/.test(value))this.recordAlibi(this.players.find(p=>p.id==='you'),statedRoom);
  const speaker=mentioned||others[Math.floor(this.rng()*others.length)];
  if(speaker){let answer;if(/wo|wart|where/.test(value))answer=`Ich war in ${speaker.room||'der Cafeteria'}.`;else if(speaker.brain.accusers.has('you'))answer=`Ich widerspreche. Meine letzte Station war ${speaker.room||'die Cafeteria'}. Welche Beobachtung meinst du genau?`;else answer=speaker.brain.statement(this.players).text;this.replies.push({at:now+1000+this.rng()*700,name:speaker.name,text:answer});}
  if(this.consensus)this.chooseRecommendation();return true;
 }
 chooseRecommendation(){
  const claims=[...this.publicClaims.values()],base=id=>claims.filter(c=>c.target===id).reduce((n,c)=>n+c.weight,0);
  const ranked=this.players.filter(p=>p.alive!==false).map(p=>{
   let score=0;for(const c of claims)if(c.target===p.id)score+=c.weight*(base(c.reporter)>=60?.25:1);
   // Weak location clues and tied rankings are explicitly a risk vote, never a fabricated sighting.
   if(this.context.bodyRoom&&this.alibis.get(p.id)===this.context.bodyRoom)score+=8;
   return {id:p.id,score,tie:this.tieBreak.get(p.id)||0};
  }).sort((a,b)=>b.score-a.score||b.tie-a.tie||a.id.localeCompare(b.id));
  this.recommendation=ranked[0]?.id||null;this.recommendationScore=ranked[0]?.score||0;return this.recommendation;
 }
 review(){
  this.reviewed=true;
  // Give late witnesses a chance to answer accusations after every opening statement was heard.
  const speakers=this.players.filter(p=>p.id!=='you').map(p=>({p,choice:p.brain.decision(this.players)})).filter(v=>v.choice.target!=='skip'&&v.choice.reason!=='pressure').sort((a,b)=>b.choice.confidence-a.choice.confidence);
  for(const {p}of speakers.slice(0,3)){const statement=p.brain.statement(this.players);this.addMessage(p.name,statement.text);if(statement.claim)this.spreadClaim(p.id,statement.claim.target,statement.claim.kind);}
 }
 buildConsensus(){
  this.consensus=true;this.chooseRecommendation();const target=this.players.find(p=>p.id===this.recommendation);
  if(target&&this.decisive)this.addMessage('Crew-Diskussion',this.recommendationScore>=40?`Der Hauptverdacht liegt bei ${target.name}. Das Kartoffel-Komitee stimmt gemeinsam ab. Beweise zuerst, Quatsch danach.`:`Keine sichere Spur. Die Crew will trotzdem handeln: ${target.name} steht unter Verdacht. Das kann ein Fehler sein.`);
  else this.addMessage('Crew-Diskussion','Die Aussagen sind zu unklar. Heute bleiben die meisten vorsichtig.');
 }
 vote(id,target,now){if(this.finished||now<this.started||now>=this.ends||Object.hasOwn(this.votes,id)||!this.players.some(p=>p.id===id&&p.alive!==false)||(target!=='skip'&&!this.players.some(p=>p.id===target&&p.alive!==false)))return false;this.votes[id]=target;return true;}
 tick(now){
  if(this.finished||now<this.started)return null;
  for(const reaction of this.reactions.due(now,this.ends))this.addMessage(reaction.name,reaction.text,{kind:reaction.kind,mood:reaction.mood,actor:reaction.actor});
  for(let i=this.replies.length-1;i>=0;i--)if(now>=this.replies[i].at){const r=this.replies.splice(i,1)[0];this.addMessage(r.name,r.text);}
  for(const pending of this.pending)if(now>=pending.speakAt&&!pending.spoken){pending.spoken=true;const player=this.players.find(p=>p.id===pending.id);this.recordAlibi(player,player.room||player.brain.lastRoom);const statement=player.brain.statement(this.players);const opening=player.room&&!statement.text.startsWith('Ich war in ')?`Ich war in ${player.room}. `:'';const quip=sillyAlibis[this.players.indexOf(player)%sillyAlibis.length];this.addMessage(player.name,opening+statement.text+' '+quip);if(statement.claim)this.spreadClaim(player.id,statement.claim.target,statement.claim.kind);}
  if(now>=this.started+15000&&!this.reviewed)this.review();
  if(now>=this.started+20500&&!this.consensus)this.buildConsensus();
  for(const pending of this.pending)if(now>=pending.voteAt&&!pending.voted){pending.voted=true;const player=this.players.find(p=>p.id===pending.id),decision=player.brain.decision(this.players,{recommendation:this.recommendation,decisive:this.decisive});player.voteReason=decision.reason;this.vote(player.id,decision.target,Math.min(now,this.ends-1));if(this.decisive&&decision.target===this.recommendation&&this.pending.indexOf(pending)%5===0){const name=this.players.find(p=>p.id===decision.target)?.name;this.addMessage(player.name,`Ich bin auch für ${name}. Der Helm hat entschieden. Alle im Kartoffel-Team mitkommen!`);}}
  if(now>=this.ends){this.finished=true;return tallyVotes(this.players,this.votes);}return null;
 }
 seconds(now){return Math.min(30,Math.max(0,Math.ceil((this.ends-now)/1000)));}
}
