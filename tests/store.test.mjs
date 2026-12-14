import test from 'node:test'
import assert from 'node:assert/strict'
import {migrate,KEYS} from '../src/store.ts'

const fake=(init={})=>{const m=new Map(Object.entries(init));return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v))}}
test('Alte Spielstände werden einmalig übernommen und bleiben liegen',()=>{
 const s=fake({'gig.grayford.03':'{"s":1}','gig.grayford.03.options':'{"sense":3}','gig.grafik':'"ultra"'})
 assert.deepEqual(migrate(s).sort(),[KEYS.graphics,KEYS.save,KEYS.options].sort())
 assert.equal(s.getItem(KEYS.save),'{"s":1}');assert.equal(s.getItem(KEYS.options),'{"sense":3}');assert.equal(s.getItem(KEYS.graphics),'"ultra"')
 assert.equal(s.getItem('gig.grayford.03'),'{"s":1}','alter Eintrag bleibt')
 assert.deepEqual(migrate(s),[],'zweiter Lauf übernimmt nichts mehr')
})
test('Neue Einträge werden nie überschrieben',()=>{
 const s=fake({'gig.grayford.03':'alt',[KEYS.save]:'neu','gig.grafik':'"niedrig"'})
 assert.deepEqual(migrate(s),[KEYS.graphics])
 assert.equal(s.getItem(KEYS.save),'neu')
})
test('Leerer oder gesperrter Speicher ist kein Fehler',()=>{
 assert.deepEqual(migrate(fake()),[])
 assert.deepEqual(migrate({getItem(){throw new Error('gesperrt')},setItem(){}}),[])
 const full=fake({'gig.grafik':'"hoch"'});full.setItem=()=>{throw new Error('voll')}
 assert.deepEqual(migrate(full),[])
})
