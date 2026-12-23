const fs = require('fs');
const path = require('path');
const load = file=>fs.readFileSync(file,'utf8');
const b64 = file=>fs.readFileSync(file).toString("base64");
const media = {
  meadow: "C:\\Users\\Abhijeet\\.codex\\generated_images\\01a29d6c-ae05-7271-9ed3-fa03d042e909\\exec-f59d7154-60fd-462f-be41-5e90918bd096.png",
  dinner: "C:\\Users\\Abhijeet\\.codex\\generated_images\\01a29d6c-ae05-7271-9ed3-fa03d042e909\\exec-3995401b-3703-445f-bee5-621254bb5e01.png"
};
let html=load('work/shell.html')
.replace('##STYLE##',()=>load('work/style.css'))
.replace('##CODE##',()=>load('work/motion.js'))
.replace('##MEADOW##',()=>b64(media.meadow))
.replace('##PASTA##',()=>b64(media.dinner))
.replace('##LICENSE##',()=>load('work/Inter-license.txt'))
.replace('##FONT##',()=>b64('work/inter.woff2'));
fs.writeFileSync('outputs/Mobigen-Meadow.html',html);
console.log(html.length+' bytes');
