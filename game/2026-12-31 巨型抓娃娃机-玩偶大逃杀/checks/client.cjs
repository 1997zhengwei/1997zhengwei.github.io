const path=require("node:path"),fs=require('fs');
process.chdir(path.resolve(__dirname,'..'));
const read=file=>fs.readFileSync(file,'utf8');
let html=read('index.html').replace('<link rel="stylesheet" href="party.css">',()=>'<style>'+read('party.css')+'</style>').replace(/<script src="([^"]+)"><\/script>/g,(m,name)=>'<script>'+read(name).replace(/<\/script/gi,'<\\/script')+'</script>').replace('src="music.mp3"',()=> 'src="data:audio/mpeg;base64,'+fs.readFileSync('music.mp3').toString('base64')+'"');
html=html.replace('</body>',()=>'<!-- '+read('THREE-LICENSE.txt')+' -->\n</body>');
fs.mkdirSync('dist',{recursive:true});
fs.writeFileSync('dist/index.html',html);
if(process.argv.includes('--export')){
 const out='../../deliverables/claw-party';
 fs.mkdirSync(out,{recursive:true});fs.writeFileSync(out+'/巨型抓娃娃机-玩偶大逃杀.html',html)
}
