const fs=require('node:fs'),path=require('node:path');
process.chdir(path.resolve(__dirname,'..'));
const read=file=>fs.readFileSync(file,'utf8');
const html=read('index.html')
 .replace('<link rel="stylesheet" href="party.css">',()=>'<style>'+read('party.css')+'</style>')
 .replace(/<script src="([^"]+)"><\/script>/g,(_,file)=>'<script>'+read(file).replace(/<\/script/gi,'<\\/script')+'</script>')
 .replace('src="boost.mp3"',()=> 'src="data:audio/mpeg;base64,'+fs.readFileSync('boost.mp3').toString('base64')+'"')
 .replace('</body>',()=>'<!-- '+read('THREE-LICENSE.txt')+' -->\n</body>');
fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html',html);
console.log('dist/index.html',Buffer.byteLength(html));
