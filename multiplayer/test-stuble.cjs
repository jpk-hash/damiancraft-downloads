const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),WebSocket=require('ws');
const port=Number(process.env.TEST_STUBLE_PORT)||8878,base='ws://127.0.0.1:'+port;
const child=spawn(process.execPath,['server.cjs'],{cwd:__dirname,env:{...process.env,PORT:String(port),CHILD_PORT_BASE:'24700'},stdio:['ignore','pipe','pipe']});
let logs='';child.stdout.on('data',b=>logs+=b);child.stderr.on('data',b=>logs+=b);
const sockets=[],sleep=n=>new Promise(r=>setTimeout(r,n));
async function peer(){
 const ws=new WebSocket(base+'/v1/stuble',{origin:'https://jpk-hash.github.io'}),queue=[];sockets.push(ws);
 ws.on('message',b=>queue.push(JSON.parse(b)));
 await new Promise((r,j)=>{ws.once('open',r);ws.once('error',j);});
 return {ws,queue,send:m=>ws.send(JSON.stringify(m)),next:async f=>{const until=Date.now()+10000;while(Date.now()<until){const i=queue.findIndex(f);if(i>=0)return queue.splice(i,1)[0];await sleep(10);}throw Error('Stuble message timeout');}};
}
(async()=>{try{
 for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:'+port+'/healthz')).ok)break;}catch{}await sleep(100);}
 const host=await peer();host.send({type:'create',name:'Host',avatar:0,map:0,color:0,fun:false});const first=await host.next(x=>x.type==='room');assert.match(first.code,/^[A-Z2-9]{5}$/);
 const guest=await peer();guest.send({type:'join',code:first.code,name:'<Runner>',avatar:107,color:7,admin:true});const joined=await guest.next(x=>x.type==='room');await host.next(x=>x.type==='room'&&x.users.length===2);
 assert.equal(joined.users.length,2);assert.equal(joined.id,1);assert.equal(joined.users[1].name,'Runner');assert.equal(joined.users[1].admin,false);assert.equal(joined.key,undefined);
 guest.send({type:'start'});await sleep(180);assert(!host.queue.some(x=>x.type==='start'));
 guest.send({type:'vote',map:10});assert.equal((await guest.next(x=>x.type==='room')).map,0);host.send({type:'vote',map:10});await guest.next(x=>x.type==='room'&&x.map===10);
 host.send({type:'start'});const start=await guest.next(x=>x.type==='start');await host.next(x=>x.type==='start');assert.equal(start.game.players.length,32);assert.equal(start.game.map,10);assert.equal(start.game.players[1].avatar,107);assert.equal(start.game.players[1].bot,false);
 for(let i=0;i<37;i++){guest.send({type:'move',x:0,z:1});await sleep(100);}
 const moved=await host.next(x=>x.type==='tick'&&x.p[1][1]>1);assert(moved.t>0);assert.equal(moved.p[1][8],false);assert.equal(moved.p[1][15],true);
 guest.send({type:'act',key:'jump'});await host.next(x=>x.type==='tick'&&x.p[1][2]>0.1);
 guest.send({type:'act',key:'fly',admin:true});await sleep(150);const normal=await guest.next(x=>x.type==='tick'&&x.t>moved.t);assert.equal(normal.p[1][8],false);
 const late=await peer();late.send({type:'join',code:first.code,name:'Late'});assert.match((await late.next(x=>x.type==='error')).msg,/running/);late.ws.close();
 guest.send({type:'act',key:'dive'});await guest.next(x=>x.type==='tick'&&x.p[1][16]>0);
 host.ws.close();assert.match((await guest.next(x=>x.type==='error')).msg,/host left/);
 console.log('PASS Stuble: new map 10, avatar 107, visible slide, two humans, 32-runner race, sanitized names, host-only start, vote tie-break, real guest movement/jump, no forged powers, late join rejected, host departure.');
 const owner=await peer();owner.send({type:'create',name:'Power host',fun:true,map:7});const powers=await owner.next(x=>x.type==='room');assert(powers.key&&powers.users[0].admin);assert.match(powers.key,/^[A-Z2-9]{8}$/);
 const friend=await peer();friend.send({type:'join',code:powers.code,name:'Friend'});const publicRoom=await friend.next(x=>x.type==='room');assert.equal(publicRoom.key,undefined);friend.send({type:'unlock',key:'wrong'});await friend.next(x=>x.type==='deny');friend.send({type:'unlock',key:powers.key});await friend.next(x=>x.type==='room'&&x.users[1].admin);
 console.log('PASS Stuble: optional room powers require the host-shared key; guests never receive it automatically.');
}catch(e){console.error(logs.slice(-2000));throw e;}finally{for(const s of sockets)s.close();child.kill('SIGTERM');}})().catch(e=>{console.error(e);process.exitCode=1});
