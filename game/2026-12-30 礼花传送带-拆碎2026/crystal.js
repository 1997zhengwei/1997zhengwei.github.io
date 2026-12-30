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
      mat3 m=mat3(instanceMatrix);
      N=normalMatrix*m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`
    varying vec3 N,P,V,C,Q;
    uniform float clock,gold;
    uniform vec3 flash;
    float strip(float x,float w){return 1.-smoothstep(w*.4,w,abs(x));}
    void main(){
      vec3 n=normalize(N+vec3(P.x,P.y-P.z,P.z)*.135);
      vec3 eye=normalize(V);
      vec3 r=reflect(-eye,n);
      float fres=pow(1.-clamp(dot(n,eye),0.,1.),2.);
      float top=smoothstep(-.42,.44,P.y);
      float key=max(0.,dot(n,normalize(vec3(-.48,.77,.68))));
      float band=strip(r.y+.1+r.x*.27,.16);
      float edge=smoothstep(.26,.46,max(abs(P.x),abs(P.z)));
      vec3 candy=pow(C,vec3(1.55));
      float cap=smoothstep(.365,.424,P.y);
      float side=1.-cap;
      float corner=max(abs(P.x),abs(P.z));
      float facet=smoothstep(.295,.418,corner);
      float gleam=strip(P.z+P.x*.55+.06,.135);
      float rim=strip(corner-.392,.058);
      vec3 body=candy*(.32+.32*key+.22*top+.24*cap);
      body+=vec3(.04,.003,.065)*side;
      body+=candy*side*strip(P.y+.14,.22)*.23;
      body+=(vec3(.12,.15,.21)+candy*.22)*(facet*top*.74+.64*fres);
      body+=vec3(.77,.88,1.)*rim*top*(.07+.63*max(0.,-P.x-P.z));
      body+=vec3(.99,.92,1.)*gleam*cap*.105;
      body*=.66+.34*smoothstep(-.4,.2,P.y);
      float soft=strip(P.z+.25+.19*P.x,.10)*(1.-smoothstep(-.29,.23,P.x))*top;
      float streak=strip(Q.x+.36*Q.z-mod(clock*4.,29.)+14.5,.92);
      vec3 metal=mix(vec3(.43,.12,.014),vec3(1.,.65,.085),top*.44+key*.52);
      metal+=vec3(1.,.82,.42)*(.25+.69*band+.18*sin(14.*r.y)+.74*fres)*(.56+.45*top);
      metal+=vec3(.98,.78,.3)*streak*.66;
      vec3 lit=mix(body,metal,gold);
      lit+=vec3(1.,.96,.91)*(.5*soft+.155*streak+.14*band+.50*pow(max(0.,dot(r,normalize(vec3(-.64,.62,.49)))),14.));
      lit+=flash*(.10+.50*edge+.32*fres);
      gl_FragColor=vec4(lit,1.);
    }`
  });
}
