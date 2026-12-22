import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,spawn,tick,interact,fire,sees,zoneHit,near,GUN,FIGHT} from '../src/sim.ts'
// Spieler im Gleisfeld, Maschine 12 m noerdlich davon. face: wohin die Maschine schaut (Standard: zum Spieler)
const setup=(face=0)=>{
 const s=initial(),p=s.players.a={...spawn(),x:5,z:10,y:-.75}
 Object.assign(s.bot,{x:5,z:-2,h:face,hold:true})
 return {s,p}
}
// Blickrichtung vom Auge des Spielers auf einen Punkt (Kamera: yaw 0 schaut nach -z, pitch nach oben positiv)
const at=(p,x,y,z)=>{const dx=x-p.x,dz=z-p.z;return {yaw:Math.atan2(-dx,-dz),pitch:Math.atan2(y-(p.y+GUN.eye),Math.hypot(dx,dz)),ads:true}}
const run=(s,seconds)=>{for(let i=0;i<seconds/.05;i++)tick(s,.05)}
const last=s=>s.fire.at(-1)

test('Schuss kostet eine Patrone, die Schussfolge ist begrenzt',()=>{
 const {s,p}=setup()
 assert.equal(fire(s,'a',{yaw:0,pitch:0}),true)
 assert.equal(p.mag,GUN.mag-1)
 assert.equal(fire(s,'a',{yaw:0,pitch:0}),false,'sofort danach noch gesperrt')
 run(s,GUN.gap+.05)
 assert.equal(fire(s,'a',{yaw:0,pitch:0}),true)
 assert.equal(s.fired,2);assert.equal(s.fire.length,2)
})

test('Leeres Magazin schiesst nicht, Nachladen fuellt aus der Reserve',()=>{
 const {s,p}=setup()
 p.mag=0
 assert.equal(fire(s,'a',{yaw:0,pitch:0}),false)
 assert.equal(interact(s,'a','reload'),true)
 assert.equal(interact(s,'a','reload'),false,'laeuft schon')
 run(s,GUN.reload-.2);assert.equal(p.mag,0,'noch nicht fertig')
 assert.equal(fire(s,'a',{yaw:0,pitch:0}),false,'waehrend des Nachladens gesperrt')
 run(s,.3)
 assert.equal(p.mag,GUN.mag);assert.equal(p.rounds,GUN.rounds-GUN.mag)
 p.mag=5;p.rounds=2;interact(s,'a','reload');run(s,GUN.reload+.1)
 assert.equal(p.mag,7);assert.equal(p.rounds,0,'nur was noch da ist')
 assert.equal(interact(s,'a','reload'),false,'ohne Reserve kein Nachladen')
 p.mag=GUN.mag;p.rounds=5
 assert.equal(interact(s,'a','reload'),false,'volles Magazin')
})

test('Ungueltige Richtung wird abgelehnt',()=>{
 const {s,p}=setup()
 assert.equal(fire(s,'a',{yaw:NaN,pitch:0}),false)
 assert.equal(fire(s,'a',null),false)
 assert.equal(fire(s,'x',{yaw:0,pitch:0}),false)
 assert.equal(p.mag,GUN.mag)
})

test('Zonen: Sensor blendet, Gelenk bremst, Panzerung prallt ab, Kuehler nur von hinten',()=>{
 // Maschine schaut zum Spieler (nach +z): Sensor vorn rechts oben
 let {s,p}=setup(0)
 fire(s,'a',at(p,5.55,-.75+3.95,-2+1.8))
 assert.equal(last(s).k,'sensor');assert.equal(s.bot.hp,GUN.hp-GUN.sensor);assert.ok(s.bot.blind>0)
 assert.ok(s.bot.stagger>0,'taumelt')
 ;({s,p}=setup(0))
 fire(s,'a',at(p,5,-.75+3.5,-2))
 assert.equal(last(s).k,'plate');assert.equal(s.bot.hp,GUN.hp-GUN.plate);assert.equal(s.bot.stagger,0,'Panzerung: kein Taumeln')
 ;({s,p}=setup(0))
 fire(s,'a',at(p,6.5,-.75+1.2,-2))
 assert.equal(last(s).k,'joint');assert.ok(s.bot.slow>0)
 // Von vorn ist der Kuehler verdeckt, von hinten offen
 ;({s,p}=setup(0))
 fire(s,'a',at(p,5,-.75+3.75,-3.55))
 assert.notEqual(last(s).k,'cooler')
 ;({s,p}=setup(Math.PI))
 fire(s,'a',at(p,5,-.75+3.75,-2+1.55))
 assert.equal(last(s).k,'cooler');assert.equal(s.bot.hp,GUN.hp-GUN.cooler)
})

test('Deckung, Boden und Luft fangen die Kugel ab',()=>{
 const {s,p}=setup()
 // Wagen auf Gleis 3 liegen oestlich (x 7,5..10,5)
 fire(s,'a',{yaw:-Math.PI/2,pitch:0,ads:true})
 assert.equal(last(s).k,'cover');assert.ok(Math.abs(last(s).x-7.5)<.2)
 run(s,.3);fire(s,'a',{yaw:Math.PI,pitch:-.5,ads:true})
 assert.equal(last(s).k,'ground');assert.ok(Math.abs(last(s).y+.75)<.3)
 run(s,.3);fire(s,'a',{yaw:Math.PI,pitch:.8,ads:true})
 assert.equal(last(s).k,'air')
 assert.equal(s.bot.hp,GUN.hp)
 // Maschine hinter den Wagen: kein Treffer
 Object.assign(s.bot,{x:12.6,z:10});run(s,.3)
 fire(s,'a',at(p,12.6,2.5,10))
 assert.equal(last(s).k,'cover')
})

test('Geblendet sieht er nichts, danach wieder',()=>{
 const {s,p}=setup(0)
 s.bot.hold=false
 assert.ok(sees(s,p))
 fire(s,'a',at(p,5.55,-.75+3.95,-2+1.8))
 assert.ok(!sees(s,p))
 const shots=s.bot.shot
 run(s,GUN.blind-.2);assert.equal(s.bot.shot,shots,'kein Schuss, solange er blind ist')
 p.x=5;p.z=10;run(s,.4)
 assert.ok(s.bot.blind===0)
})

test('Der Knall lockt ihn an',()=>{
 const {s,p}=setup(Math.PI) // schaut weg
 Object.assign(s.bot,{z:-12,hold:false});p.z=12 // 24 m entfernt: ausser Sicht, aber in Hoerweite
 assert.ok(!sees(s,p))
 fire(s,'a',{yaw:Math.PI,pitch:.8})
 assert.equal(s.bot.mode,'search');assert.equal(s.bot.tx,p.x);assert.equal(s.bot.tz,p.z)
})

test('Genug Treffer legen ihn still, nach der Pause startet er neu',()=>{
 const {s,p}=setup(Math.PI)
 p.rounds=99
 let n=0
 while(s.bot.mode!=='down'&&n<10){fire(s,'a',at(p,5,-.75+3.75,-2+1.55));run(s,GUN.gap+.05);n++;if(p.mag===0){interact(s,'a','reload');run(s,GUN.reload+.1)}}
 assert.equal(n,Math.ceil(GUN.hp/GUN.cooler))
 assert.equal(s.bot.mode,'down');assert.equal(s.bot.hp,0)
 s.bot.hold=false
 const hp=p.hp;p.x=5;p.z=-1 // direkt vor seinen Fuessen
 run(s,3);assert.equal(p.hp,hp,'kein Tritt, kein Schuss')
 assert.equal(interact(s,'a','pulse'),false,'Impuls wirkt auf die stille Maschine nicht')
 const struck=s.bot.struck;fire(s,'a',at(p,5,3,-2));assert.equal(s.bot.struck,struck,'weitere Treffer zaehlen nicht')
 p.x=-6;p.z=20;p.y=0
 run(s,GUN.down)
 assert.notEqual(s.bot.mode,'down');assert.equal(s.bot.hp,GUN.back);assert.equal(s.bot.boots,1)
})

test('Nach dem Ausfall bleibt die Munition, wie sie war',()=>{
 const {s,p}=setup(0)
 s.bot.hold=false;p.mag=3;p.rounds=5;p.hp=1;p.x=5;p.z=-1
 run(s,1)
 assert.equal(p.hits,1);assert.equal(p.mag,3);assert.equal(p.rounds,5)
})

test('Munitionsschachtel im Depot: nur von innen, einmal',()=>{
 const {s,p}=setup()
 s.open=true;p.x=-4.3;p.z=-43.3;p.y=0
 assert.equal(near(s,p),'','nicht durch die Wand')
 p.x=-7.2
 assert.equal(near(s,p),'ammo')
 assert.equal(interact(s,'a','ammo'),true);assert.equal(p.rounds,GUN.rounds+GUN.box)
 assert.equal(near(s,p),'')
})

test('Alte Spielstaende ohne Waffe bekommen sie nachgereicht',()=>{
 const s=initial();s.players.a={...spawn()}
 for(const k of ['mag','rounds','reload','gun'])delete s.players.a[k]
 for(const k of ['hp','blind','slow','stagger','down','struck','zone','boots'])delete s.bot[k]
 delete s.fire;delete s.fired
 tick(s,.05)
 assert.equal(s.players.a.mag,GUN.mag);assert.equal(s.bot.hp,GUN.hp);assert.deepEqual(s.fire,[])
 assert.equal(fire(s,'a',{yaw:0,pitch:0}),true)
})

test('Dämpfer: der Wächter hört den Schuss nur aus der Nähe (#19)',()=>{
 for(const quiet of [false,true]){
  const {s,p}=setup(Math.PI);s.bot.mode='patrol';p.z=16 // 18 m entfernt
  assert.ok(Math.hypot(p.x-s.bot.x,p.z-s.bot.z)>GUN.quiet&&Math.hypot(p.x-s.bot.x,p.z-s.bot.z)<GUN.loud)
  assert.equal(fire(s,'a',{yaw:Math.PI,pitch:-.5,quiet}),true)
  assert.equal(s.bot.mode,quiet?'patrol':'search','quiet='+quiet)
 }
})
