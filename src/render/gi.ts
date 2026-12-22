import * as THREE from 'three'
import {AREA, bake, Lamp} from './gibake'
import {Source} from './lights'

// Indirektes Licht aus der vorberechneten Karte (gibake.ts) für alle beleuchteten Three-Materialien.
// Vor dem ersten Übersetzen eines Shaders einbauen (gleich nach heightFog): der Abschnitt liest vFogWorld aus der Nebel-Änderung.
// Bis bake() läuft, sind beide Karten null = keine Wirkung.
const N = AREA.n
const cover = new THREE.DataTexture(new Uint8Array(N * N * 4), N, N), bounce = new THREE.DataTexture(new Uint8Array(N * N * 4), N, N)
for (const t of [cover, bounce]) {t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true}
export const gi = {
 uGiCover: {value: cover}, uGiBounce: {value: bounce}, uGiArea: {value: new THREE.Vector4(AREA.x, AREA.z, AREA.w, AREA.d)}, uGiScale: {value: 0},
}
let installed = false
export function installGI() {
 if (installed) return
 installed = true
 const C = THREE.ShaderChunk
 // Unter dem Dach und in Räumen: weniger Himmel (Umgebung, Hemisphäre, Spiegelung), dazu die Rückstrahlung der Lampen.
 // Auf der Dachfläche selbst (nach oben gewandt, knapp unter der Oberkante) bleibt der Himmel.
 C.lights_fragment_end = `#if defined( RE_IndirectDiffuse ) && defined( USE_FOG )
 {
  vec2 giUv = (vFogWorld.xz - uGiArea.xy) / uGiArea.zw;
  if (giUv.x > 0. && giUv.y > 0. && giUv.x < 1. && giUv.y < 1.) {
   vec4 giC = texture2D(uGiCover, giUv);
   vec3 giN = inverseTransformDirection(geometryNormal, viewMatrix);
   float giTop = giC.g * 10.;
   float giUnder = step(vFogWorld.y, giTop) * (1. - step(.5, giN.y) * step(giTop - .9, vFogWorld.y));
   float giVis = 1. - giC.r * giUnder;
   irradiance *= giVis;
   iblIrradiance *= giVis;
   #if defined( RE_IndirectSpecular )
    radiance *= mix(1., giVis, .6);
   #endif
   vec3 giB = texture2D(uGiBounce, giUv).rgb * uGiScale;
   irradiance += giB * (1. - smoothstep(5., 9., vFogWorld.y)) * (.75 - .45 * giN.y);
  }
 }
#endif
` + C.lights_fragment_end
 C.lights_pars_begin = 'uniform sampler2D uGiCover, uGiBounce;\nuniform vec4 uGiArea;\nuniform float uGiScale;\n' + C.lights_pars_begin
 // Jedes beleuchtete Material bekommt die Karten als Uniform (Kopie je Material, die Bilddaten teilen sich alle)
 for (const k of ['standard', 'physical', 'lambert', 'phong', 'toon'] as const) Object.assign(THREE.ShaderLib[k].uniforms, gi)
}
// Nach dem Aufbau der Welt: feste Lampen (ohne follow/on) einbacken
export function bakeGI(sources: Source[]) {
 const lamps: Lamp[] = sources.filter(s => !s.follow && !s.on).map(s => ({x: s.pos.x, y: s.pos.y, z: s.pos.z, color: s.color, intensity: s.intensity, distance: s.distance}))
 const r = bake(lamps)
 ;(cover.image.data as Uint8Array).set(r.cover); (bounce.image.data as Uint8Array).set(r.bounce)
 cover.needsUpdate = bounce.needsUpdate = true
 // Die Materialien haben Kopien der Textur, die Daten (Source) teilen sie sich: neu hochladen lassen
 cover.source.needsUpdate = bounce.source.needsUpdate = true
 // Achtung Reihenfolge: Three kopiert die Uniforms aus ShaderLib in jedes Material (UniformsUtils.clone). Die Karten teilen
 // ihre Daten über source, die Zahl uGiScale aber nicht: Ein Material, das vor bakeGI() angelegt bzw. übersetzt wird, behält
 // Rückstrahlung 0. Deshalb muss bakeGI() in view.ts vor dem ersten Rendern laufen (direkt nach dressing) – so lassen.
 gi.uGiScale.value = r.scale
 return {lamps: lamps.length, scale: r.scale}
}
