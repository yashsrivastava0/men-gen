// The small red beetle stays on the broad leaf under the poppy. One complete
// walk includes a pause and a turn at both ends. Its path closes at 24 s.
function ladybird(t,f){
 const a=TAU*t/period;
 const pause=1-.68*Math.cos(a*2);
 const u=.5+.5*Math.sin(a-.27*Math.sin(2*a));
 const stride=sn(t,55,.1)*pause;
 const x=216+57*u,y=708-20*u+1.7*sn(t,2,.3)+.28*stride;
 const heading=1.32+Math.PI*(.5+.5*Math.tanh(-5.2*Math.cos(a)))+.16*sn(t,5,1)+.035*stride;
 const c=brush;
 c.save();c.translate(x,y);c.rotate(heading);
 c.globalAlpha=.94-f*.23;
 ellipse(c,1,1.7,9.8,12.1,.12,'#0a1c009e');
 c.drawImage($('#ladybird'),-16,-16,32.5,32.5);c.restore();
}
// Time, horizontal and vertical positions in the photo, wingspan and heading.
// The moth goes to and from a flower rather than crossing the app or prompt.
const stops=[
 [0,83,327,17,.45],[2,213,291,26,.98],[3.7,245,195,32,1.1],
 [5.6,329,208,35,2.02],[6.9,376,236,33,2.95],[8.5,351,274,33,3.2],
 [10.2,352,272,33,3.2],[11.1,405,235,35,2.08],[12.9,457,282,30,2.66],
 [14.55,470,391,25,3.5],[16.3,434,446,26,4.55],[18.25,365,430,28,5.54],
 [20.1,268,313,28,5.09],[21.5,237,288,25,4.21],[23.5,91,352,17,4.8],[24,83,327,17,4.8]
];
function onFlight(t){
 let i=0;
 while(i<stops.length-2&&stops[i+1][0]<t)i++;
 const [a,b]=[stops[i],stops[i+1]],p=stops[Math.max(0,i-1)],q=stops[Math.min(stops.length-1,i+2)];
 const span=b[0]-a[0],u=(t-a[0])/span,v=1-u;
 return [1,2,3,4].map(k=>mix(a[k],b[k],smooth(u))+u*v*span*((b[k]-p[k])/(b[0]-p[0])*v-(q[k]-a[k])/(q[0]-a[0])*u));
}
function visit(t,f,strength,rig){
 const opacity=brush.globalAlpha*ease(t,.12,1.95)*(1-ease(t,21.55,23.82))*(1-f*.94);
 if(opacity<.003)return;
 let [x,y,width,heading]=onFlight(t);
 const landed=ease(t,7.26,8.39)*(1-ease(t,10.11,11.04));
 const stem=rig[0].trajectory(t,strength);
 x=mix(x+4.4*sn(t,20,1.2)+2.6*sn(t,38,.8),stem.X+19+83*Math.sin(stem.angle),landed);
 y=mix(y+4.3*sn(t,31,2)+1.6*sn(t,57,.2),stem.Y-82*stem.pitch+19*Math.sin(stem.angle),landed);
 const c=brush,img=$('#moth'),w=img.naturalWidth,h=img.naturalHeight;
 const beat=TAU*(t*8.5+.34*sn(t,9,0)+.061*sn(t,37,1));
 const roll=(1-landed)*(.12*sn(t,23,.42)+.18*sn(t,13,.1));
 c.save();c.translate(x,y);
 c.rotate(heading+.052*sn(t,21,2)*(1-landed)+.04*landed*sn(t,2,0));
 c.scale(width/w,width/w*(.9+.09*landed));
 // Both wings hinge beside the thorax. A slight pitch couples elevation to
 // a rearward sweep, with the nearer wing catching more light as the moth banks.
 for(const side of [-1,1]){
   const axis=w*side*.065;
   const a=(.61+.61*Math.sin(beat))*(1-landed)+(.45+.17*sn(t,12,1))*landed+roll*side;
   const outward=Math.max(.22,Math.cos(a));
   const pitch=side*(.32*Math.sin(a)-.05);
   const slice=w*.437;
   c.save();c.translate(axis,0);
   c.transform(outward,pitch,0,1,0,0);
   c.globalAlpha=opacity*(.72+.2*outward);
   c.drawImage(img,side===1?w-slice:0,0,slice,h,side===1?0:-slice,-.43*h,slice,h);
   c.restore();
 }
 c.globalAlpha=opacity*.98;
 c.drawImage(img,.432*w,0,.136*w,h,-.068*w,-.43*h,.136*w,h);
 c.restore()
}
