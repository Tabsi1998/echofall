import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,spawn,tick,sees,senses,setSky,climate,daylight,SKY,WEATHER,NEXT,FIGHT,GUN,fire} from '../src/sim.ts'
const run=(s,seconds)=>{for(let i=0;i<seconds/.5;i++)tick(s,.5)}

test('Uhr läuft: ein Tag dauert SKY.day Sekunden, Start in der Dämmerung',()=>{
 const s=initial()
 assert.equal(s.sky.hour,SKY.start)
 assert.ok(daylight(SKY.start)<.1,'Dämmerungsrest, kein Tag')
 assert.ok(daylight(12)>.99&&daylight(0)===0)
 run(s,SKY.day/4)
 assert.ok(Math.abs(s.sky.hour-(SKY.start+6)%24)<.01,'6 h später: '+s.sky.hour)
 run(s,SKY.day*3/4)
 assert.ok(Math.abs(s.sky.hour-SKY.start)<.01,'nach einem Tag wieder Startzeit')
})

test('Wetter wechselt nur entlang NEXT, weich überblendet, gleich bei gleichem Seed',()=>{
 const a=initial(),b=initial(),seen=new Set()
 let prev=a.sky.kind
 for(let i=0;i<SKY.day*2/.5;i++){
  tick(a,.5);tick(b,.5)
  const w=a.sky
  if(w.kind!==prev){assert.ok(NEXT[prev].includes(w.kind),prev+' → '+w.kind);assert.equal(w.mix,.5/SKY.blend);prev=w.kind}
  for(const k of ['rain','fog','cloud','storm'])assert.ok(w[k]>=0&&w[k]<=1)
  seen.add(w.kind)
 }
 assert.ok(seen.size>=3,'mehrere Wetter in zwei Tagen: '+[...seen])
 assert.deepEqual(a.sky,b.sky,'Koop: Server und jeder Takt rechnen dasselbe')
 // Übergang ist stetig: kein Sprung größer als ein Takt erlaubt
 const s=initial();setSky(s,undefined,'clear');s.sky.left=0;let last=s.sky.rain
 for(let i=0;i<SKY.blend*2/.5;i++){tick(s,.5);assert.ok(Math.abs(s.sky.rain-last)<.1);last=s.sky.rain}
})

test('Wetter berührt den Kampf-Zufall nicht',()=>{
 const a=initial(),b=initial();delete b.sky
 run(a,30);run(b,30)
 assert.equal(a.seed,b.seed)
 assert.ok(b.sky&&Number.isFinite(b.sky.hour),'alter Spielstand bekommt Himmel')
})

test('Sinne: Normalfall 1, Nebel und Nacht kürzen die Sicht, Tag verlängert sie, Regen dämpft das Gehör',()=>{
 const s=initial()
 assert.deepEqual(senses(s),{sight:1,hear:1})
 assert.deepEqual(senses({}),{sight:1,hear:1})
 setSky(s,12,'clear');const day=senses(s)
 assert.ok(day.sight>1.2&&day.hear>1.2,JSON.stringify(day))
 setSky(s,1,'fog');const night=senses(s)
 assert.ok(night.sight<.6,JSON.stringify(night))
 setSky(s,22,'storm');const storm=senses(s)
 assert.ok(storm.hear<1&&storm.sight<1,JSON.stringify(storm))
})

test('Nebel in der Nacht: aus 15 m sieht er einen nicht mehr, im Regen der Dämmerung schon',()=>{
 const put=(hour,kind)=>{const s=initial(),p=s.players.a={...spawn(),x:1.8,z:-1,y:-.75};Object.assign(s.bot,{x:1.8,z:-16,h:0});setSky(s,hour,kind);return {s,p}}
 const dusk=put(SKY.start,'rain');assert.ok(sees(dusk.s,dusk.p))
 const fog=put(2,'fog');assert.ok(!sees(fog.s,fog.p))
 const noon=put(12,'clear');noon.p.z=4.5;assert.ok(sees(noon.s,noon.p),'mittags reicht die Sicht über '+FIGHT.sight+' m')
})

test('Schussknall: im Gewitter hört er ihn auf kürzere Strecke',()=>{
 const shotAt=(kind,dz)=>{const s=initial(),p=s.players.a={...spawn(),x:1.8,z:-14+dz,y:-.75,yaw:0};Object.assign(s.bot,{x:1.8,z:-14,h:Math.PI,mode:'patrol'});setSky(s,undefined,kind);fire(s,'a',{yaw:0,pitch:.3,ads:false});return s.bot.mode}
 const d=GUN.loud*.95
 assert.equal(shotAt('rain',d),'search')
 assert.equal(shotAt('storm',d),'patrol')
})

test('setSky: feste Zeit und festes Wetter für Prüfbilder',()=>{
 const s=initial()
 setSky(s,25,'storm')
 assert.equal(s.sky.hour,1);assert.equal(s.sky.kind,'storm');assert.equal(s.sky.storm,1);assert.equal(s.sky.mix,1)
 setSky(s,undefined,'quatsch');assert.equal(s.sky.kind,'storm')
 assert.equal(Object.keys(WEATHER).length,5)
 assert.ok(climate().kind==='rain')
})
