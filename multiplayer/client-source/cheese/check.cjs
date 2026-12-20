const { init, tick } = require("./sim.cjs"),
  assert = require("assert");
const {CAT_RADIUS,MAP_SCALE,HOME_Z,SAFE_Z,extent}=require("./sim.cjs");
let s = init(0, 0, [{}], 0),
  p = s.p[0],
  step = (a = {}) => tick(s, [a], 0.025);
step({ jump: true });
step({ jump: true });
assert.equal(p.j, 2);
Object.assign(p, { x: 0, y: 0, z: 0, v: 0 });
s.items = [{ x: 0, z: 0, k: 3, y: 0 }];
step({ e: true });
assert.equal(p.bag[0], 3);
step({ q: true });
assert.equal(p.bag.length, 0);
p.bag = [0, 1, 2, 3];
p.z = 13 * MAP_SCALE;
step();
assert.equal(p.score, 335);
s.n = 101;
step();
assert.equal(s.h, 20);
for (let i = 0; i < 30; i++) step();
p.safe = 0;
p.z = -4 * MAP_SCALE;
p.bag = [2];
step();
assert.equal(p.z, 13 * MAP_SCALE);
assert(!p.bag.length);
for (let i = 0; i < 801; i++) step();
assert.equal(s.h, 0);
for (let i = 0; i < 8; i++) {
  s.items = [{ x: 0, z: 13 * MAP_SCALE, k: i + 5, y: 0 }];
  step({ e: true });
  assert.equal(p.pow, i);
}
console.log("gameplay checks passed");
s = init(6, 3, [{ kit: 1 }], 0);
p = s.p[0];
s.items = [];
for (let i = 0; i < 3; i++) {
  Object.assign(p, s.keys[0]);
  step({ e: true });
}
assert.equal(p.score, 150);
assert.equal(s.keys.length, 0);
Object.assign(p, s.crown);
step({ e: true });
assert.equal(s.owner, 0);
step({ skill: true });
assert.equal(s.dec.length, 1);
assert(p.cool > 15);
Object.assign(p, { x: 0, z: 13 * MAP_SCALE });
step();
assert.equal(s.round, 1);
assert.equal(p.score, 550);
assert.equal(p.stars, 1);
Object.assign(p, s.gates[0]);
step({ e: true });
assert.equal(p.x, s.gates[1].x);
Object.assign(p, s.pads[0]);
step();
assert(p.v > 10);
for (let k of [0, 2]) {
  p.kit = k;
  p.cool = 0;
  step({ skill: true });
  assert(k === 0 ? p.boost > 0 : p.pow === 3);
}
console.log("Crown, gadgets and travel passed");
const { blocked, reachable } = require("./sim.cjs");
function reset(x, z) {
  s = init(0, 0, [{}], 0);
  p = s.p[0];
  Object.assign(p, { x, z, safe: 0 });
}
function walk(a, n = 40) {
  for (let i = 0; i < n; i++) step({ a, f: 1, ctrl: true });
}
reset(0, -2.8);
walk(0, 12);
assert.equal(s.reason, "YOU BOOPED THE CAT!");
assert(s.h > 19);
assert.equal(p.falls, 0);
s = init(0, 0, [{}, {}], 0);
p = s.p[0];
Object.assign(p, { x: 0, z: 8 });
Object.assign(s.p[1], { x: 0, z: 7.4 });
step();
assert.equal(s.reason, "SQUEAK COLLISION!");
reset(13.5, 7.5);
walk(Math.PI / 2);
assert(p.x < 14.59 && p.hide);
assert(!reachable(s, p, { x: 15.4, z: 7.5 }));
walk(Math.PI, 53);
assert(p.z > 9.2 && !p.hide);
reset(16, 7.5);
walk(-Math.PI / 2);
assert(p.x > 15.3);
reset(9, -6);
walk(0, 60);
assert(p.hide);
step({ jump: true });
for (let i = 0; i < 18; i++) step();
assert(p.y < 1.51);
reset(11.21, -6);
walk(0, 54);
assert(p.z > -7.3);
reset(7.5, 17);
walk(0, 55);
assert(p.z > 16.1);
reset(6, 9.5);
walk(0, 80);
assert(s.clang > 0);
assert(!blocked(s, p, 0.31, false, 0, 1.22));
assert(p.z > 7.6);
reset(9, -9);
Object.assign(p, { y: 5.2, v: -4 });
step();
assert(p.y >= 5.15);
reset(0, -19);
s.mode = 3;
walk(0, 50);
assert(p.z >= -20.23);
for (let i = 0; i < 7; i++)
  for (let j = 1; j <= 7; j++) {
    let a = init(i, 3, [{}], j),
      n = a.items.filter((b) => b.k < 5).length;
    assert(n >= 13 && n <= 18);
    assert.equal(a.items.length - n, 3);
  }
console.log(
  "Touch alarms, density, cover, vertical contacts and can collisions passed",
);
reset(0, 1);
p.bag = [1];
step({ q: true });
for (let i = 0; i < 19; i++) step();
assert.equal(s.reason, "SPECIAL DELIVERY!");
console.log("Thrown cheese alarm passed");
s = init(0, 0, Array.from({ length: 8 }, () => ({})), 0);
assert.equal(new Set(s.p.map((a) => [a.x, a.z].join())).size, 8);
// Only cat captures drive the caught video; environmental falls stay separate.
{
  const round = init(0, 0, [{}], 0), mouse = round.p[0];
  Object.assign(mouse, {x:0,z:0,y:0,safe:0,pow:-1});
  Object.assign(round.cats[0], {x:0,z:0});
  round.h = 10;
  tick(round, [{}], .025);
  assert.equal(mouse.catches, 1);
  assert.equal(mouse.falls, 1);
  tick(round, [{}], .025);
  assert.equal(mouse.catches, 1, 'respawn protection prevents duplicate captures');
  const hazard = init(0, 0, [{}], 0), victim = hazard.p[0];
  hazard.e = 7;
  hazard.et = 10;
  Object.assign(victim, {x:0,z:0,y:0,safe:0,pow:-1,lava:2});
  tick(hazard, [{}], .025);
  assert.equal(victim.falls, 1);
  assert.equal(victim.catches || 0, 0, 'lava does not trigger the cat scene');
  console.log('Cat capture scene counters passed');
}
// Expanded maps: outer routes, loot, objectives and travel remain playable.
for (let map=0;map<7;map++) {
  const round=init(map,3,[{}],7);
  assert(extent(round)>20, `map ${map} has expanded boundaries`);
  assert(round.gates.some(g=>Math.abs(g.x)>19));
  assert(round.l.some(b=>Math.abs(b.x)>=16.5));
  assert(round.items.every(b=>Math.abs(b.x)<extent(round)&&Math.abs(b.z)<extent(round)));
  const mouse=round.p[0];
  Object.assign(mouse,{x:18,z:15,safe:999});
  for(let i=0;i<20;i++)tick(round,[{a:Math.PI/2,f:1,run:true}],.025);
  assert(mouse.x>18.5, `outer route is playable on map ${map}`);
  Object.assign(mouse,{x:0,z:HOME_Z-1,bag:[0],vx:0,vz:0});
  tick(round,[{}],.025);
  assert.equal(mouse.bag.length,0,`bank is aligned on map ${map}`);
}
// Cats must collide with furniture, and AI must find a route around it.
{
 const round=init(0,0,[{}],0), mouse=round.p[0], cat=round.cats[0];
 Object.assign(mouse,{x:18,z:7.5,safe:0,pow:6,pt:99});
 Object.assign(cat,{x:9.3,z:7.5});round.h=15;
 let wentAround=false, reachedFarSide=false;
 for(let i=0;i<320;i++){
   tick(round,[{}],.025);
   assert(!blocked(round,cat,CAT_RADIUS,true,0,3),'AI cat cannot enter furniture');
   if(Math.abs(cat.z-7.5)>2.3)wentAround=true;
   if(cat.x>17.4)reachedFarSide=true;
 }
 assert(wentAround,'AI cat routes around crate');
 assert(reachedFarSide,'AI cat reaches the far side of the crate');
 assert.equal(mouse.falls,0);
 for (const kind of ['box','table','solid','can']) {
   const controlled=init(0,2,[{}],0), playerCat=controlled.p[0];
   const obstacle=controlled.l.find(b=>b.k===kind&&b.x>0);
   controlled.h=15;Object.assign(playerCat,{x:obstacle.x-obstacle.w/2-CAT_RADIUS-.25,z:obstacle.z});
   for(let i=0;i<65;i++){
     tick(controlled,[{a:Math.PI/2,f:1}],.025);
     assert(!blocked(controlled,playerCat,CAT_RADIUS,true,playerCat.y,3),`playable cat cannot enter ${kind}`);
   }
   assert(playerCat.x<obstacle.x+obstacle.w/2,`playable cat is stopped by ${kind}`);
 }
}
// A genuine sprint followed by a 90-degree cut stumbles the pursuing cat.
for(const mode of [0,2]){
 const round=init(0,mode,mode===2?[{},{}]:[{}],0), idx=mode===2?1:0, mouse=round.p[idx], cat=round.cats[0];
 round.h=15;Object.assign(mouse,{x:0,z:2,safe:0,pow:-1});Object.assign(cat,{x:0,z:7});
 if(mode===2)Object.assign(round.p[0],{x:0,z:7});
 const frame=a=>{const inputs=[];inputs[idx]=a;if(mode===2)inputs[0]={a:0,f:1};tick(round,inputs,.025)};
 for(let i=0;i<20;i++)frame({a:0,f:1,run:true});
 assert.equal(mouse.ankles||0,0,'running straight does not award a juke');
 frame({a:0,r:1,run:true});
 assert.equal(mouse.ankles,1);assert.equal(mouse.score,25);assert(cat.stun>.8);
 const x=cat.x,z=cat.z;
 for(let i=0;i<10;i++)frame({a:0,r:i%2?1:-1,run:true});
 assert.equal(mouse.ankles,1,'cooldown prevents repeated rewards');
 assert.equal(cat.x,x);assert.equal(cat.z,z);
 for(let i=0;i<40;i++)frame({a:0,r:1,run:true});
 assert.equal(cat.stun,0,'cat recovers');
}
console.log('Expanded maps, AI/playable cat collisions, sprint jukes and recovery passed');
