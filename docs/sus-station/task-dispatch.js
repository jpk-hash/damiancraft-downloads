// Public task reservations coordinate movement only; suspicion and roles stay private.
export class TaskDispatch {
 constructor(capacity=2){this.capacity=capacity;this.reset();}
 reset(){this.jobs=new Map();this.breaks=new Map();}
 expire(now){for(const [id,job]of this.jobs)if(job.until<=now)this.jobs.delete(id);for(const [id,until]of this.breaks)if(until<=now)this.breaks.delete(id);}
 release(id){this.jobs.delete(id);}
 touch(id,now){const job=this.jobs.get(id);if(job)job.until=now+12;}
 finish(id,now){this.release(id);this.breaks.set(id,now+3.2);}
 load(index,id){let count=0;for(const [owner,job]of this.jobs)if(owner!==id&&job.task===index)count++;return count;}
 plan(mind,observer,tasks,completed,visible,now,routeCost,currentGoal){
  this.expire(now);const id=observer.id,job=this.jobs.get(id);
  if(this.breaks.has(id)){this.release(id);return undefined;}
  if(job&&!completed.includes(job.task)&&job.task===currentGoal){this.touch(id,now);return job.task;}
  this.release(id);
  const goal=mind.task(observer,tasks,completed,visible,now,(task,index)=>{const load=this.load(index,id);if(load>=this.capacity)return Infinity;return routeCost(task,index)+load*22;},currentGoal);
  if(goal!==undefined)this.jobs.set(id,{task:goal,until:now+12});return goal;
 }
}
