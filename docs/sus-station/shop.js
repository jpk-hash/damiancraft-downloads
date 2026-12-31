import {COSMETICS} from './economy.js';
import {cosmeticMarkup} from './cosmetics.js';
import {crewPortrait} from './meeting-view.js';
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
export function shopPortrait(color,id){return crewPortrait(color).replace('viewBox="0 0 100 115"','viewBox="0 -27 100 145"').replace('</svg>',`<g stroke="#26323b" stroke-width="2.5" stroke-linejoin="round">${cosmeticMarkup(id)}</g></svg>`);}
export function createShop(wallet,{getColor=()=>0xa3d861,onChange=()=>{}}={}){
 const dialog=document.querySelector('#shopDialog'),grid=document.querySelector('#shopGrid'),status=document.querySelector('#shopStatus');
 function render(){document.querySelector('#shopBalance').textContent=wallet.data.beans+' Beans';grid.replaceChildren();for(const item of COSMETICS){const owned=wallet.data.owned.includes(item.id),equipped=wallet.data.equipped===item.id,card=el('article','shop-item'+(equipped?' equipped':'')),image=el('div','shop-portrait');image.innerHTML=shopPortrait(getColor(),item.id);const title=el('h3','',item.name),desc=el('p','',item.description),price=el('span','shop-price',owned?'Im Besitz':item.price+' Beans'),button=el('button','',equipped?'✓ ANGELEGT':owned?'ANLEGEN':`KAUFEN · ${item.price}`);button.disabled=equipped;button.onclick=()=>{const result=wallet.buy(item.id);status.textContent=result.message;if(result.ok){onChange(item.id);render();}};card.append(image,title,desc,price,button);grid.append(card);}}
 return {render,open(){render();status.textContent='';dialog.showModal();},close(){dialog.close();}};
}
