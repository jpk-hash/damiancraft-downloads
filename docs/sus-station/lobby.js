export function waitingSpawn(i){if(i===0)return {x:0,z:4.8};const n=i-1;return {x:(n%4-1.5)*1.8,z:-1.5+Math.floor(n/4)*1.6};}
export function waitingFree(x,z){return Math.abs(x)<6.25&&z>-5.7&&z<5.8&&!(Math.abs(x)>4.35&&Math.abs(z)<5.15)&&Math.hypot(x+4,z-2)>.95&&Math.hypot(x-4,z+2)>.95&&Math.hypot(x,z+4.8)>1;}
export class SoloWaiting{
 constructor(now,count=14){this.started=now;this.count=count;this.ready=false;}
 joined(now){return Math.min(this.count,Math.max(0,Math.floor((now-this.started)/150)));}
 canStart(now){return this.ready&&this.joined(now)===this.count;}
}

export function waitingSegment(ax,az,bx,bz){const n=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/.2));for(let i=0;i<=n;i++){const t=i/n;if(!waitingFree(ax+(bx-ax)*t,az+(bz-az)*t))return false;}return true;}
