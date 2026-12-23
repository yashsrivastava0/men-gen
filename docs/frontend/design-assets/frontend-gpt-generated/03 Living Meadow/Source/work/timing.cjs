// A short local observation, not a hardware-independent frame-rate guarantee.
const {chromium}=require('playwright'),{pathToFileURL}=require('url'),{resolve}=require('path');
(async()=>{
 const b=await chromium.launch({channel:"chrome",headless:true});
 try{
  const p=await b.newPage({viewport:{width:1600,height:900},offline:true});
  await p.goto(pathToFileURL(resolve(process.argv[2]||'outputs/Mobigen-Living-Meadow.html')).href);
  await p.evaluate(()=>window.meadowReady);
  const data=await p.evaluate(()=>new Promise(res=>{
    const info={day:[],night:[],fade:[]};
    let start=performance.now(),last=start,i=0,prev=-1;
    function count(t){
      if(prev!==prevFrame){
        if(t-start>350)info[sceneFade?'fade':activeNight?'night':'day'].push(t-last);
        last=t;prev=prevFrame;
      }
      if(i===0&&t-start>2700){sceneToggle.click();i=1}
      if(i===1&&t-start>7500){sceneToggle.click();i=2}
      if(t-start<10100)requestAnimationFrame(count);
      else res(Object.fromEntries(Object.entries(info).map(([key,a])=>[key,{
        frames:a.length,observedFps:Math.round(1000*a.length/a.reduce((s,v)=>s+v,0)),
        peakTimeMs:Math.round(Math.max(...a)),gapsOver250ms:a.filter(v=>v>250).length
      }])));
    }
    requestAnimationFrame(count)
  }));console.log(data)
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
