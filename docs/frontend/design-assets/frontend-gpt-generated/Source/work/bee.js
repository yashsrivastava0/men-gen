// One small black-and-gold worker bee. Render fur once at high resolution;
// transparent wing sweeps, legs, head angle and landing are drawn at frame time.
let bodyMap;
function beeBody(){
 let canvas=buf(480,240),c=canvas.getContext('2d');c.translate(245,120);c.scale(10,10);
 let state=207;const rnd=()=>((state=state*16807%2147483647)/2147483647);
 function fuzz(x,y,w,h,color){
  ellipse(c,x,y,w,h,0,'#24190f');
  for(let i=0;i<4900;i++){
   let a=TAU*rnd(),r=Math.sqrt(rnd()),u=r*Math.cos(a),v=r*Math.sin(a);
   let xx=x+u*w,yy=y+v*h,full=.6+rnd()*1.1;
   let brightness=(.45-v*.5-.18*u)*.69+rnd()*.29;
   let [hue,sat,min,range]=color(u,v);
   c.strokeStyle='hsl('+hue+' '+sat+'% '+(min+brightness*range)+'%)';
   c.lineWidth=.14+.26*rnd();
   c.beginPath();c.moveTo(xx,yy);c.lineTo(xx+full*(u-.5)+(rnd()-.5)*.72,yy+full*v+(rnd()-.5)*.46);c.stroke()
  }
 }
 c.save();c.translate(-8.1,1.2);c.rotate(-.2);
 fuzz(0,0,9.6,6.6,(u,v)=>u<-.6?[42,34,38,56]:u>-.13&&u<.39?[39,93,18,62]:[23,32,3,14]);c.restore();
 fuzz(3,-.5,7.5,7.2,(u,v)=>u>.05&&u<.7?[41,99,17,56]:[24,23,3,15]);
 fuzz(11,1,4.9,4.8,()=>[27,29,2,14]);
 const eye=c.createRadialGradient(11.9,-.8,.3,12.45,1,3);
 eye.addColorStop(0,'#a7c5d1');eye.addColorStop(.24,'#37404c');eye.addColorStop(.5,'#141820');eye.addColorStop(1,'#080606');
 ellipse(c,12.3,.8,2.2,3.3,-.2,eye);ellipse(c,11.7,-.88,.47,.4,0,'#fff');
 bodyMap=canvas
}
function wing(c,b,alpha){
 c.save();c.translate(3,-4);c.rotate(b);c.globalAlpha*=alpha;
 const fill=c.createLinearGradient(0,0,-18,0);
 fill.addColorStop(0,'#fdf2c778');fill.addColorStop(.73,'#ecf8ffad');fill.addColorStop(1,'#ffffeeef');
 line(c,[[0,0],[-4,-2,-17,-8,-20,-3],[-23,2,-13,6,0,0]],'#754d3082',.45);c.fillStyle=fill;c.fill();
 line(c,[[0,0],[-13,-2,-19,-2]],'#633d28ad',.48);
 line(c,[[-7,-.8],[-14,2],[-17,-1.9],[-15,-4.3]],'#633d2865',.49);c.restore()
}
const beeStops=[
 // time, scene position, proximity to lens, facing
 [1.18,-30,315,.56,1],[1.84,68,307,.72,1],[2.34,173,253,.83,1],
 [2.98,236,181,.81,1],[3.38,235,169,.85,-1],[4.08,162,149,.86,-1],
 [4.68,147,158,.86,-1],[5.14,157,156,.84,1],[5.69,181,147,.83,1],
 [6.5,257,225,.84,1],[7.07,316,206,.92,1],[7.71,375,233,1,1],
 [8.16,386,249,1,-1],[8.72,362,270,.91,-1],[9.85,362,270,.91,-1],
 [10.38,385,248,.96,1],[10.95,449,234,.92,1],[11.5,475,277,.81,1],
 [12.42,572,298,.58,1],[13.65,631,428,.18,1]
];
function beePath(t){
 let j=0;while(j<beeStops.length-2&&beeStops[j+1][0]<t)j++;
 let a=beeStops[j],b=beeStops[j+1],prev=beeStops[Math.max(0,j-1)],next=beeStops[Math.min(beeStops.length-1,j+2)];
 const dt=b[0]-a[0],u=clamp((t-a[0])/dt),v=1-u;
 return [1,2,3,4].map(k=>{
  if(k===4)return mix(a[k],b[k],ease(u,.21,.81));
  const velA=(b[k]-prev[k])/(b[0]-prev[0]),velB=(next[k]-a[k])/(next[0]-a[0]);
  return mix(a[k],b[k],smooth(u))+dt*(u*v*v*velA-v*u*u*velB)
 })
}
function bumble(t,f,strength,rig){
 if(t<=1.18||t>=13.65)return;
 let [x,y,scale,dir]=beePath(t);
 const rest=ease(t,8.1,8.74)*(1-ease(t,9.85,10.43));
 const end=rig[0].trajectory(t,strength);
 const ox=end.X+29*Math.cos(end.angle)+84*Math.sin(end.angle),oy=end.Y+29*Math.sin(end.angle)-84*Math.cos(end.angle)*end.pitch;
 x=mix(x+3.9*sn(t,39)+1.2*sn(t,94),ox,rest);
 y=mix(y+3.2*sn(t,50,.4)+1.05*sn(t,85),oy,rest);
 const opacity=ease(t,1.18,2.1)*(1-ease(t,11.45,13.65))*(1-f*ease(x,214,298));
 if(opacity<=.001)return;
 const c=brush;
 c.save();c.globalAlpha=opacity;c.translate(x,y);c.rotate(.07*Math.sin(t*13)+.18*Math.sin(t*4));
 c.scale(scale*(dir<0?-1:1)*(.54+.46*Math.abs(dir)),scale);
 c.lineCap='round';
 const buzz=(1-rest)*(.62+.39*Math.sin(t*79)),reach=2.7*rest;
 function wings(depth){
  for(let i=0;i<5;i++)wing(c,-.03+.16*depth+(1-rest)*(.23+i*.35)+.1*buzz,rest*.12+(1-rest)*.103);
  wing(c,-.025+(1-rest)*(.26+1.21*buzz)+depth*.37,.36+.51*rest)
 }
 wings(1);
 for(let i=0;i<2;i++){
  const offset=(i?-.6:1)*1.45;
  line(c,[[8,2],[9,6],[13+offset,8+reach],[15+offset,9.3+reach]],'#2c2017',.84);
  line(c,[[2,4],[-.4,8],[-6+offset,11+reach],[-8,10+reach]],'#231c15',.87);
  line(c,[[1,3],[-6,6],[-11,10+offset],[-15,10+reach*.7]],'#241710',1.13);
  ellipse(c,-9,8.5+offset*.43,2.55,1.58,-.45,'#ca7516');
 }
 c.drawImage(bodyMap,-24.5,-12,48,24);
 line(c,[[12,-2],[15,-7,20,-5]],'#382216',.68);
 line(c,[[12,-3],[14,-9,18,-9]],'#382216',.68);
 wings(0);c.restore()
}
