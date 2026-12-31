export const originalRoles=[
 {id:'crewmate',name:'Crewmate',english:'Crewmate',team:'crew',icon:'◉',power:'Aufgaben',description:'Erledige die Aufgaben und finde den Impostor.'},
 {id:'scientist',name:'Wissenschaftler',english:'Scientist',team:'crew',icon:'♥',power:'Vitalwerte',description:'Rufe die Lebenszeichen ab. Aufgaben laden den Akku wieder auf.'},
 {id:'engineer',name:'Ingenieur',english:'Engineer',team:'crew',icon:'⚙',power:'Lüftung',description:'Benutze Lüftungsschächte, um dich zu verstecken oder Räume zu wechseln.'},
 {id:'guardian',name:'Schutzengel',english:'Guardian Angel',team:'crew',ghost:true,icon:'♧',power:'Beschützen',description:'Nach deinem Tod kannst du einen Lebenden kurz vor einem Angriff schützen.'},
 {id:'tracker',name:'Tracker',english:'Tracker',team:'crew',icon:'⌖',power:'Verfolgen',description:'Markiere jemanden in deiner Nähe und verfolge die Position auf der Karte.'},
 {id:'noisemaker',name:'Lärmmacher',english:'Noisemaker',team:'crew',icon:'♫',power:'Todesalarm',passive:true,description:'Dein Tod löst einen Alarm aus und lenkt die Crew zum Fundort.'},
 {id:'detective',name:'Detektiv',english:'Detective',team:'crew',icon:'⌕',power:'Notizen & Verhören',description:'Lege Fallakten an und erfrage den Aufenthaltsort anderer zur Tatzeit.'},
 {id:'judge',name:'Richter',english:'Judge',team:'crew',icon:'⚖',power:'Überstimmen',description:'Lade dein einmaliges Urteil mit Aufgaben auf. Triffst du einen Unschuldigen, fliegst du selbst raus.'},
 {id:'influencer',name:'Influencer',english:'Influencer',team:'crew',ghost:true,icon:'▧',power:'Bilder senden',description:'Sende nach deinem Tod bis zu drei vorgegebene Bilder an einen Lebenden.'},
 {id:'impostor',name:'Impostor',english:'Impostor',team:'impostor',icon:'◆',power:'Ausschalten',description:'Täusche die Crew, sabotiere und schalte Spieler aus.'},
 {id:'shapeshifter',name:'Gestaltwandler',english:'Shapeshifter',team:'impostor',icon:'◐',power:'Verwandeln',description:'Kopiere vorübergehend Aussehen und Namen eines anderen Spielers.'},
 {id:'phantom',name:'Phantom',english:'Phantom',team:'impostor',icon:'◌',power:'Verschwinden',description:'Werde kurz unsichtbar. Währenddessen kannst du niemanden ausschalten.'},
 {id:'viper',name:'Viper',english:'Viper',team:'impostor',icon:'≈',power:'Säure',passive:true,description:'Die Leichen deiner Opfer lösen sich in mehreren Stufen auf.'}
];
export const roleInfo=id=>originalRoles.find(r=>r.id===id)||originalRoles[0];
export const roleRules=Object.freeze({scientistBattery:6000,scientistRecharge:4000,engineerTime:10000,engineerCooldown:18000,trackTime:22000,trackCooldown:28000,trackRefresh:1500,shiftTime:22000,shiftCooldown:30000,castTime:1200,phantomTime:14000,phantomCooldown:26000,protectTime:8000,protectCooldown:30000,acidTime:12000,judgeTasks:2,interrogations:3,influenceCooldown:22000});
export const influencePictures=[{id:'red',icon:'🔴',label:'Rot'},{id:'blue',icon:'🔵',label:'Blau'},{id:'green',icon:'🟢',label:'Grün'},{id:'vent',icon:'▱',label:'Lüftung'},{id:'eyes',icon:'👁',label:'Beobachten'},{id:'danger',icon:'⚠',label:'Gefahr'},{id:'reactor',icon:'⚡',label:'Reaktor'},{id:'plants',icon:'🌿',label:'Pflanzen'},{id:'friend',icon:'🤝',label:'Zusammen'},{id:'clock',icon:'◷',label:'Zeit'},{id:'shield',icon:'♧',label:'Schutz'},{id:'question',icon:'?',label:'Frage'}];
export function shuffleRoles(values,rng){const result=[...values];for(let i=result.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[result[i],result[j]]=[result[j],result[i]];}return result;}
