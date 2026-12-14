import test from 'node:test'
import assert from 'node:assert/strict'
import {zone,LEVELS,ground,edgeDistance,EDGE} from '../src/audio/zones.ts'
import {spawn,places} from '../src/sim.ts'
import {gain,normalize,next,pick,defaults,BUSES} from '../src/audio/mix.ts'
test('Regler: quadratische Kennlinie, begrenzt',()=>{
 assert.equal(gain(0),0);assert.equal(gain(1),1);assert.equal(gain(.5),.25)
 assert.equal(gain(7),1);assert.equal(gain(-1),0);assert.equal(gain(NaN),0)
})
test('Einstellungen: Vorgaben, alte Spielstände, kaputte Werte',()=>{
 assert.deepEqual(normalize(null),defaults)
 assert.deepEqual(normalize({name:'x',audio:true,voice:true,sense:2}),defaults)
 assert.equal(normalize({audio:false,voice:true}).master,0)
 assert.equal(normalize({audio:true,voice:false}).voice,0)
 const v=normalize({audio:false,volumes:{master:.5,music:'laut',sfx:9}})
 assert.equal(v.master,.5,'neue Werte gehen vor alten Schaltern')
 assert.equal(v.music,defaults.music);assert.equal(v.sfx,1)
 for(const b of BUSES)assert.ok(b in v)
 assert.equal(normalize({audio:false,volumes:{master:'kaputt'}}).master,0,'kaputter neuer Wert: alter Schalter gilt weiter')
 assert.equal(normalize({voice:false,volumes:{master:.5}}).voice,0)
 for(const junk of [true,'x',42,[]])assert.deepEqual(normalize(junk),defaults)
})
test('Reglerstufen laufen 0 → 100 % und wieder von vorn',()=>{
 let v=0;const seen=[]
 for(let i=0;i<5;i++){v=next(v);seen.push(v)}
 assert.deepEqual(seen,[.25,.5,.75,1,0])
 assert.equal(next(.8),1,'krumme Werte rasten auf die nächste Stufe')
})
test('Varianten: nie zweimal dieselbe hintereinander',()=>{
 assert.equal(pick(1,0,.9),0)
 for(const count of [2,3,5])for(let last=-1;last<count;last++)for(let r=0;r<1;r+=.05){
  const i=pick(count,last,r)
  assert.ok(i>=0&&i<count);assert.notEqual(i,last)
 }
})
test('Hörzonen: Bahnsteig unter Dach, Gleisfeld offen, Räume innen',()=>{
 const p=spawn()
 assert.equal(zone(p.x,p.z),'roof','Startpunkt liegt unter dem Bahnsteigdach')
 assert.equal(zone(places.elena[0],places.elena[1]),'roof')
 assert.equal(zone(1.8,-14),'open','Gleisfeld')
 assert.equal(zone(places.tower[0],places.tower[1]-3),'open')
 assert.equal(zone(places.tape[0],places.tape[1]),'inside','Wartungsraum')
 assert.equal(zone(places.cell[0],places.cell[1]),'inside','Depot')
 assert.equal(zone(-6,28),'open','Rampe südlich des Dachs')
 for(const z of ['open','roof','inside'])for(const v of Object.values(LEVELS[z]))assert.ok(v>=0&&v<=1)
 assert.ok(LEVELS.roof.roof>LEVELS.open.roof&&LEVELS.open.open>LEVELS.roof.open&&LEVELS.inside.open<LEVELS.roof.open)
})

test('Untergrund: Bahnsteig Pflaster, Gleisfeld Schotter, drinnen Holz',()=>{
 assert.equal(ground(places.elena[0],places.elena[1]),'stone')
 assert.equal(ground(places.tower[0],places.tower[1]-3),'gravel')
 assert.equal(ground(places.tape[0],places.tape[1]),'wood')
})
test('Dachkante: Abstand nur entlang des Dachs, Oberleitung singt draußen am lautesten',()=>{
 assert.equal(edgeDistance(EDGE.x,0),0);assert.equal(edgeDistance(EDGE.x+3,10),3);assert.equal(edgeDistance(EDGE.x-2,10),2)
 assert.equal(edgeDistance(EDGE.x,EDGE.z1+1),Infinity);assert.equal(edgeDistance(EDGE.x,EDGE.z0-1),Infinity)
 assert.ok(LEVELS.open.wire>LEVELS.roof.wire&&LEVELS.inside.wire===0)
})
