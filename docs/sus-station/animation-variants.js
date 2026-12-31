export class AnimationDeck{
 constructor(ids,rng=Math.random){this.ids=[...ids];this.rng=rng;this.queue=[];this.last=null;}
 next(){if(!this.queue.length){this.queue=[...this.ids];for(let i=this.queue.length-1;i>0;i--){const j=Math.floor(this.rng()*(i+1));[this.queue[i],this.queue[j]]=[this.queue[j],this.queue[i]];}if(this.queue.length>1&&this.queue[0]===this.last)[this.queue[0],this.queue[1]]=[this.queue[1],this.queue[0]];}return this.last=this.queue.shift();}
}
export const deathVariants=[
 {id:'tongue',name:'ZUNGENSCHNAPPER',accent:'#f28ca8',caption:'Die Zunge hat dich erwischt.'},
 {id:'slime',name:'SCHLEIMSTURM',accent:'#a0e36a',caption:'Dein Visier ist voller grüner Schmiere.'},
 {id:'shock',name:'KURZSCHLUSS',accent:'#81e3f6',caption:'Dein Anzug hat einen Stromschlag abbekommen.'},
 {id:'spores',name:'SPORENWOLKE',accent:'#e9c981',caption:'Eine Wolke leuchtender Sporen hüllt dich ein.'},
 {id:'claw',name:'KRALLENSPRUNG',accent:'#fb9a7e',caption:'Ein Sprung aus dem Schatten. Zu spät.'},
 {id:'shadow',name:'SCHATTENRISS',accent:'#bc9ef5',caption:'Der Schatten zieht deinen Anzug aus dem Signal.'}
];
export const deathVariant=id=>deathVariants.find(v=>v.id===id)||deathVariants[4];
export const captureVariants=['splash','coil','spores','pulse'];
export function capturePose(ms,reduced=false){const u=Math.max(0,Math.min(1,ms/1700)),wave=Math.sin(u*Math.PI);return {u,done:ms>=1700,opacity:Math.min(1,u*6)*(1-u),radius:reduced?1:.3+u*2.1,lift:reduced?0:wave*.45,twist:reduced?0:u*Math.PI*2,scale:reduced?1:1+wave*.09};}
