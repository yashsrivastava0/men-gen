// Native photograph coordinates. Only the meadow is on this canvas, behind the HTML.
const TAU=2*Math.PI, period=24, W=1672,H=941;
const surface=$('#garden'),front=surface.getContext('2d',{alpha:true});
let brush=front;

const radians=a=>a*Math.PI/180;
const sn=(t,n,phase=0)=>Math.sin(TAU*n*t/period+phase);
function buf(w,h){
 const layer=document.createElement('canvas');layer.width=w;layer.height=h;return layer;
}
function ellipse(ctx,x,y,a,b,angle,paint){
 ctx.beginPath();ctx.ellipse(x,y,a,b,angle,0,TAU);ctx.fillStyle=paint;ctx.fill()
}
function line(ctx,path,color,w){
 ctx.beginPath();ctx.moveTo(...path[0]);for(const p of path.slice(1)){if(p.length===2)ctx.lineTo(...p);else if(p.length===4)ctx.quadraticCurveTo(...p);else ctx.bezierCurveTo(...p)}
 ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke()
}
// A passing pressure front, with irregular spacing and a short recovery.
function puff(t,at,width){
 const q=TAU*(t-at)/period;
 return Math.exp((Math.cos(q)-1)*Math.pow(period/(TAU*width),2));
}
function air(t,x){
 const a=t-x*.00155;
 return .16*sn(a,4,.2)+.115*sn(a,7,.63)+.054*sn(a,13,.6)+
   1.07*puff(a,1.64,.74)+.65*puff(a,5.7,.61)+1.13*puff(a,10.2,1.06)+
   .45*puff(a,13.7,.49)+.9*puff(a,17.4,.95)+.39*puff(a,21.4,.6)-.27;
}
// Pre-solve driven torsion springs around their attachment points. Several warm-up
// cycles reach the periodic solution, so heading and velocity match at the seam.
function spring(x,rate,damping,delay,flutter,phase=0){
 const hz=120,N=hz*period,arr=new Float32Array(N),omega=TAU*rate;
 let pos=0,v=0;
 for(let i=-N;i<N;i++){
  const t=i/hz-delay, demand=air(t,x)+flutter*(sn(t,17,phase)+.51*sn(t,25,2*phase)+.2*sn(t,39,1.28));
  v+=((demand-pos)*omega*omega-2*omega*damping*v)/hz;
  pos+=v/hz;
  if(i>=0)arr[i]=pos;
 }
 return t=>{let u=((t*hz)%N+N)%N,i=Math.floor(u);return mix(arr[i],arr[(i+1)%N],u-i)}
}
function pathMask(ctx,pts){
 ctx.beginPath();ctx.moveTo(...pts[0]);for(const p of pts.slice(1))ctx.lineTo(...p);
 ctx.closePath();ctx.fillStyle='white';ctx.fill();
}
// Independent depth planes for the near, out-of-focus petals and the distant grass.
// Each has a separate root and inertial delay. The frame never pans or zooms.

function grove(photo,isNight){
 const plate=buf(W,H),rig=[],boughs=[];
 plate.getContext('2d').drawImage(photo,0,0,W,H);
 function plane(pts,feather=12){
 const x0=Math.max(0,Math.floor(Math.min(...pts.map(p=>p[0]))-feather*3));
 const y0=Math.max(0,Math.floor(Math.min(...pts.map(p=>p[1]))-feather*3));
 const x1=Math.min(W,Math.ceil(Math.max(...pts.map(p=>p[0]))+feather*3));
 const y1=Math.min(H,Math.ceil(Math.max(...pts.map(p=>p[1]))+feather*3));
 const w=x1-x0,h=y1-y0,pad=42;
 const pic=buf(w+pad*2,h+pad*2),c=pic.getContext('2d');
 c.translate(pad-x0,pad-y0);c.filter='blur('+feather+'px)';pathMask(c,pts);c.filter='none';
 c.globalCompositeOperation='source-in';
 // Small overscan beyond the photo bounds covers exposed texture at the corners.
 const planeTexture=buf(w+pad*2,h+pad*2),pc=planeTexture.getContext('2d');
 pc.drawImage(plate,x0,y0,w,h,pad,pad,w,h);
 if(x0===0)pc.drawImage(plate,0,y0,1,h,0,pad,pad,h);
 if(y0===0){pc.save();pc.translate(pad,pad);pc.scale(1,-1);pc.drawImage(plate,x0,0,w,pad,0,0,w,pad);pc.restore()}
 if(x1===W){pc.save();pc.translate(2*pad+w,pad);pc.scale(-1,1);pc.drawImage(plate,W-pad,y0,pad,h,0,0,pad,h);pc.restore()}
 if(y1===H)pc.drawImage(plate,x0,H-1,w,1,pad,pad+h,w,pad);
 c.setTransform(1,0,0,1,0,0);c.drawImage(planeTexture,0,0);
 return {pic,x:x0-pad,y:y0-pad};
}
function branch(root,pts,feather,amplitude,rate,lag){
 const patch=plane(pts,feather);
 const flex=spring(root[0],rate,.56,lag,.06,root[1]);
 boughs.push((t,strength)=>{
 const angle=radians(amplitude)*flex(t)*strength;
 brush.save();brush.translate(...root);brush.rotate(angle);
 brush.drawImage(patch.pic,patch.x-root[0],patch.y-root[1]);brush.restore()
 })
}

 // A small margin of the actual sky around the bloom travels with the flower.
 // The feather ends before reaching a neighbouring stalk or another plant.
 // This works in moonlight without a daylight chroma key.
 function bloom(o){
 const {pic,x,y}=plane(o.edge,o.feather);
 const [sx,sy]=o.root,[ex,ey]=o.tip;
 const length=Math.hypot(ex-sx,ey-sy),rest=Math.atan2(ey-sy,ex-sx);
 const bend=spring(ex,o.hz,.46,o.lag,.07,ey);
 const nod=spring(ex,o.hz*1.7,.4,o.lag+.12,.115,ex);
 const steps=12;
 // A chain of fixed-length stem segments bends under torque. The flower head
 // follows the tip with a separate angular lag and a slight pitch toward camera.
 const trajectory=(t,strength)=>{
   let X=sx,Y=sy;
   const q=radians(o.deg)*strength*bend(t);
   for(let k=1;k<=steps;k++){
    const a=rest+q*(.1+1.64*k/steps);
    X+=length/steps*Math.cos(a);Y+=length/steps*Math.sin(a)
   }
   const a=nod(t)*strength;
   return {X,Y,angle:q*.7+radians(o.deg*.55)*a,pitch:Math.cos(.32+a*.1)/Math.cos(.32)}
 };
 rig.push({id:o.id,trajectory,draw(t,strength){
   const pos=trajectory(t,strength);
   // Paint the stem and the heavier flower around the same attachment.
   const stemAngle=Math.atan2(pos.Y-sy,pos.X-sx)-rest;
   const ux=(ex-sx)/length,uy=(ey-sy)/length;
   
   const split=o.joint||-14;
   const plant=part=>{
    brush.save();
    if(part===0){brush.translate(sx,sy);brush.rotate(stemAngle);brush.translate(-sx,-sy)}
    else{brush.translate(pos.X,pos.Y);brush.rotate(pos.angle);brush.scale(1,pos.pitch);brush.translate(-ex,-ey)}
    const ax=ex+ux*(split+(part?-1:1)),ay=ey+uy*(split+(part?-1:1)),L=400,S=part?1:-1;
    brush.beginPath();brush.moveTo(ax-uy*L,ay+ux*L);brush.lineTo(ax+uy*L,ay-ux*L);
    brush.lineTo(ax+uy*L+ux*S*L,ay-ux*L+uy*S*L);brush.lineTo(ax-uy*L+ux*S*L,ay+ux*L+uy*S*L);brush.closePath();brush.clip();
    brush.drawImage(pic,x,y);brush.restore()
   };
   plant(0);plant(1);
 }})
}

 // Each attachment point is in native image space. Measure both images
 // independently if swapping in a new pair of photographs.
 const points=isNight?
  [[332,354],[1387,529],[1584,481]]:
  [[333,355],[1388,530],[1585,481]];
 bloom({id:'white',root:[267,412],tip:points[0],
  edge:[[262,407],[306,362],[269,323],[273,235],[330,220],[415,266],[465,331],[459,422],[374,416],[332,378],[271,424]],
  feather:3.2,deg:4.1,hz:1.17,lag:.03,joint:-20});
 bloom({id:'pink',root:[1297,584],tip:points[1],
  edge:[[1292,579],[1362,532],[1345,505],[1353,468],[1403,466],[1462,490],[1450,537],[1394,548],[1300,592]],
  feather:3,deg:2.55,hz:.97,lag:.12,joint:-13});
 bloom({id:'far',root:[1490,552],tip:points[2],
  edge:[[1486,546],[1561,486],[1544,443],[1575,417],[1649,408],[1666,428],[1655,484],[1589,496],[1496,559]],
  feather:2.9,deg:2.2,hz:1.23,lag:.18,joint:-14});
 // Rigid bunches farther back move more subtly and at different depths.
 branch([95,275],[[-45,-52],[564,-52],[566,60],[409,64],[358,44],[209,76],[60,109],[-40,139]],10,1.05,1.18,.02);
 branch([123,285],[[108,185],[233,74],[352,63],[500,73],[503,209],[325,200],[215,254],[165,279]],7,1.32,1.42,.11);
 branch([69,300],[[-25,101],[146,114],[202,162],[214,217],[187,274],[102,291],[20,272],[-12,239]],13,1.28,1.06,.03);
 branch([120,587],[[22,445],[106,441],[217,499],[234,586],[187,609],[43,589]],9,1.6,.93,.25);
 branch([497,695],[[401,557],[486,538],[803,503],[813,618],[715,664],[595,666],[473,680]],13,2.8,1.35,.4);
 branch([1117,680],[[983,670],[1121,518],[1270,476],[1353,479],[1344,510],[1247,551],[1124,691]],7,1.24,1.03,.27);
 branch([1240,689],[[1243,642],[1315,597],[1369,560],[1407,568],[1407,617],[1350,655],[1264,688]],5,1.36,1.11,.15);
 branch([1468,469],[[1445,440],[1522,376],[1712,322],[1712,409],[1587,422],[1511,463],[1465,477]],5,1.02,1.34,.36);
 branch([1562,600],[[1504,603],[1587,534],[1701,490],[1705,591],[1606,609],[1535,610]],6,2,1.18,.24);
 branch([24,912],[[-40,598],[106,608],[207,686],[244,769],[333,790],[347,992],[-44,984]],17,1.85,.87,.08);
 branch([1560,972],[[1485,965],[1510,860],[1688,801],[1705,980]],16,2.2,.98,.4);

 const cloud=plane([[938,495],[1018,458],[1169,384],[1307,296],[1438,173],[1546,46],[1669,-35],[1730,-53],[1720,312],[1528,349],[1402,446],[1295,463],[1180,495],[1063,571],[922,590],[869,543]],16);
 // A gentle eddy pulls a detached tendril across the open sky.
 const cirrus=plane([[981,412],[1146,327],[1230,271],[1275,285],[1197,368],[1062,419],[981,442]],8);
 function draw(t,strength){
   const c=brush;
   c.save();
   const x=strength*(14*sn(t,1,-.59)+2*sn(t,2,.68));
   const y=strength*(3.6*sn(t,1,1.3)-1.9*sn(t,2,.16));
   c.translate(x,y);
   c.drawImage(cloud.pic,cloud.x,cloud.y);
   const u=(t/period+.12)%1;
   c.globalAlpha=Math.pow(Math.sin(Math.PI*u),2)*.92;
   c.drawImage(cirrus.pic,cirrus.x+strength*102*(u-.5),cirrus.y-10*(u-.5));
   c.restore();
   for(const group of boughs)group(t,strength);
   for(const flower of rig)flower.draw(t,strength);
 }
 return {draw,rig,photo};
}
