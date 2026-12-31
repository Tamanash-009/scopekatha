import {mkdir,cp,writeFile} from 'node:fs/promises';
const assets=['index.html','style.css','app.mjs','model.mjs','sw.js','manifest.webmanifest','assets'];
await mkdir('dist',{recursive:true});
for(const file of assets)await cp(file,'dist/'+file,{recursive:true});
console.log('Static production build copied to dist/');
