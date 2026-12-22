import * as THREE from 'three'
import {Pass, FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js'
import {jitter} from './quality'

// Zeitliche Kantenglättung mit Hochskalieren (#35).
// Jedes Bild wird um einen Bruchteil eines Bildpunkts versetzt gerechnet (Halton-Folge). Diese Stufe holt das letzte
// Ergebnis an die Stelle, an der der Punkt jetzt im Bild liegt (Tiefe + Kamera von damals), begrenzt es auf die Farben
// der Nachbarschaft im neuen Bild (kein Nachziehen) und mischt das neue Bild mit 10–25 % hinein.
// Der Verlauf liegt in Ausgabegröße, das neue Bild darf kleiner sein: so entsteht das Hochskalieren.
// Ohne Tiefe gilt nur die Drehung der Kamera (Punkte weit weg) – reicht beim Umsehen, die Begrenzung fängt den Rest.
// Danach zeichnet `finish` (Farbkorrektur, Filmkorn) den Verlauf ins Bild, damit das Korn nicht mitgemittelt wird.
const Resolve = {
 uniforms: {
  tCur: {value: null as THREE.Texture | null}, tHist: {value: null as THREE.Texture | null}, tDepth: {value: null as THREE.Texture | null},
  uTexel: {value: new THREE.Vector2()}, uHistTexel: {value: new THREE.Vector2()}, uJitter: {value: new THREE.Vector2()},
  uInvProj: {value: new THREE.Matrix4()}, uCamWorld: {value: new THREE.Matrix4()}, uPrevVP: {value: new THREE.Matrix4()},
  uValid: {value: 0}, uDepth: {value: 0}, uNear: {value: .6}, uSharp: {value: .25},
 },
 vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader: `uniform sampler2D tCur,tHist,tDepth;uniform vec2 uTexel,uHistTexel,uJitter;uniform mat4 uInvProj,uCamWorld,uPrevVP;
  uniform float uValid,uDepth,uNear,uSharp;varying vec2 vUv;
  vec3 toY(vec3 c){return vec3(.25*c.r+.5*c.g+.25*c.b,.5*c.r-.5*c.b,-.25*c.r+.5*c.g-.25*c.b);}
  vec3 toRGB(vec3 c){return vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z);}
  // Catmull-Rom mit 5 bilinearen Abfragen: hält den Verlauf scharf, statt ihn bei jedem Holen weichzuzeichnen
  vec3 hist(vec2 uv){
   vec2 p=uv/uHistTexel,c=floor(p-.5)+.5,f=p-c;
   vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f);
   vec2 w12=w1+w2,o12=w2/w12;
   vec2 t0=(c-1.)*uHistTexel,t3=(c+2.)*uHistTexel,t12=(c+o12)*uHistTexel;
   vec3 r=texture2D(tHist,vec2(t12.x,t0.y)).rgb*w12.x*w0.y
    +texture2D(tHist,vec2(t0.x,t12.y)).rgb*w0.x*w12.y+texture2D(tHist,t12).rgb*w12.x*w12.y+texture2D(tHist,vec2(t3.x,t12.y)).rgb*w3.x*w12.y
    +texture2D(tHist,vec2(t12.x,t3.y)).rgb*w12.x*w3.y;
   float n=w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y;
   return max(r/n,vec3(0.));
  }
  void main(){
   // Das neue Bild nicht bilinear „zurückschieben“ (zeichnet weich), sondern den gerechneten Punkt selbst nehmen:
   // Mitte des nächsten Texels. Er zeigt die Stelle tc-uJitter des unversetzten Bildes; je näher sie an diesem
   // Ausgabepunkt liegt, desto mehr zählt er (Gauß-Näherung an Blackman-Harris). Beim Hochskalieren füllt so jedes Bild
   // andere Ausgabepunkte scharf, der Rest kommt aus dem Verlauf.
   vec2 tc=(floor(vUv/uTexel)+.5)*uTexel,sp=tc-uJitter;
   vec2 dd=(vUv-sp)/uHistTexel;float nw=exp(-2.29*dot(dd,dd));
   vec3 cur=texture2D(tCur,tc).rgb,m1=vec3(0.),m2=vec3(0.),cross=vec3(0.);
   for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec3 s=toY(texture2D(tCur,tc+vec2(float(x),float(y))*uTexel).rgb);m1+=s;m2+=s*s;
    if(x*y==0&&x+y!=0)cross+=s;
   }
   m1/=9.;vec3 sd=sqrt(max(m2/9.-m1*m1,vec3(0.)));
   // leicht nachschärfen: Mitte gegen ihre vier Nachbarn
   vec3 cy=toY(cur);cy.x+=(cy.x-cross.x*.25)*uSharp;cur=toRGB(cy);
   // Wo lag dieser Punkt im letzten Bild? Tiefe vom selben Texel, Lage = unversetzte Stelle sp (passt zu uInvProj ohne Versatz)
   float d=uDepth>.5?texture2D(tDepth,tc).r:1.;
   vec4 v=uInvProj*vec4(sp*2.-1.,d*2.-1.,1.);v/=v.w;
   vec4 pw=uPrevVP*(uCamWorld*vec4(v.xyz,1.));vec2 puv=vUv+(pw.xy/pw.w*.5+.5-sp);
   if(uDepth>.5&&-v.z<uNear)puv=vUv; // Hände und Gerät bewegen sich mit der Kamera
   vec2 move=(puv-vUv)/uHistTexel;float speed=length(move);
   float w=mix(.1,.25,clamp(speed*.05,0.,1.))*mix(.3,1.,nw);
   if(uValid<.5||puv.x<0.||puv.y<0.||puv.x>1.||puv.y>1.)w=1.;
   vec3 h=toY(hist(puv));
   // Begrenzen auf die Farbspanne der Nachbarschaft (Varianz-Clipping): Altes, das nicht mehr da ist, verschwindet
   float g=mix(1.25,.8,clamp(speed*.1,0.,1.));
   h=clamp(h,m1-sd*g,m1+sd*g);
   vec3 col=mix(toRGB(h),cur,w);
   gl_FragColor=vec4(max(col,vec3(0.)),1.);
  }`,
}

export class TAAPass extends Pass {
 private quad: FullScreenQuad
 private out: FullScreenQuad | null
 private mat: THREE.ShaderMaterial
 private hist: THREE.WebGLRenderTarget[]
 private idx = 0
 private valid = false
 private prevVP = new THREE.Matrix4()
 private size = new THREE.Vector2()
 frame = 0
 // Projektion ohne Versatz, vom Aufrufer vor dem Versetzen gesichert
 proj = new THREE.Matrix4()
 private j: [number, number] = [0, 0]
 constructor(private camera: THREE.PerspectiveCamera, finish: THREE.ShaderMaterial | null, private depth: () => THREE.Texture | null) {
  super()
  this.mat = new THREE.ShaderMaterial({...Resolve, uniforms: THREE.UniformsUtils.clone(Resolve.uniforms), depthTest: false, depthWrite: false})
  this.quad = new FullScreenQuad(this.mat)
  this.out = finish ? new FullScreenQuad(finish) : null
  const rt = () => new THREE.WebGLRenderTarget(1, 1, {type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false})
  this.hist = [rt(), rt()]
  this.needsSwap = !finish
 }
 // Vor dem Rendern: Kamera um einen Bruchteil eines (gerechneten) Bildpunkts versetzen. w, h = Größe des gerechneten Bildes.
 jitterCamera(w: number, h: number) {
  const c = this.camera
  this.proj.copy(c.projectionMatrix)
  const [jx, jy] = jitter(this.frame++)
  this.j = [jx / w, jy / h]
  // Bildlage verschiebt sich um +2j/w in NDC, wenn elements[8] um denselben Betrag sinkt
  c.projectionMatrix.elements[8] -= 2 * jx / w; c.projectionMatrix.elements[9] -= 2 * jy / h
  c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
 }
 restoreCamera() {this.camera.projectionMatrix.copy(this.proj); this.camera.projectionMatrixInverse.copy(this.proj).invert()}
 reset() {this.valid = false}
 render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget) {
  renderer.getDrawingBufferSize(this.size)
  const w = Math.max(1, Math.round(this.size.x)), h = Math.max(1, Math.round(this.size.y))
  if (this.hist[0].width !== w || this.hist[0].height !== h) {for (const t of this.hist) t.setSize(w, h); this.valid = false}
  const u = this.mat.uniforms, prev = this.hist[this.idx], next = this.hist[1 - this.idx]
  const depth = this.depth()
  u.tCur.value = readBuffer.texture; u.tHist.value = prev.texture; u.tDepth.value = depth; u.uDepth.value = depth ? 1 : 0
  u.uTexel.value.set(1 / readBuffer.width, 1 / readBuffer.height); u.uHistTexel.value.set(1 / w, 1 / h)
  u.uJitter.value.set(this.j[0], this.j[1])
  u.uInvProj.value.copy(this.proj).invert(); u.uCamWorld.value.copy(this.camera.matrixWorld)
  u.uPrevVP.value.copy(this.prevVP); u.uValid.value = this.valid ? 1 : 0
  // Hochskaliert etwas mehr nachschärfen
  u.uSharp.value = readBuffer.width < w * .9 ? .4 : .22
  renderer.setRenderTarget(next); this.quad.render(renderer)
  this.prevVP.multiplyMatrices(this.proj, this.camera.matrixWorldInverse)
  this.idx = 1 - this.idx; this.valid = true
  const target = this.renderToScreen ? null : writeBuffer
  if (this.out) {
   ;(this.out.material as THREE.ShaderMaterial).uniforms.tDiffuse.value = next.texture
   renderer.setRenderTarget(target); this.out.render(renderer)
  } else {
   // ohne Abschluss: Verlauf unverändert weitergeben
   this.copy ??= new FullScreenQuad(new THREE.ShaderMaterial({uniforms: {tDiffuse: {value: null}}, vertexShader: Resolve.vertexShader, fragmentShader: 'uniform sampler2D tDiffuse;varying vec2 vUv;void main(){gl_FragColor=texture2D(tDiffuse,vUv);}', depthTest: false, depthWrite: false}))
   ;(this.copy.material as THREE.ShaderMaterial).uniforms.tDiffuse.value = next.texture
   renderer.setRenderTarget(target); this.copy.render(renderer)
  }
 }
 private copy?: FullScreenQuad
 setSize() {this.valid = false}
 dispose() {for (const t of this.hist) t.dispose(); this.mat.dispose(); this.quad.dispose(); this.out?.dispose(); this.copy?.dispose()}
}
