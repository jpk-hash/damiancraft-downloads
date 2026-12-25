import * as T from '../teppan-chaos/vendor/three.module.js';
const COLORS=[0xffc844,0x46e4ed,0xff65a7,0xb7ec58,0xa596ff,0xff8b49,0x67b5ff,0xf8ecdd];
export class ArenaView{
 constructor(canvas,kind){
  this.kind=kind;this.canvas=canvas;this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(52,1,.1,1600);this.camera.up.set(0,1,0);
  this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.15;
  this.scene.add(new T.HemisphereLight(0xc7eaff,0x36304d,2.5));const sun=new T.DirectionalLight(0xffedce,3);sun.position.set(-20,55,25);this.scene.add(sun);
  this.materials=new Map();this.actors=[];this.items=[];this.rings=[];this.effects=[];this.cameraReady=false;this.lastEvent=0;this.target=new T.Vector3();this.look=new T.Vector3();this.seed=55;
  this.scene.background=new T.Color(kind==='sky-dash'?0x8ce5ed:kind==='tokyo-drift'?0x0a1027:0x11162d);this.scene.fog=new T.Fog(this.scene.background,kind==='sky-dash'?180:120,kind==='sky-dash'?720:430);
  this.build();this.batchScenery();this.resize();this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(canvas);
 }
 mat(color,glow=false){const key=color+':'+glow;if(!this.materials.has(key))this.materials.set(key,new T.MeshStandardMaterial({color,roughness:.6,metalness:.18,emissive:glow?color:0x000000,emissiveIntensity:glow?1:0}));return this.materials.get(key);}
 mesh(geo,color,parent=this.scene,glow=false){const m=new T.Mesh(geo,this.mat(color,glow));parent.add(m);return m;}
 box(x,y,z,w,h,d,color,parent=this.scene,glow=false){const m=this.mesh(new T.BoxGeometry(w,h,d),color,parent,glow);m.position.set(x,y,z);return m;}
 sphere(x,y,z,r,color,parent=this.scene){const m=this.mesh(new T.SphereGeometry(r,12,8),color,parent);m.position.set(x,y,z);return m;}
 ring(x,y,z,r,color,parent=this.scene){const m=this.mesh(new T.TorusGeometry(r,.18,6,40),color,parent,true);m.position.set(x,y,z);return m;}
 rand(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296;}
 batchScenery(){
  // Static scenery shares a handful of draw calls, including all city windows.
  this.scene.updateMatrixWorld(true);const groups=new Map(),meshes=[];
  this.scene.traverse(m=>{if(m.isMesh&&m!==this.ball){const geo=m.geometry.clone().toNonIndexed();geo.applyMatrix4(m.matrixWorld);let group=groups.get(m.material);if(!group){group=[];groups.set(m.material,group);}group.push(geo);meshes.push(m);}});
  for(const m of meshes){m.removeFromParent();m.geometry.dispose();}
  for(const [material,geometries] of groups){const geo=new T.BufferGeometry();for(const name of ['position','normal']){const length=geometries.reduce((sum,g)=>sum+g.attributes[name].array.length,0),data=new Float32Array(length);let offset=0;for(const g of geometries){data.set(g.attributes[name].array,offset);offset+=g.attributes[name].array.length;}geo.setAttribute(name,new T.BufferAttribute(data,3));}this.scene.add(new T.Mesh(geo,material));for(const g of geometries)g.dispose();}
 }
 ground(w,d,c){return this.box(0,-.35,0,w,.7,d,c);}
 oval(rx,rz,width,color,y){const n=120,v=[],idx=[];for(let i=0;i<=n;i++){const a=i/n*Math.PI*2;for(const k of [-1,1])v.push(Math.cos(a)*(rx+k*width/2),y,Math.sin(a)*(rz+k*width/2));if(i<n){const j=i*2;idx.push(j,j+1,j+2,j+1,j+3,j+2);}}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(idx);geo.computeVertexNormals();const m=this.mesh(geo,color);m.material=new T.MeshStandardMaterial({color,side:T.DoubleSide,roughness:.95});}
 build(){
  const kind=this.kind;
  if(kind==='tokyo-drift'){
   this.ground(340,280,0x141d36);this.oval(55,38,24,0x34384a,.025);this.oval(55,38,.22,0xffda6b,.04);
   for(const r of [.75,1.27])for(let i=0;i<100;i++){const a=i/100*Math.PI*2,b=this.box(Math.cos(a)*55*r,.5,Math.sin(a)*38*r,3.5*r,1, .45,i%5?0xdddde8:0x4bdced);b.rotation.y=-a-Math.PI/2;}
   for(let i=0;i<95;i++){const a=this.rand()*Math.PI*2,r=1.65+this.rand()*1.6,x=Math.cos(a)*55*r,z=Math.sin(a)*38*r,h=8+this.rand()*48,w=6+this.rand()*11;this.box(x,h/2,z,w,h,w,0x202b49);for(let j=4;j<h;j+=4)this.box(x,j,z+w/2+.02,w*.8,.35,.05,i%2?0x49bdda:0xce76cc,this.scene,true);}
   for(let i=0;i<14;i++){const a=i/14*Math.PI*2,x=Math.cos(a)*55*1.35,z=Math.sin(a)*38*1.35;this.box(x,4,z,.15,8,.15,0x788398);this.box(x,8,z,3,.2,.8,0xf8bd8c,this.scene,true);}
   this.box(55,9,0,22,.5,.6,0x4ce3ef,this.scene,true);this.box(45,4.5,0,.5,9,.5,0xe1e9fa);this.box(65,4.5,0,.5,9,.5,0xe1e9fa);
   for(let j=0;j<10;j++)this.box(45+j*2,.055,0,1.9,.03,1,j%2?0xffffff:0x101827);
  }else if(kind==='sky-dash'){
   this.box(0,-2,-800,1300,2,2400,0x21b6c8);
   for(let i=0;i<80;i++){const x=(i%2?1:-1)*(33+this.rand()*110),z=60-this.rand()*2200,h=8+this.rand()*40;this.box(x,h/2-5,z,13+this.rand()*25,h,18+this.rand()*30,0xcb866c);this.box(x,h-4,z,17,.8,23,0xf8bf89);}
   for(let i=0;i<55;i++){const group=new T.Group();group.position.set((this.rand()-.5)*220,42+this.rand()*25,60-this.rand()*2100);this.scene.add(group);for(let j=0;j<3;j++)this.sphere(j*4,0,0,3.5+this.rand()*3,0xf2ffff,group);}
  }else if(kind==='crystal-rush'){
   this.ground(48,34,0x202041);for(let i=-20;i<=20;i+=4)this.box(i,.02,0,.035,.03,30,0x433869);for(let i=-12;i<=12;i+=4)this.box(0,.02,i,44,.03,.035,0x433869);
   for(const z of [-16,16])this.box(0,.3,z,47,.5,.22,0xb88dff,this.scene,true);for(const x of [-23,23])this.box(x,.3,0,.22,.5,32,0x4fe2e8,this.scene,true);
   for(let i=0;i<110;i++)this.sphere((this.rand()-.5)*220,8+this.rand()*90,(this.rand()-.5)*160,.10+this.rand()*.12,0xb9c6f9);
  }else if(kind==='bomb-bump'){
   this.ground(34,34,0x503e79);for(let x=-14;x<=14;x+=4)for(let z=-14;z<=14;z+=4)this.box(x,.015,z,3.85,.03,3.85,(x+z)%8?0x584382:0x654e91);
   for(const x of [-5,5])for(const z of [-5,5]){this.box(x,1.6,z,3.1,3.2,3.1,0x8073c9);this.box(x,3.3,z,3.3,.25,3.3,0x62e3df,this.scene,true);}
   for(const z of [-16,16])this.box(0,.5,z,32,1,.35,0xfc9bc6);for(const x of [-16,16])this.box(x,.5,0,.35,1,32,0xa7d9ff);
  }else{
   this.ground(44,32,0x17243e);for(const z of [-14.8,14.8])this.box(0,.04,z,42,.08,.12,0x436481,this.scene,true);for(const x of [-20.8,20.8])this.box(x,.04,0,.12,.08,30,0x436481,this.scene,true);
   const center=this.ring(0,.07,0,5,0x3d6881);center.rotation.x=-Math.PI/2;this.box(0,.03,0,42,.05,.05,0x3d6881);this.box(0,.03,0,.05,.05,30,0x3d6881);
   this.ball=this.sphere(0,.7,0,.5,0xffffff);this.ball.material=this.mat(0xcafcff,true);
  }
 }
 car(color){const g=new T.Group();this.box(0,.65,0,1.9,.65,3.8,color,g);this.box(0,1.2,-.1,1.55,.65,1.9,color,g);this.box(0,1.28,-1.07,1.35,.38,.04,0x1d344b,g);this.box(0,1.28,.88,1.35,.38,.04,0x1d344b,g);for(const x of [-.99,.99]){for(const z of [-1.2,1.2]){const w=this.mesh(new T.CylinderGeometry(.44,.44,.24,12),0x121a29,g);w.rotation.z=Math.PI/2;w.position.set(x,.43,z);}this.box(x*.75,.72,-1.92,.4,.14,.04,0xd1ffff,g,true);this.box(x*.75,.72,1.92,.4,.14,.04,0xff3768,g,true);}this.box(0,.95,1.7,2,.12,.4,0x1d263d,g);return g;}
 plane(color){const g=new T.Group();const body=this.mesh(new T.CapsuleGeometry(.45,2.1,4,10),color,g);body.rotation.x=Math.PI/2;body.position.y=.3;this.box(0,.3,0,5,.15,1,color,g);this.box(0,.7,1.1,2,.13,.65,color,g);this.box(0,1,1.2,.12,.9,.55,color,g);this.sphere(0,.75,-.3,.45,0x1b485d,g);const prop=this.box(0,.3,-1.65,.12,2.3,.09,0xf5f8de,g);g.userData.prop=prop;return g;}
 robot(color){const g=new T.Group();this.sphere(0,.85,0,.75,color,g);this.box(0,1.2,.56,1,.4,.25,0x23304c,g);for(const x of [-.28,.28])this.box(x,1.23,.7,.16,.12,.035,0xd8ffff,g,true);for(const x of [-.42,.42])this.sphere(x,.2,0,.25,0x25304c,g);return g;}
 actor(p){let a;if(this.kind==='tokyo-drift')a=this.car(COLORS[p.id]);else if(this.kind==='sky-dash'||this.kind==='crystal-rush')a=this.plane(COLORS[p.id]);else if(this.kind==='neon-volley'){a=new T.Group();this.box(0,.45,0,7,.65,.5,COLORS[p.id],a,true);}else a=this.robot(COLORS[p.id]);this.scene.add(a);this.actors[p.id]=a;return a;}
 update(g,own,dt=1/60,instant=false){
  if(!g)return;const kind=this.kind;
  for(const p of g.players){const a=this.actors[p.id]||this.actor(p),z=kind==='sky-dash'?-p.z:p.z;const alpha=instant?1:1-Math.exp(-18*dt);a.position.lerp(new T.Vector3(p.x,kind==='sky-dash'?p.y:0,z),alpha);a.visible=p.respawn<=0&&(kind!=='sky-dash'||p.id===own||p.z>=g.players[own].z-1);
   let turn=kind==='tokyo-drift'?-p.a-Math.PI/2:kind==='sky-dash'?0:kind==='crystal-rush'?Math.PI+p.a:kind==='neon-volley'?(p.side>1?Math.PI/2:0):p.a;
   a.rotation.y+=Math.atan2(Math.sin(turn-a.rotation.y),Math.cos(turn-a.rotation.y))*alpha;
   if(kind==='sky-dash'){a.rotation.z=p.a;a.rotation.x=p.vy*.025;a.userData.prop.rotation.z+=dt*40;}
   if(kind==='crystal-rush'){a.scale.setScalar(.65);a.rotation.z=0;}
   if(kind==='bomb-bump')a.position.y=Math.abs(Math.sin(g.t*12+p.id))*.09*Math.min(1,Math.hypot(p.vx,p.vz)/4);
   if(kind==='neon-volley')a.scale.x=p.boost>0?11/7:1;
  }
  if(kind==='sky-dash')for(let i=0;i<g.gates.length;i++){const q=g.gates[i],r=this.rings[i]||(this.rings[i]=this.ring(q.x,q.y,-q.z,q.r,0xffc13f));r.visible=q.z>(g.players[own]?.z||0)-40&&q.z<(g.players[own]?.z||0)+600;}
  if(kind==='crystal-rush'){
   for(const n of g.nodes){let m=this.items[n.id];if(!m){m=this.mesh(new T.OctahedronGeometry(.7,0),[0x5fe5e8,0xffd16e,0xdd91ff][n.color],this.scene,true);m.position.set(n.x,1,n.z);this.items[n.id]=m;}m.visible=n.ready<=g.t;m.rotation.y=g.t*.8+n.id;m.position.y=1+Math.sin(g.t*2+n.id)*.2;}
   for(let i=0;i<g.gates.length;i++){const r=g.gates[i],m=this.rings[i]||(this.rings[i]=this.mesh(new T.IcosahedronGeometry(1.25,0),0x716d93)),a=r.a+g.t*r.speed;m.position.set(Math.cos(a)*r.r,.8,Math.sin(a)*r.r*.65);m.rotation.x=g.t*.3;m.rotation.z=g.t*.5;}
  }
  if(kind==='bomb-bump'){
   if(!this.bomb){this.bomb=new T.Group();this.sphere(0,0,0,.53,0x15203c,this.bomb);this.box(0,.6,0,.12,.45,.12,0xffba51,this.bomb,true);this.scene.add(this.bomb);}
   const p=g.players[g.holder];this.bomb.position.set(p.x,2.5+Math.sin(g.t*8)*.15,p.z);this.bomb.scale.setScalar(g.fuse<3?1+Math.sin(g.t*18)*.18:1);
  }
  if(kind==='neon-volley')this.ball.position.lerp(new T.Vector3(g.ball.x,.7,g.ball.z),instant?1:1-Math.exp(-30*dt));
  const p=g.players[own]||g.players[0];let cx,cy,cz,lx=p.x,ly=.8,lz=p.z;
  if(kind==='tokyo-drift'){cx=p.x-Math.cos(p.a)*10;cy=6.5;cz=p.z-Math.sin(p.a)*10;lx+=Math.cos(p.a)*5;lz+=Math.sin(p.a)*5;}
  else if(kind==='sky-dash'){cx=p.x*.85;cy=p.y+4.5;cz=-p.z+13;lx=p.x;ly=p.y;lz=-p.z-24;}
  else{cx=0;cy=kind==='crystal-rush'?39:kind==='neon-volley'?39:34;cz=kind==='neon-volley'?25:24;lx=ly=lz=0;}
  const speed=this.cameraReady&&!instant?1-Math.exp(-6*dt):1;this.camera.position.lerp(new T.Vector3(cx,cy,cz),speed);this.look.lerp(new T.Vector3(lx,ly,lz),speed);this.camera.lookAt(this.look);this.cameraReady=true;
  for(const e of g.events)if(e.id>this.lastEvent){this.lastEvent=e.id;const ring=this.ring(e.x,.2,kind==='sky-dash'?-e.z:e.z,e.type==='boom'?2:1,e.type==='boom'?0xff926b:0xfff2a0);ring.rotation.x=-Math.PI/2;this.effects.push({mesh:ring,life:.55});}
  this.effects=this.effects.filter(e=>{e.life-=dt;e.mesh.scale.setScalar(1+(1-e.life/.55)*2);e.mesh.visible=e.life>0;if(e.life<=0){this.scene.remove(e.mesh);e.mesh.geometry.dispose();return false;}return true;});
  this.renderer.render(this.scene,this.camera);
 }
 resize(){const w=this.canvas.clientWidth||innerWidth,h=this.canvas.clientHeight||innerHeight;this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();}
}
