// An original six-note warning pulse. No audio samples from the original game.
export function dangerSound(distance){
 if(!Number.isFinite(distance)||distance>=28)return {audible:false,pressure:0,gain:0,interval:1,frequency:62};
 const pressure=Math.max(0,Math.min(1,1-distance/28));
 return {audible:true,pressure,gain:.13*pressure*pressure,interval:.46-.32*pressure,frequency:62+pressure*24};
}
export class ProximityAudio{
 constructor(getContext){this.getContext=getContext;this.context=null;this.master=null;this.voices=new Set();this.nextBeat=0;this.note=0;this.active=false;}
 update({distance,active,muted=false}){
  const profile=dangerSound(distance);if(!active||muted||!profile.audible){this.stop();return profile;}
  const ctx=this.getContext();if(!ctx||ctx.state==='suspended')return profile;
  if(this.context!==ctx){this.stop();this.context=ctx;this.master=ctx.createGain();this.master.gain.value=0;this.master.connect(ctx.destination);}
  this.active=true;const now=ctx.currentTime;this.master.gain.setTargetAtTime(profile.gain,now,.12);
  if(now>=this.nextBeat){const length=this.note>=4?2.2:1,tones=[1,1,1.125,1,.84,.75],duration=profile.interval*length*.85;this.play(ctx,profile.frequency*tones[this.note],duration);this.nextBeat=now+profile.interval*length;this.note=(this.note+1)%6;}
  return profile;
 }
 play(ctx,frequency,duration){
  const now=ctx.currentTime,envelope=ctx.createGain();envelope.gain.setValueAtTime(.001,now);envelope.gain.exponentialRampToValueAtTime(.8,now+.018);envelope.gain.exponentialRampToValueAtTime(.001,now+duration);envelope.connect(this.master);
  let remaining=2;for(const [type,multiple,level]of [['sine',1,1],['triangle',2,.2]]){const oscillator=ctx.createOscillator(),gain=ctx.createGain();oscillator.type=type;oscillator.frequency.value=frequency*multiple;gain.gain.value=level;oscillator.connect(gain);gain.connect(envelope);this.voices.add(oscillator);oscillator.onended=()=>{this.voices.delete(oscillator);oscillator.disconnect();gain.disconnect();if(--remaining===0)envelope.disconnect();};oscillator.start(now);oscillator.stop(now+duration+.015);}
 }
 stop(){if(!this.active){this.nextBeat=0;this.note=0;return;}if(this.master&&this.context)this.master.gain.setTargetAtTime(0,this.context.currentTime,.04);if(this.active){for(const voice of this.voices){try{voice.stop();}catch{}}this.voices.clear();}this.active=false;this.nextBeat=0;this.note=0;}
}
