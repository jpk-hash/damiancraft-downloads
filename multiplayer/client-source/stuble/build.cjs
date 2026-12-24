const fs=require('node:fs'),path=require('node:path');
const here=__dirname,root=path.resolve(here,'../../..');
const game=fs.readFileSync(path.join(here,'game.js'),'utf8');
const page=fs.readFileSync(path.join(here,'page.tpl.html'),'utf8').replace('{{GAME}}',()=>game.replace(/<\/script/gi,'<\\/script'));
fs.writeFileSync(path.join(root,'docs/stuble-guys/index.html'),page);
const start=game.indexOf('function engine()'),end=game.indexOf('if (typeof module !== "undefined") module.exports = engine;');
if(start<0||end<start)throw Error('Simulation boundary not found');
fs.writeFileSync(path.join(root,'multiplayer/games/stuble/sim.cjs'),'// Simulation extracted from the user-provided Stuble Guys game.\nconst cast = { length: 36 };\n'+game.slice(start,end)+'\nmodule.exports = engine();\n');
console.log('Built Stuble Guys browser page and shared simulation.');
