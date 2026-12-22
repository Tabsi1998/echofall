import test from 'node:test'
import assert from 'node:assert/strict'
import {profiles,order,imageDefault,imageOptions,renderPlan,jitter,halton,giEnabled,OVERRIDES} from '../src/render/quality.ts'

// Bild (#35): Kantenglättung, Hochskalieren, Abtastversatz
test('Vorgaben: Niedrig ohne TAA, ab Mittel TAA mit automatischem Hochskalieren',()=>{
 assert.deepEqual(imageDefault(profiles.niedrig),{aa:'smaa',up:'native'})
 for(const k of ['mittel','hoch','ultra'])assert.deepEqual(imageDefault(profiles[k]),{aa:'taa',up:'auto'},k)
})
test('Gespeicherte Wahl je Profil und Adresse überstimmen die Vorgabe, Unsinn wird übergangen',()=>{
 assert.deepEqual(imageOptions(profiles.hoch,'hoch',{hoch:{aa:'smaa',up:'perf'}}),{aa:'smaa',up:'perf'})
 assert.deepEqual(imageOptions(profiles.hoch,'hoch',{hoch:{aa:'dlss',up:'8k'}}),{aa:'taa',up:'auto'})
 assert.equal(imageOptions(profiles.hoch,'hoch',null,'?taa=0').aa,'smaa')
 assert.equal(imageOptions(profiles.niedrig,'niedrig',null,'?taa=1').aa,'taa')
 assert.equal(imageOptions(profiles.hoch,'hoch',{hoch:{up:'native'}},'?up=perf').up,'perf')
})
test('TAA unter Hoch gespeichert wandert nicht auf Niedrig mit',()=>{
 const saved={hoch:{aa:'taa',up:'perf'}}
 assert.deepEqual(imageOptions(profiles.niedrig,'niedrig',saved),{aa:'smaa',up:'native'})
 // alte flache Form aus der Entwicklung zählt für kein Profil
 assert.deepEqual(imageOptions(profiles.niedrig,'niedrig',{aa:'taa',up:'perf'}),{aa:'smaa',up:'native'})
})
test('Indirektes Licht abschaltbar per ?gi=0, Adress-Schalter bekannt',()=>{
 assert.equal(giEnabled(''),true);assert.equal(giEnabled('?gi=0'),false);assert.equal(giEnabled('?gi=1'),true)
 for(const k of ['q','taa','up','gi'])assert.ok(OVERRIDES.includes(k),k)
})
test('Ohne TAA wie bisher: Ausgabe und Rechnung in Profil-Skala',()=>{
 for(const k of order){const p=renderPlan(profiles[k],{aa:'smaa',up:'auto'},1600,900,1);assert.equal(p.out,profiles[k].scale);assert.equal(p.render,p.out)}
})
test('Mit TAA: Ausgabe immer scharf, in 1440p und 4K wird kleiner gerechnet',()=>{
 const img={aa:'taa',up:'auto'}
 for(const k of ['mittel','hoch','ultra']){
  const hd=renderPlan(profiles[k],img,1600,900,1),qhd=renderPlan(profiles[k],img,2560,1440,1),uhd=renderPlan(profiles[k],img,3840,2160,1)
  for(const p of [hd,qhd,uhd]){assert.equal(p.out,1,k);assert.ok(p.factor>=.5&&p.factor<=1,k)}
  assert.ok(uhd.factor<qhd.factor&&qhd.factor<=hd.factor,k)
  // gerechnete Bildpunkte bleiben im Budget des Profils (oder bei der Untergrenze halbe Kantenlänge)
  assert.ok(3840*2160*uhd.factor**2/1e6<=Math.max(profiles[k].budget,3840*2160*.25/1e6)+1e-6,k)
 }
 assert.equal(renderPlan(profiles.ultra,img,1600,900,1).factor,1)
 assert.equal(renderPlan(profiles.hoch,{aa:'taa',up:'native'},3840,2160,1).factor,1)
 assert.equal(renderPlan(profiles.ultra,{aa:'taa',up:'perf'},3840,2160,1).factor,.5)
 assert.equal(renderPlan(profiles.hoch,img,1600,900,3).out,1.5,'Pixelverhältnis bleibt bei 1,5 gedeckelt')
})
test('Abtastversatz: 8 verschiedene Punkte im Bildpunkt, Mittel nahe null',()=>{
 assert.equal(halton(1,2),.5);assert.equal(halton(2,3),2/3)
 const pts=Array.from({length:8},(_,i)=>jitter(i))
 assert.equal(new Set(pts.map(p=>p.join())).size,8)
 for(const [x,y] of pts){assert.ok(Math.abs(x)<.5&&Math.abs(y)<.5)}
 const mx=pts.reduce((a,p)=>a+p[0],0)/8,my=pts.reduce((a,p)=>a+p[1],0)/8
 assert.ok(Math.abs(mx)<.08&&Math.abs(my)<.08,mx+' '+my)
 assert.deepEqual(jitter(8),jitter(0))
})
