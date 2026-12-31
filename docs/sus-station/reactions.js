export const sillyLines=[
 'WER HAT DIE SIRENE AUF MAXIMALE KARTOFFEL GESTELLT?!',
 'ICH WAR’S NICHT! ICH HAB GERADE MIT DEM TOASTER DISKUTIERT!',
 'KANN BITTE JEMAND MEIN PANIK-SANDWICH FESTHALTEN?!',
 'MEIN HELM IST BESCHLAGEN! ICH VERDÄCHTIGE DAS WETTER!',
 'WENN ICH RAUSFLIEGE, NEHME ICH DEN KEKS MIT!',
 'LEUTE! MEIN ALIBI LÄDT NOCH! DAS WLAN IST SCHULD!',
 'ICH FORDERE EINEN ANWALT. ODER WENIGSTENS EINE PIZZA.',
 'WER HAT DEN NOTFALLKNOPF MIT DEM MIKROWELLENKNOPF VERWECHSELT?!'
];
export class MeetingReactions{
 constructor(players,started,rng=Math.random){this.rng=rng;this.used=new Set();this.queue=[];this.count=0;const bots=players.filter(p=>p.id!=='you'&&p.alive!==false);if(bots.length&&rng()<.95){const p=bots[Math.floor(rng()*bots.length)];this.schedule(p,started+2600+rng()*3400);}if(bots.length>2&&rng()<.8){const p=bots[Math.floor(rng()*bots.length)];this.schedule(p,started+9500+rng()*2200);}if(bots.length>3&&rng()<.55){const p=bots[Math.floor(rng()*bots.length)];this.schedule(p,started+16000+rng()*1800);}}
 schedule(player,at,accused=false){if(this.count+this.queue.length>=3||!player)return;let index=Math.floor(this.rng()*sillyLines.length);for(let i=0;i<sillyLines.length&&this.used.has(index);i++)index=(index+1)%sillyLines.length;this.used.add(index);this.queue.push({at,name:player.name,actor:player.id,text:accused?'WAS?! ICH?! MEIN HELM HAT DOCH NICHT MAL EINEN FÜHRERSCHEIN!':sillyLines[index],kind:'outburst',mood:accused?'panic':'silly'});}
 accused(player,now){if(this.rng()<.4)this.schedule(player,now+500+this.rng()*500,true);}
 due(now,ends){const ready=[];this.queue=this.queue.filter(r=>{if(r.at>=ends)return false;if(now>=r.at&&now<ends){ready.push(r);this.count++;return false;}return true;});return ready;}
}

export const sillyAlibis=[
 'Mein Alibi ist wasserdicht. Leider ist mein Helm undicht.',
 'Ich schwöre auf meinen letzten Weltraum-Keks.',
 'Mein linker Schuh kann alles bestätigen.',
 'Ich habe den Verdächtigen gefragt. Er sagt, er ist es nicht. Schwierig.',
 'Ich wollte nur das WLAN streicheln.',
 'Mein Gehirn ist gerade im Energiesparmodus.',
 'Ich verlange eine Pause für meinen emotionalen Toaster.',
 'Falls ich fliege: Bitte meine Zimmerpflanze gießen.',
 'Ich habe verdächtig unschuldig geguckt. Absichtlich!',
 'Mein Anwalt ist eine Kartoffel. Er sagt: Mhm.'
];
