export class ResolutionGovernor {
 constructor(maxRatio=1){this.maxRatio=maxRatio;this.ratio=maxRatio;this.mode='auto';this.reset();}
 reset(){this.total=0;this.samples=0;this.elapsed=0;this.cooldown=1;this.fps=60;}
 setMode(mode){this.mode=['auto','fast','high'].includes(mode)?mode:'auto';this.ratio=this.mode==='fast'?this.maxRatio*.7:this.maxRatio;this.reset();return this.ratio;}
 sample(seconds){if(!Number.isFinite(seconds)||seconds<=0||seconds>1)return null;this.cooldown=Math.max(0,this.cooldown-seconds);this.total+=seconds;this.samples++;this.elapsed+=seconds;if(this.elapsed<1)return null;const average=this.total/this.samples;this.fps=Math.round(1/average);this.total=this.samples=this.elapsed=0;if(this.mode!=='auto'||this.cooldown>0)return null;let next=this.ratio;if(average>1/42)next=Math.max(this.maxRatio*.5,this.ratio-(average>1/25?.18:.12)*this.maxRatio);else if(average<1/58)next=Math.min(this.maxRatio,this.ratio+.04*this.maxRatio);if(Math.abs(next-this.ratio)<.001)return null;this.ratio=next;this.cooldown=2;return next;}
}
export class RoleSequence {
 constructor(){this.active=false;}
 start(role,now,duration=3600){this.role=role==='impostor'?'impostor':'crew';this.started=now;this.ends=now+Math.max(0,duration);this.active=true;}
 update(now){if(!this.active)return 'idle';if(now>=this.ends){this.active=false;return 'done';}return now-this.started<700?'shh':'role';}
 cancel(){this.active=false;}
}
