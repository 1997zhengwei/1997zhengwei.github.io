const fs=require('node:fs'),path=require('node:path');process.chdir(path.resolve(__dirname,'..'));
let html=fs.readFileSync('index.html','utf8').replace('<link rel="stylesheet" href="party.css">',()=>'<style>'+fs.readFileSync('party.css','utf8')+'</style>').replace(/<script src="([^"]+)"><\/script>/g,(m,name)=>'<script>'+fs.readFileSync(name,'utf8').replace(/<\/script/gi,'<\\/script')+'</script>').replace('src="panic.mp3"',()=> 'src="data:audio/mpeg;base64,'+fs.readFileSync('panic.mp3').toString('base64')+'"');
html=html.replace('</body>',()=>'<!-- '+fs.readFileSync('THREE-LICENSE.txt','utf8')+' -->\n</body>');

fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html',html);
if(process.argv.includes('--export')){const out='../../deliverables/photo-panic-tour';fs.mkdirSync(out,{recursive:true});fs.writeFileSync(out+'/抢镜大作战-巨星巡演.html',html)}
