import test from 'node:test'
import assert from 'node:assert/strict'
import {ACHIEVEMENTS,unlock,load,save,progress} from '../src/progress.ts'
import {KEYS} from '../src/store.ts'
import {initial,spawn} from '../src/sim.ts'
import de from '../src/text/de.ts'

const fake=(init={})=>{const m=new Map(Object.entries(init));return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v))}}
const ctx=(o={},p={},intro=false)=>{const s=Object.assign(initial(),o);s.players.solo=Object.assign(spawn(),p);return {s,p:s.players.solo,intro}}

test('Zehn Erfolge, eindeutig, mit Steam-Namen, Symbol und Texten',()=>{
 assert.equal(ACHIEVEMENTS.length,10)
 assert.equal(new Set(ACHIEVEMENTS.map(a=>a.id)).size,10);assert.equal(new Set(ACHIEVEMENTS.map(a=>a.steam)).size,10)
 for(const a of ACHIEVEMENTS){assert.match(a.steam,/^ACH_[A-Z_]+$/);assert.ok(a.icon);assert.ok('ach.'+a.id+'.title' in de&&'ach.'+a.id+'.text' in de,a.id);assert.ok('area.'+a.area in de)}
 assert.ok(ACHIEVEMENTS.some(a=>a.hidden)&&ACHIEVEMENTS.some(a=>!a.hidden))
 assert.ok(ACHIEVEMENTS.some(a=>a.area==='intro')&&ACHIEVEMENTS.some(a=>a.area==='grayford'))
})
test('Auslösen: nur wenn die Bedingung erfüllt ist, jeder nur einmal',()=>{
 const have={}
 assert.deepEqual(unlock(ctx(),have,5),[])
 assert.deepEqual(unlock(ctx({},{},true),have,6),['wake'])
 assert.deepEqual(unlock(ctx({met:true,open:true},{},true),have,7),['ally','gate'])
 assert.deepEqual(unlock(ctx({met:true,open:true},{},true),have,8),[],'schon da')
 assert.equal(have.wake,6);assert.equal(have.gate,7)
 assert.deepEqual(unlock(ctx({grid:'both',done:true},{hits:0}),{},1),['power','signal','both','ghost'])
 assert.ok(!unlock(ctx({done:true},{hits:2}),{},1).includes('ghost'),'ausgeschaltet worden: kein Unversehrt')
 assert.deepEqual(unlock(ctx({},{cores:1,parts:{dot:1}}),{},1),['tinker','core'])
 {const c=ctx();c.s.bot.cored=true;assert.equal(unlock(c,{},1).includes('core'),false,'Koop: fremder Kern zählt nicht')}
 assert.deepEqual(unlock(null,{}),[],'ohne Zustand nichts')
})
test('Speichern und Laden: eigener Schlüssel, unbekannte und kaputte Einträge fallen weg',()=>{
 const st=fake(),have={wake:11,ally:12}
 assert.equal(save(st,have),true);assert.ok(st.getItem(KEYS.achievements))
 assert.deepEqual(load(st),have)
 st.setItem(KEYS.achievements,JSON.stringify({wake:3,gibtsnicht:4,ally:'x',gate:-1}));assert.deepEqual(load(st),{wake:3})
 st.setItem(KEYS.achievements,'{kaputt');assert.deepEqual(load(st),{})
 st.setItem(KEYS.achievements,'[1,2]');assert.deepEqual(load(st),{})
 assert.deepEqual(load(fake()),{})
 assert.deepEqual(load({getItem(){throw new Error('gesperrt')},setItem(){}}),{})
 assert.equal(save({getItem(){return null},setItem(){throw new Error('voll')}},have),false)
 assert.notEqual(KEYS.achievements,KEYS.save,'bleibt bei neuer Geschichte erhalten')
})
test('Fortschritt in Prozent je Gebiet und Kategorie',()=>{
 let r=progress(ctx(),{})
 assert.equal(r.grayford.main,0);assert.equal(r.grayford.total,0);assert.equal(r.intro.main,0)
 r=progress(ctx({met:true,open:true,owner:'solo',grid:'water',done:true,note:true,tape:true,locker:true,spare:true},{},true),{core:1})
 assert.equal(r.intro.total,100);assert.equal(r.grayford.main,100)
 assert.equal(r.grayford.items,50);assert.equal(r.grayford.side,25);assert.equal(r.grayford.challenge,33)
 for(const v of Object.values(r.grayford))assert.ok(v>=0&&v<=100)
})
