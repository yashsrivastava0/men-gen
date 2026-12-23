const {chromium}=require('playwright');
const path=require("path"),url=require("url");
const {strict:assert}=require('node:assert');
const open=url.pathToFileURL(path.resolve('outputs/Mobigen-Living-Meadow.html')).href;
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--force-color-profile=srgb']});
 try{
 require('fs').mkdirSync('proof',{recursive:true});let p=await browser.newPage({viewport:{width:1600,height:900}, deviceScaleFactor:1});p.setDefaultTimeout(12000);
 p.on("pageerror",e=>{console.log("PAGE ERROR: "+e.stack);process.exitCode=1});
 await p.context().setOffline(true);await p.goto(open+'?movie=1');
 await p.evaluate(()=>window.meadowReady);
 for(const t of [600,2600,4200,5950,8430,11000,12380,13990]){
 await p.evaluate(t=>window.seekDemo(t),t);
 console.log(t, await p.evaluate((t)=>[t>=4220&&t<7200?'#approve':t>10800?'#addSplit':'#build','#split'].map(id=>{let {x,y,width:w,height:h}=document.querySelector(id).getBoundingClientRect();return [id,x+w*.5,y+h*.5]}),t));
 await p.screenshot({path:'proof/c'+t+'.jpg',type:'jpeg',quality:90});
 }
 await p.goto(open);await p.evaluate(()=>document.fonts.ready);
 await p.click('#build');await p.waitForSelector('#approve');await p.waitForTimeout(710);assert.equal(await p.locator('#stage').getAttribute('data-mode'),'plan');
 await p.click('#options');await p.check('#totalToggle');await p.click('#savePlan');await p.click('#approve');await p.waitForSelector('#change');await p.waitForTimeout(450);await p.click('#addSplit');await p.click('#split');await p.click('#more');await p.click('.payAction');console.log(await p.innerText('#sheet'));
 await p.click('.payAction');await p.click('#makeBlue');await p.fill('#change','Change to Table 27');await p.press('#change','Enter');assert.equal(await p.innerText('#table'),'Table 27');await p.click('.restart');await p.waitForTimeout(850);await p.click('#idea');await p.waitForTimeout(800);await p.press('#idea','Enter');await p.waitForTimeout(750);console.log('After enter:',await p.locator('#stage').getAttribute('data-mode'));await p.click('#editIdea');await p.waitForTimeout(750);await p.press('#idea','Escape');await p.waitForTimeout(700);console.log('after escape: ',await p.locator('#stage').getAttribute('data-mode'));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
