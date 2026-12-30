// V4.4 · environment plate, refracted glass and harbour light
(function(){
  const T=THREE, bank=window.NYETextures, loader=new T.TextureLoader(), views={};
  const horizon=[.728,.817,.795,.743];
  const pick=key=>views[key]||(views[key]=loader.load(bank[key]));
  const shared=Atelier.panorama={
    coast:{value:null},lineY:{value:.32},ratio:{value:1},shoreY:{value:.72},
    beat:{value:0},showTime:{value:0},dragon:{value:pick('golden')},clock:Atelier.tick
  };
  const radiance=`
    uniform sampler2D coast;
    uniform float lineY,ratio,shoreY,showTime;
    float hashH(vec2 p){return fract(sin(dot(p,vec2(78.233,32.421)))*4517.4);}
    vec3 harbour(vec2 uv){
      float x=(uv.x-.5)*min(1.,1.46/ratio)+.5;
      float Y=1.-uv.y, slope=clamp(.49*ratio,.22,.64);
      float d=Y-lineY;
      float v=shoreY+d/slope;
      vec3 sky=texture2D(coast,vec2(x,1.-max(0.,v))).rgb;
      sky=mix(vec3(.009,.037,.19),sky,smoothstep(-.14,.05,v));
      if(d<0.){
        vec2 g=vec2(x*38.,Y*38./ratio);
        float rnd=hashH(floor(g));
        float b=length(fract(g)-.5);
        sky+=vec3(.63,.88,1.)*step(.782,rnd)*(.53+.43*sin(clock*2.+rnd*300.))*(1.-smoothstep(.0,.092,b));
        return sky;
      }
      float bandY=log(1.+d*10.)*173.;
      float seed=hashH(vec2(floor(bandY),12.1));
      float shift=(.004+.024*d)*(sin(bandY*1.5+clock*1.7+x*15.)+sin(x*38.+seed*19.-clock)*.5);
      float phase=fract(d*2.2+seed*.085);
      float depth=1.-abs(phase*2.-1.);
      vec2 P=vec2(x+shift,1.-mix(shoreY+.006,.993,depth));
      vec3 w=texture2D(coast,P).rgb;
      float rb=hashH(floor(vec2(x*19.,bandY*.48)));
      w=mix(w,w*vec3(.54,.72,.95),smoothstep(.035,.23,d));
      w+=vec3(1.,.59,.15)*pow(max(0.,sin(113.*x+shift*60.)),10.)*step(.82,rb)*.72;
      return mix(sky,w,smoothstep(0.,.009,d));
    }`;
  Atelier.harbourShader=radiance;
  Atelier.horizon=function(scene){
    const mat=new T.ShaderMaterial({uniforms:shared,depthWrite:false,depthTest:false,
      vertexShader:`varying vec2 U; void main(){U=uv;gl_Position=vec4(position.xy,.999,1.);}`,
      fragmentShader:`varying vec2 U;
      uniform float clock,beat;
      uniform sampler2D dragon;
      `+radiance+`
      void main(){
        vec3 col=harbour(U);
        vec2 q=vec2((1.-U.x)*ratio,lineY+min(.109,ratio*.148)-(1.-U.y));
        float size=min(.35*ratio,.202);
        vec2 a=vec2(1.-q.x/size,q.y/(size*.93));
        if(a.x>0.&&a.y>0.&&a.y<1.){
         vec4 ink=texture2D(dragon,a);
         col=mix(col,ink.rgb,ink.a*smoothstep(.0,.25,a.y)*(1.-showTime));
        }
        col+=vec3(.18,.094,.2)*beat;
        col*=1.-.28*showTime;
        gl_FragColor=vec4(col,1.);
      }`});
    let plane=new T.Mesh(new T.PlaneGeometry(2,2),mat);
    plane.renderOrder=-60;plane.frustumCulled=false;scene.add(plane);
    return city=>{
      shared.coast.value=pick(city.id);
      shared.shoreY.value=horizon[['sydney','shanghai','paris','tokyo'].indexOf(city.id)];
    };
  };
  Atelier.oceanFloor=function(){
    return new T.ShaderMaterial({uniforms:shared,vertexShader:`
      varying vec3 vPos;varying vec4 clip;
      void main(){vec4 p=modelMatrix*vec4(position,1.); vPos=p.xyz; clip=projectionMatrix*viewMatrix*p;gl_Position=clip;}`,
      fragmentShader:`
      varying vec3 vPos;varying vec4 clip;
      uniform float clock,beat;
      `+radiance+`
      void main(){
        vec2 u=clip.xy/clip.w*.5+.5;vec3 sea=harbour(u);
        float rad=length(vPos.xz);
        float rip=sin(rad*21.-clock*2.+sin(54.*vPos.z)*.42);
        float pool=exp(-abs(rad-3.10)*1.65);
        float strand=pow(max(0.,rip),5.)*pool;
        vec3 gold=vec3(1.,.59,.12);
        vec3 col=mix(sea,vec3(.025,.085,.39),.42+.1*rip);
        col+=gold*(strand*.98+.53*pool);
        col+=vec3(.02,.10,.23)*(1.-smoothstep(.0,1.,u.y));
        col*=.52+.48*smoothstep(2.7,3.2,rad);
        col+=gold*beat*.13;
        gl_FragColor=vec4(col,1.);
      }`});
  };
})();