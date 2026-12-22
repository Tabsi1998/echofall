import test from 'node:test'
import assert from 'node:assert/strict'
import {menuScene,CAMERA} from '../src/menu.ts'
import {lightning} from '../src/world/lightning.ts'
import {zone} from '../src/audio/zones.ts'

test('Menü-Kamera steht unter dem Bahnsteigdach und bleibt in engen Grenzen',()=>{
 const m=menuScene()
 assert.equal(zone(CAMERA.pos[0],CAMERA.pos[2]),'roof')
 for(const [mx,my] of [[0,0],[1,1],[-1,-1],[5,-5]]){
  m.point(mx,my)
  for(let t=0;t<200;t+=3.7){
   const s=m.shot(t)
   assert.ok(Math.abs(s.pos[0]-CAMERA.pos[0])<.45&&Math.abs(s.pos[1]-CAMERA.pos[1])<.1&&Math.abs(s.pos[2]-CAMERA.pos[2])<.75,'Kamera bei t='+t)
   assert.equal(zone(s.pos[0],s.pos[2]),'roof')
   assert.equal(s.fov,CAMERA.fov)
  }
 }
})
test('Maus wird geglättet statt zu springen',()=>{
 const m=menuScene();m.point(0,0);m.shot(0);m.point(1,0)
 const a=m.shot(0,.05).look[0],b=m.shot(0,.05).look[0]
 assert.ok(a>CAMERA.look[0]&&a<CAMERA.look[0]+.2&&b>a)
})
test('Wächter pendelt im Gleisfeld, ohne den Bahnsteig zu betreten',()=>{
 const m=menuScene();let min=1e9,max=-1e9,turns=0,dir=0
 for(let i=0;i<60*240;i++){
  const z=m.s.bot.z;m.step(1/60)
  const d=Math.sign(m.s.bot.z-z);if(d&&dir&&d!==dir)turns++;if(d)dir=d
  min=Math.min(min,m.s.bot.z);max=Math.max(max,m.s.bot.z)
  assert.ok(m.s.bot.x>0&&m.s.bot.x<4,'bleibt zwischen den Gleisen, x='+m.s.bot.x)
 }
 assert.ok(min<-30&&max>4&&max<10,'Strecke '+min+' bis '+max)
 assert.ok(turns>=4,'wendet mehrfach in 4 Minuten: '+turns)
 assert.equal(m.s.players.menu.hp,100)
})
test('Wetterleuchten: selten, kurz, meldet den Einschlag genau einmal',()=>{
 let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647
 const l=lightning(rnd,5);let strikes=0,lit=0,peak=0
 for(let i=0;i<60*600;i++){const f=l.update(1/60);if(l.struck)strikes++;if(f>.02)lit++;peak=Math.max(peak,f);assert.ok(f>=0&&f<=1)}
 assert.ok(strikes>=12&&strikes<=38,'Einschläge in 10 min: '+strikes)
 assert.ok(lit/60<strikes*1.2,'je Blitz unter 1,2 s hell')
 assert.ok(peak>.6)
 l.fixed=.5;assert.equal(l.update(1/60),.5);l.fixed=-1
})
test('Wetterleuchten: Blitz von Hand meldet sich im nächsten Frame (Blitzkanal, Donner)',()=>{
 const l=lightning(()=>.5,999)
 l.update(1/60);assert.equal(l.struck,false)
 l.strike(1);const f=l.update(1/60)
 assert.equal(l.struck,true,'struck im Frame nach strike()');assert.ok(f>.3,'hell: '+f)
 l.update(1/60);assert.equal(l.struck,false,'nur einmal gemeldet')
})
