'use strict';
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],on=(s,fun)=>$(s).onclick=fun;
const clamp=x=>Math.max(0,Math.min(x,1)),mix=(a,b,t)=>a+(b-a)*t,smooth=x=>{x=clamp(x);return x*x*(3-2*x)},ease=(t,a,b)=>smooth((t-a)/(b-a)),px=x=>x+"px";
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const film=new URLSearchParams(location.search).has('movie');
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
const idea=$('#idea'),stage=$('#stage'),phone=$('#phone'),compose=$('#composer'),photo=$('#food img'),originalPhoto=photo.src;
const sample=idea.value,ct=$('#wind').getContext('2d'),measure=document.createElement('canvas').getContext('2d');
let scale=1,mode='home',coords=[0,0,0,0],tween,toastTimer,allowSplit=false,navy=false,showPrice=false;
let frameTime=0,clock=performance.now(),lastQ='',lastLayout='',isSmall=false;
function resize(){
 scale=Math.min(innerWidth/1600,innerHeight/900);
 stage.style.transform='translate(-50%,-50%) scale('+scale+')';
 isSmall=innerWidth/innerHeight<1.14;
 document.body.classList.toggle('small',isSmall);
 lastLayout=''; 
}
resize();window.addEventListener('resize',resize);
function alpha(s,x){const el=$(s);el.style.opacity=clamp(x);el.inert=x<.96;el.style.visibility=x<.002?'hidden':''}
function at(s,x,y,w,h){let z=$(s).style;z.left=px(x);z.top=px(y);if(w!=null)z.width=px(w);if(h!=null)z.height=px(h)}
function write(s,t){if($(s).textContent!==t)$(s).textContent=t}
function say(t){write('#announce',t)}
function notice(t){clearTimeout(toastTimer);write('#toast',t);$('#toast').hidden=false;toastTimer=setTimeout(()=>$('#toast').hidden=true,3000)}
function petals(t,f){
 const w=ct.canvas.width,h=ct.canvas.height;
 ct.setTransform(1,0,0,1,0,0);ct.clearRect(0,0,w,h);ct.scale(w/1600,h/900);
 for(let i=0;i<11;i++){
  const fly=i<7,seed=i*9.173+.35,period=fly?6.6:10.4;
  let u=(t/1000/period+(i*.148+.033)%1)%1;
  let a=fly?(1-f):.8;
  if(a<.03)continue;
  a*=ease(u,0,.14)*(1-ease(u,fly?.673:.86,fly?.79:1));
  if(a<.02)continue;
  let x=fly?195+582*u+20*Math.sin(6.28*u):1030+630*u;
  let y=fly?423+115*Math.sin(4.56*u)-14*u+Math.sin(seed+u*8)*26:570-117*Math.sin(u*3.14)+40*Math.cos(seed+5*u);
  const r=(fly?14:9)*(1+.32*Math.sin(seed))*Math.min(1,.4+u*1.8);
  const tilt=.26+.77*Math.cos(u*5.1+seed*.15)+.24*Math.sin(seed+u*5.6);
  const tw=.38+.68*Math.abs(Math.cos(seed+7.6*u));
  ct.save();ct.translate(x,y);ct.rotate(tilt);ct.scale(r,r*tw);ct.globalAlpha=a;
  let color=ct.createLinearGradient(-.6,-.44,.32,.66);
  if(i===2||i===9){color.addColorStop(0,'#f9fcfa');color.addColorStop(.56,'#fff6e3');color.addColorStop(1,'#c7916b')}
  else{color.addColorStop(0,'#ffdadd');color.addColorStop(.4,'#ffa9b7');color.addColorStop(.8,'#eb6583');color.addColorStop(1,'#a72b55')}
  ct.fillStyle=color;ct.beginPath();ct.moveTo(-1,.28);ct.bezierCurveTo(-.58,-.05,-.16,-.7,.61,-.52);ct.bezierCurveTo(.97,-.46,1.21,-.05,.82,.28);ct.bezierCurveTo(.45,.62,-.41,.17,-1,.28);ct.fill();
  ct.beginPath();ct.moveTo(-1,.28);ct.quadraticCurveTo(.1,-.25,.94,-.15);ct.quadraticCurveTo(.25,-.12,-1,.28);ct.fillStyle='#fff5edbd';ct.fill();ct.restore();
 }
}
function setTask(i,what){
 const el=all('.task')[i];if(el.dataset.kind===what)return;
 el.dataset.kind=what;el.className='task '+what;el.querySelector('i').innerHTML=what==='done'?icon('check'):String(i+1)
}
function getWidth(text,size){measure.font='545 '+size+'px Inter';return measure.measureText(text).width-.85*text.length}
function fitLine(width,f){
 const val=idea.value;let size=mix(30,24,f);
 while(size>17&&getWidth(val,size)>width-86)size-=.5;
 idea.style.fontSize=px(size);$('#caret').style.left=px(Math.min(width-82,getWidth(val,size)+2));$('#caret').style.height=px(size*1.08);
 $('#caret').hidden=!val||document.activeElement===idea;
}
function layout(q,t){
 const [f,g,b,d]=q;
 const wave=(calm?0:1-f)*Math.sin(t/1170); phone.style.translate="0px "+px(-1.75*wave);
 const live=b>0&&d<.99,seen=1-ease(f,.02,.56);
 const key=q.map(x=>x.toFixed(5)).join(' ')+idea.value+mode+showPrice+allowSplit+document.fonts.status+String(document.activeElement===idea);
 if(lastLayout!==key){
 lastLayout=key;
 const sw=mix(1030,694,f)-g*38,sh=166+8*f+405*g+7*d;
 let cx=mix(800,1029,f),cy=mix(748,512,f)+100*f*(1-f)*-1-24*g;
 const phoneX=mix(800,476,f),phoneY=mix(477,481,f);
 const phSize=mix(.643,.942,f)+.032*g;
 at('#phone',phoneX-166,phoneY-332);
 phone.style.transform='scale('+phSize+')';
 at('#hero',mix(800,1029,ease(f,0,.56))-560,mix(104,251,ease(f,.48,1)));
 $('#hero').style.transform='translateY('+px(-36*g)+') scale('+mix(1,.69,ease(f,0,.49))+')';
 $('#hero').style.opacity=1-ease(g,0,.36);
 at('#composer',cx-sw*.5,cy-sh*.5,sw,sh);
 compose.style.borderRadius=px(mix(51,42,f));compose.style.setProperty('--tint',.43+.1*f+.22*g);
 at('#approval',cx-sw*.5,cy+sh*.5+19,sw);
 $('#approval').style.opacity=(1-ease(g,0,.22))*Math.max(1-ease(f,.02,.24),ease(f,.73,.96));
 alpha('#start',1-ease(g,.03,.33));alpha('#planner',ease(g,.43,.86)*(1-ease(d,0,.42)));alpha('#result',ease(d,.37,1));
 $('#planner').style.transform='translateY('+px(16*(1-g)-12*d)+')';
 $('#result').style.transform='translateY('+px(12*(1-d))+')';
 $('#start').style.paddingLeft=$('#start').style.paddingRight=px(32-f*7);
 $('.tools').style.gap=px(13-f*6);$('#build').style.width=px(241-f*46);$('#build').style.fontSize=px(25-f*4);
 $('.tools .switch').style.width=px(285-f*39);
 fitLine(sw,f);
 alpha('#links',1-ease(g,.02,.38));alpha('#workspaceNav',ease(g,.38,.95));
 const a=1-ease(b,0,.16);
 alpha('#empty',ease(f,.3,.91)*a);
 const appVisible=seen+(1-seen)*ease(b,.01,.1);
 alpha('#layout',appVisible);if(b>0&&b<1)$('#layout').inert=true;
 for(const [i,id] of ['#table','#food','#order','#payGroup'].entries()){
 const v=Math.max(seen,ease(b,[.005,.09,.365,.665][i],[.18,.33,.605,.911][i]));
 $(id).style.opacity=v;$(id).style.transform='translateY('+px((1-v)*17)+') scale('+(1-.035*(1-v))+')';
 }
 at('#underPhone',phoneX-210,phoneY+332*phSize+16,420);
 $('#underPhone').style.opacity=ease(b,.89,1);
 write('#underPhone','Interactive preview');
 write('#request',idea.value);write('#planHead',b?'Building your app':'Your app plan');
 $('#planTools').hidden=b>0;$('#progress').hidden=b===0;
 $('#editIdea').hidden=b>0;$('#review').hidden=false;
 $('#progress i').style.width=(100*b)+'%';write('#progress p',[ 'Placing the menu photo…','Connecting the order summary…','Adding payment controls…','Your preview is ready.'][Math.min(3,Math.floor(b*3))]);
 for(let i=0;i<3;i++)setTask(i,b===0?'':(b*3>=i+1?'done':b*3>=i?'active':''));
 $('#price').textContent=showPrice?'$26':'';
 $('#payDesc').textContent=allowSplit?'Guests can pay in full or split the bill.':'Guests review their bill and pay by phone.';
 $('#payGroup').classList.toggle('allowSplit',allowSplit);
 $('#addSplit').textContent=allowSplit?'Remove bill splitting':'Add bill splitting';
 $('#makeBlue').textContent=navy?'Use green buttons':'Use navy buttons';
 }
 petals(calm&&!film?1150:t,f);
 frameTime=t;
}
function tick(t){
 if(tween){
 const k=clamp((t-tween.start)/tween.len),f=smooth(k);
 coords=tween.from.map((p,i)=>mix(p,tween.to[i],tween.linear?k:f));
 if(k>=1){const done=tween.done;tween=null;if(done)done()}
 }
 if(tween||lastQ!==coords.join(',')||!lastLayout||!calm&&t-frameTime>21){
 lastQ=coords.join(',');layout(coords,t);
 }
 requestAnimationFrame(tick);
}
function move(name,to,len,done,linear=false){
 mode=name;stage.dataset.mode=name;lastLayout='';
 tween={from:coords.slice(),to,start:performance.now(),len:calm?1:len,done,linear};
}
function reloadPreview(){
 $('#sheet').hidden=true;$('#sheet').replaceChildren();$('#order').classList.remove('detail');
}
function focusIdea(){
 if(mode!=='home')return;
 reloadPreview();move('focus',[1,0,0,0],780);
}
function device(value){
 document.body.classList.toggle('android',value==='android');
 all('[data-device]').forEach(el=>el.setAttribute('aria-pressed',String(value===el.dataset.device)));
}
all('[data-device]').forEach(el=>el.onclick=()=>device(el.dataset.device));
function reset(){
 if($('#modal').open)$('#modal').close();document.activeElement.blur();
 write('#table','Table 12');write('#tasks .task:nth-child(2) p','Guests choose dishes and confirm their order.');allowSplit=false;showPrice=false;setNavy(false);device('ios');reloadPreview();idea.value=sample;
 $('#toast').hidden=true;$('#change').value='';photo.src=originalPhoto;$('#attach').value='';
 move('home',[0,0,0,0],690);
}
on('.brand',reset);on('.restart',reset);
idea.addEventListener('focus',focusIdea);
idea.oninput=()=>{focusIdea();lastLayout=''};
idea.addEventListener('blur',()=>lastLayout='');
function promptPlan(){
 if(!idea.value.trim()){idea.focus();notice('Type an idea first.');return}
 if(!/(food|menu|guest|dish|order|dinner|lunch|breakfast|table|restaurant|dining|cafe|café|bill|pay|meal|pasta)/i.test(idea.value)){
 modal('Try the restaurant example','<p>This offline demo shows how guests order and pay. Try the sample idea to explore the full transition.</p><button id="sampleDemo" class="primary">Use the example</button>');
 on('#sampleDemo',()=>{idea.value=sample;$('#modal').close();promptPlan()});return}
 document.activeElement.blur();reloadPreview();
 if(/split|share the bill/i.test(idea.value))allowSplit=true;
 if(/price|total/i.test(idea.value))showPrice=true;
 const expand=()=>move('plan',[1,1,0,0],590,()=>{say('Review the proposed app plan.');$('#approve').focus({preventScroll:true})});
 if(coords[0]<.99)move('shifting',[1,0,0,0],Math.max(140,720*(1-coords[0])),expand);else expand()
}
$('#ideaForm').onsubmit=e=>{e.preventDefault();promptPlan()};
on('#editIdea',()=>move('focus',[1,0,0,0],510,()=>idea.focus()));
on('#review',()=>{reloadPreview();move('plan',[1,1,0,0],500)});
function useResult(){
 write('#original',idea.value);write('#answer','Guests can now review both dishes and '+(allowSplit?'split the bill or pay in full.':'pay from their table.'));
}
on('#approve',()=>{
 if(mode!=='plan')return;
 useResult();say('Building the restaurant preview.');move('build',[1,1,1,0],2630,()=>{
 move('ready',[1,1,1,1],540,()=>say('Your interactive preview is ready.'))
 },true)
});
function setNavy(v){navy=v;document.body.classList.toggle('navy',v)}
function change(text){
 text=text.trim();if(!text){$('#change').focus();return}
 let reply='';
 if(/split|divide|share the bill/i.test(text)){allowSplit=!/remove|disable|hide|no split|without/i.test(text);reply=allowSplit?'I added “Split bill”. Try it on the left to divide the total between guests.':'Guests can now pay the full bill in one step.'}
 if(/navy|blue|green/i.test(text)){setNavy(!/green/i.test(text));reply='The buttons are now '+(navy?'navy.':'green.')}
 if(/price|total|amount/i.test(text)){showPrice=!/hide|remove/i.test(text);reply=showPrice?'The order summary now shows the $26 total.':'The order total is hidden until checkout.'}
 let table=text.match(/table\s*(?:to\s*)?#?(\d{1,3})\b/i);
 if(table){write('#table','Table '+table[1]);reply='The preview now shows Table '+table[1]+'.'}
 if(!reply)reply='In this demo you can change the table number, show the total, add bill splitting or switch between navy and green buttons.';
 write('#original',text);write('#answer',reply);$('#change').value='';reloadPreview();lastLayout='';say(reply);
 if(!calm)$('#payGroup').animate([{opacity:.5,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0px)'}],{duration:350,easing:'ease-out'})
}
on('#addSplit',()=>change($('#addSplit').textContent));on('#makeBlue',()=>change($('#makeBlue').textContent));
$('#reply').onsubmit=e=>{e.preventDefault();change($('#change').value)};
on('#summary',()=>{$('#order').classList.toggle('detail')});
function payment(split=false,n=2){
 const s=$('#sheet');s.hidden=false;
 s.innerHTML='<button aria-label="Back to order" class="back">'+icon('back')+'Order</button><h2>'+(split?'Split bill':'Your bill')+'</h2><p>'+$('#table').textContent+' · 2 dishes</p><div class="billLine">Pappardelle <b>$18</b></div><div class="billLine">Garden salad <b>$8</b></div><div class="billLine total">Total <b>$26.00</b></div>'+(split?'<div class="splitControls"><button id="less" aria-label="One fewer guest">'+icon('minus')+'</button><span>'+n+' guests</span><button id="more" aria-label="One more guest">'+icon('plus')+'</button></div>':'')+'<p class="foot">Demo only. No charge.</p><button class="payAction">Pay $'+(26/n*(split?1:n)).toFixed(2)+'</button>';
 on('#sheet .back',reloadPreview);
 if(split){on('#less',()=>payment(true,Math.max(2,n-1)));on('#more',()=>payment(true,Math.min(12,n+1)))}
 on('.payAction',()=>{s.innerHTML='<div class="success">'+icon('check')+'<h2>Payment complete</h2><p>Demo only. No charge.</p></div><button class="payAction">Back to order</button>';on('.payAction',reloadPreview)});
}
on('#pay',()=>payment());on('#split',()=>payment(true));
function modal(title,content){$('#modalContent').innerHTML='<h2>'+title+'</h2>'+content;$('#modal').showModal()}
on('#close',()=>$('#modal').close());
on('#options',()=>{
 modal('Edit the plan','<p>Choose what guests see at checkout.</p><label><input type="checkbox" id="totalToggle" '+(showPrice?'checked':'')+'>Show the total beside the dish count</label><label><input id="splitToggle" type="checkbox" '+(allowSplit?'checked':'')+'>Let guests split the bill</label><button id="savePlan" class="primary">Save plan</button>');
 on('#savePlan',()=>{allowSplit=$('#splitToggle').checked;showPrice=$('#totalToggle').checked;write('#tasks .task:nth-child(2) p',showPrice?'Show the order total with the dish count.':'Guests choose dishes and confirm their order.');lastLayout='';$('#modal').close()})
});
const help={
 how:['How it works','<p>Describe your mobile app. Review the plan and choose what to include. Once you approve, try your preview and ask for changes.</p><p>In this offline demo, try ordering dinner and splitting the bill.</p>'],
 examples:['Try an example','<button id="dinner" class="secondary">Order dinner and pay at the table</button><button id="friends" class="secondary">Share the bill with friends</button>'],
 pricing:['Pricing','<p>This is a local design preview. It has no active subscriptions or pricing.</p>'],
 account:['Sign in','<p>You can explore this offline demo without an account. All changes stay in this tab.</p>']
};
all('nav button').forEach(el=>el.onclick=()=>{modal(...help[el.dataset.info]);if(el.dataset.info==='examples'){
 const set=v=>{reset();tween=null;coords=[0,0,0,0];idea.value=v;idea.focus();idea.setSelectionRange(v.length,v.length)};
 on('#dinner',()=>set(sample));on('#friends',()=>set('Let guests order dinner and split the bill with friends'))
}});
on('#clip',()=>$('#attach').click());$('#attach').onchange=()=>{
 const f=$('#attach').files[0];if(!f)return;if(!['image/png','image/jpeg','image/webp'].includes(f.type)){notice('Choose a PNG, JPG or WebP image.');return}
 photo.src=URL.createObjectURL(f);notice('Dish photo attached to the preview.')
};
on('#voice',()=>notice('This offline demo supports typed ideas. You can also use keyboard dictation.'));
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!$('#modal').open){
 if(!$('#sheet').hidden)reloadPreview();
 else if(mode==='focus'){idea.blur();move('home',[0,0,0,0],550)}
 else if(mode==='plan')$('#editIdea').click()
 }
});
function glide(t,points){
 let [a,...rest]=points;
 for(const z of rest){if(t<=z[0]){const k=ease(t,a[0],z[0]);return [mix(a[1],z[1],k),mix(a[2],z[2],k)]}a=z}
 return a.slice(1)
}
window.seekDemo=async function(t){
 const f=ease(t,1450,2260),g=ease(t,4260,4910),b=clamp((t-7230)/2780),d=ease(t,10010,10570),ed=ease(t,11930,12350);
 mode=[t<1450?'home':t<4260?'focus':t<7230?'plan':d<1?'build':'ready'][0];
 stage.dataset.mode=mode;allowSplit=t>=11930;
 idea.value=t<3630?sample.slice(0,Math.floor(mix(23,sample.length,clamp((t-2210)/1370)))):sample;
 if(!allowSplit)useResult();else{write('#original','Let guests split the bill');write('#answer','I added “Split bill”. Try it on the left to divide the total between guests.')}
 layout([f,g,b,d],t);
 if(t>=11930){$('#payGroup').style.opacity=.55+.45*ed;$('#payGroup').style.transform='translateY('+px((1-ed)*10)+')'}
 if(t>=13520){if($('#sheet').hidden)payment(true);$('#sheet').style.transform='translateY('+px((1-ease(t,13520,13960))*642)+')'}else reloadPreview();
 const ptr=$('#pointer');ptr.hidden=t<640;const [x,y]=glide(t,[[640,1397,928],[1410,651,718],[1640,651,718],[2410,1240,450],[3490,1240,450],[4210,1242,544],[4450,1242,544],[5460,1290,639],[6450,1290,639],[7150,1153,696],[7540,1153,696],[8480,1299,783],[10560,1299,783],[11870,842,610],[12130,842,610],[13490,486,652],[13680,486,652],[14320,663,765],[15499,664,766]]);
 at('#pointer',x,y);
 const tap=Math.max(...[1450,4260,7230,11930,13520].map(s=>1-clamp(Math.abs(t-s)/135)));
 ptr.style.transform='scale('+(1-.23*tap)+')';ptr.style.opacity=ease(t,640,970)*(1-ease(t,14400,14900));
};
if(film)window.seekDemo(0);else{
 layout(coords,1200);requestAnimationFrame(tick);document.fonts.ready.then(()=>{lastLayout='';});
}
