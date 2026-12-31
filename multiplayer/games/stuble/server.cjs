"use strict";
const toni=require('../../party/hooks.cjs');
const http = require('node:http');
const { randomInt } = require('node:crypto');
const { WebSocketServer } = require('ws');
const sim = require('./sim.cjs');
const rooms = new Map();
const maxRooms = Math.min(32, Number(process.env.MAX_ROOMS) || 8);
const server = http.createServer((req, res) => {
  res.writeHead(200, {'Content-Type':'application/json'});
  res.end(JSON.stringify({ok:true,game:'stuble',rooms:rooms.size}));
});
const wss = new WebSocketServer({server,maxPayload:4096,perMessageDeflate:false});
const allowed = new Set((process.env.ALLOWED_ORIGINS || '').split(',').filter(Boolean));
const int = (n,lo,hi) => Number.isInteger(n) ? Math.max(lo,Math.min(hi,n)) : lo;
const axis = n => Number.isFinite(n) ? Math.max(-1,Math.min(1,n)) : 0;
const nickname = n => String(n || 'Runner').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,12) || 'Runner';
function send(ws,data) { if(ws.readyState===1) { if(ws.bufferedAmount>262144)return ws.close(1013,'Connection too slow');ws.send(JSON.stringify(data)); } }
function error(ws,msg) { send(ws,{type:'error',msg}); }
function roomView(r) {
  if(r.game&&!r.game.over)return;
  r.users=r.users.filter(u=>u.ws.readyState===1);
  r.users.forEach((u,id)=>send(u.ws,{type:'room',code:r.code,id,map:r.map,fun:r.fun,...(id===0&&r.fun?{key:r.key}:{}),users:r.users.map(p=>({name:p.name,avatar:p.avatar,color:p.color,wing:p.wing,vote:p.vote,points:p.points,admin:p.admin}))}));
}
function chooseMap(r) {
  const counts=Array(11).fill(0);for(const u of r.users)counts[u.vote]++;
  const best=Math.max(...counts),host=r.users[0].vote;
  r.map=counts[host]===best?host:counts.indexOf(best);
}
function snapshot(r) {
  const g=r.game;
  const tick={type:'tick',t:g.elapsed,n:g.finished,fx:g.fx,stars:g.stars,over:g.over,p:g.players.map(p=>[p.x,p.z,p.y,p.stun,p.cool,p.dash,p.lives,p.rank,p.fly,p.immune,p.boost,p.gun,p.score,p.shield,p.facing,p.running,p.slide])};
  for(const u of r.users)send(u.ws,tick);
}
function start(r) {
  const total=r.map===7?8:sim.arenaMap(r.map)?16:32;
  r.game=sim.create(r.map,r.users.map(u=>({name:u.name,avatar:u.avatar,color:u.color,ears:u.ears,wing:u.wing,admin:r.fun&&u.admin})),total,total/2);
  r.finished=false;r.frames=0;
  for(const u of r.users){u.input={};u.inputAt=Date.now();send(u.ws,{type:'start',game:r.game});}
}
wss.on('connection',(ws,req)=>{
  toni.attach(ws,req);
  if(req.headers.origin&&!allowed.has(req.headers.origin))return ws.close(1008,'Origin not allowed');
  if(wss.clients.size>64)return ws.close(1013,'Server full');
  let room=null,user=null,alive=true,messages=0,windowStart=Date.now(),attempts=0;
  const joinTimeout=setTimeout(()=>{if(!room)ws.close(1008,'Join timeout');},20000);
  ws.on('pong',()=>{alive=true;});ws.isAlive=()=>alive;ws.markIdle=()=>{alive=false;};
  ws.on('message',raw=>{
    if(Date.now()-windowStart>1000){windowStart=Date.now();messages=0;}
    if(++messages>100)return ws.close(1008,'Rate limit');
    let m;try{m=JSON.parse(raw);}catch{return ws.close(1008,'Invalid message');}
    if(!m||typeof m!=='object'||Array.isArray(m))return;
    if(!room){
      if(m.type==='create'){
        if(rooms.size>=maxRooms)return error(ws,'All rooms are busy. Try again shortly.');
        const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let code;
        do{code=Array.from({length:5},()=>alphabet[randomInt(alphabet.length)]).join('');}while(rooms.has(code));
        room={code,map:int(m.map,0,10),fun:m.fun===true,key:Array.from({length:8},()=>alphabet[randomInt(alphabet.length)]).join(''),users:[],game:null,finished:false};rooms.set(code,room);
      }else if(m.type==='join'){
        room=typeof m.code==='string'?rooms.get(m.code.toUpperCase()):null;
        if(!room)return error(ws,'Room not found. Check the five-character code.');
        if(room.game&&!room.game.over){room=null;return error(ws,'This round is already running. Join after it finishes.');}
        if(room.users.length>=8){room=null;return error(ws,'This room already has eight players.');}
      }else return;
      user={ws,name:nickname(m.name),avatar:int(m.avatar,0,107),color:int(m.color,0,9),ears:m.ears!==false,wing:int(m.wing,0,3),vote:room.map,points:0,admin:room.users.length===0&&room.fun,input:{},inputAt:Date.now()};
      room.users.push(user);clearTimeout(joinTimeout);roomView(room);return;
    }
    if(m.type==='move'){user.input={x:axis(m.x),z:axis(m.z)};user.inputAt=Date.now();}
    else if(m.type==='act'&&room.game&&!room.game.over&&['jump','dive','fly','blast','pulse'].includes(m.key))sim.action(room.game,room.users.indexOf(user),m.key);
    else if(m.type==='vote'&&(!room.game||room.game.over)){user.vote=int(m.map,0,10);chooseMap(room);roomView(room);}
    else if(m.type==='start'&&room.users[0]===user&&(!room.game||room.game.over)&&room.users.length>=2)start(room);
    else if(m.type==='unlock'){
      if(!room.fun||++attempts>5||typeof m.key!=='string'||m.key!==room.key)return send(ws,{type:'deny'});
      user.admin=true;if(room.game)room.game.players[room.users.indexOf(user)].admin=true;roomView(room);
    }
  });
  ws.on('close',()=>{
    clearTimeout(joinTimeout);if(!room||!user)return;
    if(room.users[0]===user){rooms.delete(room.code);for(const u of room.users)if(u!==user){error(u.ws,'The host left the room. Create a new room to keep playing.');u.ws.close();}return;}
    const i=room.users.indexOf(user);
    if(room.game&&!room.game.over){if(room.game.players[i])room.game.players[i].bot=true;user.input={};}
    else{room.users=room.users.filter(u=>u!==user);chooseMap(room);roomView(room);}
  });
  ws.on('error',()=>{});
});
setInterval(()=>{
  for(const r of rooms.values()){
    const g=r.game;if(!g||g.over)continue;
    sim.step(g,r.users.map(u=>Date.now()-u.inputAt<2000?u.input:{}),1/60);
    if(++r.frames%3===0||g.over)snapshot(r);
    if(g.over&&!r.finished){toni.complete(r.users,r.users.map((u,i)=>{const p=g.players[i];return p.rank>0?100000-p.rank:p.score||0}));r.finished=true;for(let i=0;i<r.users.length;i++)r.users[i].points+=1+(sim.won(g,g.players[i])?3:0);roomView(r);}
  }
},1000/60).unref();
setInterval(()=>{for(const ws of wss.clients){if(!ws.isAlive())ws.terminate();else{ws.markIdle();ws.ping();}}},20000).unref();
server.listen(Number(process.env.PORT)||8879,process.env.HOST||'127.0.0.1',()=>console.log('Stuble Guys room server ready'));
function stop(){for(const ws of wss.clients)ws.close(1001,'Server restarting');server.close(()=>process.exit(0));setTimeout(()=>process.exit(0),1000).unref();}
process.on('SIGTERM',stop);process.on('SIGINT',stop);
