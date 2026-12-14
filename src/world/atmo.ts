import * as THREE from 'three'
import {shared, puddleTexture} from '../render/materials'
import {skyColors} from '../render/sky'
import {Profile} from '../render/quality'

// GPU-Regen: Tropfen wandern im Shader, Kasten folgt der Kamera, Dächer/Gebäude sind ausgespart.
export function rain(scene: THREE.Scene, profile: Profile) {
 const n = profile.rain, pos = new Float32Array(n * 6), seed = new Float32Array(n * 2), end = new Float32Array(n * 2)
 for (let i = 0; i < n; i++) {
  const x = Math.random() * 44 - 22, y = Math.random() * 18, z = Math.random() * 44 - 22, r = Math.random()
  pos.set([x, y, z, x, y, z], i * 6); seed.set([r, r], i * 2); end.set([0, 1], i * 2)
 }
 const g = new THREE.BufferGeometry()
 g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 1)); g.setAttribute('tail', new THREE.BufferAttribute(end, 1))
 const mat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, fog: false,
  uniforms: {uTime: shared.uTime, uCam: {value: new THREE.Vector3()}, uRain: shared.uRain, color: {value: new THREE.Color(0xa9bccb)}},
  vertexShader: `attribute float seed;attribute float tail;uniform float uTime;uniform vec3 uCam;uniform float uRain;varying float vA;
   bool covered(vec3 p){
    if(p.x>-9.3&&p.x<-2.5&&p.z>-34.5&&p.z<26.&&p.y<4.4)return true;
    if(p.x>-17.2&&p.x<-8.8&&p.z>-8.2&&p.z<14.2&&p.y<10.)return true;
    if(p.x>-16.2&&p.x<-4.4&&p.z>-52.2&&p.z<-39.8&&p.y<7.)return true;
    if(p.x>16.8&&p.x<22.2&&p.z>-30.2&&p.z<-23.8&&p.y<5.7)return true;
    return false;
   }
   void main(){
    vec3 p=position;float sp=9.+seed*4.;
    p.y=mod(p.y-uTime*sp,18.)-3.;
    p.xz=uCam.xz+mod(p.xz-uCam.xz+22.,44.)-22.;
    p.y+=uCam.y;
    vec3 dir=vec3(.06,-1.,.02)*(.28+seed*.12);
    p+=dir*tail;
    vA=covered(p)?0.:(.18+seed*.22)*uRain;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader: 'uniform vec3 color;varying float vA;void main(){if(vA<.01)discard;gl_FragColor=vec4(color,vA);}',
 })
 const lines = new THREE.LineSegments(g, mat); lines.frustumCulled = false; lines.renderOrder = 5
 scene.add(lines)
 // Aufschläge am Boden: kurze helle Punkte, die aufblitzen
 const m = Math.round(n * .15), sp = new Float32Array(m * 3), ss = new Float32Array(m)
 for (let i = 0; i < m; i++) {sp.set([Math.random() * 30 - 15, 0, Math.random() * 30 - 15], i * 3); ss[i] = Math.random()}
 const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('seed', new THREE.BufferAttribute(ss, 1))
 const splashMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, fog: false,
  uniforms: {uTime: shared.uTime, uCam: mat.uniforms.uCam, uRain: shared.uRain},
  vertexShader: `attribute float seed;uniform float uTime;uniform vec3 uCam;uniform float uRain;varying float vA;
   float groundY(vec2 p){ if(p.x<-3.){ return (p.x>-9.&&p.y>24.)?-.75*min(1.,(p.y-24.)/6.):0.; } if(p.x>17.)return 0.; if(p.x>14.)return -.75*(17.-p.x)/3.; return -.72; }
   void main(){
    vec3 p=position; float t=fract(uTime*1.7+seed*13.);
    p.xz=uCam.xz+mod(p.xz-uCam.xz+15.+floor(uTime*1.7+seed*13.)*vec2(3.1,7.7),30.)-15.;
    bool roof=(p.x>-9.3&&p.x<-2.5&&p.z>-34.5&&p.z<26.)||(p.x>-17.2&&p.x<-8.8&&p.z>-8.2&&p.z<14.2)||(p.x>-16.2&&p.x<-4.4&&p.z>-52.2&&p.z<-39.8);
    p.y=groundY(p.xz)+.02+t*.05;
    vA=roof?0.:(1.-t)*(1.-t)*.16*uRain;
    vec4 mv=viewMatrix*vec4(p,1.);gl_PointSize=(.025+t*.09)*projectionMatrix[1][1]*450./-mv.z;gl_Position=projectionMatrix*mv;
   }`,
  fragmentShader: 'varying float vA;void main(){vec2 c=gl_PointCoord-.5;float d=length(c);float ring=smoothstep(.5,.42,d)*smoothstep(.3,.4,d);if(vA*ring<.01)discard;gl_FragColor=vec4(vec3(.75,.82,.9),vA*ring);}',
 })
 const splash = new THREE.Points(sg, splashMat); splash.frustumCulled = false
 scene.add(splash)
 return {update(cam: THREE.Vector3) {mat.uniforms.uCam.value.copy(cam)}}
}

// Lichtspiegelung auf nassem Boden: vertikal gestreckte Reflexe der Lampen, nur in Pfützen sichtbar.
export function streaks(scene: THREE.Scene) {
 puddleTexture()
 const list: {mesh: THREE.Mesh, pos: THREE.Vector3}[] = []
 const mat = (color: THREE.Color, strength: number, scale: number, level: number) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  uniforms: {puddleMap: shared.puddleMap, color: {value: color}, strength: {value: strength}, uTime: shared.uTime, uScale: {value: scale}, uLevel: {value: level}},
  vertexShader: 'varying vec2 vUv;varying vec3 vW;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader: `varying vec2 vUv;varying vec3 vW;uniform sampler2D puddleMap;uniform vec3 color;uniform float strength,uTime,uScale,uLevel;
   void main(){
    float pud=smoothstep(1.-uLevel-.06,1.-uLevel+.06,texture2D(puddleMap,vW.xz*uScale).r);
    float across=exp(-pow((vUv.x-.5)*5.,2.));
    float along=pow(1.-vUv.y,1.6)*smoothstep(0.,.08,vUv.y+.02);
    float ripple=.75+.25*sin(vW.z*9.+uTime*3.)*sin(vW.x*7.-uTime*2.);
    float a=across*along*(.18+pud*.82)*strength*ripple;
    gl_FragColor=vec4(color*a,a);
   }`,
 })
 return {
  add(pos: THREE.Vector3, color: number, strength = 1, groundY = 0, level = .5, scale = .09) {
   const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 9, 1, 1).translate(0, 4.5, 0).rotateX(-Math.PI / 2), mat(new THREE.Color(color), strength, scale, level))
   mesh.position.set(pos.x, groundY + .015, pos.z); mesh.renderOrder = 3
   scene.add(mesh); list.push({mesh, pos})
  },
  // Reflex zeigt immer zur Kamera (wie echte Spiegelung auf nasser Fläche)
  update(cam: THREE.Vector3) {for (const {mesh} of list) {mesh.rotation.y = Math.atan2(cam.x - mesh.position.x, cam.z - mesh.position.z) + Math.PI}},
 }
}

// Bodennebel: große, weiche Billboards, die langsam treiben.
export function groundMist(scene: THREE.Scene, count = 46) {
 const c = document.createElement('canvas'); c.width = c.height = 128
 const g = c.getContext('2d')!
 const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64); grad.addColorStop(0, 'rgba(255,255,255,.5)'); grad.addColorStop(.5, 'rgba(255,255,255,.18)'); grad.addColorStop(1, 'rgba(255,255,255,0)')
 g.fillStyle = grad; g.fillRect(0, 0, 128, 128)
 const tex = new THREE.CanvasTexture(c)
 const group = new THREE.Group(), items: THREE.Sprite[] = []
 for (let i = 0; i < count; i++) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, color: skyColors.fog.clone().multiplyScalar(1.6), transparent: true, opacity: .09 + Math.random() * .08, depthWrite: false, fog: true}))
  const far = i % 2 === 0
  s.position.set(far ? 5 + (Math.random() - .5) * 40 : (Math.random() - .5) * 120, far ? -.3 + Math.random() * .8 : 1 + Math.random() * 4, far ? (Math.random() < .5 ? -1 : 1) * (40 + Math.random() * 60) : (Math.random() - .5) * 260)
  const sc = far ? 9 + Math.random() * 8 : 25 + Math.random() * 25
  s.scale.set(sc, sc * .32, 1)
  s.userData.v = (Math.random() - .5) * .3
  group.add(s); items.push(s)
 }
 scene.add(group)
 return {update(dt: number) {for (const s of items) {s.position.x += s.userData.v * dt; if (Math.abs(s.position.x) > 70) s.userData.v *= -1}}}
}
