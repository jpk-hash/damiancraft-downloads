import * as T from './three.module.js';
const black=new T.MeshBasicMaterial({color:0x100c1c}),pink=new T.MeshLambertMaterial({color:0xff6f9e}),green=new T.MeshPhongMaterial({color:0x79ac22,specular:0xe8ffc7,shininess:90,emissive:0x132600}),tooth=new T.MeshLambertMaterial({color:0xd7e6a4});
const sphere=new T.SphereGeometry(1,12,8),tongueGeometry=new T.CapsuleGeometry(.09,.18,3,10),fangGeometry=new T.ConeGeometry(.045,.12,6);
export function setHunter(root,active){
 const rig=root.userData.rig;if(rig){if(active&&!root.userData.slimeColor)root.userData.slimeColor=rig.material.color.clone();if(active)rig.material.color.setHex(0x789b35);else if(root.userData.slimeColor){rig.material.color.copy(root.userData.slimeColor);delete root.userData.slimeColor;}}let g=root.userData.hunter;if(!g&&active){g=new T.Group();root.add(g);root.userData.hunter=g;g.position.z=.065;
 const part=(geo,mat,x,y,z,sx,sy,sz)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);g.add(m);return m;};
 part(sphere,black,0,.91,.34,.28,.24,.12);part(sphere,pink,0,.80,.43,.18,.10,.065);
 const tongue=part(tongueGeometry,pink,.015,.72,.50,1,1,1);tongue.rotation.x=-.65;
 for(const x of [-.16,.16]){const f=part(fangGeometry,tooth,x,1.02,.44,1,1,1);f.rotation.z=Math.PI;}
 for(let i=0;i<15;i++){const a=i*2.4;part(sphere,green,Math.sin(a)*.34,.17+(i%5)*.26,Math.cos(a)*.30,.075,.12+(i%3)*.05,.065);}for(const side of [-1,1])part(sphere,green,side*.24,.98,.38,.06,.24,.035);
 mergeHunterParts(g);
 }if(g)g.visible=!!active;
}
const foot=new T.Shape();foot.moveTo(-.07,-.21);foot.bezierCurveTo(-.17,-.11,-.16,.15,-.06,.23);foot.bezierCurveTo(.03,.30,.17,.22,.13,.08);foot.bezierCurveTo(.08,-.02,.12,-.23,-.07,-.21);
export class SlimeTrail{
 constructor(scene){this.capacity=256;const material=new T.MeshPhongMaterial({color:0x72a820,emissive:0x152500,specular:0xeaffb5,shininess:100,transparent:true,opacity:.78,depthWrite:false});this.mesh=new T.InstancedMesh(new T.CircleGeometry(.42,11).rotateX(-Math.PI/2),material,this.capacity);this.feet=new T.InstancedMesh(new T.ShapeGeometry(foot,5).rotateX(-Math.PI/2),material,this.capacity);this.mesh.frustumCulled=this.feet.frustumCulled=false;scene.add(this.mesh,this.feet);this.dummy=new T.Object3D();this.points=Array(this.capacity).fill(null);this.index=0;this.last=new Map();this.clear();}
 clear(){this.points.fill(null);this.last.clear();this.paint(0);}
 update(players,now,active){if(!active){if(this.last.size)this.clear();return;}for(const p of players){if(!p.hunter||!p.alive||p.hidden)continue;const last=this.last.get(p.id),distance=last?Math.hypot(last.x-p.x,last.z-p.z):1;if(!last||distance>.65){const side=this.index%2?1:-1,yaw=last&&distance>0?Math.atan2(p.x-last.x,p.z-last.z):p.yaw||0;this.last.set(p.id,{x:p.x,z:p.z});this.points[this.index]={x:p.x+Math.cos(yaw)*side*.16,z:p.z-Math.sin(yaw)*side*.16,yaw,time:now,seed:this.index,puddle:this.index%3===0};this.index=(this.index+1)%this.capacity;}}this.paint(now);}
 paint(now){for(let i=0;i<this.capacity;i++){const p=this.points[i],age=p?(now-p.time)/28000:2,scale=age<1?Math.min(1,(1-age)*3):0;this.dummy.position.set(p?.x||0,.028,p?.z||0);this.dummy.rotation.set(0,p?.yaw||0,0);this.dummy.scale.setScalar(p?.puddle?scale*(.85+(i%4)*.14):0);this.dummy.updateMatrix();this.mesh.setMatrixAt(i,this.dummy.matrix);this.dummy.position.y=.029;this.dummy.scale.set(p&&!p.puddle?scale:0,scale,p&&!p.puddle?scale:0);this.dummy.updateMatrix();this.feet.setMatrixAt(i,this.dummy.matrix);}this.mesh.instanceMatrix.needsUpdate=this.feet.instanceMatrix.needsUpdate=true;}
}
export const smoothTurn=(current,target,dt)=>current+Math.atan2(Math.sin(target-current),Math.cos(target-current))*Math.min(1,dt*13);

function mergeHunterParts(group){
 const buckets=new Map();for(const part of group.children){part.updateMatrix();const geo=part.geometry.index?part.geometry.toNonIndexed():part.geometry.clone();geo.applyMatrix4(part.matrix);if(!buckets.has(part.material))buckets.set(part.material,[]);buckets.get(part.material).push(geo);}group.clear();
 for(const [material,parts]of buckets){let count=0;for(const geo of parts)count+=geo.attributes.position.array.length;const vertices=new Float32Array(count),normals=new Float32Array(count);let offset=0;for(const geo of parts){vertices.set(geo.attributes.position.array,offset);normals.set(geo.attributes.normal.array,offset);offset+=geo.attributes.position.array.length;geo.dispose();}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(vertices,3));geo.setAttribute('normal',new T.BufferAttribute(normals,3));geo.computeBoundingSphere();group.add(new T.Mesh(geo,material));}
}

export const huntVisualsActive=(gameMode,phase)=>["hide","tag"].includes(gameMode)&&["reveal","playing","meeting","ended"].includes(phase);
export const hunterAppearance=(gameMode,phase,player)=>huntVisualsActive(gameMode,phase)&&!!(player?.hunter||player?.slimy);
