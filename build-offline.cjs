// Genera Conferencias-La-Granja-3D.html: un único archivo que funciona sin servidor ni internet.
const fs=require('fs'),path=require('path'),root=__dirname,dist=path.join(root,'dist');
const js=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const mime={'.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp'};
const dataUrl=f=>`data:${mime[path.extname(f)]};base64,`+fs.readFileSync(f).toString('base64');
const read=f=>fs.readFileSync(path.join(dist,f),'utf8');
let scene=read('scene.js').replace("'./lib/OrbitControls.js'","'OrbitControls'").replace("'./lib/GLTFExporter.js'","'GLTFExporter'").replace("'./lib/extras.js'","'extras'");
// Incrusta solo las imágenes que scene.js referencia
const refs=[...new Set(scene.match(/'\.\/assets\/[^']+'/g)||[])];
for(const r of refs){const f=path.join(dist,r.slice(1,-1));if(!fs.existsSync(f)){console.warn('Falta',f);continue;}scene=scene.replaceAll(r,JSON.stringify(dataUrl(f)));}
const imports={three:js(read('lib/three.module.js')),OrbitControls:js(read('lib/OrbitControls.js')),TextureUtils:js(read('utils/TextureUtils.js')),GLTFExporter:js(read('lib/GLTFExporter.js').replace("'./../utils/TextureUtils.js'","'TextureUtils'")),extras:js(read('lib/extras.js'))};
let html=read('index.html').replace(/<script type="importmap">[\s\S]*?<\/script>/,()=>'<script type="importmap">'+JSON.stringify({imports})+'</script>').replace('<script type="module" src="./scene.js"></script>',()=>'<script type="module">'+scene+'</script>');
fs.writeFileSync(path.join(root,'Conferencias-La-Granja-3D.html'),html);
console.log(`OK · ${refs.length} imágenes incrustadas · ${(html.length/1e6).toFixed(1)} MB`);
