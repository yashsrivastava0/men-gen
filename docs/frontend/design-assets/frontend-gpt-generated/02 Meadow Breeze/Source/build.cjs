// Build the standalone offline demo from this folder with node build.cjs.
const fs=require('fs'),path=require('path');
process.chdir(__dirname);
const txt=path=>fs.readFileSync(path,'utf8');
const base64=path=>fs.readFileSync(path).toString('base64');
const scene=['air','bee','garden'].map(name=>txt('work/'+name+'.js')).join('\n');
const js=txt('work/motion.js').replace('/* AMBIENT SCENE */',()=>scene);
let html=txt('work/shell.html')
 .replace("Mobigen · Summer meadow","Mobigen · Meadow breeze")
 .replace('<div id="light">','<canvas id="garden" width="1672" height="941" aria-hidden="true"></canvas>\n<div id="light">')
 .replace('##STYLE##',()=>txt('work/style.css')+'\n#garden{pointer-events:none;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:100.5%;height:100.5%;object-fit:cover} #garden[hidden],#wind{display:none!important}')
 .replace('##CODE##',()=>js)
 .replace('##LICENSE##',()=>txt('work/Inter-license.txt'))
 .replace('##MEADOW##',()=>base64('images/meadow.png'))
 .replace('##PASTA##',()=>base64('images/dinner.png'))
 .replace('##FONT##',()=>base64('work/inter.woff2'));
fs.mkdirSync('outputs',{recursive:true});
fs.writeFileSync('outputs/Mobigen-Breeze.html',html);
console.log('Built '+Buffer.byteLength(html)+' byte demo.');
