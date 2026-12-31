'use strict';
const toni=require('../../party/hooks.cjs');
const http=require('node:http'),{randomInt}=require('node:crypto'),{WebSocketServer}=require('ws');
(async()=>{
 const sim=await import('./sim.mjs'),rooms=new Map(),allowed=new Set((process.env.ALLOWED_ORIGINS||'').split(',').filter(Boolean));
 const server=http.createServer((req,res)=>{res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({ok:true,game:'arcade',rooms:rooms.size}));});
 const wss=new WebSocketServer({server,maxPayload:2048,perMessageDeflate:false});
 const send=(ws,m)=>{if(ws.readyState===1){if(ws.bufferedAmount>262144)return ws.close(1013,'Connection too slow');ws.send(JSON.stringify(m));}};
 const error=(ws,msg)=>send(ws,{type:'error',msg});
 const name=n=>String(n||'Spieler').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,14)||'Spieler';
 const view=r=>{if(r.game&&!r.game.over)return;r.users=r.users.filter(u=>u.ws.readyState===1);r.users.forEach((u,id)=>{u.id=id;send(u.ws,{type:'room',code:r.code,kind:r.kind,id,users:r.users.map(p=>({name:p.name}))});});};
 const start=r=>{r.game=sim.create(r.kind,r.users.map(u=>({name:u.name})),randomInt(1,2147483647));r.frames=0;r.users.forEach((u,i)=>{u.id=i;u.input={};u.seq=0;send(u.ws,{type:'start',id:i,game:r.game});});};
 wss.on('connection',(ws,req)=>{
  toni.attach(ws,req);
  if(req.headers.origin&&!allowed.has(req.headers.origin))return ws.close(1008,'Origin not allowed');
  if(wss.clients.size>64)return ws.close(1013,'Server full');
  let room=null,user=null,alive=true,count=0,windowAt=Date.now();
  const timeout=setTimeout(()=>{if(!room)ws.close(1008,'Join timeout');},20000);
  ws.on('pong',()=>alive=true);ws.alive=()=>alive;ws.idle=()=>alive=false;
  ws.on('message',raw=>{
   if(Date.now()-windowAt>1000){count=0;windowAt=Date.now();}if(++count>80)return ws.close(1008,'Rate limit');
   let m;try{m=JSON.parse(raw);}catch{return ws.close(1008,'Invalid message');}if(!m||typeof m!=='object'||Array.isArray(m))return;
   if(!room){
    if(!sim.TYPES.includes(m.kind))return error(ws,'Dieses Spiel ist nicht verfügbar.');
    let r;
    if(m.type==='create'){
     if(rooms.size>=(Number(process.env.MAX_ROOMS)||8))return error(ws,'Alle Räume sind belegt. Versuche es gleich noch einmal.');
     const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let code;do{code=Array.from({length:5},()=>alphabet[randomInt(alphabet.length)]).join('');}while(rooms.has(code));
     r={code,kind:m.kind,users:[],game:null,frames:0};rooms.set(code,r);
    }else if(m.type==='join'){
     r=typeof m.code==='string'?rooms.get(m.code.toUpperCase()):null;
     if(!r)return error(ws,'Raum nicht gefunden. Prüfe den fünfstelligen Code.');
     if(r.kind!==m.kind)return error(ws,'Dieser Code gehört zu einem anderen Spiel. Öffne denselben Spiel-Link wie dein Freund.');
     if(r.game&&!r.game.over)return error(ws,'Die Runde läuft schon. Tritt nach der Runde bei.');
     if(r.users.filter(u=>u.ws.readyState===1).length>=sim.MAX_PLAYERS(r.kind))return error(ws,'Dieser Raum ist voll.');
     r.users=r.users.filter(u=>u.ws.readyState===1);
    }else return;
    room=r;user={ws,name:name(m.name),protocol:m.protocol===2?2:1,input:{},at:Date.now(),seq:0,id:r.users.length};r.users.push(user);clearTimeout(timeout);view(r);return;
   }
   if(m.type==='chat'){if(Date.now()-(user.chatAt||0)<700)return;user.chatAt=Date.now();const text=String(m.text||'').replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,140);if(text)for(const u of room.users)send(u.ws,{type:'chat',name:user.name,text});return;}
   if(m.type==='input'){
    const axis=n=>Number.isFinite(n)?Math.max(-1,Math.min(1,n)):0;
    user.input={x:axis(m.x),y:axis(m.y),action:m.action===true,drift:m.drift===true,jump:m.jump===true,yaw:Number.isFinite(m.yaw)?Math.atan2(Math.sin(m.yaw),Math.cos(m.yaw)):undefined};user.at=Date.now();user.seq=Number.isSafeInteger(m.seq)&&m.seq>=0?m.seq:0;
   }else if(m.type==='start'&&room.users[0]===user&&(!room.game||room.game.over)&&room.users.filter(u=>u.ws.readyState===1).length>=2){room.users=room.users.filter(u=>u.ws.readyState===1);start(room);}
  });
  ws.on('close',()=>{
   clearTimeout(timeout);if(!room||!user)return;
   if(room.users[0]===user){rooms.delete(room.code);for(const u of room.users)if(u!==user){error(u.ws,'Der Gastgeber hat den Raum verlassen. Eröffnet einen neuen Raum.');u.ws.close();}return;}
   if(room.game&&!room.game.over){if(room.game.players[user.id])room.game.players[user.id].bot=true;user.input={};}else{room.users=room.users.filter(u=>u!==user);view(room);}
  });ws.on('error',()=>{});
 });
 setInterval(()=>{for(const r of rooms.values()){
  if(!r.game||r.game.over)continue;
  const inputs={};for(const u of r.users)inputs[u.id]=Date.now()-u.at<1200?u.input:{};
  sim.step(r.game,inputs,1/60);
  if(++r.frames%3===0||r.game.over)for(const u of r.users)send(u.ws,{type:'state',game:u.protocol===2?{kind:r.game.kind,t:r.game.t,tick:r.game.tick,over:r.game.over,duration:r.game.duration,players:r.game.players,nodes:r.game.nodes,holder:r.game.holder,fuse:r.game.fuse,ball:r.game.ball,events:r.game.events}:r.game,ack:u.seq});
  if(r.game.over){toni.complete(r.users,r.users.map((u,i)=>r.game.players[i].score));view(r);}
 }},1000/60).unref();
 setInterval(()=>{for(const ws of wss.clients){if(!ws.alive())ws.terminate();else{ws.idle();ws.ping();}}},20000).unref();
 server.listen(Number(process.env.PORT)||8881,process.env.HOST||'127.0.0.1',()=>console.log('Webgames arcade server ready'));
 const stop=()=>{for(const ws of wss.clients)ws.close(1001,'Server restarting');server.close(()=>process.exit());setTimeout(()=>process.exit(),1000).unref();};process.on('SIGTERM',stop);process.on('SIGINT',stop);
})().catch(e=>{console.error(e);process.exit(1);});
