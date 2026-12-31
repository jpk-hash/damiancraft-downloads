// Commit to a chase, but occasionally take a clearly better nearby opportunity.
export function choosePursuit(observer,candidates,memory,now,{score=(p)=>Math.hypot(p.x-observer.x,p.z-observer.z),rng=Math.random}={}){
 if(!candidates.length)return null;
 const ranked=[...candidates].sort((a,b)=>score(a)-score(b)),best=ranked[0],current=ranked.find(p=>p.id===memory.id);
 const commit=p=>{memory.id=p.id;memory.since=now;memory.nextDecision=now+1800+rng()*1200;return p;};
 if(!current)return commit(best);
 if(best.id===current.id)return current;
 const d=p=>Math.hypot(p.x-observer.x,p.z-observer.z),surprise=d(best)<2.3&&d(current)>6&&now>=(memory.surpriseAfter||0);
 if(now<(memory.nextDecision||0)&&!surprise)return current;
 memory.nextDecision=now+1200+rng()*1000;if(surprise)memory.surpriseAfter=now+1400;
 const improvement=score(current)-score(best),nearer=d(best)+1.5<d(current),worthwhile=improvement>Math.max(1.8,Math.abs(score(current))*.18);
 if((surprise||nearer&&worthwhile)&&rng()<(surprise?.8:.62))return commit(best);
 return current;
}
