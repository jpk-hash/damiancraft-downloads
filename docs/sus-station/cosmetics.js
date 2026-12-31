import * as T from './three.module.js';
import {cosmeticId} from './economy.js';
export function applyCosmetic(root,selected='none'){
 const id=cosmeticId(selected);if(root.userData.cosmetic===id)return;const old=root.userData.hat;if(old){root.remove(old);old.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});}
 root.userData.cosmetic=id;root.userData.hat=null;if(id==='none')return;const hat=new T.Group();root.add(hat);root.userData.hat=hat;
 const mesh=(geo,color,x,y,z)=>{const o=new T.Mesh(geo,new T.MeshLambertMaterial({color}));o.position.set(x,y,z);hat.add(o);return o;};
 if(id==='cap'){mesh(new T.SphereGeometry(.29,10,6,0,Math.PI*2,0,Math.PI/2),0x5183d2,0,1.53,0);mesh(new T.BoxGeometry(.45,.055,.28),0x4168b3,0,1.54,.24);}
 if(id==='sprout'){mesh(new T.CylinderGeometry(.025,.035,.23,5),0x508552,0,1.67,0);for(const side of [-1,1]){const leaf=mesh(new T.SphereGeometry(.13,8,5),0x9bcf60,side*.1,1.78,0);leaf.scale.set(1.3,.35,.6);leaf.rotation.z=side*.35;}}
 if(id==='cheese'){const c=mesh(new T.CylinderGeometry(.29,.29,.23,3),0xf1cd61,0,1.68,0);c.rotation.y=.55;for(const x of [-.1,.1])mesh(new T.SphereGeometry(.035,6,4),0xcb9e3b,x,1.8,.04);}
 if(id==='crown'){mesh(new T.CylinderGeometry(.26,.27,.14,10),0xe9b84e,0,1.62,0);for(let i=0;i<5;i++){const a=i*Math.PI*2/5;mesh(new T.ConeGeometry(.085,.23,4),0xffd974,Math.cos(a)*.21,1.78,Math.sin(a)*.21);}}
 if(id==='halo'){const ring=mesh(new T.TorusGeometry(.30,.025,6,20),0xffdf8e,0,1.84,0);ring.rotation.x=Math.PI/2;}
 if(id==='flower'){mesh(new T.CylinderGeometry(.02,.025,.23,5),0x64964c,0,1.68,0);for(let i=0;i<5;i++){const a=i*Math.PI*2/5;const petal=mesh(new T.SphereGeometry(.085,7,5),0xeb91b5,Math.cos(a)*.10,1.84+Math.sin(a)*.10,0);petal.scale.z=.35;}mesh(new T.SphereGeometry(.06,7,5),0xf2d275,0,1.84,.03);}
}
export function cosmeticMarkup(id){
 const shapes={cap:'<path d="M30 23c0-22 48-22 48 0v4H30Z" fill="#5183d2"/><path d="M55 24h32v6H55Z" fill="#4168b3"/>',sprout:'<path d="M55 22V0" fill="none" stroke="#598d47" stroke-width="4"/><ellipse cx="45" cy="4" rx="14" ry="6" fill="#9bcf60" transform="rotate(25 45 4)"/><ellipse cx="65" cy="0" rx="13" ry="6" fill="#84b858" transform="rotate(-25 65 0)"/>',cheese:'<path d="m27 22 16-22 36 7v20Z" fill="#f1cd61"/><circle cx="49" cy="13" r="4" fill="#cb9e3b" stroke="none"/><circle cx="68" cy="17" r="3" fill="#cb9e3b" stroke="none"/>',crown:'<path d="m28 24-3-25 15 10L53-5 66 9 81-1l-3 25Z" fill="#f2c558"/>',halo:'<ellipse cx="54" cy="-1" rx="29" ry="7" fill="none" stroke="#ffdf8e" stroke-width="5"/>',flower:'<path d="M55 24V1" stroke="#64964c" stroke-width="4"/><g fill="#eb91b5"><circle cx="55" cy="-7" r="8"/><circle cx="44" cy="1" r="8"/><circle cx="48" cy="13" r="8"/><circle cx="62" cy="13" r="8"/><circle cx="67" cy="1" r="8"/></g><circle cx="55" cy="3" r="6" fill="#f2d275"/>'};
 return shapes[cosmeticId(id)]||'';
}
