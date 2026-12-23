const {chromium}=require('playwright');
const {pathToFileURL}=require('url');
const path=require('path');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']});
 try{
 const page=await b.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1});
 page.on('pageerror',e=>{console.error(e);process.exitCode=1});
 await page.goto(pathToFileURL(path.resolve('outputs/Mobigen-Meadow.html')).href+'?movie=1');
 await page.evaluate(()=>document.fonts.ready);
 for(const t of [500,1490,1720,1860,2050,4040,5330,11010,12050,14780]){
 await page.evaluate(t=>window.seekDemo(t),t);
 if(t===500)await page.evaluate(()=>{idea.value=sample;layout([0,0,0,0],1280);});
 console.log(t,await page.evaluate(()=>['#build','#approve','#addSplit','#split'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return [s,r.x+r.width/2,r.y+r.height/2]})));
 await page.screenshot({path:'work/c'+t+'.jpg',quality:88});
 }
 if(process.argv.includes('--save')){
 await page.setViewportSize({width:2560,height:1440});
 for(let [t,name] of [[500,'Home'],[11010,'Preview']]){
 await page.evaluate(async t=>{await window.seekDemo(t);document.getElementById('pointer').hidden=true;if(t===500){idea.value=sample;layout([0,0,0,0],1280);}},t);
 await page.screenshot({path:'outputs/Mobigen-Meadow-'+name+'.png'});
 }}
 }finally{await b.close()}
})();
