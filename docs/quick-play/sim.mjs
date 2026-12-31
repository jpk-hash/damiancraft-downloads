export const TYPES = ['tokyo-drift','sky-dash','crystal-rush','bomb-bump','neon-volley'];
export const MAX_PLAYERS = kind => kind === 'neon-volley' ? 6 : 8;
export const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
export const angle = a => Math.atan2(Math.sin(a),Math.cos(a));
const TAU=Math.PI*2;
export function trackPoint(a){return{x:Math.cos(a)*(62+8*Math.sin(a*3)),z:Math.sin(a)*(48+6*Math.sin(a*2))};}
export const TRACK=Array.from({length:160},(_,i)=>{const a=i/160*TAU,p=trackPoint(a),q=trackPoint(a+.002),l=Math.hypot(q.x-p.x,q.z-p.z);return {...p,tx:(q.x-p.x)/l,tz:(q.z-p.z)/l};});
export const BLOCKS={'bomb-bump':[[-5,-5,2.3],[-5,5,2.3],[5,-5,2.3],[5,5,2.3]],'crystal-rush':[[0,0,2.8],[-11,-6,2.1],[11,6,2.1]]};
export function nearestTrack(x,z){let best=0,d=Infinity;for(let i=0;i<TRACK.length;i++){const p=TRACK[i],n=(x-p.x)**2+(z-p.z)**2;if(n<d){d=n;best=i;}}return{...TRACK[best],index:best,d:Math.sqrt(d)};}
function random(g){let s=g.seed|0;s^=s<<13;s^=s>>>17;s^=s<<5;g.seed=s>>>0;return g.seed/4294967296;}
function event(g,type,p,x=p?.x||0,z=p?.z||0,value=0){g.eventId++;g.events.push({id:g.eventId,type,p:p?.id??-1,x,z,value,life:1.1});if(g.events.length>24)g.events.shift();}
export function create(kind,humans=[{name:'Du'}],seed=73491){
 if(!TYPES.includes(kind))throw Error('Unknown game');
 const count=Math.min(MAX_PLAYERS(kind),Math.max(4,humans.length));
 const g={kind,seed:(seed>>>0)||1,t:-3,tick:0,duration:60,over:false,eventId:0,events:[],players:[],nodes:[],gates:[],holder:0,fuse:8,transfer:0,ball:{x:0,z:0,vx:11,vz:13,last:-1,cool:.6},round:0};
 for(let i=0;i<count;i++){
  const theta=-i*.16,p={id:i,name:humans[i]?.name||['Momo','Kai','Rio','Luna','Zed','Nova','Pip','Ari'][i],bot:!humans[i],x:0,y:0,z:0,vx:0,vy:0,vz:0,a:0,score:0,combo:0,cool:0,boost:0,hit:0,stun:0,gate:0,checkpoint:i?0:1,laps:0,s:0,lives:3,respawn:0,side:i%4,look:0};
  if(kind==='tokyo-drift'){const q=trackPoint(theta),r=trackPoint(theta+.002);p.x=q.x;p.z=q.z;p.a=Math.atan2(r.z-q.z,r.x-q.x);}
  if(kind==='neon-volley'&&count>4)p.s=i===0||i===1?-7:i>=4?7:0;
  if(kind==='sky-dash'){p.x=(i-(count-1)/2)*2.4;p.y=19;p.z=-i*2;}
  if(kind==='crystal-rush'||kind==='bomb-bump'){p.x=Math.cos(i*TAU/count)*9;p.z=Math.sin(i*TAU/count)*9;}
  if(kind==='bomb-bump'||kind==='crystal-rush')p.look=Math.atan2(p.x,p.z);g.players.push(p);
 }
 if(kind==='sky-dash')for(let i=0;i<48;i++)g.gates.push({x:(random(g)-.5)*23,y:13+random(g)*14,z:40+i*38,r:4.3});
 if(kind==='crystal-rush')for(let i=0;i<26;i++){let x,z;do{x=(random(g)-.5)*38;z=(random(g)-.5)*25;}while(BLOCKS[kind].some(b=>Math.hypot(x-b[0],z-b[1])<b[2]+1.4));g.nodes.push({id:i,x,z,color:i%3,ready:0,value:i%7===0?75:25});}
 if(kind==='crystal-rush')for(let i=0;i<7;i++)g.gates.push({a:i*.9,r:7+i*1.9,speed:(i%2?1:-1)*(.25+i*.025)});
 return g;
}
export function botInput(g,p){
 if(g.kind==='tokyo-drift'){
  const near=nearestTrack(p.x,p.z),q=TRACK[(near.index+7)%TRACK.length],target=Math.atan2(q.z-p.z,q.x-p.x),turn=clamp(angle(target-p.a)*2.2,-1,1);
  return{x:turn,y:1,drift:Math.abs(turn)>.35,action:Math.abs(turn)<.22};
 }
 if(g.kind==='sky-dash'){const gate=g.gates[Math.min(p.gate,g.gates.length-1)];return{x:clamp((gate.x-p.x)*.55,-1,1),y:clamp((gate.y-p.y)*.55,-1,1),action:p.cool<=0&&Math.abs(p.x-gate.x)<2};}
 if(g.kind==='crystal-rush'){
  let near=null,d=Infinity;for(const n of g.nodes)if(n.ready<=g.t){const distance=Math.hypot(p.x-n.x,p.z-n.z);if(distance<d){near=n;d=distance;}}
  return near?{x:clamp((near.x-p.x)*.8,-1,1),y:clamp((p.z-near.z)*.8,-1,1),action:d<6}:{};
 }
 if(g.kind==='bomb-bump'){
  const carrier=g.players[g.holder];let target;
  if(g.holder===p.id)target=g.players.filter(q=>q!==p&&q.respawn<=0).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
  const x=target?target.x-p.x:p.x-carrier.x,z=target?target.z-p.z:p.z-carrier.z,d=Math.hypot(x,z)||1;
  return{x:clamp(x/d+Math.sin(g.t+p.id)*.25,-1,1),y:clamp(-z/d+Math.cos(g.t+p.id)*.25,-1,1),action:g.holder===p.id||Math.hypot(x,z)<5};
 }
 const target=p.side<2?g.ball.x:g.ball.z;return{x:clamp((target-p.s)*.8,-1,1),y:0,action:p.cool<=0};
}
export function motion(g,p,input,dt){
 const u={x:clamp(Number.isFinite(input?.x)?input.x:0,-1,1),y:clamp(Number.isFinite(input?.y)?input.y:0,-1,1),action:!!input?.action,drift:!!input?.drift,jump:!!input?.jump};
 if(Number.isFinite(input?.yaw))p.look=angle(input.yaw);
 for(const k of ['cool','boost','hit','stun','respawn'])p[k]=Math.max(0,p[k]-dt);
 if(p.respawn>0)return;
 if(u.action&&p.cool<=0){p.boost=g.kind==='neon-volley'?1:g.kind==='bomb-bump'?.2:1.05;p.cool=g.kind==='bomb-bump'?2.4:5;}
 if(g.kind==='tokyo-drift'){
  const speed=Math.hypot(p.vx,p.vz),grip=u.drift?1.35:7.4;
  p.a+=u.x*clamp(speed/11,.12,1)*1.55*dt;
  const fx=Math.cos(p.a),fz=Math.sin(p.a),forward=clamp(p.vx*fx+p.vz*fz+u.y*(p.boost>0?50:23)*dt,-7,p.boost>0?37:25)*Math.exp(-.28*dt),lateral=(-p.vx*fz+p.vz*fx)*Math.exp(-grip*dt);
  p.vx=fx*forward-fz*lateral;p.vz=fz*forward+fx*lateral;
  p.x+=p.vx*dt;p.z+=p.vz*dt;
  const q=nearestTrack(p.x,p.z);p.progress=q.index;if(q.d>9){const nx=(p.x-q.x)/q.d,nz=(p.z-q.z)/q.d;p.x=q.x+nx*8.9;p.z=q.z+nz*8.9;const v=p.vx*nx+p.vz*nz;if(v>0){p.vx-=v*1.35*nx;p.vz-=v*1.35*nz;}p.combo=0;p.hit=.35;}
 }else if(g.kind==='sky-dash'){
  p.vx+=(u.x*12-p.vx)*(1-Math.exp(-5*dt));p.vy+=(u.y*10-p.vy)*(1-Math.exp(-5*dt));p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=(p.boost>0?35:24)*dt;
  if(Math.abs(p.x)>19||p.y<7||p.y>35){p.x=clamp(p.x,-19,19);p.y=clamp(p.y,7,35);p.vx*=-.4;p.vy*=-.4;if(p.hit<=0){p.score=Math.max(0,p.score-35);p.combo=0;p.hit=1;}}
  p.a=-p.vx*.035;
 }else if(g.kind==='neon-volley'){
  p.vx=u.x*18;p.s=clamp(p.s+p.vx*dt,-(p.side<2?16:10),p.side<2?16:10);
  if(p.side===0){p.x=p.s;p.z=14;}if(p.side===1){p.x=p.s;p.z=-14;}if(p.side===2){p.x=-20;p.z=p.s;}if(p.side===3){p.x=20;p.z=p.s;}
 }else{
  const d=Math.max(1,Math.hypot(u.x,u.y)),speed=p.boost>0?(g.kind==='bomb-bump'?23:13):9,drag=1-Math.exp(-12*dt);
  p.vx+=(u.x/d*speed-p.vx)*drag;p.vz+=(-u.y/d*speed-p.vz)*drag;p.x+=p.vx*dt;p.z+=p.vz*dt;if(Math.hypot(p.vx,p.vz)>.3)p.a=Math.atan2(p.vx,p.vz);
  p.x=clamp(p.x,g.kind==='crystal-rush'?-22:-15,g.kind==='crystal-rush'?22:15);p.z=clamp(p.z,g.kind==='crystal-rush'?-15:-15,15);
  for(const [x,z,radius]of BLOCKS[g.kind]||[]){const dx=p.x-x,dz=p.z-z,r=Math.hypot(dx,dz);if(r<radius&&r>.0001){p.x=x+dx/r*radius;p.z=z+dz/r*radius;}}
  if(u.jump&&p.y<=.001){p.vy=8;}p.vy-=18*dt;p.y=Math.max(0,p.y+p.vy*dt);if(p.y===0)p.vy=0;
  if(!Number.isFinite(input?.yaw)&&Math.hypot(p.vx,p.vz)>.3)p.look=Math.atan2(-p.vx,-p.vz);
 }
}
function volley(g,dt){
 const b=g.ball;if(b.cool>0){b.cool-=dt;return;}
 const steps=Math.max(1,Math.ceil(Math.hypot(b.vx,b.vz)*dt/.4));
 for(let j=0;j<steps;j++){
  b.x+=b.vx*dt/steps;b.z+=b.vz*dt/steps;
  let side=-1;if(b.z>13.25&&b.vz>0)side=0;if(b.z< -13.25&&b.vz<0)side=1;if(b.x< -19.25&&b.vx<0)side=2;if(b.x>19.25&&b.vx>0)side=3;
  if(side<0)continue;
  const coordinate=side<2?b.x:b.z,p=g.players.filter(p=>p.side===side).sort((a,b)=>Math.abs(coordinate-a.s)-Math.abs(coordinate-b.s))[0],width=p.boost>0?5.5:3.5;
  if(Math.abs(coordinate-p.s)<width+.55){
   const offset=(coordinate-p.s)/width,speed=clamp(Math.hypot(b.vx,b.vz)+(p.boost>0?4:.6),17,32);
   if(side<2){b.vx=offset*speed*.65;b.vz=(side===0?-1:1)*Math.sqrt(Math.max(20,speed*speed-b.vx*b.vx));b.z=(side===0?1:-1)*13.15;}
   else{b.vz=offset*speed*.65;b.vx=(side===2?1:-1)*Math.sqrt(Math.max(20,speed*speed-b.vz*b.vz));b.x=(side===2?-1:1)*19.15;}
   p.score+=5;p.combo++;b.last=p.id;event(g,'hit',p,b.x,b.z,5);
  }else{
   p.lives=Math.max(0,p.lives-1);p.combo=0;p.hit=.7;
   if(b.last>=0&&g.players[b.last].side!==side){g.players[b.last].score+=100;event(g,'goal',g.players[b.last],0,0,100);}
   b.x=b.z=0;b.vx=(side===2?-1:side===3?1:random(g)>.5?1:-1)*10;b.vz=(side===0?1:side===1?-1:random(g)>.5?1:-1)*12;b.cool=.65;b.last=-1;
   if(!p.lives)p.lives=3;
   break;
  }
 }
}
export function step(g,inputs,dt){
 if(g.over)return;dt=clamp(dt,0,1/20);g.tick++;g.t+=dt;g.events=g.events.filter(e=>(e.life-=dt)>0);
 if(g.t<0)return;
 for(const p of g.players){
  motion(g,p,p.bot?botInput(g,p):inputs[p.id]||{},dt);
  if(g.kind==='tokyo-drift'){
   const speed=Math.hypot(p.vx,p.vz),slip=Math.abs(angle(Math.atan2(p.vz,p.vx)-p.a));
   if(speed>7&&slip>.12&&slip<1.2&&p.hit<=0){p.combo+=dt;p.score+=dt*speed*slip*(1+Math.min(4,Math.floor(p.combo/3)));}else p.combo=Math.max(0,p.combo-dt*1.7);
   const quarter=Math.floor((p.progress||0)/40);
   if(quarter===p.checkpoint){p.checkpoint=(p.checkpoint+1)%4;p.score+=100;if(!p.checkpoint)p.laps++;event(g,'checkpoint',p,p.x,p.z,100);}
  }
  if(g.kind==='sky-dash'){
   while(p.gate<g.gates.length&&p.z>=g.gates[p.gate].z){const gate=g.gates[p.gate++];if(Math.hypot(p.x-gate.x,p.y-gate.y)<gate.r){p.combo++;const points=100+Math.min(p.combo,10)*20;p.score+=points;event(g,'collect',p,p.x,p.z,points);}else{p.combo=0;p.hit=.6;}}
  }
  if(g.kind==='crystal-rush'){
   for(const n of g.nodes)if(n.ready<=g.t&&Math.hypot(n.x-p.x,n.z-p.z)<(p.boost>0?6:1.5)){n.ready=g.t+3.5;const value=n.value||25;p.score+=value;p.combo++;event(g,'collect',p,n.x,n.z,value);}
   for(const rock of g.gates){const a=rock.a+g.t*rock.speed,x=Math.cos(a)*rock.r,z=Math.sin(a)*rock.r*.65;if(Math.hypot(p.x-x,(p.y||0)+.9-1.4,p.z-z)<1.7&&p.hit<=0){p.score=Math.max(0,p.score-40);p.combo=0;p.hit=1.2;p.vx*=-.8;p.vz*=-.8;event(g,'crash',p);}}
  }
  if(g.kind==='bomb-bump'&&p.respawn<=0)p.score+=dt*(p.id===g.holder ? .3 : 2);
 }
 if(g.kind==='tokyo-drift'){for(let i=0;i<g.players.length;i++)for(let j=i+1;j<g.players.length;j++){const a=g.players[i],b=g.players[j],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(d<2.15&&d>.001){const n=(2.15-d)*.5;a.x-=dx/d*n;a.z-=dz/d*n;b.x+=dx/d*n;b.z+=dz/d*n;}}}
 if(g.kind==='bomb-bump'){
  g.transfer=Math.max(0,g.transfer-dt);g.fuse-=dt;
  const holder=g.players[g.holder];
  if(g.transfer<=0)for(const q of g.players)if(q!==holder&&q.respawn<=0&&Math.hypot(q.x-holder.x,(q.y||0)-(holder.y||0),q.z-holder.z)<1.95){g.holder=q.id;g.transfer=.75;holder.score+=15;event(g,'pass',holder,q.x,q.z,15);break;}
  if(g.fuse<=0){const p=g.players[g.holder];p.score=Math.max(0,p.score-60);p.lives=Math.max(0,p.lives-1);p.respawn=1.5;p.x=(random(g)>.5?1:-1)*12;p.z=(random(g)>.5?1:-1)*12;p.vx=p.vz=0;event(g,'boom',p);g.round++;g.holder=(g.holder+1)%g.players.length;g.fuse=8;g.transfer=1.6;}
 }
 if(g.kind==='neon-volley')volley(g,dt);
 if(g.t>=g.duration){g.t=g.duration;g.over=true;}
}
