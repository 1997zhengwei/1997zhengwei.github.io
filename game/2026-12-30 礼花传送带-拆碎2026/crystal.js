'use strict';
// Instanced cut-candy surface. Local thickness, two studio softboxes,
// a reflected horizon and an animated edge caustic, with no texture downloads.
function crystalMaterial(gold) {
  return new THREE.ShaderMaterial({
    uniforms:{clock:{value:0},flash:{value:new THREE.Color(0)},gold:{value:+gold}},
    vertexShader:`
    varying vec3 N,P,V,C,Q;
    void main(){
      vec4 wp=instanceMatrix*vec4(position,1.);
      vec4 mv=modelViewMatrix*wp;
      P=position; Q=wp.xyz; C=instanceColor;
      V=-mv.xyz;
      N=normalMatrix*mat3(instanceMatrix)*normal;
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`
    varying vec3 N,P,V,C,Q;
    uniform float clock,gold;
    uniform vec3 flash;
    float strip(float x,float w){return 1.-smoothstep(w*.4,w,abs(x));}
    void main(){
      vec3 n=normalize(N+vec3(P.x,P.y-P.z,P.z)*.32);
      vec3 eye=normalize(V);
      vec3 r=reflect(-eye,n);
      float fres=pow(1.-clamp(dot(n,eye),0.,1.),2.);
      float top=smoothstep(-.42,.44,P.y);
      float key=max(0.,dot(n,normalize(vec3(-.48,.77,.68))));
      float band=strip(r.y+.1+r.x*.27,.16);
      float edge=smoothstep(.26,.46,max(abs(P.x),abs(P.z)));
      vec3 body=pow(C,vec3(1.36))*(.36+.30*key+.44*top);
      body+=C*.16*strip(P.y+.28,.15)+vec3(.08,.018,.12)*(1.-top);
      body+=mix(C,vec3(.88,.96,1.),.27)*(.40*edge*top+.28*fres);
      float soft=strip(P.z+.25+.19*P.x,.10)*(1.-smoothstep(-.29,.23,P.x))*top;
      float streak=strip(Q.x+.36*Q.z-mod(clock*4.,29.)+14.5,.92);
      vec3 metal=mix(vec3(.43,.12,.014),vec3(1.,.65,.085),top*.44+key*.52);
      metal+=vec3(1.,.82,.42)*(.25+.69*band+.18*sin(14.*r.y)+.74*fres)*(.56+.45*top);
      metal+=vec3(.98,.78,.3)*streak*.66;
      vec3 lit=mix(body,metal,gold);
      lit+=vec3(1.,.96,.91)*(.38*soft+.13*streak+.27*band+.50*pow(max(0.,dot(r,normalize(vec3(-.64,.62,.49)))),14.));
      lit+=flash*(.10+.50*edge+.32*fres);
      gl_FragColor=vec4(lit,1.);
    }`
  });
}
