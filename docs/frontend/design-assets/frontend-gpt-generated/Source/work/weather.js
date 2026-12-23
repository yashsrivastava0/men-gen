// The simulation's logical time survives a pause, tab changes and switches.
// Rendering a recorded frame uses the same scene functions as the live page.
let paused=calm&&!film, captureScene=film, sceneFade=null, previousMS=0;
let dayGrove,nightGrove,activeNight=false,sceneMix=0,prevFrame=-1,requestedNight=false;
let ready=false, heldMS=0, sleepAt=null, compositing=null,twilightCut=null,stillOnly=paused;
const sky=$('#sky'),twilight=$('#blueHour'),moon=$('#nightSky'),sceneToggle=$('#theme'),pauseToggle=$('#pause');
const msAt=t=>film?t:paused?heldMS:Math.max(0,(sleepAt??t)-clock);
function gardenClock(t){return ((msAt(t)%24000)+24000)%24000/1000}
function updateSceneUI(){
 document.body.dataset.scene=activeNight?'night':'day';
 document.body.classList.toggle('still',paused);
 sceneToggle.setAttribute('aria-pressed',String(activeNight));
 sceneToggle.title=activeNight?'Switch to day':'Switch to night';
 pauseToggle.setAttribute('aria-pressed',String(paused));
 pauseToggle.title=paused?'Play motion':'Pause motion';
 pauseToggle.setAttribute('aria-label',paused?'Play meadow motion':'Pause meadow motion');
}
function renderGrove(view,t,f,wind){
 view.draw(t,wind);
 if(view===nightGrove){
   if(sceneMix>.55){
     brush.save();brush.globalAlpha=ease(sceneMix,.55,.95);visit(t,f,wind,view.rig);brush.restore()
   }
   fireflies(t,f,wind,ease(sceneMix,.79,1));
 }else{
   drifting(t,f,wind);ladybird(t,f);
   bumble(t,f,wind,view.rig);
 }
}
function paintGarden(ms,f){
 if(!ready||document.hidden&&!film)return;
 if(!film&&sceneFade){
   const k=clamp((ms-sceneFade.at)/sceneFade.length);
   sceneMix=mix(sceneFade.from,sceneFade.to,smooth(k));
   if(k===1){sceneFade=null}
 }
 const t=gardenClock(ms);
 const amount=(1-f*.54)*(1-sceneMix*.44);
 const night=sceneMix===1,between=sceneMix>0&&sceneMix<1;
 const base=night&&stillOnly?'1':'0';
 if(moon.style.opacity!==base)moon.style.opacity=base;
 if(surface.hidden!==stillOnly)surface.hidden=stillOnly;
 if(stillOnly){prevFrame=-1;return}
 if(between){
   // The two sets of flowers share a wind phase while the light changes.
   // Reuse one warm surface across fades to avoid a large allocation on click.
   brush=front;
   brush.drawImage(sky,0,0,W,H);
   renderGrove(dayGrove,t,f,amount);
   brush=compositing;
   const stars=ease(sceneMix,.54,.995);
   brush.drawImage(moon,0,0,W,H);
   if(stars<1){
     // Stage the first stars over the smooth open sky, leaving the plant borders
     // aligned to the final night photo during the entire transition.
     brush.globalAlpha=1-stars;
     brush.drawImage(twilightCut,410,0);brush.globalAlpha=1
   }
   renderGrove(nightGrove,t,f,amount);
   brush=front;brush.globalAlpha=sceneMix;brush.drawImage(compositing.canvas,0,0);brush.globalAlpha=1;
 }else{
   brush=front;
   // A single frame must always contain both the night sky and its plant masks.
   // Day uses the static photo underneath. Night blits its decoded texture into
   // this same canvas, avoiding a compositor race when a user switches quickly.
   if(night)brush.drawImage(moon,0,0,W,H);
   else if(film)brush.drawImage(sky,0,0,W,H);
   else brush.clearRect(0,0,W,H);
   renderGrove(night?nightGrove:dayGrove,t,f,amount);
 }
 prevFrame=t;previousMS=ms;
}
function chooseScene(night){
 if(!ready||night&&!nightGrove)return;
 activeNight=night;requestedNight=night;
 const now=performance.now();
 if(calm||paused||film){
   sceneMix=Number(night);sceneFade=null;
 }else{
   sceneFade={from:sceneMix,to:Number(night),at:now,length:Math.max(180,1610*Math.abs(Number(night)-sceneMix))};
 }
 updateSceneUI();lastLayout='';queueFrame();
}
function changeMotion(stop,still=false){
 const now=performance.now();
 if(stop){heldMS=msAt(previousMS||now)}
 else if(paused){clock=now-heldMS}
 paused=stop;stillOnly=stop&&still;
 if(paused&&sceneFade){sceneMix=Number(activeNight);sceneFade=null}
 updateSceneUI();lastLayout='';queueFrame();
}
function setupGarden(){
 document.body.classList.toggle('capture',film);
 updateSceneUI();
 const prepare=el=>el.decode().then(()=>el);
 const lit=Promise.all([prepare(sky),prepare($('#ladybird'))]).then(()=>{
   dayGrove=grove(sky,false);beeBody();ready=true;lastLayout='';
   if(!film){paintGarden(performance.now(),coords[0]);queueFrame()}
 });
 const moonlit=Promise.all([prepare(moon),prepare(twilight),prepare($('#moth')),lit]).then(()=>{
   nightGrove=grove(moon,true);
   compositing=buf(W,H).getContext('2d',{alpha:false});
   compositing.drawImage(moon,0,0,W,H);
   // Prepare the blue-hour sky just once, before the theme button is needed.
   twilightCut=buf(1126,570);
   const p=twilightCut.getContext('2d');
   p.translate(-410,0);
   pathMask(p,[[491,0],[1536,0],[1343,235],[1036,376],[832,530],[450,570],[410,202]]);
   p.globalCompositeOperation='source-in';p.drawImage(twilight,0,0,W,H);
   if(!film&&requestedNight)chooseScene(true)
 });
 window.meadowReady=Promise.all([lit,moonlit,document.fonts.ready,prepare(photo)]).then(()=>{});
 window.meadowReady.catch(()=>{
    requestedNight=false;
    sceneToggle.disabled=true;
    notice('Could not load all the artwork. Keeping the available meadow.');
 });
 // A pointer click on the scene controls preserves the current editing focus
 // and selection. Keyboard users still reach both controls in normal tab order.
 for(const toggle of [sceneToggle,pauseToggle]){
   toggle.addEventListener('mousedown',event=>{
     if(document.activeElement===idea||document.activeElement===$('#change'))event.preventDefault();
   });
 }
 sceneToggle.onclick=()=>{
   requestedNight=!requestedNight;
   if(nightGrove)chooseScene(requestedNight);
 };
 pauseToggle.onclick=()=>changeMotion(!paused);
 pref.addEventListener('change',e=>{calm=e.matches;changeMotion(calm,calm)});
 document.addEventListener('visibilitychange',()=>{
   const now=performance.now();
   if(document.hidden){sleepAt=now}
   else{
     if(sleepAt!==null&&!paused)clock+=now-sleepAt;
     sleepAt=null;lastLayout='';queueFrame();
   }
 });
 // Reproducible idle snapshots for the renderer and inspectors, in milliseconds.
 if(film)window.seekMeadow=(ms,light=0)=>{
   sceneMix=clamp(Number(light));activeNight=sceneMix>=.5;updateSceneUI();
   $('#pointer').hidden=true;idea.value=sample;layout([0,0,0,0],ms);
 };
}
