export const gameModes = [
 {id:'classic',name:'Klassisch',icon:'◉',description:'Aufgaben, Sabotagen und Meetings. Finde den Impostor.'},
 {id:'tag',name:'Infektionsfangen',icon:'☣',description:'Ein Fänger beginnt. Jeder Gefangene wird ebenfalls zum Fänger. Überlebe 3 Minuten!'},
 {id:'hide',name:'Verstecken',icon:'◌',description:'10 Sekunden Vorsprung. Aufgaben verkürzen die Zeit. Begrenzte Lüftungsfluchten und eine gefährliche Schlussjagd.'}
];
export const modeId = id => gameModes.some(m=>m.id===id)?id:'classic';
export const modeInfo = id => gameModes.find(m=>m.id===modeId(id));
export const HUNT_RULES = Object.freeze({roundMs:180000,headStartMs:10000,tagHeadStartMs:8000,finalMs:45000,taskReductionMs:3500,ventUses:2,ventHideMs:6000,ventCooldownMs:12000,tagGraceMs:2200});
export const hunter = p => p?.role==='impostor';
export function movementSpeed(mode,role,final=false){
 if(mode==='tag')return role==='impostor'?5.9:5.5;
 if(mode==='hide')return role==='impostor'?(final?7.2:6.4):5.3;
 return role==='impostor'?7:6.3;
}
// Shared with the rendered furniture; bots use the same clearances as the player.
export function mapObstacles(map,systems){
 const out=[],add=(x,z,r)=>out.push({x,z,r});
 for(const r of map.rooms){
  if(r.type==='cafe')for(const dx of [-3.5,3.5])add(r.x+dx,r.z-1,1.1);
  else if(r.type==='reactor')add(r.x-1,r.z-1,1.3);
  else if(r.type==='plants')for(const dx of [-2,2])add(r.x+dx,r.z-1,.7);
  else if(r.type==='storage')for(const dx of [-2,1])add(r.x+dx,r.z-2,1.05);
  else if(r.type==='engine')add(r.x-1,r.z,1.3);
  else if(r.type==='medbay')add(r.x-1,r.z,1.35);
 }
 add(map.emergency.x,map.emergency.z,1.05);add(map.fix.x,map.fix.z,.6);
 for(const task of map.tasks)add(task.x,task.z,.6);
 for(const r of map.rooms)if(r.type==='weapons')add(r.x,r.z-1.5,1.5);
 add(systems.console.x,systems.console.z,.9);
 return out;
}
