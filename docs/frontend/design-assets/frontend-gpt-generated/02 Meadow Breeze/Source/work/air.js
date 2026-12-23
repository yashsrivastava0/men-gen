// Native photograph coordinates. Only the meadow is on this canvas, behind the HTML.
const TAU=2*Math.PI, period=24, W=1672,H=941;
const surface=$('#garden'), brush=surface.getContext('2d',{alpha:true});
let ready=false,plate,skyDrift,highAir;
const rig=[],boughs=[];
const radians=a=>a*Math.PI/180;
const sn=(t,n,phase=0)=>Math.sin(TAU*n*t/period+phase);
function gardenClock(t){return ((film?t:t-clock)%24000+24000)%24000/1000}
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
// Lift an individual bloom clear of its blue sky. Estimate the small occluded
// patch of sky by sampling the exposed sky along each side of its stem.
function bloom(o){
 const [x,y,w,h]=o.box;
 const pic=buf(w,h),c=pic.getContext('2d',{willReadFrequently:true});
 const src=plate.getContext('2d',{willReadFrequently:true});
 const orig=src.getImageData(x,y,w,h),p=orig.data;
 const fx=src.getImageData(x,y,w,h),sky=fx.data;
 c.save();c.translate(-x,-y);pathMask(c,o.edge);c.restore();
 const mask=c.getImageData(0,0,w,h).data;
 const key=new Uint8Array(w*h),edge=new Uint8Array(w*h);
 // The light from the left makes warm white, magenta and green surfaces stand
 // apart from the cooler blue sky. Select only the enclosed plant.
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const k=i+j*w,q=4*k;
  if(!mask[q+3])continue;
  if(o.id==='white'&&j+y<246)continue;
  const xx=x+i,yy=y+j;
  if(o.id==='far'&&yy<Math.max(423,431-(xx-1574)*.53))continue;
  if(o.id==='pink'&&xx>1422&&p[q]-p[q+1]<40)continue;
  if(o.id==='pink'&&xx>1360&&xx<1390&&yy>545&&yy>532+(1392-xx)*.65)continue;
  if(o.id==='pink'&&xx<1351&&yy<530+(1392-xx)*.505-4)continue;
  let r=p[q],g=p[q+1],b=p[q+2];
  if(b-r<15||b-g<4||g>b*.96&&g>r+7){
    key[k]=1;
    if(i>1&&i<w-2&&j>1&&j<h-2)for(let a=-2;a<=2;a++)for(let v=-2;v<=2;v++)edge[k+w*a+v]=1;
  }
 }
 for(let j=0;j<h;j++){
  for(let i=0;i<w;){
    const base=j*w;
    if(!edge[base+i]){p[4*(base+i)+3]=0;i++;continue}
    const i0=i;while(i<w&&edge[base+i])i++;
    const lo=Math.max(0,i0-2),hi=Math.min(w-1,i+2);
    for(let m=i0;m<i;m++){
     const z=base+m,q=4*z;
     let coeff=0;
     for(let ch=0;ch<3;ch++){
      const a=p[4*(base+lo)+ch],b=p[4*(base+hi)+ch];
      const f=mix(a,b,(m-lo)/Math.max(1,hi-lo));
      sky[q+ch]=f;coeff+=Math.pow(p[q+ch]-f,2);
     }
     // Remove blue fringing at the feathered tips.
     const alpha=key[z]?1:Math.min(.92,Math.sqrt(coeff)/100);
     for(let ch=0;ch<3;ch++)p[q+ch]=sky[q+ch]+(p[q+ch]-sky[q+ch])/Math.max(.35,alpha);
     p[q+3]=Math.round(255*alpha);
     if(o.id==='pink'&&m+x>=1429&&p[q]-p[q+1]<42)p[q+3]=0;
    }
  }
 }
 // Smooth only the hidden sky within the silhouette, leaving the adjoining
 // vegetation and the source flower texture at native sharpness.
 const fill=new Uint8ClampedArray(sky);
 for(let j=3;j<h-3;j++)for(let i=3;i<w-3;i++){
    const z=i+j*w;
    if(!edge[z])continue;
    for(let ch=0;ch<3;ch++){
      let sum=0,n=0;
      for(let r=-3;r<=3;r++)for(let k=-3;k<=3;k++){
        const q=z+w*r+k,idx=q*4;
        if(!edge[q] && fill[idx+2]<fill[idx]+22)continue;
        sum+=fill[idx+ch];n++
      }
      sky[z*4+ch]=sum/n;
    }
 }
 src.putImageData(fx,x,y);c.putImageData(orig,0,0);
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
function makeRig(){
 plate=buf(W,H);plate.getContext('2d',{willReadFrequently:true}).drawImage($('#sky'),0,0,W,H);
 bloom({id:'white',box:[219,222,250,237],root:[245,429],tip:[333,354],edge:[[244,430],[253,416],[277,394],[315,361],[268,317],[275,241],[320,232],[414,276],[451,332],[458,405],[387,414],[331,373],[296,391],[249,437]],deg:4.5,hz:1.17,lag:.03,joint:-15});
 bloom({id:'pink',box:[1236,466,230,138],root:[1260,600],tip:[1391,532],edge:[[1254,601],[1261,593],[1345,542],[1373,529],[1354,515],[1354,489],[1405,475],[1433,489],[1438,505],[1455,512],[1453,541],[1401,547],[1368,548],[1271,600]],deg:3.6,hz:.97,lag:.12,joint:-12});
 bloom({id:'far',box:[1447,401,225,187],root:[1485,555],tip:[1585,482],edge:[[1483,552],[1542,508],[1568,488],[1550,435],[1586,413],[1655,420],[1663,468],[1644,499],[1585,492],[1537,524],[1487,561]],deg:3.7,hz:1.23,lag:.18,joint:-15});
 // Rigid bunches farther back move more subtly and at different depths.
 branch([95,275],[[-45,-52],[564,-52],[566,60],[409,64],[358,44],[209,76],[60,109],[-40,139]],10,1.05,1.18,.02);
 branch([123,285],[[108,185],[233,74],[352,63],[500,73],[503,209],[325,200],[215,254],[165,279]],7,1.32,1.42,.11);
 branch([69,300],[[-25,101],[146,114],[202,162],[214,217],[187,274],[102,291],[20,272],[-12,239]],13,1.28,1.06,.03);
 branch([120,587],[[22,445],[106,441],[217,499],[234,586],[187,609],[43,589]],9,1.6,.93,.25);
 branch([497,695],[[395,575],[489,558],[803,514],[813,618],[715,664],[595,666],[473,680]],13,2.8,1.35,.4);
 branch([1117,680],[[983,670],[1121,518],[1270,476],[1353,479],[1347,511],[1247,551],[1124,691]],7,1.24,1.03,.27);
 branch([1240,689],[[1243,642],[1315,573],[1369,550],[1395,582],[1407,617],[1350,655],[1264,688]],5,1.36,1.11,.15);
 branch([1468,469],[[1445,440],[1522,376],[1712,322],[1712,409],[1587,422],[1511,463],[1465,477]],5,1.02,1.34,.36);
 branch([1562,600],[[1504,603],[1587,534],[1701,490],[1705,591],[1606,609],[1535,610]],6,2,1.18,.24);
 branch([24,912],[[-40,598],[106,608],[207,686],[244,769],[333,790],[347,992],[-44,984]],17,1.85,.87,.08);
 branch([1560,972],[[1485,945],[1510,860],[1688,801],[1705,980]],16,2.2,.98,.4);
 skyDrift=plane([[851,253],[1305,97],[1543,-43],[1749,-46],[1745,316],[1532,364],[1371,462],[1215,489],[1080,539],[990,589],[887,577]],18);
 highAir=plane([[976,325],[1232,242],[1330,271],[1280,322],[1150,401],[1055,441],[974,455]],11);
}
function drawAir(t,strength){
 brush.setTransform(1,0,0,1,0,0);brush.drawImage(plate,0,0);
 // The sunlit head of the cloud has one crisp, opaque silhouette. Its
 // slow breathing motion is independent of the faster, translucent cirrus.
 const px=strength*(12*sn(t,1,-.59)+2*sn(t,2,.68));
 const py=strength*(3.6*sn(t,1,1.3)-1.9*sn(t,2,.16));
 brush.setTransform(1,0,0,1,px,py);brush.drawImage(skyDrift.pic,skyDrift.x,skyDrift.y);
 const u=(t/period+.18)%1;
 brush.globalAlpha=strength*(Math.sin(Math.PI*u)**2)*.91;
 brush.setTransform(1,0,0,1,143*(u-.5),-13*(u-.5));brush.drawImage(highAir.pic,highAir.x,highAir.y);
 brush.setTransform(1,0,0,1,0,0);brush.globalAlpha=1;
 for(const bough of boughs)bough(t,strength);
 // A fine oat stem continues behind the pink blossom. Keep its hidden section
 // continuous as the bloom leans away from its resting point.
 brush.save();brush.lineCap='round';
 line(brush,[[1384,543],[1393,536,1404,531],[1427,518,1445,505]],'#655129a9',1.7);
 line(brush,[[1384,542],[1393,535,1404,530],[1427,517,1445,504]],'#fbe5a6c7',.85);
 brush.restore();
 for(const item of rig)item.draw(t,strength);
}
