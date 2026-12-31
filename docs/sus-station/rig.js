import * as T from './three.module.js';
export const CREW_EYE_HEIGHT=1.26;
const SUIT_PIVOT=.84;
const ramp=new T.DataTexture(new Uint8Array([48,48,48,255,105,105,105,255,183,183,183,255,255,255,255,255]),4,1,T.RGBAFormat);ramp.minFilter=ramp.magFilter=T.NearestFilter;ramp.needsUpdate=true;
const suitMat=color=>new T.MeshToonMaterial({color,gradientMap:ramp});
const ink=new T.MeshBasicMaterial({color:0x101c21,side:T.BackSide});
function contour(part,amount=1.045){const line=new T.Mesh(part.geometry,ink);line.scale.setScalar(amount);line.userData.outline=true;part.add(line);return part;}
function visorGeometry(){const geometry=new T.SphereGeometry(.43,24,16),positions=geometry.attributes.position,colors=[];const low=new T.Color(0x759eaf),high=new T.Color(0xb6d8e4);for(let i=0;i<positions.count;i++){const v=Math.max(0,Math.min(1,(positions.getY(i)+.43)/.86)),color=low.clone().lerp(high,v);colors.push(color.r,color.g,color.b);}geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));return geometry;}

const fixed={dark:new T.MeshLambertMaterial({color:0x233447}),glove:new T.MeshLambertMaterial({color:0xfcfcfa}),glass:new T.MeshLambertMaterial({color:0x97dfec}),shine:new T.MeshBasicMaterial({color:0xe2ffff})};
function mesh(geo,mat,parent,x=0,y=0,z=0){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m;}
function capsule(r,length,mat,parent,x=0,y=0,z=0){return mesh(new T.CapsuleGeometry(r,length,3,8),mat,parent,x,y,z);}
function box(w,h,d,mat,parent,x=0,y=0,z=0){return mesh(new T.BoxGeometry(w,h,d),mat,parent,x,y,z);}
function glove(parent,side,scale=1,material=fixed.glove,outlined=false){const group=new T.Group();parent.add(group);group.scale.setScalar(scale);const parts=[];const add=(geo,x,y,z,rx=0,rz=0)=>{geo.rotateX(rx);geo.rotateZ(rz);geo.translate(x,y,z);parts.push(geo.index?geo.toNonIndexed():geo);};add(new T.SphereGeometry(.112,14,10),0,0,0);add(new T.CapsuleGeometry(.035,.055,2,5),side*.102,.005,.03,.2,side*.55);for(let i=0;i<4;i++)add(new T.CapsuleGeometry(.023,[.045,.075,.082,.06][i],4,10),(i-1.5)*.045,-.092,.015,0,0);if(!outlined)add(new T.CylinderGeometry(.107,.107,.06,8),0,.09,0);let n=0;for(const g of parts)n+=g.attributes.position.count;const p=new Float32Array(n*3),normals=new Float32Array(n*3);let offset=0;for(const g of parts){p.set(g.attributes.position.array,offset);normals.set(g.attributes.normal.array,offset);offset+=g.attributes.position.array.length;g.dispose();}const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(p,3));geometry.setAttribute('normal',new T.BufferAttribute(normals,3));geometry.computeBoundingSphere();const skin=mesh(geometry,material,group);if(outlined)contour(skin,1.075);return group;}
// One closed suit surface includes the hood, torso and two short, joined legs.
// Morph targets bend that same surface, so walking cannot expose knee/hip seams.
let suitTemplate;
function suitGeometry(){
 if(suitTemplate)return suitTemplate.clone();
 const shape=new T.Shape();shape.moveTo(-.32,.62);
 shape.bezierCurveTo(-.34,.86,-.35,1.20,-.29,1.38);
 shape.bezierCurveTo(-.23,1.60,.20,1.60,.29,1.39);
 shape.bezierCurveTo(.35,1.24,.34,1.02,.33,.84);
 shape.lineTo(.33,.19);shape.bezierCurveTo(.33,.15,.29,.14,.24,.14);
 shape.lineTo(.25,.14);shape.bezierCurveTo(.22,.14,.21,.13,.21,.20);
 shape.lineTo(.21,.36);shape.bezierCurveTo(.21,.40,-.21,.40,-.21,.36);
 shape.lineTo(-.21,.19);shape.bezierCurveTo(-.21,.15,-.23,.14,-.26,.14);
 shape.lineTo(-.26,.14);shape.bezierCurveTo(-.32,.14,-.34,.14,-.34,.23);shape.lineTo(-.32,.62);shape.closePath();
 const raw=new T.ExtrudeGeometry(shape,{depth:.24,bevelEnabled:true,bevelThickness:.22,bevelSize:.13,bevelSegments:6,curveSegments:12,steps:1});
 const source=raw.attributes.position,capEnd=raw.groups[0].count,outline=shape.getPoints(12),vertices=[];
 const midpoint=(a,b)=>a.map((v,i)=>(v+b[i])*.5);
 function triangle(a,b,c,level){if(!level){vertices.push(...a,...b,...c);return;}const ab=midpoint(a,b),bc=midpoint(b,c),ca=midpoint(c,a);triangle(a,ab,ca,level-1);triangle(ab,b,bc,level-1);triangle(ca,bc,c,level-1);triangle(ab,bc,ca,level-1);}
 for(let i=0;i<source.count;i+=3){const points=[0,1,2].map(j=>[source.getX(i+j),source.getY(i+j),source.getZ(i+j)]);triangle(...points,i<capEnd?2:0);}
 const geometry=new T.BufferGeometry(),positions=new Float32Array(vertices);
 for(let i=0;i<positions.length;i+=3){const x=positions[i],y=positions[i+1],z=positions[i+2];let distance=Infinity;
  if(Math.abs(z+.22)<.001||Math.abs(z-.46)<.001){for(let j=1;j<outline.length;j++){const a=outline[j-1],b=outline[j],dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1)));distance=Math.min(distance,Math.hypot(x-a.x-t*dx,y-a.y-t*dy));}const fullness=T.MathUtils.smoothstep(distance,0,.18)*T.MathUtils.smoothstep(y,.38,.70)*(1-T.MathUtils.smoothstep(y,1.36,1.58));positions[i+2]+=(z>.1?1:-1)*.10*fullness;}
  positions[i+1]-=SUIT_PIVOT;positions[i+2]-=.12;
 }
 geometry.setAttribute('position',new T.BufferAttribute(positions,3));geometry.computeVertexNormals();
 // Shared edge normals give a soft shell rather than a die-cut, flat panel.
 const groups=new Map(),normals=geometry.attributes.normal;
 for(let i=0;i<positions.length/3;i++){const key=[positions[i*3],positions[i*3+1],positions[i*3+2]].map(v=>Math.round(v*100000)).join(',');let group=groups.get(key);if(!group){group={ids:[],n:new T.Vector3()};groups.set(key,group);}group.ids.push(i);group.n.add(new T.Vector3().fromBufferAttribute(normals,i));}
 for(const group of groups.values()){group.n.normalize();for(const i of group.ids)normals.setXYZ(i,group.n.x,group.n.y,group.n.z);}raw.dispose();
 const position=geometry.attributes.position,targets=[new Float32Array(position.count*3),new Float32Array(position.count*3)];
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i)+SUIT_PIVOT;
  const w=1-T.MathUtils.smoothstep(y,.24,.62),side=x<0?-1:1;
  for(let step=0;step<2;step++){const direction=side*(step===0?1:-1);targets[step][i*3+1]=Math.max(0,direction)*.060*w;targets[step][i*3+2]=direction*.13*w;}
 }
 geometry.morphTargetsRelative=true;geometry.morphAttributes.position=targets.map(p=>new T.Float32BufferAttribute(p,3));geometry.computeBoundingSphere();suitTemplate=geometry;return geometry.clone();
}
export function makeAstronaut(color){
 const root=new T.Group(),m=suitMat(color);root.userData.style='continuous-ink-crewmate';
 const shadow=mesh(new T.CircleGeometry(.49,24),new T.MeshBasicMaterial({color:0x15202b,transparent:true,opacity:.16,depthWrite:false}),root,0,.012,0);shadow.rotation.x=-Math.PI/2;shadow.scale.y=.72;
 const torso=new T.Group();torso.position.y=SUIT_PIVOT;root.add(torso);
 const body=contour(mesh(suitGeometry(),m,torso),1.037);
 const backpack=contour(mesh(new T.CapsuleGeometry(.22,.30,5,16),m,torso,0,.91-SUIT_PIVOT,-.44));backpack.scale.set(1,.96,.68);
 const rim=mesh(new T.SphereGeometry(.44,24,16),new T.MeshBasicMaterial({color:0x13202a}),torso,0,CREW_EYE_HEIGHT-SUIT_PIVOT-.005,.385);rim.scale.set(.85,.47,.27);
 const visor=mesh(visorGeometry(),new T.MeshPhongMaterial({vertexColors:true,color:0xffffff,specular:0xa8c3d5,shininess:35}),torso,0,CREW_EYE_HEIGHT-SUIT_PIVOT,.43);visor.scale.set(.80,.43,.26);
 const glint=mesh(new T.SphereGeometry(.10,14,8),fixed.shine,torso,-.12,1.34-SUIT_PIVOT,.533);glint.scale.set(1.12,.16,.08);glint.rotation.z=.03;

 const gloves=[-1,1].map(side=>{const hand=glove(root,side,.97,m,true);hand.position.set(side*.59,.65,.04);hand.rotation.z=side*.15;return {hand,side};});
 root.userData.rig={body,torso,backpack,visor,rim,gloves,material:m,color,phase:0,blend:0,lastX:null,lastZ:null,gesture:'',gestureAt:0,gestureDuration:0};return root;
}
export function makeCorpse(color){
 const root=new T.Group(),suit=new T.Group(),bone=new T.Group();root.add(suit,bone);root.userData.style='rounded-ink-corpse';const material=suitMat(color);
 const waist=contour(mesh(new T.CapsuleGeometry(.27,.28,5,16),material,suit,0,.29,0));waist.rotation.z=Math.PI/2;waist.scale.z=1.2;
 for(const side of [-1,1]){const boot=contour(mesh(new T.CapsuleGeometry(.16,.13,4,14),material,suit,side*.20,.19,.29));boot.rotation.x=Math.PI/2;}
 const boneMat=new T.MeshLambertMaterial({color:0xf3eed6}),shaft=contour(mesh(new T.CylinderGeometry(.075,.075,.39,10),boneMat,bone,-.45,.35,0));shaft.rotation.z=Math.PI/2;
 for(const y of [.295,.405])contour(mesh(new T.SphereGeometry(.095,12,8),boneMat,bone,-.68,y,0),1.06);
 return root;
}
export function gesture(root,type,now,duration=600,variant=null){const r=root?.userData.rig;if(!r)return;r.gesture=type;r.gestureAt=now;r.gestureDuration=duration;if(variant===null){r.gestureCounter=(r.gestureCounter||0)+1;r.gestureVariant=r.gestureCounter%4;}else r.gestureVariant=variant;}
export function animateRig(root,dt,now,{working=false,forceSpeed=null}={}){
 const r=root?.userData.rig;if(!r)return;
 const safeDt=Math.max(.001,Math.min(.1,dt)),dx=r.lastX===null?0:root.position.x-r.lastX,dz=r.lastZ===null?0:root.position.z-r.lastZ;r.lastX=root.position.x;r.lastZ=root.position.z;
 const distance=Math.hypot(dx,dz),speed=forceSpeed??(distance>2?0:distance/safeDt),moving=Math.min(1,speed/2.7);
 r.blend+=(moving-r.blend)*Math.min(1,safeDt*14);if(moving>.01)r.phase+=Math.min((forceSpeed!==null?forceSpeed*safeDt:distance)*2.6,safeDt*20);
 const stride=Math.sin(r.phase),swing=stride*.30*r.blend;
 for(const skin of [r.body,...r.body.children])if(skin.morphTargetInfluences){skin.morphTargetInfluences[0]=Math.max(0,stride)*r.blend;skin.morphTargetInfluences[1]=Math.max(0,-stride)*r.blend;}
 const active=r.gesture&&now-r.gestureAt<r.gestureDuration,u=active?Math.max(0,(now-r.gestureAt)/r.gestureDuration):1;
 for(const a of r.gloves){
  const hand=a.hand;hand.position.set(a.side*.59,.65+Math.abs(swing)*.12,.04);hand.rotation.set(a.side===-1?-swing:swing,0,a.side*.15);
  if(working){hand.position.set(a.side*.40,.97,.47);hand.rotation.x=-.8+Math.sin(now*.006+a.side)*.12;}
  if(active&&r.gesture==='attack'){const reach=Math.sin(u*Math.PI),style=r.gestureVariant||0;if(a.side===(style===2?-1:1)||style===3){hand.position.z+=reach*.45;hand.position.y+=reach*.20;hand.rotation.x=-(style===1?1.9:1.5)*reach;hand.rotation.z+=a.side*Math.sin(u*Math.PI*2)*.24;}}
  if(active&&r.gesture==='infect'){hand.rotation.x=-.7*Math.sin(u*Math.PI);hand.rotation.z+=a.side*(.18+Math.sin(u*14)*.12)*(1-u);}
  if(active&&r.gesture==='panic'){hand.position.y=1.42+Math.sin(now*.016+a.side)*.09;hand.position.x=a.side*.68;hand.rotation.x=-2.5+Math.sin(now*.016+a.side)*.28;hand.rotation.z=-a.side*(.3+Math.sin(now*.019)*.15);}
 }
 const turn=r.lastYaw===undefined?0:Math.atan2(Math.sin(root.rotation.y-r.lastYaw),Math.cos(root.rotation.y-r.lastYaw));r.lastYaw=root.rotation.y;
 r.torso.rotation.z+=(Math.max(-.10,Math.min(.10,-turn/safeDt*.025))*r.blend-r.torso.rotation.z)*Math.min(1,safeDt*10);
 r.torso.rotation.x=-Math.min(1,speed/6)*r.blend*.045;r.torso.scale.set(1,1+Math.sin(now*.002)*.002,1);
 if(active&&r.gesture==='infect')r.torso.scale.set(1+Math.sin(u*Math.PI)*.06,1-Math.sin(u*Math.PI)*.04,1+Math.sin(u*Math.PI)*.06);
 const monster=root.userData.hunter;if(monster?.visible){monster.position.y=Math.abs(stride)*r.blend*.025;monster.rotation.z=r.torso.rotation.z*.45;}
}
export function recolorRig(root,color){const r=root.userData.rig;if(r&&r.color!==color){r.color=color;r.material.color.setHex(color);}}
export function makeFirstPerson(color){
 const hands=new T.Group(),legsRoot=new T.Group();legsRoot.visible=false;hands.rotation.order='YXZ';
 const gloves=[-1,1].map(side=>{const hand=glove(hands,side);hand.scale.set(.65,.78,.55);const geo=hand.children[0].geometry;geo.computeBoundingBox();const bounds=geo.boundingBox,corners=[];for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z])corners.push(new T.Vector3(x,y,z));return {hand,side,corners};});
 return {hands,legsRoot,gloves,color,phase:0,blend:0,lastX:null,lastZ:null,gestureAt:-1000,gestureType:'',viewPoint:new T.Vector3(),viewOffset:new T.Vector3(),viewEuler:new T.Euler(0,0,0,'YXZ')};
}
export function setFirstPersonColor(r,color){r.color=color;}
export function firstPersonAction(r,type,now){r.gestureType=type;r.gestureAt=now;}
export function updateFirstPerson(r,{dt,now,x,z,yaw,pitch,alive,visible,sprinting=false,blockedAhead=false,eyeY=CREW_EYE_HEIGHT,fov=76}){
 r.hands.visible=visible&&alive;r.legsRoot.visible=false;
 const distance=r.lastX===null?0:Math.hypot(x-r.lastX,z-r.lastZ);r.lastX=x;r.lastZ=z;
 const moving=distance>.001&&distance<2;r.blend=moving?Math.min(1,r.blend+dt*12):0;if(moving)r.phase+=Math.min(distance*2.6,.4);
 const sway=Math.sin(r.phase)*r.blend,depth=.44,tan=Math.tan(fov*Math.PI/360);
 r.hands.rotation.set(pitch,yaw,0);r.hands.position.set(x,eyeY,z);
 for(const a of r.gloves){const u=(now-r.gestureAt)/650,reach=!blockedAhead&&a.side===1&&u>=0&&u<1?Math.sin(u*Math.PI):0;
  a.hand.rotation.set(-.65+sway*a.side*.06-reach*.18,0,Math.PI+a.side*.15);
  a.hand.position.set(a.side*.22+sway*.003,0,-depth+reach*.025);a.hand.updateMatrix();let low=Infinity;for(const corner of a.corners){const point=r.viewPoint.copy(corner).applyMatrix4(a.hand.matrix);low=Math.min(low,-.84*(-point.z)*tan-point.y);}a.hand.position.y=low;a.hand.updateMatrix();
 }
}
export function disposeRig(root){const geometries=new Set(),materials=new Set();root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material&&o.material!==ink&&!Object.values(fixed).includes(o.material))materials.add(o.material);});for(const g of geometries)g.dispose();for(const material of materials)material.dispose();}
