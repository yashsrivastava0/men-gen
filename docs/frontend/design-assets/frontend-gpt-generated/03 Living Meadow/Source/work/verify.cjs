// node work/verify.cjs [path-to-standalone-HTML] from the Source directory
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const url=pathToFileURL(path.resolve(process.argv[2]||'outputs/Mobigen-Living-Meadow.html')).href;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
fs.mkdirSync('proof',{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--force-color-profile=srgb']});
 const errors=[];
 try{
  const page=await browser.newPage({viewport:{width:1600,height:900},offline:true});
  page.setDefaultTimeout(18000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  async function open(tail=''){
    await page.goto(url+tail);
    await page.evaluate(async()=>{await window.meadowReady;await document.fonts.ready});
  }
  const click=s=>page.locator(s).click();
  const done=mode=>page.waitForFunction(m=>!tween&&stage.dataset.mode===m,mode);
  async function changeTheme(night,keys=false){
   if(keys){await page.focus('#theme');await page.keyboard.press('Space')}else await click('#theme');
   await page.waitForFunction(n=>activeNight===n&&sceneFade===null&&sceneMix===Number(n)&&!scheduledIfStill(),night);
   const values=await page.evaluate(()=>[document.body.dataset.scene,sceneToggle.getAttribute('aria-pressed'),getComputedStyle($('.screen')).backgroundColor]);
   assert.deepEqual(values,[night?'night':'day',String(night),'rgb(255, 253, 248)']);
  }
  await page.addInitScript(()=>{window.scheduledIfStill=()=>paused&&scheduled});
  await open('?movie=1');
  const loops=await page.evaluate(()=>{
   const hash=(t,theme)=>{
    seekMeadow(t,theme);
    // Encoding avoids repeated getImageData calls switching Chrome to a
    // different raster backend halfway through an otherwise identical sequence.
    const png=surface.toDataURL('image/png');
    let v=2166136261;
    for(let i=0;i<png.length;i++)v=Math.imul(v^png.charCodeAt(i),16777619);
    return (v>>>0).toString(16);
   }
   return [0,1].map(n=>[0,6000,23950,24000,30000,47950,48000].map(t=>hash(t,n)));
  });
  console.log('Sample hashes',loops);
  for(const set of loops){
   assert.equal(set[0],set[3]);assert.equal(set[3],set[6]);
   assert.equal(set[1],set[4]);assert.equal(set[2],set[5]);assert.notEqual(set[0],set[1]);
  }
  assert.notEqual(loops[0][0],loops[1][0]);
  console.log('Two full loops agree at corresponding frame times in both modes.');
  const sizes=[[1366,768],[1600,900],[1920,1080]];
  for(const [width,height] of sizes){
   await page.setViewportSize({width,height});
   for(const n of [0,1]){
    let proof=await page.evaluate(n=>{
     resize();seekMeadow(4230,n);
     const rect=s=>$(s).getBoundingClientRect();
     const within=s=>{const b=rect(s);return b.left>=0&&b.right<=innerWidth&&b.top>=0&&b.bottom<=innerHeight&&b.width>0};
     return {fits:['#theme','#pause','h1','#pay','#build','#approval','#menu','#composer'].every(within),
      clear:rect('#pay').bottom<rect('#composer').top,
      separate:rect('#links').right<rect('#theme').left,
      action:rect('#build').right<rect('#composer').right,
      phoneColor:getComputedStyle($('.screen')).backgroundColor};
    },n);
    assert.deepEqual(proof,{fits:true,clear:true,separate:true,action:true,phoneColor:'rgb(255, 253, 248)'});
   }
   console.log('Landing screen fits both modes',width,height)
  }
  await page.setViewportSize({width:1600,height:900});
  await open();
  await page.focus('#idea');await done('focus');
  await page.fill('#idea','Let diners pay at Table 12');
  await page.evaluate(()=>idea.setSelectionRange(4,10));
  await changeTheme(true);
  assert.deepEqual(await page.evaluate(()=>[idea.value,idea.selectionStart,idea.selectionEnd,document.activeElement===idea]),['Let diners pay at Table 12',4,10,true]);
  await click('#start [data-device="android"]');
  await click('#build');await done('plan');
  await click('#options');await page.check('#totalToggle');await click('#savePlan');
  await changeTheme(false,true);
  assert.deepEqual(await page.evaluate(()=>[mode,showPrice,document.body.classList.contains('android'),coords[2]]),['plan',true,true,0]);
  await click('#approve');await changeTheme(true);await done('ready');
  await click('#makeBlue');await click('#addSplit');await click('#split');
  const sheet=()=>page.innerText('#sheet');
  assert.ok((await sheet()).includes('$13.00'));
  await page.screenshot({path:'proof/Night-checkout.png'});
  const payStyle=()=>page.locator('.payAction').evaluate(el=>getComputedStyle(el).backgroundColor);
  const navyButton=await payStyle();
  await changeTheme(false);assert.equal(await payStyle(),navyButton);
  assert.ok((await sheet()).includes('$13.00'));
  await click('#more');await changeTheme(true);assert.ok((await sheet()).includes('$8.67'));
  await click('.payAction');assert.ok((await sheet()).includes('Payment complete'));
  await click('.payAction');await click('.restart');await done('home');
  assert.ok(await page.evaluate(()=>activeNight&&idea.value===sample&&!navy&&!allowSplit));
  console.log('Draft and selection, Android choice, plan, approval, build, navy action, split and checkout survive switching.');
  await page.evaluate(()=>{sceneToggle.click();setTimeout(()=>sceneToggle.click(),150);setTimeout(()=>sceneToggle.click(),390)});
  await page.waitForFunction(()=>!activeNight&&!sceneFade&&sceneMix===0&&performance.now()>previousMS-1);
  await sleep(200);
  assert.equal(await page.evaluate(()=>activeNight),false);
  await click('#pause');await page.waitForFunction(()=>paused&&!scheduled);
  const still=()=>page.evaluate(()=>[prevFrame,phone.style.translate]);
  const first=await still();await sleep(600);assert.deepEqual(await still(),first);
  await changeTheme(true);await sleep(150);assert.deepEqual(await still(),first);
  await click('#pause');await page.waitForFunction(v=>!paused&&prevFrame!==v,first[0]);
  await page.emulateMedia({reducedMotion:'reduce'});await open();
  assert.deepEqual(await page.evaluate(()=>[paused,stillOnly,surface.hidden]),[true,true,true]);
  await changeTheme(true,true);
  assert.equal(await page.evaluate(()=>getComputedStyle(moon).opacity),'1');
  await sleep(320);assert.deepEqual(await still(),[-1,'0px']);
  await click('#build');await done('plan');await click('#approve');await done('ready');
  await click('#addSplit');await click('#split');await changeTheme(false);
  assert.ok((await sheet()).includes('$13.00'));
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.waitForFunction(()=>!surface.hidden&&prevFrame>0);
  console.log('Quick reversal, pause and resume, reduced motion and keyboard checks passed.');
  assert.deepEqual(errors,[]);console.log('Verified offline',url)
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
