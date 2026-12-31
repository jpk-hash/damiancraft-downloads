'use strict';
function attach(socket,request){const h=request.headers;if(h['x-toni-party']&&h['x-toni-round']&&h['x-toni-member'])socket.toni={party:h['x-toni-party'],round:h['x-toni-round'],id:h['x-toni-member']};}
function complete(sockets,scores){const people=sockets.map((s,i)=>({meta:(s?.ws||s)?.toni,score:Number(scores[i])}));if(!people.length||people.some(p=>!p.meta||!Number.isFinite(p.score)))return false;const first=people[0].meta;if(people.some(p=>p.meta.party!==first.party||p.meta.round!==first.round))return false;if(process.send)process.send({type:'toni-result',party:first.party,round:first.round,scores:people.map(p=>({id:p.meta.id,score:p.score}))});return true;}
module.exports={attach,complete};
