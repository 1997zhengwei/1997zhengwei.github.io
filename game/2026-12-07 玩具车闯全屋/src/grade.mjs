// Cartoon grade, ported from the Loopit starter kit (shared/newgamebase/sealed/src/base/lookGrade.ts):
// NeutralToneMapping, a procedural sky/bounce environment for soft reflections, and
// distance-soft shadows (crisp at the contact point, softer and lighter further away).
import * as THREE from 'three';

const TAG = '/* LP_DISTANCE_SOFT_SHADOW */';
function installSoftShadows() {
  const src = THREE.ShaderChunk.shadowmap_pars_fragment;
  if (src.includes(TAG)) return;
  const start = src.indexOf('float getShadow('), end = src.indexOf('vec2 cubeToUV(');
  if (start === -1 || end === -1 || end <= start) return;
  const fn = `${TAG}
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		float shadow = 1.0;
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
		bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
		if ( frustumTest ) {
		#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float rScale = max( 0.75, shadowRadius );
			float searchR = rScale * 4.4;
			float blockerSum = 0.0;
			float blockerCount = 0.0;
			float d0 = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy ) );
			if ( d0 < shadowCoord.z ) { blockerSum += d0; blockerCount += 1.0; }
			for ( int i = 0; i < 8; i++ ) {
				float a = float( i ) * 0.78539816;
				float ring = ( i < 4 ) ? 0.48 : 1.0;
				vec2 off = vec2( cos( a ), sin( a ) ) * ( ring * searchR ) * texelSize;
				float d = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + off ) );
				if ( d < shadowCoord.z ) { blockerSum += d; blockerCount += 1.0; }
			}
			if ( blockerCount < 0.5 ) { return 1.0; }
			float avgBlocker = blockerSum / blockerCount;
			float casterDist = max( 0.0, shadowCoord.z - avgBlocker );
			float penumbra = clamp( ( casterDist - 0.0005 ) / 0.017, 0.0, 1.0 );
			float filterR = mix( 0.85, 4.6, penumbra ) * rScale;
			float lit = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) * 1.4;
			float wSum = 1.4;
			for ( int i = 0; i < 6; i++ ) {
				float a = float( i ) * 1.0471976 + 0.25;
				vec2 off = vec2( cos( a ), sin( a ) ) * ( filterR * 0.48 ) * texelSize;
				lit += texture2DCompare( shadowMap, shadowCoord.xy + off, shadowCoord.z );
				wSum += 1.0;
			}
			for ( int i = 0; i < 10; i++ ) {
				float a = float( i ) * 0.62831853;
				vec2 off = vec2( cos( a ), sin( a ) ) * filterR * texelSize;
				lit += texture2DCompare( shadowMap, shadowCoord.xy + off, shadowCoord.z ) * 0.65;
				wSum += 0.65;
			}
			shadow = lit / wSum;
			float distFade = 1.0 - smoothstep( 0.10, 1.0, penumbra ) * 0.30;
			return mix( 1.0, shadow, shadowIntensity * distFade );
		#else
			shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );
		#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	`;
  THREE.ShaderChunk.shadowmap_pars_fragment = src.slice(0, start) + fn + src.slice(end);
}

export function applyCartoonGrade(renderer, scene, o = {}) {
  const { exposure = 1.09, skyTop = '#1c8ef0', skyHorizon = '#b2e8ff', groundBounce = '#ecd2a0', sunColor = '#fff4cf', sunDir = [-50, 44, 18], envIntensity = 0.36 } = o;
  installSoftShadows();
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = exposure;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene(), l = Math.hypot(...sunDir) || 1;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, toneMapped: false,
    uniforms: { uTop: { value: new THREE.Color(skyTop) }, uHorizon: { value: new THREE.Color(skyHorizon) }, uGround: { value: new THREE.Color(groundBounce) }, uSun: { value: new THREE.Color(sunColor) }, uSunDir: { value: new THREE.Vector3(sunDir[0] / l, sunDir[1] / l, sunDir[2] / l) } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 uTop,uHorizon,uGround,uSun,uSunDir; varying vec3 vDir;
      void main(){ vec3 d=normalize(vDir); vec3 col = d.y>=0.0 ? mix(uHorizon,uTop,pow(clamp(d.y,0.0,1.0),0.65)) : mix(uHorizon,uGround,pow(clamp(-d.y,0.0,1.0),0.55));
      float s=max(dot(d,normalize(uSunDir)),0.0); col += uSun*(pow(s,34.0)*1.55+pow(s,5.0)*0.16); gl_FragColor=vec4(col,1.0); }`
  }));
  env.add(dome);
  const rt = pmrem.fromScene(env, 0.04);
  scene.environment = rt.texture; scene.environmentIntensity = envIntensity;
  pmrem.dispose();
  return rt;
}
