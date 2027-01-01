import assert from 'node:assert/strict';
import {ToniProfile} from '../docs/site-assets/toni-profile.js';
const store=new Map(),storage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)};
const p=new ToniProfile(storage);assert.equal(p.coins,0);assert(!p.buy('hat','headphones'));assert(p.equip({body:'mint',hat:'cap',eyes:'wink'}));assert(!p.equip({hat:'crown'}));
const reward={id:'party-final-1234567890',rows:[{id:'me',coins:90}]};assert(p.claim(reward,'me'));assert(!p.claim(reward,'me'));assert.equal(p.coins,90);assert(p.buy('hat','headphones'));assert.equal(p.coins,20);assert(p.equip({body:'mint',hat:'headphones'}));
const reload=new ToniProfile(storage);assert.equal(reload.coins,20);assert.equal(reload.look.hat,'headphones');assert(!reload.claim(reward,'me'));assert(!reload.claim({id:'party-final-0987654321',rows:[{id:'me',coins:-40}]},'me'));assert(!reload.claim({id:'party-final-0987654321',rows:[{id:'other',coins:90}]},'me'));
assert(!reload.buy('hat','<script>'));assert.equal(reload.coins,20);assert.equal(new ToniProfile({getItem(){throw Error('blocked')},setItem(){throw Error('blocked')}}).persistent,false);
console.log('PASS local Toni wallet: free customization, locked-item enforcement, party receipt deduplication, cosmetic purchase, reload persistence, invalid rewards and blocked storage');
