// Optional. The deliverable includes these files so the ordinary build only needs Node.
const path = require('node:path');
const fs = require('node:fs');
const sharp = require('sharp');
process.chdir(__dirname);
fs.mkdirSync('images',{recursive:true});
(async()=>{
  for (const [name,width,quality] of [['day',1672,94],['night',1672,95],['twilight',1672,91],['dinner',920,91],['ladybird',160,95],['moth',288,94]]) {
    const master = sharp('masters/'+name+'.png');
    const {width:w,height:h}=await master.metadata();
    const res=await master.resize({width,withoutEnlargement:true}).webp({quality,effort:6,alphaQuality:100,smartSubsample:true}).toFile('images/'+name+'.webp');
    console.log(name,w,h,'->',res.width,res.height,res.size);
  }
})().catch(e=>{console.error(e);process.exitCode=1});
