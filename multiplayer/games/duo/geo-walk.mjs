// Fictional, walkable neighbourhood layouts. Coordinates represent the city of
// inspiration only; this is not a surveyed street-view reconstruction.
export const WALK_BLOCKS=[[-23,-23,25,26],[23,-23,25,26],[-23,23,25,26],[23,23,25,26],[-48,-23,13,26],[48,-23,13,26],[-48,23,13,26],[48,23,13,26],[-23,-48,25,13],[23,-48,25,13],[-23,48,25,13],[23,48,25,13]];
export const sceneFor=country=>({'Germany':0,'Japan':1,'Brazil':2,'Canada':3,'United States':4,'United States of America':4,'Deutschland':0,'Japan':1,'Brasilien':2,'Kanada':3,'USA':4}[country]??0);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function walkPlayer(p,u={},dt=1/60){const axis=n=>Number.isFinite(n)?clamp(n,-1,1):0,x=axis(u.x),y=axis(u.y),yaw=Number.isFinite(u.yaw)?u.yaw:p.yaw||0,n=Math.max(1,Math.hypot(x,y)),speed=u.sprint?6.2:4.5;p.yaw=yaw;p.pitch=Number.isFinite(u.pitch)?clamp(u.pitch,-1.3,1.3):0;const dx=(x*Math.cos(yaw)-y*Math.sin(yaw))/n*speed*dt,dz=(-x*Math.sin(yaw)-y*Math.cos(yaw))/n*speed*dt;
 for(const [axis,d]of[['x',dx],['z',dz]]){if(!d)continue;p[axis]=clamp((p[axis]||0)+d,-57,57);for(const[bX,bZ,w,h]of WALK_BLOCKS)if(p.x>bX-w/2-.35&&p.x<bX+w/2+.35&&p.z>bZ-h/2-.35&&p.z<bZ+h/2+.35)p[axis]=axis==='x'?(d>0?bX-w/2-.35:bX+w/2+.35):(d>0?bZ-h/2-.35:bZ+h/2+.35);}}
