import test from 'node:test'
import assert from 'node:assert/strict'
import {ANIM,breath,walk,pulse,scan,holster,zero} from '../src/actors/poses.ts'

// Ego-Arme (#24): Bewegungskurven
const big=p=>Math.max(...Object.values(p).map(Math.abs))
const keys=Object.keys(zero())
test('Impuls, Scan und Wegstecken beginnen und enden in Ruhe',()=>{
 for(const f of [pulse,scan,holster]){assert.deepEqual(f(0),zero());assert.deepEqual(f(1),zero());assert.ok(big(f(.3))>0)}
})
test('Kurven springen nicht (außer beim Tausch unten außer Sicht)',()=>{
 for(const [name,f] of [['pulse',pulse],['scan',scan],['holster',holster]]){
  let prev=f(0)
  for(let u=.005;u<=1.0001;u+=.005){
   const p=f(Math.min(1,u))
   for(const k of keys){const jump=Math.abs(p[k]-prev[k]);if(!(name==='holster'&&Math.abs(u-.5)<.006))assert.ok(jump<.06,name+' '+k+' bei '+u.toFixed(3)+': '+jump)}
   prev=p
  }
 }
})
test('Wegstecken: Gerät verschwindet nach unten, Pistole kommt von unten mit erhobener Mündung',()=>{
 assert.ok(holster(.45).y<-.15);assert.ok(holster(.55).y<-.15)
 assert.ok(holster(.6).rx>0,'Mündung zeigt beim Ziehen erst nach oben')
 assert.ok(holster(.4).rz<0,'Display dreht zum Körper')
})
test('Scan schwenkt von links nach rechts, Impuls stößt nach vorn',()=>{
 assert.ok(scan(.25).ry>0&&scan(.75).ry<0)
 assert.ok(scan(.5).y>.03,'Gerät hebt sich')
 assert.ok(pulse(.18).z<-.04,'Stoß nach vorn')
 assert.ok(ANIM.scan>ANIM.pulse)
})
test('Atmen ist ruhig, nach dem Rennen tiefer; Laufen wächst mit dem Tempo',()=>{
 const amp=(puff)=>Math.max(...Array.from({length:200},(_,i)=>Math.abs(breath(i*.05,puff).y)))
 assert.ok(amp(0)>.001&&amp(0)<.003);assert.ok(amp(1)>amp(0)*2)
 assert.ok(big(walk(1.3,0))===0)
 const sway=k=>Math.max(...Array.from({length:100},(_,i)=>Math.abs(walk(i*.13,k).x)))
 assert.ok(sway(2)>sway(1)&&sway(1)>0)
 assert.ok(walk(0,2).y<walk(0,1).y,'beim Rennen tiefer')
})
