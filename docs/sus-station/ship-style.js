import * as T from './three.module.js';
// Shared textures and batched opaque fittings keep the room detail inexpensive.
const textures=new Map();
export function metalTexture(kind){
 if(textures.has(kind))return textures.get(kind);
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;const c=canvas.getContext('2d');
 c.fillStyle=kind==='floor'?'#c0c2c6':kind==='ceiling'?'#a9adb3':'#b9bdc3';c.fillRect(0,0,256,256);
 if(kind==='floor'){
  c.fillStyle='#8e98a3';c.fillRect(0,0,256,256);
  for(const y of [0,128]){c.fillStyle='#465362';c.fillRect(0,y,256,2);c.fillStyle='#b0bbc6';c.fillRect(0,y+3,256,1);}
  c.fillStyle='#536170';c.fillRect(0,0,2,256);c.fillStyle='#b2bec8';c.fillRect(3,0,1,256);
  for(let i=0;i<7;i++){c.fillStyle='#172636'+(12-i).toString(16).padStart(2,'0');c.fillRect(i*2,0,2,256);c.fillRect(0,i*2,256,2);}
  for(const x of [10,244])for(const y of [10,120,138,246]){c.fillStyle='#586777';c.fillRect(x,y,2,2);}
 }else{
  c.fillStyle='#59616e';c.fillRect(0,0,256,4);c.fillRect(0,252,256,4);c.fillRect(0,0,4,256);c.fillRect(252,0,4,256);c.fillStyle='#d2d7df';c.fillRect(5,5,246,2);c.fillRect(5,5,2,246);
  for(const x of [14,240])for(const y of [14,240]){c.fillStyle='#5c6470';c.beginPath();c.arc(x,y,3,0,Math.PI*2);c.fill();c.fillStyle='#ccd2db';c.fillRect(x-1,y-2,2,1);}
  c.fillStyle='#8d96a3';c.fillRect(7,186,242,2);c.fillStyle='#c3cbd6';c.fillRect(7,189,242,1);
  if(kind==='ceiling'){c.fillStyle='#697789';c.fillRect(55,54,146,148);c.fillStyle='#b2bac6';c.fillRect(60,60,136,136);for(let y=72;y<195;y+=12){c.fillStyle='#748292';c.fillRect(72,y,112,3);}}
 }
 let seed=19;for(let i=0;i<180;i++){seed=(seed*16807)%2147483647;const x=seed%256;seed=(seed*16807)%2147483647;c.fillStyle=i%2?'#ffffff06':'#161d280a';c.fillRect(x,seed%256,1,i%5+1);}
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=2;textures.set(kind,texture);return texture;
}
export function shipMaterials(){return {
 floor:new T.MeshLambertMaterial({color:0x919ca7,map:metalTexture('floor')}),
 floorAlt:new T.MeshLambertMaterial({color:0x8c96a2,map:metalTexture('floor')}),
 wall:new T.MeshLambertMaterial({color:0x919ca7,map:metalTexture('wall')}),
 ceiling:new T.MeshLambertMaterial({color:0x9099a5,map:metalTexture('ceiling')})
};}
function add(root,geo,material,x=0,y=0,z=0){const mesh=new T.Mesh(geo,material);mesh.position.set(x,y,z);root.add(mesh);return mesh;}
function tube(root,points,radius,material){const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));return add(root,new T.TubeGeometry(path,Math.max(8,points.length*3),radius,7,false),material);}
export function industrialTank(root,x,z,radius,height,{mat,neon},tone=0x939ba7){
 const g=new T.Group();g.position.set(x,0,z);root.add(g);g.userData.fitting='pressure-tank';
 const shell=mat(tone),edge=mat(0x363e4b),steel=mat(0xb4bdc9);
 add(g,new T.CylinderGeometry(radius*1.07,radius*1.07,.12,16),edge,0,.06,0);
 add(g,new T.CapsuleGeometry(radius,height-radius*2,5,16),shell,0,height/2+.08,0);
 for(const y of [.18,height-.10])add(g,new T.CylinderGeometry(radius*1.06,radius*1.06,.12,16),edge,0,y,0);
 add(g,new T.CylinderGeometry(radius*.40,radius*.42,.16,12),steel,0,height+.02,0);
 add(g,new T.CylinderGeometry(radius*.32,radius*.32,.03,12),edge,0,height+.12,0);
 const gauge=add(g,new T.CylinderGeometry(.12,.12,.055,16),edge,radius*.32,height*.67,radius*.90);gauge.rotation.x=Math.PI/2;
 const dial=add(g,new T.CircleGeometry(.09,14),mat(0xe2e0d2),radius*.32,height*.67,radius*.90+.03);const needle=add(g,new T.BoxGeometry(.014,.12,.01),mat(0x75483b),radius*.32,height*.67,radius*.90+.04);needle.rotation.z=-.5;
 add(g,new T.BoxGeometry(.05,.32,.015),neon(0xa4bfcb),-radius*.27,height*.56,radius*.96);
 const sign=add(g,new T.BoxGeometry(.19,.17,.025),mat(0xd6ba51),0,height*.76,radius*.96);sign.rotation.z=.68;
 tube(g,[[-radius*.6,height+.08,0],[-radius*.7,height+.28,0],[-radius*1.05,height+.28,-.08],[-radius*1.12,height-.20,-.12]],.055,edge);
 return g;
}
export function cargoCrate(root,x,z,{mat}){
 const g=new T.Group();g.position.set(x,0,z);root.add(g);g.userData.fitting='sealed-crate';
 add(g,new T.BoxGeometry(1.5,1.42,1.5),mat(0x929ba7),0,.71,0);
 for(const y of [.12,1.30])add(g,new T.BoxGeometry(1.58,.13,1.58),mat(0x404954),0,y,0);
 for(const side of [-1,1]){add(g,new T.BoxGeometry(.085,1.35,1.58),mat(0x626e7c),side*.54,.70,0);add(g,new T.BoxGeometry(1.58,1.35,.065),mat(0x626e7c),0,.70,side*.54);}
 add(g,new T.BoxGeometry(.48,.32,.025),mat(0xd4c478),0,.83,.77);for(let i=0;i<4;i++)add(g,new T.BoxGeometry(.035,.23,.012),mat(0x46505d),-.15+i*.095,.83,.788);
 return g;
}
export function wallFan(root,x,y,z,radius,{mat,neon}){
 const g=new T.Group();g.position.set(x,y,z);root.add(g);g.userData.fitting='air-filter';
 const face=add(g,new T.CylinderGeometry(radius*1.10,radius*1.10,.055,20),mat(0x303844));face.rotation.x=Math.PI/2;
 const interior=add(g,new T.CircleGeometry(radius,20),mat(0x525e6f),0,0,.033);
 add(g,new T.TorusGeometry(radius,.035,5,24),mat(0xaab5c4),0,0,.06);
 for(let i=0;i<5;i++){const a=i*Math.PI*2/5+.2,b=add(g,new T.BoxGeometry(radius*.30,radius*.73,.035),mat(0x3b4554),Math.sin(a)*radius*.40,Math.cos(a)*radius*.40,.07);b.rotation.z=-a+.48;}
 add(g,new T.SphereGeometry(radius*.18,10,7),mat(0x929fb1),0,0,.085);
 for(const a of [0,Math.PI/2]){const bar=add(g,new T.BoxGeometry(radius*1.95,.025,.025),mat(0x465262),0,0,.10);bar.rotation.z=a;}
 return g;
}
function ceilingCove(panel,material){const section=[[.01,2.99],[.035,3.17],[.12,3.36],[.28,3.53],[.48,3.65],[.68,3.70]],vertices=[];for(let i=1;i<section.length;i++){const [z0,y0]=section[i-1],[z1,y1]=section[i];vertices.push(-1,y0,z0,1,y0,z0,1,y1,z1,-1,y0,z0,1,y1,z1,-1,y1,z1);}const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();add(panel,geometry,material);}
function passageArches(map,root,{mat,neon}){
 const chosen=[];for(const path of map.corridors||[])for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],length=Math.hypot(b[0]-a[0],b[1]-a[1]);if(length<9)continue;const alongZ=Math.abs(b[1]-a[1])>Math.abs(b[0]-a[0]);
  for(const fraction of [.33,.67]){const x=a[0]+(b[0]-a[0])*fraction,z=a[1]+(b[1]-a[1])*fraction,gx=Math.floor(x/2),gz=Math.floor(z/2),key=`${gx},${gz}`;if(!map.cells.has(key)||map.roomCells.has(key)||map.outdoorCells.has(key))continue;
   let low=alongZ?gx:gz,high=low;const exists=n=>map.cells.has(alongZ?`${n},${gz}`:`${gx},${n}`);while(exists(low-1)&&high-low<5)low--;while(exists(high+1)&&high-low<5)high++;if(high-low>2)continue;
   const px=alongZ?low+high+1:gx*2+1,pz=alongZ?gz*2+1:low+high+1;if(chosen.some(p=>Math.hypot(p.x-px,p.z-pz)<8))continue;const width=(high-low+1)*2,h=width/2;
   const g=new T.Group();g.position.set(px,0,pz);g.rotation.y=alongZ?0:Math.PI/2;root.add(g);g.userData.fitting='rounded-passage';
   const points=[[-h-.02,.06,0],[-h-.02,2.45,0],[-h+.04,2.96,0],[-h+.42,3.43,0],[0,3.67,0],[h-.42,3.43,0],[h-.04,2.96,0],[h+.02,2.45,0],[h+.02,.06,0]];
   tube(g,points,.14,mat(0x172534));tube(g,points.map(([x,y,z])=>[x,y,z+.045]),.085,mat(0x94a6b6));for(const side of [-1,1])for(const y of [.36,1.0,1.64])add(g,new T.BoxGeometry(.036,.27,.04),neon(0xc6dcec),side*(h-.04),y,.14);
   chosen.push({x:px,z:pz});
  }
 }
 return chosen.length;
}
export function dressIndustrial(map,root,ctx){
 const {mat,neon}=ctx;let edgeIndex=0,tankCount=0,fanCount=0;
 for(const key of map.cells){if(map.outdoorCells.has(key))continue;const [gx,gz]=key.split(',').map(Number);
  for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1]]){if(map.cells.has(`${gx+dx},${gz+dz}`))continue;const index=edgeIndex++,panel=new T.Group();panel.position.set(gx*2+1+dx*.88,0,gz*2+1+dz*.88);panel.rotation.y=Math.atan2(-dx,-dz);root.add(panel);
   ceilingCove(panel,mat(0x657689));
   const near=map.rooms.reduce((a,b)=>Math.hypot(panel.position.x-b.x,panel.position.z-b.z)<Math.hypot(panel.position.x-a.x,panel.position.z-a.z)?b:a);
   add(panel,new T.BoxGeometry(1.88,.10,.025),mat(near.type==='medbay'?0xb5a266:near.type==='electric'?0x9d8870:0x6d8296),0,2.24,.035);
   // Recessed dotted guide lights replace bright, continuous green strips.
   for(const y of [.16,3.24]){add(panel,new T.BoxGeometry(1.85,.085,.04),mat(0x1b2b3c),0,y,y>3?.17:.08);for(let j=0;j<5;j++)add(panel,new T.BoxGeometry(.18,.027,.018),neon(0xc2d4e3),-.72+j*.36,y+.002,y>3?.198:.11);}
   if(near.type==='medbay'&&index%5===0){add(panel,new T.BoxGeometry(.67,.22,.05),mat(0x263f52),0,1.65,.035);add(panel,new T.BoxGeometry(.22,.67,.05),mat(0x263f52),0,1.65,.035);add(panel,new T.BoxGeometry(.57,.12,.025),mat(0x7299b7),0,1.65,.075);add(panel,new T.BoxGeometry(.12,.57,.025),mat(0x7299b7),0,1.65,.075);}
   // Raised fittings stay inside the player's existing wall clearance.
   for(const x of [-.87,.87])add(panel,new T.BoxGeometry(.065,3.45,.08),mat(0x444f60),x,1.75,0);
   add(panel,new T.BoxGeometry(1.82,.15,.12),mat(0x485464),0,.16,.015);
   add(panel,new T.BoxGeometry(1.82,.16,.16),mat(0x5b6677),0,3.48,.025);
   if(index%14===0){wallFan(panel,0,2.60,.01,.35,ctx);fanCount++;}
   if(index%11===2){for(const y of [1.05,1.42]){const pipe=add(panel,new T.CylinderGeometry(.045,.045,1.73,8),mat(0x485464),0,y,.05);pipe.rotation.z=Math.PI/2;for(const x of [-.57,.57])add(panel,new T.BoxGeometry(.07,.15,.10),mat(0x939dac),x,y,.06);}}
   if(index%7===1){add(panel,new T.BoxGeometry(1.13,.40,.035),mat(0x2b3441),0,3.02,.035);for(let i=0;i<10;i++)add(panel,new T.BoxGeometry(.035,.32,.035),mat(0x949faf),-.46+i*.1,3.02,.06);}
   if(index%9===3){for(let i=0;i<3;i++)add(panel,new T.BoxGeometry(.035,.10,.03),neon(i===2?0xd2d9df:0x7f8b9b),-.12+i*.12,1.9,.03);}
  }
 }
 // Clustered pressure vessels, ceiling extractors and service lines create the reference's industrial room silhouettes.
 for(const r of map.rooms){
  const indoors=!map.outdoorCells.has(`${Math.floor(r.x/2)},${Math.floor(r.z/2)}`);if(!indoors)continue;
  const light=new T.Group();light.position.set(r.x,3.68,r.z);root.add(light);const housing=add(light,new T.BoxGeometry(2.5,.09,.95),mat(0x384454));
  for(const side of [-1,1])add(light,new T.BoxGeometry(1.12,.045,.76),neon(0xd3dce8),side*.59,-.064,0);
  for(const x of [-1.12,0,1.12])add(light,new T.BoxGeometry(.07,.07,.93),mat(0x3a4553),x,-.045,0);
  if(['engine','reactor','plants','electric','storage'].includes(r.type)){
   const fan=wallFan(root,r.x+Math.min(2,r.w*.4),3.64,r.z+.6,.66,ctx);fan.rotation.x=Math.PI/2;fanCount++;
   // Only decorate a real outer north wall; tanks live behind the walkable wall face.
   const z=Math.floor((r.z-r.h)/2)*2-.12;
   for(const offset of [0]){const x=r.x+offset,gx=Math.floor(x/2),gz=Math.floor((z+.3)/2);if(map.cells.has(`${gx},${gz}`)&&!map.cells.has(`${gx},${gz-1}`)){industrialTank(root,x,z,.51,1.67,ctx,0x929ca9);tankCount++;}}
  }
 }
 const arches=passageArches(map,root,ctx);return {wallModules:edgeIndex,pressureTanks:tankCount,airFilters:fanCount,arches,style:'industrial-neutral-metal'};
}
