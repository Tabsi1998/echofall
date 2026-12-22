import * as THREE from 'three'
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js'
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js'
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js'
import {SMAAPass} from 'three/examples/jsm/postprocessing/SMAAPass.js'
import {N8AOPass} from 'n8ao'
import {Profile, Image, imageDefault, renderPlan} from './quality'
import {TAAPass} from './taa'

// Farbkorrektur nach dem Tonemapping: Kontrast, leichte Entsättigung, Vignette, Filmkorn.
const Grade = {
 uniforms: {tDiffuse: {value: null}, uTime: {value: 0}, contrast: {value: 1.1}, saturation: {value: .9}, vignette: {value: .55}, grain: {value: .035}, lift: {value: new THREE.Vector3(.004, .006, .012)}},
 vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader: `uniform sampler2D tDiffuse;uniform float uTime,contrast,saturation,vignette,grain;uniform vec3 lift;varying vec2 vUv;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){
   vec4 c=texture2D(tDiffuse,vUv);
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
// Mit TAA (#35): Szene -> AO -> Bloom -> Tonemapping -> TAA (Ausgabegröße) -> Grading direkt ins Bild, SMAA entfällt.
// Nur Three-eigene Bausteine (versionssicher); postprocessing-Bloom erzeugte unter r187 Bildfehler.
export function pipeline(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, profile: Profile, image: Image = imageDefault(profile)) {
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
 let taa: TAAPass | null = null
 if (image.aa === 'taa') {
  // Tiefe für die Rückprojektion: N8AO rechnet die Szene in ein eigenes Ziel mit Tiefentextur. Fehlt sie, zählt nur die Drehung.
  taa = new TAAPass(camera, grade.material as THREE.ShaderMaterial, () => ao?.beautyRenderTarget?.depthTexture || null)
  composer.addPass(taa)
 } else {
  composer.addPass(grade)
  if (profile.smaa) composer.addPass(new SMAAPass())
 }
 let plan = renderPlan(profile, image, innerWidth, innerHeight, devicePixelRatio)
 const resize = () => {
  plan = renderPlan(profile, image, innerWidth, innerHeight, devicePixelRatio)
  // Ausgabe (Canvas) und gerechnetes Bild (Composer) dürfen sich mit TAA unterscheiden: TAA setzt es in voller Größe zusammen
  renderer.setPixelRatio(plan.out)
  renderer.setSize(innerWidth, innerHeight, false)
  renderer.domElement.style.width = '100vw'; renderer.domElement.style.height = '100vh'
  composer.setPixelRatio(plan.render)
  composer.setSize(innerWidth, innerHeight)
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix()
  taa?.reset()
 }
 resize(); addEventListener('resize', resize)
 const last = new THREE.Vector3()
 return {
  composer, bloom, taa, image,
  get plan() {return plan},
  render(dt: number) {
   grade.uniforms.uTime.value += dt
   if (!taa) {composer.render(dt); return}
   // Schnitt (Menüeinstellung, Laden, Hochziehen über Meter): alter Verlauf passt nicht mehr
   if (camera.position.distanceToSquared(last) > 4) taa.reset()
   last.copy(camera.position)
   taa.jitterCamera(Math.round(innerWidth * plan.render), Math.round(innerHeight * plan.render))
   composer.render(dt)
   taa.restoreCamera()
  },
  set exposure(v: number) {renderer.toneMappingExposure = v},
  dispose() {removeEventListener('resize', resize); composer.dispose()},
 }
}
