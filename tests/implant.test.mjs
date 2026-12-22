import test from 'node:test'
import assert from 'node:assert/strict'
import {IMPLANT,implant,step,pressure,flicker} from '../src/implant.ts'

const run=(st,e,sec,dt=.05)=>{for(let t=0;t<sec;t+=dt)step(st,e,dt);return st}
test('Störung: nah und in der Jagd stark, weit weg oder außer Betrieb keine',()=>{
 assert.equal(pressure(40,'hunt'),0);assert.equal(pressure(5,'down'),0)
 assert.ok(pressure(5,'hunt')>pressure(5,'patrol'));assert.ok(pressure(5,'hunt')>pressure(20,'hunt'))
 const st=run(implant(),{dist:4,mode:'hunt',x:0,z:0},2);assert.ok(st.noise>.7,'steigt schnell: '+st.noise)
 run(st,{dist:60,mode:'patrol',x:0,z:0},6);assert.ok(st.noise<.05,'klingt ab: '+st.noise)
})
test('Treffer stört kurz, auch ohne Maschine in der Nähe',()=>{
 const st=implant();step(st,{dist:80,mode:'patrol',hurt:true,x:0,z:0},.05);run(st,{dist:80,mode:'patrol',x:0,z:0},.3)
 assert.ok(st.noise>.3);run(st,{dist:80,mode:'patrol',x:0,z:0},6);assert.ok(st.noise<.05)
})
test('Falsche Ziele: erscheinen bei Störung neben Jonas und verschwinden wieder',()=>{
 const st=implant(3),e={dist:5,mode:'hunt',x:10,z:-4};let seen=null
 for(let t=0;t<20&&!seen;t+=.05){step(st,e,.05);if(st.ghost)seen={...st.ghost}}
 assert.ok(seen,'kein falsches Ziel');const d=Math.hypot(seen.x-10,seen.z+4)
 assert.ok(d>=IMPLANT.ghostNear[0]-1e-9&&d<=IMPLANT.ghostNear[1]+1e-9,'Abstand '+d)
 run(st,e,IMPLANT.ghostLife+.1);assert.ok(!st.ghost||st.ghost.t>IMPLANT.ghostLife-.2,'altes Ziel bleibt nicht stehen')
})
test('Traumbild bei starker Störung, höchstens alle 40 s',()=>{
 const st=implant(5),e={dist:3,mode:'hunt',x:0,z:0};let n=0,was=0
 for(let t=0;t<70;t+=.05){step(st,e,.05);if(st.dream>0&&!was)n++;was=st.dream}
 assert.ok(n>=1&&n<=2,'Traumbilder: '+n)
})
test('Tod: Traumbild mit Stimme, danach normal weiter; abgeschaltete Störungen ohne Flackern',()=>{
 const st=implant(9);step(st,{dist:3,mode:'hunt',dead:true,x:0,z:0},.05)
 assert.ok(st.death>0&&st.line>=1&&st.line<=IMPLANT.lines&&st.kind>=1&&st.kind<=IMPLANT.dreams);assert.equal(st.ghost,null)
 run(st,{dist:60,mode:'patrol',x:0,z:0},IMPLANT.death+.1);assert.equal(st.death,0)
 const off=run(implant(),{dist:3,mode:'hunt',on:false,x:0,z:0},20);assert.equal(off.noise,0);assert.equal(off.ghost,null);assert.equal(off.dream,0)
 assert.deepEqual(flicker(off,.01,.01),{alpha:1,shift:0})
})
test('Gleicher Zufallswert, gleicher Ablauf',()=>{
 const a=run(implant(11),{dist:4,mode:'hunt',x:0,z:0},30),b=run(implant(11),{dist:4,mode:'hunt',x:0,z:0},30)
 assert.deepEqual(a,b)
})
test('Stimme und Klänge des Implantats liegen vor, jede Zeile hat Text',async()=>{
 const {default:de}=await import('../src/text/de.ts'),{existsSync}=await import('node:fs')
 for(let i=1;i<=IMPLANT.lines;i++){assert.ok(de['line.morpheus.death_'+i]);assert.ok(existsSync(`public/assets/audio/morpheus_death_${i}.ogg`))}
 for(const f of ['implant_glitch','implant_dream'])assert.ok(existsSync(`public/assets/audio/${f}.ogg`))
 assert.ok(IMPLANT.death<4,'Traumbild kürzer als der Schutz nach dem Ausschalten (FIGHT.shield)')
})
