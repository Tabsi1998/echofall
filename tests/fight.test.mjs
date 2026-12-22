import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,spawn,tick,interact,sees,clear,solid,route,FIGHT,R_BOT} from '../src/sim.ts'
import {ground,GROUND_LOUD} from '../src/audio/zones.ts'
// Wächter im Gleisfeld westlich der abgestellten Wagen, Blick nach Westen auf den Bahnsteig
const setup=(px,pz,bx=5.8,bz=3)=>{
 const s=initial(),p=s.players.a={...spawn(),x:px,z:pz,y:px<-3?0:-.75}
 Object.assign(s.bot,{x:bx,z:bz,h:Math.atan2(px-bx,pz-bz)})
 return {s,p}
}
const run=(s,seconds,each=()=>{})=>{for(let i=0;i<seconds/.05;i++){tick(s,.05);each(i*.05+.05)}}

test('Sichtlinie: Wagen, Wände und Stützen decken, Bänke nicht',()=>{
 const s=initial()
 assert.ok(clear(s,5,0,-3.5,0),'freies Gleisfeld')
 assert.ok(!clear(s,12.6,0,5,0),'abgestellte Wagen auf Gleis 3')
 assert.ok(!clear(s,12.6,-24,5,-24),'Güterwagen')
 assert.ok(!clear(s,0,2,-13,2),'Wand des Bahnhofsgebäudes')
 assert.ok(!clear(s,0,0,-6,0),'Stütze des Bahnsteigdachs genau dazwischen')
 assert.ok(clear(s,0,9.5,-8.6,9.5),'Bank deckt nicht')
 // Im Sichtkegel und in Reichweite, aber hinter den Wagen: unsichtbar
 const {s:t,p}=setup(5,0,12.6,0)
 assert.ok(!sees(t,p))
 t.bot.h=Math.PI;p.x=12.6;p.z=-8
 assert.ok(sees(t,p),'ohne Deckung im Kegel sichtbar')
})

test('Warnzeit: erst ausrichten und rund 0,8 s warnen, dann Salve',()=>{
 const {s,p}=setup(-4.2,3)
 let warnAt=0,shotAt=0,hpAtShot=0
 run(s,3.6,t=>{if(!warnAt&&s.bot.warn)warnAt=t;if(!shotAt&&s.bot.shot){shotAt=t;hpAtShot=p.hp}})
 assert.equal(s.bot.mode,'hunt')
 assert.ok(warnAt>0&&shotAt>0,'warnt und schießt')
 assert.ok(shotAt-warnAt>=FIGHT.warn-1e-6,'Warnzeit '+(shotAt-warnAt))
 assert.ok(shotAt-warnAt<FIGHT.warn+.1)
 assert.equal(s.bot.warn,s.bot.warn|0)
 // Vor der ersten Kugel kein Schaden
 assert.ok(hpAtShot>=100-FIGHT.damage)
 // Nach einer Salve folgt eine Pause, dann eine neue Warnung
 assert.ok(s.bot.warn>=2,'neue Warnung vor der nächsten Salve: '+s.bot.warn)
})

test('Kein Schaden hinter Deckung: keine Warnung, Kugeln einer laufenden Salve schlagen in der Deckung ein',()=>{
 const {s,p}=setup(5,0,12.6,0)
 Object.assign(s.bot,{mode:'hunt',seen:5,tx:5,tz:0})
 run(s,3)
 assert.equal(s.bot.warn,0);assert.equal(s.bot.shot,0);assert.equal(p.hp,100)
 // Salve beginnt, Ziel springt gerade hinter den Wagen: alles trifft die Deckung
 const {s:t,p:q}=setup(5,0,12.6,0)
 Object.assign(t.bot,{burst:FIGHT.shots,gap:0,target:'a',hold:false})
 run(t,1)
 assert.equal(t.bot.shot,FIGHT.shots)
 assert.ok(t.bot.shots.every(k=>k.k==='cover'&&k.x>7&&k.x<10.6),JSON.stringify(t.bot.shots))
 assert.equal(q.hp,100)
})

test('Treffer hängen von Abstand und Bewegung ab, gleicher Seed rechnet gleich',()=>{
 const rate=(d,speed,seed=7)=>{
  const {s,p}=setup(5.8-d,-5,5.8,-5);s.seed=seed;p.hp=1e6;p.x=Math.max(-8.5,p.x)
  let dir=1
  run(s,90,()=>{if(speed){p.z+=dir*speed*.05;if(Math.abs(p.z+5)>6)dir=-dir}})
  return {shots:s.bot.shot,hits:(1e6-p.hp)/FIGHT.damage}
 }
 const near=rate(7,0),far=rate(14,0),run14=rate(14,6)
 const r=x=>x.hits/x.shots
 assert.ok(near.shots>60&&far.shots>60,'feuert regelmäßig: '+near.shots+'/'+far.shots)
 assert.ok(r(near)>r(far)&&r(far)>r(run14),'nah '+r(near).toFixed(2)+' > fern '+r(far).toFixed(2)+' > rennend '+r(run14).toFixed(2))
 assert.ok(r(near)<.9&&r(run14)>.05)
 assert.deepEqual(rate(10,0,3),rate(10,0,3))
})

test('Mission bleibt schaffbar: im Freien übersteht man über 10 s, der Impuls stoppt das Feuer',()=>{
 const {s,p}=setup(-4.2,3)
 let dead=0;run(s,10,t=>{if(!dead&&p.hits)dead=t})
 assert.equal(dead,0,'stehend auf 10 m nach '+dead+' s ausgeschaltet')
 assert.ok(p.hp<100,'wurde aber getroffen')
 // ECHO-Impuls aus 10 m: 5 s kein Schuss
 p.energy=100;s.freeze=0
 assert.ok(interact(s,'a','pulse'))
 const shots=s.bot.shot;run(s,4.9)
 assert.equal(s.bot.shot,shots)
 // Nach dem Ausschalten: kurzer Schutz am Startpunkt
 const {s:u,p:q}=setup(-4.2,3);q.hp=1;run(u,3)
 assert.equal(q.hits,1);assert.ok(q.shield>0&&q.hp===100);assert.ok(!sees(u,q))
})

test('Tritt nur ganz nah, Abstand halten statt hinlaufen',()=>{
 const {s,p}=setup(-1,3,4,3)
 let closest=1e9;run(s,2,()=>{closest=Math.min(closest,Math.hypot(p.x-s.bot.x,p.z-s.bot.z))})
 assert.ok(closest>=4.9,'weicht zurück statt näherzukommen: '+closest)
 assert.ok(p.hp>100-FIGHT.kickDamage||s.bot.shot>0,'kein Tritt auf 5 m')
 const {s:t,p:q}=setup(5.8,5.5,5.8,3)
 tick(t,.05);assert.equal(q.hp,100-FIGHT.kickDamage)
})

test('Wächter läuft weder auf Patrouille noch bei Jagd und Suche durch Requisiten (#86)',()=>{
 const inside=s=>solid(s,s.bot.x,s.bot.z,R_BOT-.01)
 // Patrouille: zwei volle Runden
 const s=initial();s.bot.hold=false
 const wps=new Set();run(s,260,()=>{assert.ok(!inside(s),'Patrouille bei '+s.bot.x.toFixed(2)+','+s.bot.z.toFixed(2));wps.add(s.bot.wp)})
 assert.equal(wps.size,route.length,'erreicht alle Wegpunkte')
 // Jagd: letzter Sichtpunkt auf der anderen Seite der Wagen, er muss außen herum
 const t=initial();Object.assign(t.bot,{x:12.6,z:10,h:-Math.PI/2,mode:'hunt',seen:60,tx:3,tz:10})
 let reached=0
 run(t,45,time=>{assert.ok(!inside(t),'Jagd bei '+t.bot.x.toFixed(2)+','+t.bot.z.toFixed(2));if(!reached&&Math.hypot(t.bot.x-3,t.bot.z-10)<2)reached=time})
 assert.ok(reached>0,'kommt um die Wagen herum, steht bei '+t.bot.x.toFixed(1)+','+t.bot.z.toFixed(1))
 // Suche zu einem unerreichbaren Punkt (Bahnsteig): bleibt im Gleisfeld und kehrt zur Patrouille zurück
 const u=initial();Object.assign(u.bot,{x:12.6,z:-20,mode:'search',look:12,tx:-6,tz:-20})
 run(u,14,()=>assert.ok(!inside(u)&&u.bot.x>=-2.2))
 assert.equal(u.bot.mode,'patrol')
})

test('Kein Tritt durch eine Stütze hindurch',()=>{
 const {s,p}=setup(-4.55,0,-2.2,0)
 assert.ok(!clear(s,s.bot.x,s.bot.z,p.x,p.z),'Stütze steht dazwischen')
 tick(s,.05)
 assert.equal(p.hp,100)
})

test('Untergrund im Gehör (#26): auf Metall hört er einen weiter als auf Schotter',()=>{
 const s=initial(),b=s.bot
 Object.assign(b,{x:5.2525,z:2.5,h:Math.PI,hold:true}) // schaut weg, 7,5 m entfernt
 const p=s.players.a={...spawn(),x:5.2525,z:10,y:-.75,v:0}
 assert.equal(ground(p.x,p.z),'metal')
 assert.equal(sees(s,p),true,'auf der Schiene gehört')
 Object.assign(p,{x:6.6});b.x=6.6
 assert.equal(ground(p.x,p.z),'gravel')
 assert.equal(sees(s,p),false,'im Schotter nicht gehört')
 assert.ok(7.5>FIGHT.hear&&7.5<FIGHT.hear*GROUND_LOUD.metal)
})
