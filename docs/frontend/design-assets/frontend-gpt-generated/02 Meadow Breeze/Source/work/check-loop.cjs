const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),fs=require('fs');
const assert=require('node:assert/strict'),crypto=require('crypto');
const pagePath=process.argv[2]||path.resolve(__dirname,'../outputs/Mobigen-Breeze.html');
const loc=pathToFileURL(pagePath).href;
const sleep=t=>new Promise(res=>setTimeout(res,t));
const hash=data=>crypto.createHash("sha256").update(data).digest("hex");
const dir=path.resolve(__dirname,'../proof');
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']});
 const errors=[];
 try{
 const page=await b.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1,offline:true});
 page.setDefaultTimeout(12000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto(loc+'?movie=1');await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()));});
 const hashes=[];
 for(let t of [0,50,6000,23950,24000,24050,30000,47950,48000]){
 const state=await page.evaluate(t=>{window.seekMeadow(t);return [surface.toDataURL('image/png'),prevFrame,$('#phone').style.translate]},t);
 hashes.push(hash(state[0]));console.log(t,hashes.at(-1).slice(0,12),state[1],state[2])
 }
 assert.equal(hashes[0],hashes[4]);assert.equal(hashes[4],hashes[8]);assert.equal(hashes[1],hashes[5]);assert.equal(hashes[2],hashes[6]);assert.equal(hashes[3],hashes[7]);assert.notEqual(hashes[2],hashes[1]);
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto(loc);await page.evaluate(()=>document.fonts.ready);
 const still=()=>page.evaluate(()=>[calm,prevFrame,surface.hidden,getComputedStyle(surface).display,phone.style.translate,document.getAnimations().length]);
 await sleep(1250);const first=await still();await sleep(1150);
 assert.deepEqual(first,[true,-1,true,"none","0px",0]);assert.deepEqual(first,await still());assert.equal(await page.locator('#garden').isVisible(),false);console.log('Static reduced motion verified.');
 await page.click('#build');await page.click('#approve');await page.click('#addSplit');await page.click('#split');assert.ok((await page.innerText('#sheet')).includes('$13.00'));console.log('Offline reduced motion flow verified.');
 await page.click('#sheet .back');await page.click('.restart');await sleep(500);
 await page.emulateMedia({reducedMotion:'no-preference'});await page.waitForFunction(()=>ready&&prevFrame>0);
 const start=Date.now();
 if(!process.argv[2]){
 const loops=await page.evaluate(()=>new Promise(resolve=>{
 const buf=[],samples=[];let last=-1,drops=0;const start=performance.now();
 function verifyFrame(t){
 if(prevFrame!==last){
 if(last>=0&&last>prevFrame)buf.push([last,prevFrame]);
 if(last>=0&&(prevFrame-last+24)%24>.33)drops++;
 last=prevFrame;samples.push(t);
 }
 if(t-start<48900)requestAnimationFrame(verifyFrame);else resolve({frames:samples.length,wraps:buf,delaysOver330ms:drops});
 }
 requestAnimationFrame(verifyFrame)
 }));
 console.log(loops);assert.ok(loops.wraps.length>=2);
 }
 assert.equal(errors.length,0);console.log('Offline checks passed.',Date.now()-start);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
