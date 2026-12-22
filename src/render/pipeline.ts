import * as THREE from 'three'
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js'
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js'
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js'
import {SMAAPass} from 'three/examples/jsm/postprocessing/SMAAPass.js'
import {N8AOPass} from 'n8ao'
import {Profile} from './quality'

// Farbkorrektur nach dem Tonemapping: Kontrast, leichte Entsättigung, Vignette, Filmkorn.
const Grade = {
 uniforms: {tDiffuse: {value: null}, uTime: {value: 0}, contrast: {value: 1.1}, saturation: {value: .9}, vignette: {value: .55}, grain: {value: .035}, lift: {value: new THREE.Vector3(.004, .006, .012)}, blur: {value: new THREE.Vector2()}},
 vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader: `uniform sampler2D tDiffuse;uniform float uTime,contrast,saturation,vignette,grain;uniform vec3 lift;uniform vec2 blur;varying vec2 vUv;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){
   vec4 c=texture2D(tDiffuse,vUv);
   // Bewegungsunschärfe: nur bei schneller Drehung, sonst kein zusätzlicher Zugriff
   if(dot(blur,blur)>1e-6){for(int i=1;i<=6;i++){float f=float(i)/6.-.5;c+=texture2D(tDiffuse,vUv+blur*f);}c/=7.;}
   vec3 col=c.rgb;
   float l=dot(col,vec3(.2126,.7152,.0722));
   col=mix(vec3(l),col,saturation);
   col=(col-.5)*contrast+.5;
   col+=lift*(1.-l);
   vec2 d=vUv-.5;float v=1.-dot(d,d)*vignette*2.2;
   col*=clamp(v,0.,1.);
   col+=(h(vUv*vec2(1913.,1171.)+fract(uTime)*91.)-.5)*grain;
   gl_FragColor=vec4(clamp(col,0.,1.),1.);
  }`,
}

// Szene -> AO -> Bloom -> Tonemapping (AgX) -> Grading -> SMAA. Alles budgetiert über Profile.
// Nur Three-eigene Bausteine (versionssicher); postprocessing-Bloom erzeugte unter r187 Bildfehler.
export function pipeline(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, profile: Profile) {
 renderer.toneMapping = THREE.AgXToneMapping
 renderer.toneMappingExposure = 1.3
 renderer.outputColorSpace = THREE.SRGBColorSpace
 const target = new THREE.WebGLRenderTarget(innerWidth, innerHeight, {type: THREE.HalfFloatType})
 const composer = new EffectComposer(renderer, target)
 let ao: any = null
 if (profile.ao) {
  ao = new N8AOPass(scene, camera, innerWidth, innerHeight)
  ao.configuration.aoRadius = 1.6
  ao.configuration.distanceFalloff = .8
  ao.configuration.intensity = 3.2
  ao.configuration.halfRes = profile.aoHalf
  ao.configuration.denoiseSamples = profile.aoHalf ? 4 : 8
  ao.configuration.aoSamples = profile.aoHalf ? 12 : 16
  ao.configuration.color = new THREE.Color(0x05080b)
  ao.configuration.gammaCorrection = false
  composer.addPass(ao)
 } else composer.addPass(new RenderPass(scene, camera))
 const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .55, .6, .82)
 // Bloom ist weichgezeichnet: halbe Auflösung reicht auf schwacher Hardware und spart viel Füllrate
 const bloomScale = profile.scale < .9 ? .5 : 1
 const setBloom = bloom.setSize.bind(bloom)
 bloom.setSize = (w: number, h: number) => setBloom(Math.round(w * bloomScale), Math.round(h * bloomScale))
 composer.addPass(bloom)
 composer.addPass(new OutputPass())
 const grade = new ShaderPass(Grade)
 composer.addPass(grade)
 if (profile.smaa) composer.addPass(new SMAAPass())
 const resize = () => {
  const ratio = Math.min(devicePixelRatio, 1.5) * profile.scale
  renderer.setPixelRatio(ratio)
  renderer.setSize(innerWidth, innerHeight, false)
  renderer.domElement.style.width = '100vw'; renderer.domElement.style.height = '100vh'
  composer.setPixelRatio(ratio)
  composer.setSize(innerWidth, innerHeight)
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix()
 }
 resize(); addEventListener('resize', resize)
 return {
  composer, bloom,
  render(dt: number) {grade.uniforms.uTime.value += dt; composer.render(dt)},
  // Verwischen in Bildanteilen je Bild (x, y), begrenzt; 0 schaltet es ab
  blur(x: number, y: number) {const k = .35, v = grade.uniforms.blur.value; v.set(Math.max(-.04, Math.min(.04, x * k)), Math.max(-.04, Math.min(.04, -y * k))); if (v.lengthSq() < 4e-6) v.set(0, 0)},
  set exposure(v: number) {renderer.toneMappingExposure = v},
  dispose() {removeEventListener('resize', resize); composer.dispose()},
 }
}
