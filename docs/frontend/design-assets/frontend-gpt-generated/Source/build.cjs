// Usage: node build.cjs   (no packages, external resources or server)
'use strict';
const fs=require('node:fs');
process.chdir(__dirname);
const read=p=>fs.readFileSync(p,'utf8');
const image=name=>'data:image/webp;base64,'+fs.readFileSync('images/'+name+'.webp').toString('base64');
const parts=['air','bee','wildlife','fireflies','garden','weather'].map(n=>read('work/'+n+'.js'));
const marker='/* AMBIENT SCENE */';
const main=read('work/motion.js');
if(!main.includes(marker))throw Error('Scene insertion point missing');
const tokens={
 STYLE:read('work/style.css')+'\n'+read('work/themes.css'),
 CODE:main.replace(marker,()=>parts.join('\n')),
 LICENSE:read('work/Inter-license.txt'),
 FONT:fs.readFileSync('work/inter.woff2').toString('base64'),
 DAY:image('day'),NIGHT:image('night'),TWILIGHT:image('twilight'),PASTA:image('dinner'),
 LADYBIRD:image('ladybird'),MOTH:image('moth')
};
const expand=s=>s.replace(/##([A-Z]+)##/g,(token,key)=>{
 if(!tokens[key])throw Error('Missing '+key);
 return tokens[key];
});
const html=expand(expand(read('work/shell.html')));
if(/##[A-Z]+##/.test(html))throw Error('An asset was left out');
fs.mkdirSync('outputs',{recursive:true});
const out='outputs/Mobigen-Living-Meadow.html';
fs.writeFileSync(out,html);
console.log(out,Buffer.byteLength(html),'bytes');
