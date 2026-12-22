import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,spawn,tick,fire,toss,noise,hears,droneHit,NOISE,ALERT,SEARCH,DRONE} from '../src/sim.ts'
// Gehör, Gruppen, Alarm (#46) und Späher-Drohne (#47)
const setup=(px,pz,bot={})=>{
 const s=initial(),p=s.players.a={...spawn(),x:px,z:pz,y:px<-3?0:-.75}
 Object.assign(s.bot,bot)
 return {s,p}
}
const run=(s,seconds,each=()=>{})=>{for(let i=0;i<seconds/.05;i++){tick(s,.05);if(each(i*.05+.05))return}}

const height0=()=>-.75 // Bodenhöhe am Gleisfeld

test('Gehör: Lautstärke zählt, Deckung dämpft',()=>{
 const s=initial()
 assert.ok(hears(s,5,0,5,14,16),'14 m frei: hört er')
 assert.ok(!hears(s,5,0,5,18,16),'18 m: zu weit')
 assert.ok(!hears(s,5,0,13.4,0,16),'8,4 m, aber die Wagen dazwischen: gedämpft auf 7,2 m')
 assert.ok(hears(s,5,0,13.4,0,30),'lauter Knall kommt auch durch')
})

test('Steinwurf lenkt den Wächter ab, er sieht dort nach',()=>{
 // Spieler auf dem Bahnsteig (unter Dach), Wächter im Gleisfeld schaut nach Süden
 const {s,p}=setup(-6,3,{x:5.8,z:-10,h:Math.PI})
 assert.ok(toss(s,'a',{yaw:-Math.PI/2}),'nach Osten werfen')
 assert.ok(s.tossed.x>-6&&s.tossed.x<=6,'landet bis 12 m weit')
 assert.equal(s.bot.mode,'search');assert.equal(s.bot.tx,s.tossed.x);assert.equal(s.bot.tz,s.tossed.z)
 assert.equal(s.alert.lv,1,'Gebiet wachsam')
 assert.ok(!toss(s,'a',{yaw:0}),'kurze Pause zwischen zwei Würfen')
 // Er geht hin
 const d0=Math.hypot(s.bot.x-s.tossed.x,s.bot.z-s.tossed.z)
 run(s,12) // schwere Maschine: erst umdrehen, dann gehen
 assert.ok(Math.hypot(s.bot.x-s.tossed.x,s.bot.z-s.tossed.z)<d0-3)
})

test('Steinwurf zu weit weg oder hinter der Wand: nichts passiert',()=>{
 const {s}=setup(-6,30,{x:12.6,z:-36,h:Math.PI})
 toss(s,'a',{yaw:0})
 assert.equal(s.bot.mode,'patrol');assert.equal(s.alert.lv,0)
})

test('Systematische Suche: reihum die Punkte um den Fundort',()=>{
 const {s}=setup(-6,20,{x:5.8,z:-10,h:0})
 noise(s,5.8,-4,NOISE.stone,'stone')
 const seen=new Set()
 run(s,40,()=>{seen.add(s.bot.leg||0);return s.bot.mode!=='search'})
 assert.ok(seen.size>=3,'mindestens zwei Punkte im Ring angelaufen, gesehen: '+[...seen])
 assert.ok(SEARCH.ring.length===4)
})

test('Alarmstufe: Sichtung = Alarm, danach wachsam, dann ruhig',()=>{
 const {s,p}=setup(5.8,-6,{x:5.8,z:-14,h:0})
 run(s,.2)
 assert.equal(s.bot.mode,'hunt');assert.equal(s.alert.lv,2)
 // Spieler weg (unter Dach), Zeit verstreicht
 Object.assign(p,{x:-6,z:20,y:0})
 run(s,ALERT.alarm+1)
 assert.equal(s.alert.lv,1)
 run(s,ALERT.wary+1)
 assert.equal(s.alert.lv,0)
})

test('Im Alarm geht der Wächter schneller auf Streife',()=>{
 const pace=(lv)=>{
  const {s}=setup(-6,20,{x:1.8,z:10,h:Math.PI,wp:1})
  s.alert.lv=lv;s.alert.t=999
  const z0=s.bot.z;run(s,8);return z0-s.bot.z
 }
 assert.ok(pace(2)>pace(0)*1.2)
})

test('Gruppe: der Wächter meldet eine Sichtung, die Drohne fliegt hin',()=>{
 const {s}=setup(5.8,-6,{x:5.8,z:-14,h:0})
 s.owner='a';s.drone.mode='patrol'
 run(s,.2)
 assert.equal(s.drone.mode,'search');assert.ok(Math.abs(s.drone.tx-5.8)<.5)
})

test('Drohne wartet, bis die Zelle fehlt',()=>{
 const {s}=setup(-6,20)
 const x0=s.drone.x
 run(s,3)
 assert.equal(s.drone.mode,'dock');assert.equal(s.drone.x,x0)
 s.owner='a';run(s,3)
 assert.equal(s.drone.mode,'patrol');assert.notEqual(s.drone.x,x0)
})

test('Drohne: im Lichtkreis verfolgt, nach kurzer Zeit gemeldet, der Wächter kommt als Verstärkung',()=>{
 const {s,p}=setup(14,-6,{x:5.8,z:-40,h:0})
 s.owner='a'
 Object.assign(s.drone,{mode:'patrol',x:14,z:-10,lx:14,lz:-6,h:0})
 run(s,.3)
 assert.equal(s.drone.mode,'track');assert.equal(s.drone.reports,0,'noch keine Meldung')
 run(s,DRONE.report)
 assert.equal(s.drone.reports,1);assert.equal(s.alert.lv,2);assert.equal(s.alert.calls,1)
 assert.equal(s.bot.mode,'hunt');assert.ok(Math.abs(s.bot.tx-p.x)<.5&&Math.abs(s.bot.tz-p.z)<.5)
 // Das Licht folgt dem Spieler
 run(s,2,()=>{p.z-=.15;p.v=3})
 assert.equal(s.drone.mode,'track');assert.ok(Math.hypot(s.drone.lx-p.x,s.drone.lz-p.z)<DRONE.beam)
})

test('Drohne: unter dem Bahnsteigdach sieht sie niemanden, sie verliert einen und sucht',()=>{
 const {s,p}=setup(-6,0)
 s.owner='a'
 Object.assign(s.drone,{mode:'patrol',x:-4,z:-4,lx:-6,lz:0,h:0})
 run(s,1)
 assert.notEqual(s.drone.mode,'track')
 Object.assign(p,{x:3,z:0,y:-.75});Object.assign(s.drone,{x:3,z:-4,lx:3,lz:0})
 run(s,.3);assert.equal(s.drone.mode,'track')
 Object.assign(p,{x:-6,z:0,y:0})
 run(s,DRONE.lose+.5);assert.equal(s.drone.mode,'search')
 run(s,DRONE.look+1);assert.equal(s.drone.mode,'patrol')
})

test('Drohne hört den Schuss und kommt nachsehen',()=>{
 const {s,p}=setup(12,10,{x:5.8,z:-40,h:0})
 s.owner='a';Object.assign(s.drone,{mode:'patrol',x:12,z:-12,lx:12,lz:-17})
 fire(s,'a',{yaw:Math.PI,pitch:-.6})
 assert.equal(s.drone.mode,'search');assert.equal(s.drone.tx,p.x)
})

test('Schwachstellen der Drohne: Rumpf gepanzert, Linse blendet, Rotoren holen sie herunter',()=>{
 const shoot=(dx,dy,dz)=>{
  const {s,p}=setup(14,-6)
  s.owner='a';Object.assign(s.drone,{mode:'patrol',x:14,z:-12,y:DRONE.alt-.75,h:Math.PI})
  p.rounds=99;p.mag=99
  return {s,p,hit:()=>{
   const o=[14,-.75+1.58,-6],t=[s.drone.x+dx,s.drone.y+dy,s.drone.z+dz],v=t.map((c,i)=>c-o[i]),L=Math.hypot(...v)
   return droneHit(s,o,v.map(c=>c/L))
  }}
 }
 assert.equal(shoot(0,0,0).hit()[1],'body')
 assert.equal(shoot(.62,.2,-.62).hit()[1],'rotor')
 // Linse: von unten vorn gut zu sehen
 const {s}=shoot(0,0,0);s.drone.h=0
 const o=[14,s.drone.y-3,-9],t=[14,s.drone.y-.22,-12+.42],v=t.map((c,i)=>c-o[i]),L=Math.hypot(...v)
 assert.equal(droneHit(s,o,v.map(c=>c/L))[1],'lens')
 assert.ok(DRONE.rotor>DRONE.body*4&&DRONE.lens>DRONE.rotor)
})

test('Drohne stürzt ab und startet neu',()=>{
 const {s,p}=setup(14,-8)
 s.owner='a';Object.assign(s.drone,{mode:'patrol',x:14,z:-14,y:DRONE.alt-.75,h:0})
 p.rounds=99;p.mag=99;p.y=-.75
 let n=0
 for(let i=0;i<40&&s.drone.mode!=='down';i++){
  const q=s.drone,o=[14,-.75+1.58,-8],t=[q.x+.62,q.y+.08,q.z-.62],v=t.map((c,k)=>c-o[k]),L=Math.hypot(...v)
  const d=v.map(c=>c/L),yaw=Math.atan2(-d[0],-d[2]),pitch=Math.asin(d[1])
  if(fire(s,'a',{yaw,pitch,ads:true}))n++
  run(s,.25);s.drone.x=14;s.drone.z=-14;s.drone.h=0
 }
 assert.equal(s.drone.mode,'down');assert.ok(n>=3,'braucht mehrere Treffer: '+n)
 run(s,3);assert.ok(s.drone.y<height0(s)+.5,'liegt am Boden')
 run(s,DRONE.down);assert.notEqual(s.drone.mode,'down');assert.equal(s.drone.hp,DRONE.back);assert.equal(s.drone.boots,1)
})

test('Alte Spielstände ohne Drohne und Alarm laufen weiter',()=>{
 const s=initial();delete s.drone;delete s.alert
 s.players.a={...spawn()}
 tick(s,.05)
 assert.equal(s.drone.mode,'dock');assert.equal(s.alert.lv,0)
})
