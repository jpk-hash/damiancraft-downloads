export const difficulties={easy:{name:'Entspannt',firstKill:26,killCooldown:34,killerSpeed:4.5,workSeconds:5},normal:{name:'Normal',firstKill:16,killCooldown:25,killerSpeed:5,workSeconds:3.5},hard:{name:'Knifflig',firstKill:10,killCooldown:19,killerSpeed:5.8,workSeconds:2.5}};
export function chooseRole(choice,rng=Math.random){return choice==='random'?(rng()<.25?'impostor':'crew'):choice==='impostor'?'impostor':'crew';}
export function nearestGoal(tasks,position,done=[]){let best=-1,distance=Infinity;tasks.forEach((t,i)=>{if(done.includes(i)||t.done)return;const d=Math.hypot(position.x-t.x,position.z-t.z);if(d<distance){distance=d;best=i;}});return best;}
export function progressSummary({role,alive,playerAlive=true,completed,crewWork=0,crewTotal=24}){if(role==='impostor'){if(alive<=1)return 'impostor';if(crewTotal>0&&crewWork>=crewTotal)return 'crew';}else{if(completed===4)return 'crew';if(alive<=1+(playerAlive?0:1))return 'impostor';}return null;}
export class Career {
 constructor(storage){this.storage=storage;this.data={rounds:0,wins:0,tasks:0,kills:0,best:0};try{const saved=JSON.parse(storage.getItem('sus-career')||'null');for(const k of Object.keys(this.data))if(Number.isFinite(saved?.[k])&&saved[k]>=0)this.data[k]=saved[k];}catch{}}
 record({win,tasks=0,kills=0,seconds=0}){this.data.rounds++;if(win)this.data.wins++;this.data.tasks+=tasks;this.data.kills+=kills;if(win&&seconds>0&&(!this.data.best||seconds<this.data.best))this.data.best=Math.round(seconds);try{this.storage.setItem('sus-career',JSON.stringify(this.data));}catch{}return {...this.data};}
}
