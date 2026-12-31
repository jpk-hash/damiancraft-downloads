export const COSMETICS=[
 {id:'none',name:'Ohne Hut',price:0,description:'Klassischer Crew-Look.'},
 {id:'cap',name:'Space-Cap',price:35,description:'Für völlig unverdächtige Ausflüge.'},
 {id:'sprout',name:'Kopf-Gemüse',price:50,description:'Dein Alibi wächst noch.'},
 {id:'cheese',name:'Käse-Kopf',price:75,description:'Riecht nach einer guten Idee.'},
 {id:'flower',name:'Chaos-Blume',price:90,description:'Blüht besonders bei Notfällen.'},
 {id:'crown',name:'Panik-Krone',price:120,description:'Regiere die Abstimmung.'},
 {id:'halo',name:'Unschuldsring',price:160,description:'Garantiert keine Unschuld.'}
];
export const cosmeticId=id=>COSMETICS.some(c=>c.id===id)?id:'none';
const integer=(n,max=1e9)=>Number.isSafeInteger(n)&&n>=0?Math.min(n,max):0;
export class BeanWallet{
 constructor(storage){this.storage=storage;this.data={beans:0,owned:['none'],equipped:'none',awarded:[]};try{const saved=JSON.parse(storage.getItem('sus-beans-v1')||'null');if(saved){this.data.beans=integer(saved.beans);this.data.owned=[...new Set(['none',...(Array.isArray(saved.owned)?saved.owned:[]).filter(id=>id!=='none'&&cosmeticId(id)===id)])];this.data.equipped=this.data.owned.includes(saved.equipped)?saved.equipped:'none';this.data.awarded=(Array.isArray(saved.awarded)?saved.awarded:[]).filter(x=>typeof x==='string').slice(-200);}}catch{}}
 save(){try{this.storage.setItem('sus-beans-v1',JSON.stringify(this.data));}catch{}}
 awardRound(id,{win=false,tasks=0,kills=0,seconds=0}={}){if(typeof id!=='string'||!id||this.data.awarded.includes(id))return 0;const work=integer(tasks,4),eliminations=integer(kills,14),base=win?100:(seconds>=20||work>0||eliminations>0?15:0),amount=base+work*10+eliminations*5;this.data.beans=Math.min(1e9,this.data.beans+amount);this.data.awarded.push(id);this.data.awarded=this.data.awarded.slice(-200);this.save();return amount;}
 buy(id){const item=COSMETICS.find(c=>c.id===id);if(!item)return {ok:false,message:'Dieses Zubehör gibt es nicht.'};if(this.data.owned.includes(id)){this.equip(id);return {ok:true,message:item.name+' angelegt.'};}if(this.data.beans<item.price)return {ok:false,message:`Dir fehlen noch ${item.price-this.data.beans} Beans.`};this.data.beans-=item.price;this.data.owned.push(id);this.data.equipped=id;this.save();return {ok:true,message:item.name+' gekauft und angelegt.'};}
 equip(id){if(!this.data.owned.includes(id))return false;this.data.equipped=id;this.save();return true;}
}
