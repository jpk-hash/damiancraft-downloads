import http from 'node:http';
import {randomBytes,randomInt} from 'node:crypto';
import {WebSocketServer} from 'ws';
import {createWorld,addPlayer,removePlayer,setInput,stepWorld,action,snapshot,notice} from './src/simulation.js';
const rooms=new Map(),allowed=new Set((process.env.ALLOWED_ORIGINS||'').split(',').filter(Boolean));
const server=http.createServer((req,res)=>{res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({ok:true,rooms:rooms.size}));});
const wss=new WebSocketServer({server,maxPayload:4096,perMessageDeflate:false});
const send=(ws,m)=>{if(ws.readyState===1){if(ws.bufferedAmount>524288)return ws.close(1013,'Connection too slow');ws.send(JSON.stringify(m));}};
const clean=(n,max=22)=>String(n||'Survivor').replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,max)||'Survivor';
const error=(s,message)=>send(s,{type:'error',message});
const list=()=>[...rooms.values()].filter(r=>r.public).map(r=>({code:r.code,name:r.name,count:r.users.length,max:16,mode:r.world.rules}));
wss.on('connection',(ws,req)=>{
 if(req.headers.origin&&!allowed.has(req.headers.origin))return ws.close(1008,'Origin not allowed');if(wss.clients.size>64)return ws.close(1013,'Full');let room=null,user=null,count=0,at=Date.now(),alive=true;
 const timeout=setTimeout(()=>{if(!room)ws.close(1008,'Join timeout');},90000);ws.on('pong',()=>alive=true);ws.alive=()=>alive;ws.idle=()=>alive=false;
 ws.on('message',raw=>{if(Date.now()-at>1000){at=Date.now();count=0;}if(++count>100)return ws.close(1008,'Rate limit');let m;try{m=JSON.parse(raw);}catch{return ws.close(1008,'Invalid message');}if(!m||typeof m!=='object')return;
  if(m.type==='list')return send(ws,{type:'rooms',rooms:list()});
  if(m.type==='leave'){leave();return;}
  if(!room&&['create','join'].includes(m.type)){
   let r;if(m.type==='create'){if(rooms.size>=8)return error(ws,'All rooms are busy. Try again shortly.');const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let code;do{code=Array.from({length:6},()=>chars[randomInt(chars.length)]).join('');}while(rooms.has(code));r={code,name:clean(m.name)+"'s city",world:createWorld({rules:['creative','survival','extreme','chaos'].includes(m.rules)?m.rules:'survival',operation:!m.rules||m.rules==='survival'}),public:m.public===true,users:[]};rooms.set(code,r);}else r=rooms.get(String(m.code||'').toUpperCase());
   if(!r)return error(ws,'Room not found. Ask your friend for the six-character code.');if(r.users.length>=16)return error(ws,'This room is full.');room=r;const id=randomBytes(8).toString('hex');const color=/^#[\da-f]{6}$/i.test(m.color||'')?m.color:'#ed794d';user={ws,id,last:Date.now(),actions:0,actionAt:Date.now()};r.users.push(user);addPlayer(r.world,id,clean(m.name),color);clearTimeout(timeout);send(ws,{type:'joined',id,code:r.code,state:snapshot(r.world)});return;
  }
  if(!room||!user)return;const p=room.world.players[user.id];if(!p)return;
  if(m.type==='input'){setInput(p,m.input||{});user.last=Date.now();}
  if(m.type==='action'&&typeof m.command==='string'){
   if(Date.now()-user.actionAt>1000){user.actions=0;user.actionAt=Date.now();}if(++user.actions>15)return;
   if(m.command==='chat'){action(room.world,user.id,'chat',clean(m.arg,140));return;}
   if(['interact','vehicle','jump','light','repair','strike','build','use','craft','paint','undoBuild','salvage','respawn'].includes(m.command)){try{action(room.world,user.id,m.command,m.arg);}catch{error(ws,'That action could not be completed.');}}
  }
 });
 function leave(){if(!room||!user)return;removePlayer(room.world,user.id);room.users=room.users.filter(u=>u!==user);if(!room.users.length)rooms.delete(room.code);room=null;user=null;}
 ws.on('close',()=>{clearTimeout(timeout);leave();});ws.on('error',()=>{});
});
let frames=0;setInterval(()=>{frames++;for(const r of rooms.values()){for(const u of r.users)if(Date.now()-u.last>1500)setInput(r.world.players[u.id],{});stepWorld(r.world,1/30);if(frames%2===0){const state=snapshot(r.world);for(const u of r.users)send(u.ws,{type:'state',state});}}},1000/30).unref();
setInterval(()=>{for(const s of wss.clients){if(!s.alive())s.terminate();else{s.idle();s.ping();}}},20000).unref();
server.listen(Number(process.env.PORT)||8882,process.env.HOST||'127.0.0.1',()=>console.log('AFTERSHIFT shared city server ready'));
const stop=()=>{for(const s of wss.clients)s.close(1001,'Server restarting');server.close(()=>process.exit());setTimeout(()=>process.exit(),1000).unref();};process.on('SIGTERM',stop);process.on('SIGINT',stop);
