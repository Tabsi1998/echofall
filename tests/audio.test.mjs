import test from 'node:test'
import assert from 'node:assert/strict'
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
