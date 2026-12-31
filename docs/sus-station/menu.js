import './game.js';
const $=s=>document.querySelector(s);
const profile=$('#profileMenu'),settings=$('#settingsMenu'),online=$('#onlineMenu'),onlineButton=$('#openOnline');
function refreshIdentity(){
 $('#menuPlayerName').textContent=$('#playerName').value.trim()||'Alex';
 const color=$('#colors .selected')?.style.getPropertyValue('--color');
 if(color)profile.style.setProperty('--suit',color);
}
$('#playerName').addEventListener('input',refreshIdentity);
$('#colors').addEventListener('click',refreshIdentity);
refreshIdentity();
for(const [current,other] of [[profile,settings],[settings,profile]])current.addEventListener('toggle',()=>{if(current.open)other.open=false;});
function closePanels(){profile.open=settings.open=false;}
onlineButton.addEventListener('click',()=>{closePanels();online.showModal();});
online.addEventListener('click',event=>{if(event.target===online){const r=online.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)online.close();}});
$('#roomCode').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();$('#join').click();}});
for(const id of ['host','join'])$('#'+id).addEventListener('click',()=>online.close());
for(const id of ['start','howto'])$('#'+id).addEventListener('click',closePanels);
$('#menuGraphics').value=$('#graphics').value;
$('#menuGraphics').addEventListener('change',()=>{$('#graphics').value=$('#menuGraphics').value;$('#graphics').dispatchEvent(new Event('change'));});
$('#graphics').addEventListener('change',()=>$('#menuGraphics').value=$('#graphics').value);
document.addEventListener('pointerdown',event=>{if(!profile.contains(event.target)&&!settings.contains(event.target))closePanels();});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!online.open){if(profile.open){profile.open=false;profile.querySelector('summary').focus();}if(settings.open){settings.open=false;settings.querySelector('summary').focus();}}});
// Disable decorative motion for users who choose it in system settings via CSS.
// Native details and dialog supply keyboard navigation, Escape, and focus return.
