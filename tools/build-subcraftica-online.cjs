const fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..'),file=path.join(root,'docs/subcraftica/index.html');
let html=fs.readFileSync(file,'utf8');
const source=fs.readFileSync(path.join(root,'multiplayer/client-source/subcraftica/online.js'),'utf8');
const block='// EXPEDITION_START\n'+source+'\n// EXPEDITION_END';
if(html.includes('// EXPEDITION_START'))html=html.replace(/\/\/ EXPEDITION_START[\s\S]*?\/\/ EXPEDITION_END/,()=>block);
else html=html.replace('window.__MESH=',block+'\nwindow.__MESH=');
html=html.replace('function save(){if(!W','function save(){if(NET?.online){G.lastSave=G.time;return true;}if(!W')
 .replace('function toMenu(){G.state','function toMenu(){NET?.leave();G.state')
 .replace(/function loop\(dt\)\{if\(!W\)return;(?:NET\??\.tick\(dt\);|if\(window\.ToniParty\?\.(?:config|active)&&G\.state==='menu'\)return;)*/,"function loop(dt){if(!W)return;if(window.ToniParty?.active&&G.state==='menu')return;NET?.tick(dt);")
 .replace(/drawJellies\(cam\);drawExtras\(cam\);(?:NET\??\.draw\(cam\);)*/,'drawJellies(cam);drawExtras(cam);NET?.draw(cam);');
if(!html.includes('/* TONI_OCEAN_READY */'))html=html.replace(/function beginPlay\([^)]*\)\{/,m=>m+'/* TONI_OCEAN_READY */if(NET?.online)window.ToniParty?.ready(NET.code);');
if(!html.includes('/* TONI_OCEAN_READY */'))throw Error('Missing ocean-ready anchor');
fs.writeFileSync(file,html);
console.log('Built Subcraftica expedition integration and world-ready party barrier.');
