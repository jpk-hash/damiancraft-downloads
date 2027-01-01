import {OPTIONS,normalizeLook} from './toni-character.js?v=3';
const KEY='toni-profile-v1';
const integer=(n,max=1000000000)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
export class ToniProfile {
 constructor(storage){this.listeners=new Set();this.persistent=true;try{this.storage=storage??localStorage;const value=JSON.parse(this.storage.getItem(KEY)||'null')||{};this.data={look:normalizeLook(value.look),coins:integer(value.coins)?value.coins:0,owned:Array.isArray(value.owned)?value.owned.filter(v=>this.option(v)).slice(0,100):[],claims:Array.isArray(value.claims)?value.claims.filter(v=>typeof v==='string'&&/^[\w-]{16,80}$/.test(v)).slice(-500):[]};}catch{this.persistent=false;this.data={look:normalizeLook(),coins:0,owned:[],claims:[]};}}
 option(code){if(typeof code!=='string')return null;const[key,id]=code.split('.');return OPTIONS[key]?.find?.(v=>v.id===id)||null;}
 has(key,id){const item=this.option(key+'.'+id);return !!item&&(item.price===0||this.data.owned.includes(key+'.'+id));}
 get look(){return this.data.look;}get coins(){return this.data.coins;}
 onChange(fn){this.listeners.add(fn);return()=>this.listeners.delete(fn);}
 save(){try{this.storage.setItem(KEY,JSON.stringify(this.data));}catch{this.persistent=false;}for(const fn of this.listeners)fn();}
 equip(value){const look=normalizeLook(value);for(const[key,id]of Object.entries(look))if(!this.has(key,id))return false;this.data.look=look;this.save();return true;}
 buy(key,id){const item=this.option(key+'.'+id);if(!item||this.has(key,id))return !!item;if(this.coins<item.price)return false;this.data.coins-=item.price;this.data.owned.push(key+'.'+id);this.save();return true;}
 claim(settlement,own){if(!settlement||typeof settlement.id!=='string'||!/^[-\w]{16,80}$/.test(settlement.id)||this.data.claims.includes(settlement.id))return false;const row=settlement.rows?.find(p=>p.id===own);if(!row||!integer(row.coins,1000000))return false;this.data.coins=Math.min(1000000000,this.coins+row.coins);this.data.claims=[...this.data.claims,settlement.id].slice(-500);this.save();return true;}
}
