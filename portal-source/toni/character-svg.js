// Original TONI character. Geometry is shared by the editor, player dock and covers.
export function normalizeLook(value={}) {
 const clean={};
 for(const key of Object.keys(OPTIONS.default))clean[key]=OPTIONS[key].some(o=>o.id===value?.[key])?value[key]:OPTIONS.default[key];
 return clean;
}
export function toniParts(value={},pose='idle') {
 const l=normalizeLook(value),skin=OPTIONS.body.find(o=>o.id===l.body).color,shoe=OPTIONS.shoes.find(o=>o.id===l.shoes).color;
 const left=pose==='run'?'M38 124 25 136 15 131':'M38 124 34 143 22 144';
 const right=pose==='run'?'M61 124 78 130 84 142':'M61 124 65 142 79 144';
 const arm=pose==='wave'?'M76 77 96 63 99 48':pose==='run'?'M76 77 91 91 101 82':'M76 77 95 88';
 let eyes=l.eyes==='wink'?'<ellipse cx="51" cy="51" rx="3.2" ry="4.5"/><path d="m65 52 5-3 4 3" fill="none" stroke-width="3"/>':l.eyes==='focused'?'<path d="m46 46 11 3m7-3 11-4" fill="none" stroke-width="3"/><ellipse cx="52" cy="54" rx="3" ry="4"/><ellipse cx="69" cy="52" rx="3" ry="4"/>':'<ellipse cx="51" cy="51" rx="3.2" ry="4.5"/><ellipse cx="69" cy="49" rx="3.2" ry="4.5"/>';
 const hats={none:'',cap:'<path d="M39 30q1-22 22-23 22 1 24 20Z" fill="#699fe8"/><path d="m65 25 32 5q2 8-16 6l-17-3" fill="#8db9f2"/><path d="m59 9 1 16" opacity=".25"/>',headphones:'<path d="M34 49q-2-39 26-40 27 0 31 34" fill="none" stroke="#384269" stroke-width="9"/><rect x="27" y="36" width="14" height="25" rx="6" fill="#69cdbb"/><rect x="83" y="31" width="13" height="25" rx="6" fill="#69cdbb"/>',chef:'<path d="m40 30-1-14q-12-4-8-13 5-9 16-3Q56-15 68-4q16-6 21 5 5 10-6 15l-3 13Z" fill="#fffdf4"/><path d="m40 22 42-2" fill="none"/>',crown:'<path d="m40 27-7-27 17 8L59-7 70 7 88-2 81 26Z" fill="#ffd354"/><circle cx="61" cy="17" r="4" fill="#ee806d"/>'};
 const extras={none:'',bandana:'<path d="m40 74 29-5-11 18Z" fill="#719de8"/><path d="m58 85 9 11 9-6-7-18" fill="#719de8"/>',glasses:'<rect x="42" y="41" width="18" height="17" rx="5" fill="#d9f8f3" fill-opacity=".7"/><rect x="64" y="38" width="18" height="17" rx="5" fill="#d9f8f3" fill-opacity=".7"/><path d="m60 47 4-1m-29 1 7 2" fill="none"/>',bolt:'<path d="m45 85 16-3-8 14 11-1-21 23 5-17-10 2Z" fill="#ffd354" stroke-width="2"/>'};
 return `<g stroke="#26304b" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="53" cy="150" rx="38" ry="5" fill="#26304b" opacity=".12" stroke="none"/><path d="${left}M${right.slice(1)}" fill="none" stroke-width="5"/><path d="m16 140 18-3 5 9q-9 8-25 3Z" fill="${shoe}"/><path d="m65 137 17 3 5 10q-13 3-25-4Z" fill="${shoe}"/><path d="M37 78 20 88 12 83M${arm.slice(1)}" fill="none" stroke-width="5"/><path d="M48 20C69 10 88 24 88 43c0 23-14 40-18 66-3 20-18 31-34 24-17-7-18-23-11-40 8-20 18-34 15-51-2-10 0-17 8-22Z" fill="${skin}"/><path d="m32 96 18 8m-22 3 18 8" stroke="#ffd6a1" stroke-width="6"/><path d="m46 29 6-2" stroke="#ffe9bd" stroke-width="4"/><g fill="#26304b" stroke="#26304b">${eyes}</g><path d="M50 65q8 7 18-3" fill="none" stroke-width="3"/><path d="m77 76 6 5" stroke="#fff6df" stroke-width="7"/>${extras[l.accessory]}${hats[l.hat]}</g>`;
}
export function avatar(value={},className='') {
 return `<span class="toni-avatar ${className}"><svg viewBox="0 -14 115 174" aria-hidden="true">${toniParts(value)}</svg></span>`;
}
export function coinIcon(){return '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#ffd354" stroke="#a46a22" stroke-width="1.5"/><path d="m8 9 8-2m-4 1-1 9m-4-3 8-2" fill="none" stroke="#a46a22" stroke-width="2.2" stroke-linecap="round"/></svg>'}
