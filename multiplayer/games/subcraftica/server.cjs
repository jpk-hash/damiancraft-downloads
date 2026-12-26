'use strict';
const http=require('node:http'),{randomBytes,randomInt}=require('node:crypto'),{WebSocketServer}=require('ws');
const rooms=new Map(),allowed=new Set((process.env.ALLOWED_ORIGINS||'').split(',').filter(Boolean));
const server=http.createServer((req,res)=>{res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({ok:true,rooms:rooms.size}));});
const wss=new WebSocketServer({server,maxPayload:65536,perMessageDeflate:false});
const clean=(v,n=20)=>String(v||'Diver').replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,n)||'Diver';
const send=(s,m)=>{if(s.readyState===1){if(s.bufferedAmount>1048576)return s.close(1013,'Slow connection');s.send(JSON.stringify(m));}};
const broadcast=(r,m)=>r.users.forEach(u=>send(u.ws,m));
const finite=(v,max)=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=max;
function valid(key,value){
 if(typeof key!=='string'||key.length>100||!/^(rm|mod|solar|beacon):[\w,.-]+$/.test(key))return false;
 if(value===null)return !key.startsWith('rm:');
 if(key.startsWith('rm:'))return value===true;
 if(!value||typeof value!=='object'||Array.isArray(value)||JSON.stringify(value).length>2048)return false;
 if(key.startsWith('mod:'))return ['i','j','k'].every(k=>finite(value[k],500))&&['corr','gcorr','room','farm','filter','store','aqua','dock','obs'].includes(value.type)&&finite(value.rot||0,100)&&Object.keys(value).every(k=>['i','j','k','type','rot','hatch','reinf'].includes(k))&&(!value.hatch||(typeof value.hatch==='object'&&Object.values(value.hatch).every(v=>v===0||v===1||typeof v==='boolean')))&&finite(value.reinf||0,100);
 return ['x','y','z'].every(k=>finite(value[k],20000))&&Object.keys(value).every(k=>['x','y','z','rot','kind','fuel','n','_net'].includes(k))&&(!value.n||typeof value.n==='string'&&value.n.length<50)&&(!value.kind||['solar','thermal','o2gen','reactor'].includes(value.kind))&&finite(value.rot||0,100)&&finite(value.fuel||0,1e7);
}
wss.on('connection',(ws,req)=>{
 if(req.headers.origin&&!allowed.has(req.headers.origin))return ws.close(1008,'Origin');
 if(wss.clients.size>64)return ws.close(1013,'Full');
 let room=null,user=null,count=0,at=0,alive=true;
 const timeout=setTimeout(()=>{if(!room)ws.close(1008,'Join timeout');},90000);
 ws.alive=()=>alive;ws.mark=()=>alive=false;ws.on('pong',()=>alive=true);
 const error=message=>send(ws,{type:'error',message});
 ws.on('message',raw=>{if(Date.now()-at>1000){at=Date.now();count=0;}if(++count>65)return ws.close(1008,'Rate limit');let m;try{m=JSON.parse(raw);}catch{return ws.close(1008,'Invalid JSON');}if(!m||typeof m!=='object')return;
  if(!room&&['create','join'].includes(m.type)){
   let r;if(m.type==='create'){if(rooms.size>=8)return error('All expeditions are busy. Try again shortly.');const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let code;do{code=Array.from({length:6},()=>chars[randomInt(chars.length)]).join('');}while(rooms.has(code));r={code,seed:clean(m.seed||randomBytes(5).toString('hex'),40),mode:['creative','survival','peaceful'].includes(m.mode)?m.mode:'peaceful',users:[],world:new Map(),revision:0,started:Date.now()};rooms.set(code,r);}else r=rooms.get(String(m.code||'').toUpperCase());
   if(!r)return error('Room not found. Ask your friend for the six-character code.');if(r.users.length>=8)return error('This expedition is full.');
   room=r;user={ws,id:randomBytes(8).toString('hex'),name:clean(m.name),state:null,chatAt:0};r.users.push(user);clearTimeout(timeout);
   send(ws,{type:'joined',id:user.id,code:r.code,seed:r.seed,mode:r.mode,world:[...r.world]});broadcast(r,{type:'roster',players:r.users.map(u=>({id:u.id,name:u.name}))});return;
  }
  if(!room||!user)return;
  if(m.type==='position'){const p=m.p;if(!Array.isArray(p)||p.length!==3||!p.every(v=>finite(v,20000))||!finite(m.yaw,1e6)||!finite(m.pitch,1e6))return;user.state={p,yaw:m.yaw%(Math.PI*2),pitch:Math.max(-1.6,Math.min(1.6,m.pitch)),swim:m.swim===true,pod:m.pod===true,at:Date.now()};}
  if(m.type==='chat'){if(Date.now()-user.chatAt<800)return;user.chatAt=Date.now();if(typeof m.text==='string'&&m.text.trim())broadcast(room,{type:'chat',id:user.id,name:user.name,text:clean(m.text,160)});}
  if(m.type==='patch'){
   if(!Number.isSafeInteger(m.id)||!Array.isArray(m.ops)||m.ops.length<1||m.ops.length>128)return error('Invalid world update.');
   const seen=new Set();let ok=true;
   for(const op of m.ops){if(!op||seen.has(op.key)||!valid(op.key,op.value)||!Number.isSafeInteger(op.rev)||op.rev<0){ok=false;break;}seen.add(op.key);const old=room.world.get(op.key);if((old?.rev||0)!==op.rev||op.key.startsWith('rm:')&&old?.value===true){ok=false;break;}}
   if(room.world.size+m.ops.filter(op=>!room.world.has(op.key)).length>20000)ok=false;
   if(!ok){send(ws,{type:'patch-result',id:m.id,ok:false,world:[...room.world]});return;}
   const entries=m.ops.map(op=>{const entry={rev:++room.revision,value:op.value};room.world.set(op.key,entry);return[op.key,entry];});
   broadcast(room,{type:'world',id:m.id,by:user.id,entries});send(ws,{type:'patch-result',id:m.id,ok:true});
  }
 });
 ws.on('close',()=>{clearTimeout(timeout);if(room&&user){room.users=room.users.filter(u=>u!==user);if(!room.users.length)rooms.delete(room.code);else broadcast(room,{type:'roster',players:room.users.map(u=>({id:u.id,name:u.name}))});}});ws.on('error',()=>{});
});
setInterval(()=>{for(const r of rooms.values())broadcast(r,{type:'positions',time:150+(Date.now()-r.started)/1000,players:r.users.filter(u=>u.state).map(u=>({id:u.id,name:u.name,...u.state}))});},100).unref();
setInterval(()=>{for(const s of wss.clients){if(!s.alive())s.terminate();else{s.mark();s.ping();}}},20000).unref();
server.listen(Number(process.env.PORT)||8883,process.env.HOST||'127.0.0.1',()=>console.log('Subcraftica expedition server ready'));
function stop(){for(const s of wss.clients)s.close(1001,'Server restarting');server.close(()=>process.exit());setTimeout(()=>process.exit(),1000).unref();}process.on('SIGTERM',stop);process.on('SIGINT',stop);
