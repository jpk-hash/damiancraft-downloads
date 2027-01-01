'use strict';
const {randomBytes,randomInt}=require('node:crypto');
const {WebSocketServer}=require('ws');
const {normalizeLook}=require('./looks.cjs');
const GAME_DEFS={
 'neon-volley':{route:'arcade',max:6,ranked:true},
 'rift-arena':{route:'duo',max:6,ranked:true},'geo-trail':{route:'duo',max:6,ranked:true},'stuble-guys':{route:'stuble',max:6,ranked:true},
 'shopping-cart-chaos':{route:'cart',max:6,ranked:true},'cheese-heist':{route:'cheese',max:6,ranked:true},
 'fang-mich':{route:'fang',max:6,ranked:false},'teppan-chaos':{route:'teppan',max:6,ranked:true},
 'sunset-district':{route:'sunset',max:6,ranked:false},
 'subcraftica':{route:'subcraftica',max:6,ranked:false},
 'sus-station':{route:'peer',max:6,ranked:false}
};
const clean=n=>String(n||'').normalize('NFKC').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,12);
const token=()=>randomBytes(24).toString('base64url');
class PartyHub{
 constructor(options={}){
  this.rooms=new Map();this.sessions=new Map();this.tickets=new Map();this.now=options.now||Date.now;this.voteMs=options.voteMs||20000;this.prepareMs=options.prepareMs||120000;
  this.wss=new WebSocketServer({noServer:true,maxPayload:4096,perMessageDeflate:false});this.wss.on('connection',s=>this.connection(s));
  this.timer=setInterval(()=>this.tick(),250);this.timer.unref();
  this.heartbeat=setInterval(()=>{for(const s of this.wss.clients){if(!s.alive)s.terminate();else{s.alive=false;s.ping()}}},20000);this.heartbeat.unref();
 }
 send(s,m){if(s?.readyState===1){if(s.bufferedAmount>262144)return s.close(1013,'Langsame Verbindung');s.send(JSON.stringify(m))}}
 fail(s,message){this.send(s,{type:'error',message})}
 connection(s){if(this.wss.clients.size>96)return s.close(1013,'Voll');s.joinTimer=setTimeout(()=>{if(!s.member)s.close(1008,'Zeit abgelaufen')},20000);s.alive=true;s.rate=0;s.rateAt=this.now();s.on('pong',()=>s.alive=true);s.on('error',()=>{});s.on('message',raw=>{
  if(this.now()-s.rateAt>1000){s.rate=0;s.rateAt=this.now()}if(++s.rate>30)return s.close(1008,'Zu viele Nachrichten');
  let m;try{m=JSON.parse(raw)}catch{return s.close(1008,'Ungültige Nachricht')}if(!m||typeof m!=='object'||Array.isArray(m))return;
  try{this.command(s,m)}catch{this.fail(s,'Die Aktion konnte nicht abgeschlossen werden.')}
 });s.on('close',()=>{clearTimeout(s.joinTimer);const u=s.member;if(u?.socket===s){u.socket=null;u.awayAt=this.now();const r=this.rooms.get(u.party);if(r){r.changed=this.now();this.broadcast(r)}}});}
 public(r,u){const round=r.round;return{type:'party',code:r.code,own:u.id,host:r.host,phase:r.phase,deadline:r.deadline||0,serverTime:this.now(),round:round?{id:round.id,game:round.game,gameCode:round.gameCode,host:round.host,ticket:round.tickets[u.id]||null}:null,
  members:r.members.map(p=>({id:p.id,name:p.name,skin:'toni',color:p.color,points:p.points,wins:p.wins,connected:!!p.socket,vote:r.votes[p.id]||null,ready:!!round?.ready[p.id],look:p.look})),history:r.history.slice(-12),result:r.result||null,message:r.message||'',games:GAME_DEFS,completedRounds:r.completedRounds||0,finishVote:r.finishVote?{yes:r.finishVote.yes,no:r.finishVote.no,threshold:this.finishThreshold(r),deadline:r.finishVote.deadline}:null,settlement:r.settlement||null};}
 broadcast(r){for(const u of r.members)this.send(u.socket,this.public(r,u))}
 bind(s,r,u){clearTimeout(s.joinTimer);if(u.socket&&u.socket!==s){u.socket.member=null;u.socket.close(4001,'Auf einem anderen Tab geöffnet')}u.socket=s;u.awayAt=null;s.member=u;r.changed=this.now();this.send(s,{type:'session',code:r.code,token:u.token});this.broadcast(r)}
 command(s,m){let u=s.member,r=u&&this.rooms.get(u.party);
  if(m.type==='resume'&&!u){const p=typeof m.token==='string'&&this.sessions.get(m.token),room=p&&this.rooms.get(p.party);if(!room)return this.fail(s,'Deine Party ist abgelaufen. Erstelle eine neue.');return this.bind(s,room,p)}
  if(!u&&['create','join'].includes(m.type)){
   const name=clean(m.name);if(name.length<2)return this.fail(s,'Gib einen Namen mit mindestens zwei Zeichen ein.');
   if(m.type==='create'){if(this.rooms.size>=16)return this.fail(s,'Alle Partys sind gerade belegt. Versuche es gleich noch einmal.');const abc='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let code;do{code=Array.from({length:6},()=>abc[randomInt(abc.length)]).join('')}while(this.rooms.has(code));r={code,id:token(),completedRounds:0,finishVote:null,settlement:null,host:null,members:[],phase:'lobby',votes:{},round:null,history:[],result:null,changed:this.now(),created:this.now(),message:''};this.rooms.set(code,r)}
   else{r=this.rooms.get(String(m.code||'').toUpperCase().trim());if(!r)return this.fail(s,'Party nicht gefunden. Prüfe den sechsstelligen Code.');if(r.phase==='finished'||r.finishVote)return this.fail(s,'Diese Party wird beendet oder ist bereits beendet.');if(['preparing','playing'].includes(r.phase))return this.fail(s,'Die Runde läuft. Warte bis zur nächsten Runde.');if(r.members.length>=6)return this.fail(s,'Diese Party hat schon sechs Tonis.');if(r.members.some(p=>p.name.toLocaleLowerCase('de')===name.toLocaleLowerCase('de')))return this.fail(s,'Dieser Name ist in der Party schon vergeben.')}
   u={id:randomBytes(8).toString('hex'),token:token(),party:r.code,name,color:[0,1,2,3,4,5].find(i=>!r.members.some(p=>p.color===i)),points:0,wins:0,look:normalizeLook(m.look),socket:null,awayAt:null};r.members.push(u);this.sessions.set(u.token,u);r.host??=u.id;return this.bind(s,r,u);
  }
  if(!u||!r)return this.fail(s,'Öffne zuerst eine Party.');
  if(m.type==='customize'){u.look=normalizeLook(m.look);return this.broadcast(r)}
  if(m.type==='finish-propose'){if(r.phase==='finished')return this.broadcast(r);if(!r.finishVote)r.finishVote={yes:[u.id],no:[],deadline:this.now()+30000};return this.checkFinish(r)}
  if(m.type==='finish-vote'){if(!r.finishVote||typeof m.yes!=='boolean')return;r.finishVote.yes=r.finishVote.yes.filter(id=>id!==u.id);r.finishVote.no=r.finishVote.no.filter(id=>id!==u.id);r.finishVote[m.yes?'yes':'no'].push(u.id);return this.checkFinish(r)}
  if(m.type==='leave'){this.remove(r,u);s.member=null;this.send(s,{type:'left'});return}
  if(m.type==='vote'){if(r.phase!=='voting')return;const game=GAME_DEFS[m.game];if(!game||game.max<r.members.length)return this.fail(s,'Dieses Spiel passt nicht zu eurer Party.');r.votes[u.id]=m.game;this.broadcast(r);if(r.members.filter(p=>p.socket).every(p=>r.votes[p.id]))this.resolve(r);return}
  if(m.type==='game-room'){if(r.phase!=='preparing'||r.round.host!==u.id||m.round!==r.round.id||r.round.gameCode)return;const c=String(m.code||'');if(!/^[A-Za-z0-9_-]{4,48}$/.test(c))return; r.round.gameCode=c;return this.broadcast(r)}
  if(m.type==='game-ready'){if(r.phase!=='preparing'||m.round!==r.round.id||!r.round.tickets[u.id])return;r.round.ready[u.id]=true;this.broadcast(r);if(r.round.members.every(id=>r.round.ready[id])){r.phase='playing';r.deadline=0;this.broadcast(r);this.send(r.members.find(p=>p.id===r.round.host)?.socket,{type:'start-game',round:r.round.id})}return}
  if(m.type==='game-error'){if(r.round&&m.round===r.round.id)this.abort(r,'Das Spiel konnte nicht verbunden werden. Ihr könnt neu abstimmen.');return}
  if(u.id!==r.host)return this.fail(s,'Das kann nur der Party-Host.');
  if(m.type==='new-series'){if(r.phase!=='finished')return;r.id=token();r.completedRounds=0;r.settlement=null;r.finishVote=null;r.history=[];r.result=null;r.votes={};for(const p of r.members){p.points=0;p.wins=0;}r.phase='lobby';r.message='';r.changed=this.now();return this.broadcast(r)}
  if(m.type==='vote-start'){if(!['lobby','results'].includes(r.phase))return;if(r.members.filter(p=>p.socket).length<2)return this.fail(s,'Mindestens zwei Tonis müssen dabei sein.');if(r.members.some(p=>!p.socket))return this.fail(s,'Warte kurz, bis alle Tonis wieder verbunden sind.');r.phase='voting';r.votes={};r.result=null;r.message='';r.deadline=this.now()+this.voteMs;return this.broadcast(r)}
  if(m.type==='end-round'&&r.round&&m.round===r.round.id){this.abort(r,GAME_DEFS[r.round.game].ranked?'Runde abgebrochen. Dafür gibt es keine Punkte.':'Freie Runde beendet. Bereit für das nächste Spiel?');return}
 }
 remove(r,u){this.sessions.delete(u.token);r.members=r.members.filter(p=>p!==u);if(r.round)this.abort(r,'Ein Toni hat die Runde verlassen. Eure bisherigen Punkte bleiben erhalten.');if(!r.members.length){this.rooms.delete(r.code);return}if(r.host===u.id)r.host=r.members.find(p=>p.socket)?.id||r.members[0].id;r.changed=this.now();this.broadcast(r)}
 resolve(r){if(r.phase!=='voting')return;const allowed=Object.keys(GAME_DEFS).filter(id=>GAME_DEFS[id].max>=r.members.length),counts=new Map();for(const id of Object.values(r.votes))if(allowed.includes(id))counts.set(id,(counts.get(id)||0)+1);const max=Math.max(0,...counts.values()),ties=max?[...counts].filter(([,n])=>n===max).map(([id])=>id):allowed.filter(id=>GAME_DEFS[id].ranked);const game=ties[randomInt(ties.length)];
  this.clearRound(r);const round=r.round={id:randomBytes(12).toString('hex'),game,host:r.host,gameCode:null,ready:{},members:r.members.map(p=>p.id),tickets:{}};
  for(const p of r.members){const t=token();round.tickets[p.id]=t;this.tickets.set(t,{party:r.code,round:round.id,member:p.id,route:GAME_DEFS[game].route})}r.changed=this.now();r.phase='preparing';r.deadline=this.now()+this.prepareMs;this.broadcast(r);
 }
 clearRound(r){if(r.round)for(const t of Object.values(r.round.tickets))this.tickets.delete(t);r.round=null}
 abort(r,message){this.clearRound(r);r.phase='lobby';r.deadline=0;r.votes={};r.message=message;this.broadcast(r)}
 gameIdentity(t,route){const i=this.tickets.get(t),r=i&&this.rooms.get(i.party);if(!r?.round||r.round.id!==i.round||i.route!==route||!['preparing','playing'].includes(r.phase))return null;return i}
 result(route,data){if(data?.type!=='toni-result')return false;const r=this.rooms.get(data.party),round=r?.round;if(!round||r.phase!=='playing'||round.id!==data.round||GAME_DEFS[round.game].route!==route||!GAME_DEFS[round.game].ranked||!Array.isArray(data.scores))return false;
  const scores=data.scores;if(scores.length!==round.members.length||new Set(scores.map(p=>p.id)).size!==scores.length||scores.some(p=>!round.members.includes(p.id)||!Number.isFinite(p.score)))return false;
  scores.sort((a,b)=>b.score-a.score);let rank=1;const rows=scores.map((v,i)=>{if(i&&v.score!==scores[i-1].score)rank=i+1;const points=Math.max(0,4-rank),p=r.members.find(p=>p.id===v.id);p.points+=points;if(rank===1)p.wins++;return{id:p.id,name:p.name,color:p.color,rank,points,score:v.score}});
  r.result={game:round.game,round:round.id,rows};r.history.push(r.result);if(r.history.length>40)r.history.shift();r.completedRounds=(r.completedRounds||0)+1;r.phase='results';r.deadline=0;r.message='';this.clearRound(r);this.broadcast(r);return true;
 }
 finishThreshold(r){return Math.floor(r.members.filter(p=>p.socket).length/2)+1}
 checkFinish(r){const vote=r.finishVote;if(!vote)return;const active=new Set(r.members.filter(p=>p.socket).map(p=>p.id));vote.yes=vote.yes.filter(id=>active.has(id));vote.no=vote.no.filter(id=>active.has(id));const needed=this.finishThreshold(r);if(active.size&&vote.yes.length>=needed)return this.finish(r);if(vote.no.length>active.size-needed){r.finishVote=null;r.message='Die Party wird fortgesetzt.';}this.broadcast(r)}
 finish(r){if(r.phase==='finished')return;r.finishVote=null;const played=(r.completedRounds||0)>0;const sorted=[...r.members].sort((a,b)=>b.wins-a.wins||b.points-a.points);let rank=1;const rows=sorted.map((p,i)=>{if(i&&p.wins!==sorted[i-1].wins)rank=i+1;return{id:p.id,name:p.name,look:p.look,wins:p.wins,points:p.points,rank,coins:played?20+p.wins*5+(rank===1?60:rank===2?30:rank===3?15:5):0,winner:played&&p.wins>0&&p.wins===sorted[0].wins}});r.settlement={id:r.id,rows,rounds:r.completedRounds||0};this.clearRound(r);r.phase='finished';r.deadline=0;r.votes={};r.message='';r.changed=this.now();this.broadcast(r)}
 tick(){const now=this.now();for(const r of this.rooms.values()){
  for(const u of [...r.members])if(!u.socket&&now-u.awayAt>60000)this.remove(r,u);
  if(!this.rooms.has(r.code))continue;
  if(r.finishVote&&now>=r.finishVote.deadline){r.finishVote=null;r.message='Die Party wird fortgesetzt.';this.broadcast(r);}
  if(r.phase==='voting'&&now>=r.deadline)this.resolve(r);
  if(r.phase==='preparing'&&now>=r.deadline)this.abort(r,'Das Laden hat zu lange gedauert. Versucht ein anderes Spiel.');
  if(r.round&&now-r.changed>1800000)this.abort(r,'Die freie Runde ist beendet.');
  if(r.members.every(u=>!u.socket)&&now-r.changed>120000){for(const u of r.members)this.sessions.delete(u.token);this.clearRound(r);this.rooms.delete(r.code)}
 }}
 close(){clearInterval(this.timer);clearInterval(this.heartbeat);for(const s of this.wss.clients)s.close(1001,'Neustart');this.wss.close()}
}
module.exports={PartyHub,GAME_DEFS};
