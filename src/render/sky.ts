import * as THREE from 'three'
import {shared} from './materials'

// Dämmerungshimmel mit Wolkendecke und rosafarbenem Streifen über den Bergen (Bildsprache station.png).
export const skyColors = {
 zenith: new THREE.Color(0x0f1c2e), mid: new THREE.Color(0x2c4260), horizon: new THREE.Color(0x6d7d93), glow: new THREE.Color(0xc78e98),
 fog: new THREE.Color(0x4a5a6c),
}
export function sky(scene: THREE.Scene) {
 const mat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: {
   uTime: shared.uTime,
   zenith: {value: skyColors.zenith}, mid: {value: skyColors.mid}, horizon: {value: skyColors.horizon}, glow: {value: skyColors.glow},
   glowDir: {value: new THREE.Vector3(-.55, 0, -.83).normalize()}, cover: {value: .62},
  },
  vertexShader: 'varying vec3 vDir;void main(){vDir=normalize(position);vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader: `varying vec3 vDir;uniform float uTime,cover;uniform vec3 zenith,mid,horizon,glow,glowDir;
   float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
   float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
   void main(){
    vec3 d=normalize(vDir);float y=d.y;
    vec3 col=mix(horizon,mid,smoothstep(0.,.22,y));col=mix(col,zenith,smoothstep(.2,.75,y));
    float g=pow(max(dot(normalize(vec3(d.x,0.,d.z)+vec3(1e-4,0.,0.)),glowDir),0.),3.)*smoothstep(.32,.0,y)*smoothstep(-.05,.04,y);
    col=mix(col,glow,g*.75);
    if(y>0.){
     vec2 uv=d.xz/(y+.12)*1.6+vec2(uTime*.004,uTime*.002);
     float c=fbm(uv);float c2=fbm(uv*2.3+3.1);
     float cl=smoothstep(1.-cover-.12,1.-cover+.22,c*.75+c2*.35);
     vec3 under=mix(vec3(.12,.15,.2),vec3(.32,.33,.38),c2);
     under=mix(under,glow*.8,g*.6);
     col=mix(col,under,cl*smoothstep(0.,.12,y)*.92);
    }
    col=mix(col,horizon*.9,smoothstep(.05,-.1,y));
    gl_FragColor=vec4(max(col,vec3(0.)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`,
 })
 const dome = new THREE.Mesh(new THREE.SphereGeometry(2400, 48, 24), mat)
 dome.frustumCulled = false; dome.renderOrder = -10
 scene.add(dome)
 return dome
}

// Gebirgsring 260–1400 m mit Wald, Fels, Schnee und Luftperspektive.
function hash(x: number, y: number) {const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s)}
function noise(x: number, y: number) {
 const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi
 const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf)
 return (hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u) * (1 - v) + (hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u) * v
}
function ridged(x: number, y: number) {
 let a = .5, s = 0, f = 1
 for (let i = 0; i < 7; i++) {const n = 1 - Math.abs(noise(x * f, y * f) * 2 - 1); s += a * n * n; f *= 2.05; a *= .5}
 return s
}
export function mountains(scene: THREE.Scene) {
 const seg = 360, rings = 40, pos: number[] = [], idx: number[] = []
 for (let j = 0; j <= rings; j++) {
  const k = j / rings, r = 260 + Math.pow(k, 1.35) * 1250
  for (let i = 0; i <= seg; i++) {
   const a = i / seg * Math.PI * 2
   const x = Math.cos(a) * r, z = Math.sin(a) * r
   // Höhere Gipfel im Norden/Nordwesten, wie im Titelbild.
   const north = .55 + .45 * Math.max(0, -Math.sin(a))
   const rise = Math.min(1, k * 3.2)
   let hgt = ridged(x * .0028 + 11, z * .0028 + 5) * 420 * north * rise + noise(x * .02, z * .02) * 14
   hgt += rise * 30 - 22
   pos.push(x, hgt, z)
   if (j < rings && i < seg) {const p = j * (seg + 1) + i; idx.push(p, p + seg + 1, p + 1, p + 1, p + seg + 1, p + seg + 2)}
  }
 }
 const g = new THREE.BufferGeometry()
 g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
 const mat = new THREE.ShaderMaterial({
  fog: false,
  uniforms: {fogColor: {value: skyColors.fog}, horizon: {value: skyColors.horizon}, glow: {value: skyColors.glow}, light: {value: new THREE.Vector3(-.4, .55, -.7).normalize()}},
  vertexShader: 'varying vec3 vW;varying vec3 vN;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}',
  fragmentShader: `varying vec3 vW;varying vec3 vN;uniform vec3 fogColor,horizon,glow,light;
   float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
   void main(){
    vec3 N=normalize(vN);float slope=N.y;float hgt=vW.y;
    float var=n(vW.xz*.05)*.6+n(vW.xz*.31)*.4;
    vec3 forest=mix(vec3(.035,.055,.05),vec3(.06,.08,.07),var);
    vec3 rock=mix(vec3(.13,.14,.16),vec3(.22,.23,.25),var);
    vec3 snow=vec3(.78,.82,.9);
    float treeLine=150.+var*60.;
    vec3 col=mix(forest,rock,smoothstep(treeLine-30.,treeLine+40.,hgt)+smoothstep(.75,.55,slope)*.6);
    float snowAmt=smoothstep(210.+var*70.,260.+var*60.,hgt)*smoothstep(.45,.7,slope);
    snowAmt=max(snowAmt,smoothstep(330.,380.,hgt)*.85);
    col=mix(col,snow,clamp(snowAmt,0.,1.));
    float diff=max(dot(N,light),0.)*.7+.3;
    col*=diff*vec3(.55,.62,.75);
    float d=length(vW.xz-cameraPosition.xz);
    float air=1.-exp(-d*.0021);
    vec3 airCol=mix(fogColor,horizon,smoothstep(0.,300.,hgt));
    airCol=mix(airCol,glow,.12*smoothstep(0.,400.,hgt));
    col=mix(col,airCol,clamp(air,0.,.93));
    float mist=exp(-max(hgt-10.,0.)*.018)*smoothstep(300.,700.,d);
    col=mix(col,fogColor*1.08,mist*.85);
    gl_FragColor=vec4(max(col,vec3(0.)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`,
 })
 const m = new THREE.Mesh(g, mat)
 m.renderOrder = -5
 scene.add(m)
 return m
}

// Nebelbänke als weiche Schichten in Talhöhe.
export function mistLayers(scene: THREE.Scene) {
 const c = document.createElement('canvas'); c.width = 512; c.height = 128
 const g = c.getContext('2d')!
 for (let i = 0; i < 120; i++) {
  const x = Math.random() * 512, y = 64 + (Math.random() - .5) * 50, r = 20 + Math.random() * 60
  const grad = g.createRadialGradient(x, y, 0, x, y, r)
  grad.addColorStop(0, 'rgba(255,255,255,.18)'); grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad; g.fillRect(x - r, y - r, r * 2, r * 2)
 }
 const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping
 const group = new THREE.Group()
 for (const [r, y, op] of [[180, 14, .5], [320, 40, .55], [520, 70, .5], [800, 110, .4]] as const) {
  const mat = new THREE.MeshBasicMaterial({map: t, transparent: true, opacity: op, depthWrite: false, color: skyColors.fog.clone().multiplyScalar(1.35), side: THREE.DoubleSide, fog: false})
  t.repeat.set(6, 1)
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 60, 96, 1, true), mat)
  ring.position.y = y; ring.renderOrder = -4
  group.add(ring)
 }
 scene.add(group)
 return group
}
