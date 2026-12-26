/* Grand City Dog 1: bounded HTTPS rooms. Anonymous room sessions are capabilities,
   not user accounts. Owner powers require an ECDSA proof from the private key. */
const PUBLIC_KEY={"kty":"EC","crv":"P-256","x":"suznMEF2aSd087My5-mt-2dC5PKgxCY9yBWlSkAcAfM","y":"zo-ivrGwSZ56dM_QsgTlp2hwckyCYJXfIOvo_U76OXQ","ext":true};
const ALLOWED=new Set(['https://jpk-hash.github.io','https://damiancraft.com','https://www.damiancraft.com','http://127.0.0.1:8775','http://127.0.0.1:8776']);
const MAX=4,TTL=45000,ROOM_LIFE=3*60*60*1000;
const enc=new TextEncoder();const limits=new Map();
const clean=(v,n)=>String(v||'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,n);
const random=(size=24)=>Array.from(crypto.getRandomValues(new Uint8Array(size)),x=>x.toString(16).padStart(2,'0')).join('');
const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(value))),x=>x.toString(16).padStart(2,'0')).join('');
let publicKey;
const key=()=>publicKey||(publicKey=crypto.subtle.importKey('jwk',PUBLIC_KEY,{name:'ECDSA',namedCurve:'P-256'},false,['verify']));
function fault(status,message){return Object.assign(new Error(message),{status});}
function rate(ip,action,maximum,window){const id=ip+'|'+action,now=Date.now();let item=limits.get(id);if(!item||now-item.start>window){item={start:now,count:0};limits.set(id,item);}if(++item.count>maximum)throw fault(429,'Kurz durchatmen und später erneut versuchen.');if(limits.size>2500)for(const[k,v]of limits)if(now-v.start>60000)limits.delete(k);}
function state(value,owner,special){
 if(!value||!Array.isArray(value.p)||value.p.length!==3||!value.p.every(Number.isFinite)||!Number.isFinite(value.yaw))return null;
 if(Math.abs(value.p[0])>2200||Math.abs(value.p[2])>2200||value.p[1]<110||value.p[1]>700)return null;
 return {p:value.p.map(x=>Math.round(x*100)/100),yaw:value.yaw%(Math.PI*2),skin:Math.max(0,Math.min(11,Number(value.skin)|0)),moving:!!value.moving,ride:['car','bike','bus','fire','police'].includes(value.ride)?value.ride:'',fly:!!owner&&!!special&&!!value.fly};
}
async function signature(proof,payload){
 if(typeof proof!=='string'||proof.length>180)return false;
 try{return crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},await key(),Uint8Array.from(atob(proof),c=>c.charCodeAt(0)),enc.encode(JSON.stringify(payload)));}catch{return false;}
}
async function session(db,request,body){
 const token=(request.headers.get('authorization')||'').replace(/^Bearer /,'');
 if(!/^[a-f0-9]{48}$/.test(token)||typeof body.session!=='string')throw fault(401,'Spielraum-Anmeldung fehlt.');
 const player=await db.prepare('SELECT p.*,r.host,r.expires FROM players p JOIN rooms r ON r.code=p.room WHERE p.id=?').bind(body.session).first();
 if(!player||await digest(token)!==player.token_hash)throw fault(401,'Spielraum-Anmeldung ist ungültig.');
 if(player.expires<Date.now())throw fault(410,'Dieser Spielraum ist abgelaufen.');
 if(player.host!==player.id){const host=await db.prepare('SELECT seen FROM players WHERE id=?').bind(player.host).first();if(!host||host.seen<Date.now()-TTL)throw fault(410,'Der Gastgeber ist nicht mehr im Revier.');}
 return player;
}
async function snapshot(db,player,since=0){
 const people=await db.prepare('SELECT id,name,state,owner,special FROM players WHERE room=? AND seen>? ORDER BY id LIMIT 4').bind(player.room,Date.now()-TTL).all();
 const history=await db.prepare('SELECT id,player,name,kind,payload FROM events WHERE room=? AND id>? ORDER BY id DESC LIMIT 60').bind(player.room,Math.max(0,Number(since)||0)).all();
 const events=history.results.reverse().map(e=>({...e,payload:JSON.parse(e.payload)}));
 return {room:player.room,host:player.host,players:people.results.map(p=>({...p,state:JSON.parse(p.state),owner:!!p.owner,special:!!p.special})),events,cursor:events.at(-1)?.id||Math.max(0,Number(since)||0)};
}
async function create(db,body,ip){
 rate(ip,'create',12,3600000);
 const now=Date.now(),id=random(12),token=random(),challenge=random();
 const code=Array.from(crypto.getRandomValues(new Uint8Array(6)),x=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x%32]).join('');
 const name=clean(body.name,20)||'Pfote';
 await db.batch([
  db.prepare('DELETE FROM rooms WHERE expires<?').bind(now),
  db.prepare('INSERT INTO rooms(code,host,created,expires) VALUES(?,?,?,?)').bind(code,id,now,now+ROOM_LIFE),
  db.prepare('INSERT INTO players(id,room,token_hash,name,seen,challenge) VALUES(?,?,?,?,?,?)').bind(id,code,await digest(token),name,now,challenge)
 ]);
 return {session:id,token,room:code,challenge,host:true,...await snapshot(db,{id,room:code,host:id})};
}
async function join(db,body,ip){
 rate(ip,'join',30,60000);
 const code=clean(body.room,6).toUpperCase();if(!/^[A-Z2-9]{6}$/.test(code))throw fault(400,'Bitte einen sechsstelligen Raumcode eingeben.');
 const room=await db.prepare('SELECT r.* FROM rooms r JOIN players p ON p.id=r.host WHERE r.code=? AND r.expires>? AND p.seen>?').bind(code,Date.now(),Date.now()-TTL).first();
 if(!room)throw fault(404,'Raum nicht gefunden. Der Gastgeber muss zuerst sein Revier öffnen.');
 const id=random(12),token=random(),challenge=random(),now=Date.now();
 const result=await db.prepare('INSERT INTO players(id,room,token_hash,name,seen,challenge) SELECT ?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM players WHERE room=? AND seen>?)<4').bind(id,code,await digest(token),clean(body.name,20)||'Pfote',now,challenge,code,now-TTL).run();
 if(result.meta.changes!==1)throw fault(409,'Dieser Raum ist voll.');
 return {session:id,token,room:code,challenge,isHost:false,...await snapshot(db,{id,room:code,host:room.host})};
}
async function sync(db,request,body){
 const player=await session(db,request,body),now=Date.now(),updates=[];
 const position=state(body.state,player.owner,player.special);
 updates.push(db.prepare('UPDATE players SET seen=?,state=? WHERE id=?').bind(now,position?JSON.stringify(position):player.state,player.id));
 let window=player.chat_window,count=player.chat_count;if(now-window>10000){window=now;count=0;}
 const chat=clean(body.chat,280);
 if(chat&&!chat.startsWith('/')&&count<5){updates.push(db.prepare('INSERT INTO events(room,player,name,kind,payload,created) VALUES(?,?,?,?,?,?)').bind(player.room,player.id,player.name,'chat',JSON.stringify({text:chat}),now));count++;}
 updates.push(db.prepare('UPDATE players SET chat_window=?,chat_count=? WHERE id=?').bind(window,count,player.id));
 for(const effect of Array.isArray(body.effects)?body.effects.slice(0,2):[]){
  if(!effect||!['bark','shot','blast'].includes(effect.action)||!Array.isArray(effect.p)||effect.p.length!==3||!effect.p.every(Number.isFinite)||effect.p.some(x=>Math.abs(x)>2200))continue;
  if(effect.action==='blast'&&(!player.owner||!player.special))continue;
  updates.push(db.prepare('INSERT INTO events(room,player,name,kind,payload,created) VALUES(?,?,?,?,?,?)').bind(player.room,player.id,player.name,effect.action,JSON.stringify({p:effect.p}),now));
 }
 // Bound retained room events; no global chat history or public room directory.
 updates.push(db.prepare('DELETE FROM events WHERE room=? AND id<(SELECT COALESCE(MAX(id),0)-100 FROM events WHERE room=?)').bind(player.room,player.room));
 await db.batch(updates);
 return snapshot(db,player,body.since);
}
async function authorize(db,request,body){
 const p=await session(db,request,body);
 const proof={session:p.id,room:p.room,challenge:p.challenge,action:'owner',time:body.time};
 if(!Number.isFinite(body.time)||Math.abs(Date.now()-body.time)>120000||!await signature(body.signature,proof))throw fault(403,'Besitzer-Schlüssel konnte nicht bestätigt werden.');
 await db.prepare('UPDATE players SET owner=1 WHERE id=?').bind(p.id).run();return {authorized:true};
}
async function special(db,request,body){
 const p=await session(db,request,body);
 const proof={session:p.id,room:p.room,challenge:p.challenge,action:'special-toggle',enabled:!!body.enabled,sequence:body.sequence,time:body.time};
 if(!p.owner||!Number.isSafeInteger(body.sequence)||body.sequence<=p.sequence||!Number.isFinite(body.time)||Math.abs(Date.now()-body.time)>120000||!await signature(body.signature,proof))throw fault(403,'Diese Aktion ist nicht freigegeben.');
 const result=await db.prepare('UPDATE players SET special=?,sequence=? WHERE id=? AND sequence<?').bind(body.enabled?1:0,body.sequence,p.id,body.sequence).run();
 if(result.meta.changes!==1)throw fault(409,'Aktion wurde bereits verarbeitet.');
 return {enabled:!!body.enabled};
}
const html='<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GCD 1 · Online-Revier</title><style>body{margin:0;background:#142c3a;color:#eef3ee;font:18px/1.6 system-ui}main{max-width:650px;margin:12vh auto;padding:28px}h1{color:#f2c96c}a{display:inline-block;background:#f2c96c;color:#142c3a;padding:14px 22px;border-radius:12px;text-decoration:none;font-weight:700}small{color:#b1ccd4}</style><main><p>GRAND CITY DOG 1</p><h1>Vier Pfoten. Gemeinsam unterwegs.</h1><p>Hier läuft der HTTPS-Dienst für die Spielräume. Öffne das Spiel, wähle „Online“ und teile deinen Raumcode mit Freunden.</p><a href="https://jpk-hash.github.io/damiancraft-downloads/gcd1/">GCD 1 spielen</a><p><small>Bis zu vier Mitspieler. Textchat und Spielerbewegungen werden geteilt. Verkehr und Missionen laufen vorerst auf jedem Gerät separat. Der Gastgeber muss im Raum bleiben. Nachrichten verschwinden, wenn der Gastgeber den Raum schließt; inaktive Räume laufen nach spätestens drei Stunden ab.</small></p></main></html>';
export default {async fetch(request,env){
 const origin=request.headers.get('origin'),url=new URL(request.url);
 const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','vary':'Origin'};
 if(origin&&ALLOWED.has(origin)){headers['access-control-allow-origin']=origin;headers['access-control-allow-methods']='POST,GET,OPTIONS';headers['access-control-allow-headers']='Content-Type,Authorization';headers['access-control-max-age']='600';}
 const respond=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
 if(origin&&!ALLOWED.has(origin))return respond({error:'Diese Spieladresse ist nicht freigegeben.'},403);
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(url.pathname==='/')return new Response(html,{headers:{'content-type':'text/html; charset=utf-8','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'"}});
 if(url.pathname==='/api/health')return respond({ok:!!env.DB,version:1,transport:'https'});
 if(request.method!=='POST')return respond({error:'Nicht gefunden.'},404);
 try{
  if(!env.DB)throw fault(503,'Der Raumdienst wird noch eingerichtet.');
  if(Number(request.headers.get('content-length')||0)>8192)throw fault(413,'Nachricht ist zu groß.');
  const text=await request.text();if(text.length>8192)throw fault(413,'Nachricht ist zu groß.');
  let body;try{body=JSON.parse(text);}catch{throw fault(400,'Ungültige Anfrage.');}
  if(!body||Array.isArray(body)||typeof body!=='object')throw fault(400,'Ungültige Anfrage.');
  const ip=request.headers.get('cf-connecting-ip')||'unknown';rate(ip,'requests',80,1000);
  let result;
  switch(url.pathname){
   case '/api/create':result=await create(env.DB,body,ip);break;
   case '/api/join':result=await join(env.DB,body,ip);break;
   case '/api/sync':result=await sync(env.DB,request,body);break;
   case '/api/owner':result=await authorize(env.DB,request,body);break;
   case '/api/special':result=await special(env.DB,request,body);break;
   case '/api/logout':{const p=await session(env.DB,request,body);await env.DB.prepare('UPDATE players SET owner=0,special=0 WHERE id=?').bind(p.id).run();result={ok:true};break;}
   case '/api/leave':{const p=await session(env.DB,request,body);if(p.host===p.id)await env.DB.prepare('DELETE FROM rooms WHERE code=?').bind(p.room).run();else await env.DB.prepare('DELETE FROM players WHERE id=?').bind(p.id).run();result={ok:true};break;}
   default:throw fault(404,'Nicht gefunden.');
  }
  return respond(result);
 }catch(error){return respond({error:error.status?error.message:'Der Raumdienst ist vorübergehend nicht erreichbar.'},error.status||500);}
}};
export {state,signature};
