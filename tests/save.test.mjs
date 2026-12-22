import test from 'node:test'
import assert from 'node:assert/strict'
import {VERSION,SLOTS,slotKey,read,write,list,latest,upgrade,camp,progress,checkpoint,fresh} from '../src/save.ts'
import {KEYS} from '../src/store.ts'
import {initial,spawn,interact,places} from '../src/sim.ts'

const fake=(init={})=>{const m=new Map(Object.entries(init));return {m,getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v))}}
const game=(over={})=>{const s=initial();s.players.solo={...spawn(),...over};return s}

test('Speichern und Laden geben denselben Stand zurück',()=>{
 const st=fake(),s=game({x:3,z:-7,hp:55,rounds:4});s.met=true;s.time=125
 assert.ok(write(st,'auto',{s,yaw:1.2,pitch:-.1},1000))
 const e=read(st,'auto')
 assert.equal(e.v,VERSION);assert.equal(e.slot,'auto');assert.equal(e.at,1000);assert.equal(e.time,125);assert.equal(e.goal,'gate')
 assert.deepEqual(e.data,{s,yaw:1.2,pitch:-.1})
})
test('Mehrere Plätze stehen nebeneinander, der neueste kommt zuerst',()=>{
 const st=fake(),a=game(),b=game();a.time=10;b.time=600;b.met=b.open=true
 write(st,'camp2',{s:a,yaw:0,pitch:0},100);write(st,'check',{s:b,yaw:0,pitch:0},300);write(st,'auto',{s:b,yaw:0,pitch:0},200)
 assert.deepEqual(list(st).map(e=>e.slot),['check','auto','camp2'])
 assert.equal(latest(st).slot,'check');assert.equal(read(st,'camp1'),null)
 assert.equal(new Set(SLOTS.map(slotKey)).size,SLOTS.length,'jeder Platz hat einen eigenen Schlüssel')
})
test('Übernahme: alter Einzelstand (Version 1) wird zum laufenden Stand und bleibt liegen',()=>{
 const s=game({x:-6,z:12});delete s.players.solo.lean;delete s.players.solo.mag;delete s.bot.shots;delete s.fire;delete s.ammo
 const old=JSON.stringify({s,yaw:.5,pitch:.2}),st=fake({[KEYS.save]:old})
 const e=read(st,'auto')
 assert.equal(e.v,VERSION);assert.equal(e.slot,'auto');assert.equal(e.data.yaw,.5);assert.equal(e.data.s.players.solo.x,-6)
 // Felder, die es damals noch nicht gab, kommen aus dem Neustart-Stand
 assert.equal(e.data.s.players.solo.lean,0);assert.equal(e.data.s.players.solo.mag,8);assert.deepEqual(e.data.s.bot.shots,[]);assert.deepEqual(e.data.s.fire,[]);assert.equal(e.data.s.ammo,false)
 assert.equal(st.getItem(KEYS.save),old,'alter Eintrag bleibt unverändert')
 assert.equal(latest(st).slot,'auto')
})
test('Übernahme behält vorhandene Werte und ergänzt nur Fehlendes',()=>{
 const s=game({hp:12});s.bot.mode='hunt';s.bot.hp=3;delete s.bot.blind
 const e=upgrade({v:2,slot:'camp1',at:5,data:{s,yaw:0,pitch:0}})
 assert.equal(e.data.s.players.solo.hp,12);assert.equal(e.data.s.bot.mode,'hunt');assert.equal(e.data.s.bot.hp,3);assert.equal(e.data.s.bot.blind,0)
})
test('Kaputte, fremde oder neuere Stände werden nicht geladen',()=>{
 assert.equal(upgrade(null),null);assert.equal(upgrade('x'),null);assert.equal(upgrade({v:2,data:{s:{}}}),null)
 assert.equal(upgrade({v:VERSION+1,data:{s:game(),yaw:0,pitch:0}}),null,'Stand aus einer neueren Spielversion')
 assert.equal(upgrade({s:game(),yaw:NaN}),null)
 assert.equal(read(fake({[slotKey('auto')]:'{kaputt'}),'auto'),null)
 assert.equal(read({getItem(){throw new Error('gesperrt')},setItem(){}},'auto'),null)
 assert.deepEqual(list(fake()),[])
})
test('Voller oder gesperrter Speicher meldet false statt abzustürzen',()=>{
 const st=fake();st.setItem=()=>{throw new Error('voll')}
 assert.equal(write(st,'auto',{s:game(),yaw:0,pitch:0}),false)
 assert.doesNotThrow(()=>fresh(st))
})
test('Kontrollpunkt: Kennung ändert sich nur bei Fortschritt',()=>{
 const s=game({x:places.elena[0],z:places.elena[1]}),a=progress(s)
 s.time=99;s.players.solo.x+=1;s.bot.x=4
 assert.equal(progress(s),a,'Laufen und Zeit sind kein Fortschritt')
 s.players.solo.x-=1;assert.ok(interact(s,'solo','accept'))
 assert.notEqual(progress(s),a,'Gespräch mit Elena ist ein Kontrollpunkt')
 const b=progress(s);s.note=true;assert.notEqual(progress(s),b,'Fundstück ist ein Kontrollpunkt')
})
test('Kontrollpunkt wartet, solange die Jagd läuft',()=>{
 const s=game(),a=progress(s);s.note=true
 assert.ok(checkpoint(s,a),'Fortschritt ohne Jagd wird gespeichert')
 s.bot.mode='hunt';assert.ok(!checkpoint(s,a),'in der Jagd kein Kontrollpunkt')
 s.bot.mode='search';assert.ok(checkpoint(s,a),'nach der Jagd wird nachgeholt')
 assert.ok(!checkpoint(s,progress(s)),'ohne neuen Fortschritt nichts')
})
test('Lager: nur in sicheren Räumen und nicht während der Jagd',()=>{
 const s=initial()
 assert.equal(camp(s,{x:-12.5,z:-5}),'maintenance')
 assert.equal(camp(s,{x:-10,z:-45}),'depot')
 assert.equal(camp(s,{x:-6,z:20}),'','Bahnsteig ist kein Lager')
 s.bot.mode='hunt';assert.equal(camp(s,{x:-12.5,z:-5}),'')
 s.bot.mode='patrol';s.done=true;assert.equal(camp(s,{x:-12.5,z:-5}),'')
})
test('Neue Geschichte leert laufenden Stand und Kontrollpunkt, Lager bleiben',()=>{
 const old=JSON.stringify({s:game(),yaw:0,pitch:0}),st=fake({[KEYS.save]:old})
 write(st,'auto',{s:game(),yaw:0,pitch:0},1);write(st,'check',{s:game(),yaw:0,pitch:0},2);write(st,'camp3',{s:game(),yaw:0,pitch:0},3)
 fresh(st)
 assert.deepEqual(list(st).map(e=>e.slot),['camp3'],'der alte Einzelstand taucht nicht wieder auf')
 assert.equal(st.getItem(KEYS.save),old)
})
