import * as T from './three.module.js';
import {metalTexture,wallFan} from './ship-style.js';
export function createWaitingRoom(){
 const root=new T.Group(),materials=new Map();const mat=color=>{if(!materials.has(color))materials.set(color,new T.MeshLambertMaterial({color,map:color===0xa7adb7?metalTexture('floor'):null}));return materials.get(color);};
 const box=(w,h,d,color,x,y,z)=>{const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat(color));mesh.position.set(x,y,z);root.add(mesh);return mesh;};
 box(14,.25,13,0xa7adb7,0,-.14,0);box(14,.15,13,0x666f7d,0,4.5,0);box(14,4.6,.3,0x929cab,0,2.2,-6.3);box(14,4.6,.3,0x8591a2,0,2.2,6.3);for(const side of [-1,1]){box(.3,4.6,13,0xa0a9b7,side*6.8,2.2,0);for(let i=0;i<5;i++){const z=-4+i*2;box(1.25,.42,1.55,0x536174,side*5.8,.26,z);box(.35,1.25,1.55,0x9aa6b7,side*6.2,1,z);box(.95,.18,1.4,0xb2becb,side*5.65,.55,z);}for(let i=0;i<14;i++)box(.13,.015,.4,i%2?0xe8c368:0x252e38,side*4.9,.01,-5.5+i*.8);}
 for(let i=-5;i<=5;i++){box(12,.012,.025,0x858f9e,0,.005,i);box(.025,.012,11,0x858f9e,i,.005,0);}
 box(5.2,2.2,.1,0x080e21,0,2.6,-6.1);box(5.5,.1,.2,0x8cafbc,0,3.76,-6);box(5.5,.1,.2,0x8cafbc,0,1.44,-6);
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=220;const c=canvas.getContext('2d');c.fillStyle='#050b1b';c.fillRect(0,0,512,220);let seed=87;for(let i=0;i<85;i++){seed=(seed*1664525+1013904223)>>>0;const x=seed%512;seed=(seed*1664525+1013904223)>>>0;c.fillStyle=i%4?'#8da8c2':'#d8e9eb';c.fillRect(x,seed%220,i%5?1:2,i%5?1:2);}const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;const windowMesh=new T.Mesh(new T.PlaneGeometry(5.1,2.1),new T.MeshBasicMaterial({map:texture}));windowMesh.position.set(0,2.6,-6);root.add(windowMesh);
 box(1.5,.7,.9,0x354e60,0,.35,-4.8);box(1.1,.07,.7,0x718c93,0,.74,-4.8);const screen=box(.9,.65,.08,0xb2ccd7,0,1.06,-4.95);screen.rotation.x=-.2;for(const [x,z]of [[-4,2],[4,-2]]){box(1.2,1.3,1.2,0x8591a3,x,.65,z);box(1.28,.08,1.28,0x434f63,x,1.32,z);box(.08,1.25,1.28,0x536174,x-.36,.67,z);}
 box(2.5,3.1,.1,0x4c5c71,0,1.5,6.08);box(.06,3,.12,0xb7c8d5,0,1.5,6);for(const x of [-6.6,6.6])box(.12,.10,11,0xd1d8e2,x,3.7,0);
 const fanContext={mat,neon:mat};for(const x of [-4,4])wallFan(root,x,2.95,-6.10,.42,fanContext);const extractor=wallFan(root,0,4.32,0,.76,fanContext);extractor.rotation.x=Math.PI/2;for(const x of [-3,3]){box(1.8,.08,.65,0x404c5c,x,4.35,0);box(1.6,.04,.48,0xdbe2ec,x,4.29,0);}
 root.userData.style='industrial-neutral-metal';root.visible=false;return root;
}
