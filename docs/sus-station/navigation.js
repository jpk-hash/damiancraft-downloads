// Radius-aware paths, cached route distances, and reciprocal local avoidance.
class MinHeap{
 constructor(){this.items=[];}
 push(value,priority,tie=0){const entry={value,priority,tie},a=this.items;let i=a.length;a.push(entry);while(i>0){const p=(i-1)>>1;if(a[p].priority<priority||a[p].priority===priority&&a[p].tie<=tie)break;a[i]=a[p];i=p;}a[i]=entry;}
 pop(){const a=this.items;if(!a.length)return null;const first=a[0],last=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let child=i*2+1;if(child+1<a.length&&(a[child+1].priority<a[child].priority||a[child+1].priority===a[child].priority&&a[child+1].tie<a[child].tie))child++;if(a[child].priority>last.priority||a[child].priority===last.priority&&a[child].tie>=last.tie)break;a[i]=a[child];i=child;}a[i]=last;}return first.value;}
 get length(){return this.items.length;}
}
const dist2=(x,z,tx,tz)=>(tx-x)**2+(tz-z)**2;
function clearsCircles(x,z,tx,tz,circles){const vx=tx-x,vz=tz-z,length=vx*vx+vz*vz;for(const o of circles){const r=o.r??.8,dx=x-o.x,dz=z-o.z,before=dx*dx+dz*dz,dot=dx*vx+dz*vz;if(before<r*r){if(dot<-.0001||dist2(tx,tz,o.x,o.z)<before-.0001)return false;}else{const t=length?Math.max(0,Math.min(1,-dot/length)):0;if((dx+vx*t)**2+(dz+vz*t)**2<r*r)return false;}}return true;}
// Trace every crossed floor tile, including exact grid-corner crossings.
function floorRay(cells,x,z,tx,tz){
 let a=Math.floor(x/2),b=Math.floor(z/2),endA=Math.floor(tx/2),endB=Math.floor(tz/2);const dx=tx-x,dz=tz-z,sx=Math.sign(dx),sz=Math.sign(dz),stepX=dx?2/Math.abs(dx):Infinity,stepZ=dz?2/Math.abs(dz):Infinity;
 let nextX=dx?((sx>0?(a+1)*2:a*2)-x)/dx:Infinity,nextZ=dz?((sz>0?(b+1)*2:b*2)-z)/dz:Infinity;
 for(let n=0,limit=Math.abs(endA-a)+Math.abs(endB-b)+4;n<limit;n++){
  if(!cells.has(a+','+b))return false;if(a===endA&&b===endB)return true;
  if(Math.abs(nextX-nextZ)<1e-10){if(!cells.has((a+sx)+','+b)||!cells.has(a+','+(b+sz)))return false;a+=sx;b+=sz;nextX+=stepX;nextZ+=stepZ;}
  else if(nextX<nextZ){a+=sx;nextX+=stepX;}else{b+=sz;nextZ+=stepZ;}
 }
 return false;
}
export class Navigation{
 constructor(cells,obstacles=[],radius=.36,step=1){
  this.cells=cells;this.obstacles=obstacles;this.radius=radius;this.step=step;this.nodes=new Map();this.components=[];this.fields=new Map();this.obstacleGrid=new Map();this.lastSearch={expanded:0,points:0};
  for(const o of obstacles){const reach=o.r+radius;for(let x=Math.floor((o.x-reach)/4);x<=Math.floor((o.x+reach)/4);x++)for(let z=Math.floor((o.z-reach)/4);z<=Math.floor((o.z+reach)/4);z++){const k=x+','+z;if(!this.obstacleGrid.has(k))this.obstacleGrid.set(k,[]);this.obstacleGrid.get(k).push(o);}}
  for(const key of cells){const [a,b]=key.split(',').map(Number);for(let dx=step/2;dx<2;dx+=step)for(let dz=step/2;dz<2;dz+=step){const x=a*2+dx,z=b*2+dz;if(this.free(x,z)){const k=this.key(x,z);this.nodes.set(k,{k,x,z,links:[],component:-1,index:this.nodes.size});}}}
  for(const node of this.nodes.values()){for(const [dx,dz]of [[step,0],[-step,0],[0,step],[0,-step]]){const next=this.nodes.get(this.key(node.x+dx,node.z+dz));if(next&&this.segment(node.x,node.z,next.x,next.z))node.links.push(next.k);}node.wallCost=node.links.length<4?.3:0;}
  for(const n of this.nodes.values()){if(n.component>=0)continue;const index=this.components.length,list=[n];n.component=index;for(let i=0;i<list.length;i++)for(const k of list[i].links){const p=this.nodes.get(k);if(p.component<0){p.component=index;list.push(p);}}this.components.push(list);}
  this.main=this.components.reduce((a,b)=>b.length>a.length?b:a,[]);this.mainComponent=this.main[0]?.component;this.nodeList=[...this.nodes.values()];
 }
 key(x,z){return `${Math.round(x/this.step-.5)},${Math.round(z/this.step-.5)}`;}
 free(x,z){const r=this.radius;if(!Number.isFinite(x)||!Number.isFinite(z))return false;for(let a=Math.floor((x-r)/2);a<=Math.floor((x+r)/2);a++)for(let b=Math.floor((z-r)/2);b<=Math.floor((z+r)/2);b++)if(!this.cells.has(`${a},${b}`))return false;return !(this.obstacleGrid.get(Math.floor(x/4)+','+Math.floor(z/4))||[]).some(o=>dist2(x,z,o.x,o.z)<(o.r+r)**2);}
 segment(x,z,tx,tz){
  if(!this.free(x,z)||!this.free(tx,tz))return false;const r=this.radius;for(const [dx,dz]of [[-r,-r],[r,-r],[-r,r],[r,r]])if(!floorRay(this.cells,x+dx,z+dz,tx+dx,tz+dz))return false;
  const vx=tx-x,vz=tz-z,length=vx*vx+vz*vz;for(const o of this.obstacles){const t=length?Math.max(0,Math.min(1,((o.x-x)*vx+(o.z-z)*vz)/length)):0;if(dist2(x+vx*t,z+vz*t,o.x,o.z)<(o.r+r)**2)return false;}return true;
 }
 nearest(x,z,component=null){
  let best=null,d=Infinity;if(component===null){const a=Math.round(x/this.step-.5),b=Math.round(z/this.step-.5);for(let r=0;r<=4;r++){for(let dx=-r;dx<=r;dx++)for(let dz=-r;dz<=r;dz++){if(r&&Math.abs(dx)!==r&&Math.abs(dz)!==r)continue;const n=this.nodes.get(`${a+dx},${b+dz}`);if(n&&n.component===this.mainComponent){const next=dist2(x,z,n.x,n.z);if(next<d){best=n;d=next;}}}if(best&&Math.sqrt(d)<(r+.5)*this.step)return best;}}
  for(const n of component??this.main){const next=dist2(x,z,n.x,n.z);if(next<d){best=n;d=next;}}return best;
 }
 approaches(x,z,range=1.85,min=.9){const result=[];for(let a=Math.floor((x-range)/this.step-.5);a<=Math.ceil((x+range)/this.step-.5);a++)for(let b=Math.floor((z-range)/this.step-.5);b<=Math.ceil((z+range)/this.step-.5);b++){const n=this.nodes.get(a+','+b);if(n&&n.component===this.mainComponent){const d=dist2(x,z,n.x,n.z);if(d<=range*range&&d>=min*min)result.push(n);}}return result;}
 distanceTo(x,z,target){
  const start=this.nearest(x,z),end=target&&this.nodes.get(target.k);if(!start||!end||start.component!==end.component)return Infinity;
  let field=this.fields.get(end.k);if(!field){field=new Float32Array(this.nodes.size);field.fill(Infinity);field[end.index]=0;const q=[end];for(let i=0;i<q.length;i++)for(const key of q[i].links){const next=this.nodes.get(key);if(!Number.isFinite(field[next.index])){field[next.index]=field[q[i].index]+this.step;q.push(next);}}if(this.fields.size>=64)this.fields.delete(this.fields.keys().next().value);this.fields.set(end.k,field);}
  return Math.hypot(start.x-x,start.z-z)+field[start.index];
 }
 path(x,z,target,avoid=[],{crowd=[]}={}){
  const start=this.nearest(x,z),end=target&&this.nodes.get(target.k);this.lastSearch={expanded:0,points:0};if(!start||!end||end.component!==start.component||!this.segment(x,z,start.x,start.z))return [];
  const heuristic=n=>Math.abs(n.x-end.x)+Math.abs(n.z-end.z),heap=new MinHeap(),cost=new Map([[start.k,0]]),prev=new Map([[start.k,null]]),closed=new Set();heap.push(start,heuristic(start),heuristic(start));
  while(heap.length){const current=heap.pop();if(closed.has(current.k))continue;closed.add(current.k);this.lastSearch.expanded++;if(current.k===end.k)break;
   for(const key of current.links){const next=this.nodes.get(key);if(closed.has(key)||!clearsCircles(current.x,current.z,next.x,next.z,avoid))continue;let traffic=0;for(const other of crowd){const d=Math.hypot(next.x-other.x,next.z-other.z);if(d<1.5)traffic+=(1.5-d)*(other.working?4:2);}
    const score=cost.get(current.k)+this.step+next.wallCost+traffic;if(score<(cost.get(key)??Infinity)){cost.set(key,score);prev.set(key,current.k);heap.push(next,score+heuristic(next),heuristic(next));}
   }
  }
  if(!closed.has(end.k))return [];const raw=[];for(let k=end.k;k;k=prev.get(k)){const n=this.nodes.get(k);raw.push([n.x,n.z]);}raw.reverse();
  const result=[],crowdZones=crowd.map(p=>({x:p.x,z:p.z,r:.75}));let index=0,px=x,pz=z;
  while(index<raw.length){let chosen=-1;for(let j=Math.min(raw.length-1,index+12);j>=index;j--){const [tx,tz]=raw[j];if(this.segment(px,pz,tx,tz)&&clearsCircles(px,pz,tx,tz,avoid)&&(j===index||clearsCircles(px,pz,tx,tz,crowdZones))){chosen=j;break;}}if(chosen<0)return [];const point=raw[chosen];if(dist2(px,pz,...point)>.0001||chosen===raw.length-1)result.push(point);[px,pz]=point;index=chosen+1;}
  this.lastSearch.points=result.length;return result;
 }
 move(agent,dt,neighbors=[]){
  if(!agent.path?.length)return false;let remaining=Math.max(0,agent.speed*dt),moved=false;agent.blocked=false;const frameX=agent.x,frameZ=agent.z,nearby=neighbors.filter(n=>n.id!==agent.id&&dist2(agent.x,agent.z,n.x,n.z)<9);
  while(remaining>0&&agent.path.length){const [tx,tz]=agent.path[0],dx=tx-agent.x,dz=tz-agent.z,d=Math.hypot(dx,dz);if(d<.001){agent.path.shift();continue;}const travel=Math.min(d,remaining,.12),ux=dx/d,uz=dz/d;let vx=ux,vz=uz,side=0;
   for(const n of nearby){const ax=agent.x-n.x,az=agent.z-n.z,length=Math.hypot(ax,az);if(length<.9){const strength=(.9-length)*2;vx+=length>1e-5?ax/length*strength:uz*.6;vz+=length>1e-5?az/length*strength:-ux*.6;}if(length<1.7&&((n.x-agent.x)*ux+(n.z-agent.z)*uz)>.05)side=Math.max(side,(1.7-length)*.8);}
   vx+=uz*side;vz-=ux*side;const scale=Math.hypot(vx,vz)||1,candidates=nearby.length?[[vx/scale,vz/scale],[uz,-ux],[ux,uz],[-uz,ux]]:[[ux,uz]];let next=null;
   for(const [cx,cz] of candidates){const nx=agent.x+cx*travel,nz=agent.z+cz*travel;if(!this.segment(agent.x,agent.z,nx,nz)||!this.segment(frameX,frameZ,nx,nz))continue;let safe=true;for(const n of nearby){const before=dist2(agent.x,agent.z,n.x,n.z),after=dist2(nx,nz,n.x,n.z);if(after<.72**2&&after<before-1e-6){safe=false;break;}}if(safe){next={x:nx,z:nz};break;}}
   if(!next){agent.blocked=true;if(!nearby.length&&!this.segment(agent.x,agent.z,agent.x+ux*travel,agent.z+uz*travel))agent.path=[];break;}
   const actualX=next.x-agent.x,actualZ=next.z-agent.z;agent.x=next.x;agent.z=next.z;agent.yaw=Math.atan2(actualX,actualZ);remaining-=travel;moved=true;
   if(!nearby.length&&travel>=d-.0001||nearby.length&&Math.hypot(tx-agent.x,tz-agent.z)<.10)agent.path.shift();
  }
  return moved;
 }
}
