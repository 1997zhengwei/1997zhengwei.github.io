export function drawBikeCard(canvas,gear){
 const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 g.save();g.setTransform(w/720,0,0,h/240,0,0);
 const bg=g.createLinearGradient(0,0,720,240);bg.addColorStop(0,'#203c50');bg.addColorStop(.6,'#234454');bg.addColorStop(1,'#365562');g.fillStyle=bg;g.fillRect(0,0,720,240);
 g.strokeStyle='rgba(164,209,195,.14)';g.lineWidth=1;
 for(let i=0;i<720;i+=18){g.beginPath();g.moveTo(i,0);g.lineTo(i,240);g.stroke()}for(let i=0;i<240;i+=18){g.beginPath();g.moveTo(0,i);g.lineTo(720,i);g.stroke()}
 const ink='#192e42',chrome='#bbd8d4',mint='#66d2ba',orange='#f48858',cream='#ffe4ab';
 function shape(points,fill,stroke=ink,line=4){const p=new Path2D(points);g.fillStyle=fill;g.fill(p);if(stroke){g.strokeStyle=stroke;g.lineWidth=line;g.stroke(p)}}
 function oval(x,y,rx,ry,color){g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=color;g.fill()}
 function wire(coords,color,width){g.beginPath();g.moveTo(coords[0],coords[1]);for(let i=2;i<coords.length;i+=2)g.lineTo(coords[i],coords[i+1]);g.strokeStyle=color;g.lineWidth=width;g.stroke()}
 g.lineJoin='round';g.lineCap='round';g.save();g.translate(150,4);
 oval(191,198,166,10,'rgba(9,25,38,.40)');
 for(const x of [98,310]){oval(x,168,34,34,ink);oval(x,168,27,27,gear.tyres?'#f1b750':'#758f92');oval(x,168,21,21,'#e9e3cb');oval(x,168,14,14,'#718d98');
  for(let i=0;i<6;i++){const a=i*Math.PI/3;wire([x+3*Math.cos(a),168+3*Math.sin(a),x+18*Math.cos(a),168+18*Math.sin(a)],cream,2)}oval(x,168,6,6,ink)}
 shape('M196 158 Q201 131 183 117 Q143 102 100 113 Q60 118 50 153 L54 161 Q79 148 98 148 Q135 152 159 163 L198 163 Z',mint);
 shape('M176 157 L211 157 Q233 154 242 127 L262 77 L281 73 Q289 80 285 91 L270 129 Q260 167 222 171 L170 169 Z','#46afaa');
 shape('M260 119 Q288 120 301 130 Q321 132 336 149 L332 157 Q312 144 293 148 L277 151 Z',mint);
 wire([277,80,299,158],chrome,8);oval(279,80,16,12,cream);wire([264,79,253,70,240,70],ink,6);
 wire([270,76,271,50,286,44],chrome,3);oval(291,42,10,5,cream);
 shape('M122 107 Q127 98 151 96 L190 96 Q206 97 204 104 L198 111 L122 115 Z','#514657');
 shape('M64 57 L115 52 Q121 52 123 59 L128 97 L69 104 Q65 102 65 98 Z',gear.bag?'#43b8a6':orange);
 shape('M61 58 L62 51 L118 45 L123 52 L122 59 L63 66 Z',gear.bag?mint:'#ffad6f');
 wire([73,91,121,85],cream,4);wire([129,132,164,129],cream,4);wire([132,139,158,137],cream,2);
 if(gear.motor){shape('M90 174 L143 159 L163 160 L157 175 L94 184 Z',chrome);wire([99,179,140,169],ink,2)}
 g.restore();
 g.fillStyle='#e8d5ad';g.font='bold 13px Arial';g.fillText('BAY / WORKS',16,25);g.textAlign='right';g.fillText('MK. '+String(1+gear.motor+gear.tyres+gear.bag).padStart(2,'0'),703,25);
 g.restore();
}

