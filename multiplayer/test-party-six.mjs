import assert from 'node:assert/strict';
import {create,step,MAX_PLAYERS} from './games/arcade/sim.mjs';
import {createState} from './games/teppan/js/sim/state.js';
import {MAX_CHEFS,STATION_X} from './games/teppan/js/config.js';
const people=Array.from({length:6},(_,id)=>({name:'Toni '+id}));
assert.equal(MAX_PLAYERS('neon-volley'),6);const g=create('neon-volley',people);assert.equal(g.players.length,6);assert.equal(g.players.filter(p=>p.bot).length,0);assert.equal(g.players[4].side,0);g.t=1;g.players[4].s=7;g.players[0].s=-7;Object.assign(g.ball,{x:7,z:13.2,vx:0,vz:20,cool:0});step(g,{},1/60);assert.equal(g.players[4].score,5);assert.equal(g.ball.last,4);assert(g.ball.vz<0);Object.assign(g.ball,{x:16,z:13.2,vx:0,vz:20,cool:0,last:4});step(g,{},1/60);assert.equal(g.players[4].score,5,'a miss on your own side is not your goal');
assert.equal(MAX_CHEFS,6);assert.equal(new Set(STATION_X).size,6);const state=createState({chefs:people.map((p,id)=>({...p,id,isBot:false}))});assert.equal(state.chefs.length,6);assert.equal(new Set(state.chefs.map(c=>c.station)).size,6);assert(state.chefs.every(c=>Number.isFinite(STATION_X[c.station])));console.log('PASS six-player Volley: independent paddles and correct shared-side goal ownership; Teppan: six distinct valid workstations');
