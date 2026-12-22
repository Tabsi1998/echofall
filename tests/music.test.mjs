import test from 'node:test'
import assert from 'node:assert/strict'
import {SCORE,MIX,LAYERS,create,step,want,nextAt,changeAt,fadeFor,beat,bar,loopLength} from '../src/audio/score.ts'

// Spielt dt-Schritte, bis die Zeit um ist; gibt die zuletzt gewünschte Stufe zurück
const run=(st,seconds,mode,held=false,dt=.1)=>{let l;for(let t=0;t<seconds-1e-9;t+=dt)l=step(st,dt,mode,held,()=>.5);return l}

test('Takt: 96 BPM, 4/4, Schleife 20 s; Grenzen liegen auf Schlag bzw. Takt',()=>{
 assert.equal(beat(),.625);assert.equal(bar(),2.5);assert.equal(loopLength(),20)
 assert.equal(nextAt(10,10,bar()),10,'genau auf der Grenze gilt sie')
 assert.equal(nextAt(10.1,10,bar()),12.5);assert.equal(nextAt(12.4,10,bar()),12.5)
 assert.equal(nextAt(5,10,bar()),10,'vor dem Start: Start der Schleifen')
 assert.ok(Math.abs(nextAt(10+1e-12,10,bar())-10)<1e-9,'Rundungsrest springt nicht einen Takt weiter')
 assert.equal(changeAt(10.1,10,1,3),10.625,'in den Kampf auf den nächsten Schlag')
 assert.equal(changeAt(10.1,10,3,2),12.5,'aus dem Kampf auf den nächsten Takt')
 assert.equal(changeAt(10.1,10,1,2),12.5,'Spannung auf den nächsten Takt')
})
test('Zustand des Wächters bestimmt die Stufe',()=>{
 assert.equal(want('hunt'),3);assert.equal(want('search'),2);assert.equal(want('patrol'),1);assert.equal(want('down'),1)
 for(const l of [0,1,2,3])for(const k of LAYERS)assert.ok(MIX[l][k]>=0&&MIX[l][k]<=1)
 assert.ok(LAYERS.every(k=>MIX[0][k]===0),'Stufe 0 ist echte Stille')
 assert.ok(MIX[3].combat===1&&MIX[2].combat===0&&MIX[1].tension===0)
})
// Läuft, bis die Stufe wechselt; gibt die vergangene Zeit zurück
const until=(st,mode,level,max=600,dt=.1)=>{let t=0;while(step(st,dt,mode,false,()=>.5)!==level){t+=dt;if(t>max)return Infinity}return t+dt}
test('Stille als Mittel: erst still, dann Erkunden, dann wieder Pause',()=>{
 const st=create()
 assert.ok(Math.abs(until(st,'patrol',1)-SCORE.lead)<.2,'zum Start schweigt die Musik, dann setzt das Erkunden ein')
 assert.ok(Math.abs(until(st,'patrol',0)-SCORE.explore)<.2,'nach einer Weile wieder Stille')
 const pause=SCORE.silence[0]+.5*(SCORE.silence[1]-SCORE.silence[0])
 assert.ok(Math.abs(until(st,'patrol',1)-pause)<.2,'und nach der Pause kommt es zurück')
})
test('Erkunden → Spannung → Kampf → Ruhe → Stille',()=>{
 const st=create();run(st,SCORE.lead+1,'patrol')
 assert.equal(run(st,1,'search'),2);assert.equal(run(st,1,'hunt'),3)
 assert.equal(run(st,1,'search'),2,'Ziel verloren: Spannung')
 assert.equal(run(st,1,'patrol'),1,'Entwarnung: Erkunden klingt nach')
 assert.equal(run(st,SCORE.settle-2,'patrol'),1)
 assert.equal(run(st,3,'patrol'),0,'nach dem Ausklang wird es still')
 assert.equal(run(st,1,'hunt'),3,'auch aus der Stille heraus kommt der Kampf sofort')
})
test('Pause und Ende: Musik schweigt, der Faden bleibt',()=>{
 const st=create();run(st,SCORE.lead+1,'patrol');run(st,1,'hunt')
 assert.equal(run(st,30,'hunt',true),0)
 assert.equal(run(st,.1,'hunt'),3,'nach der Pause geht es weiter')
 const calm=create();run(calm,SCORE.lead+10,'patrol');const before=calm.play
 run(calm,20,'patrol',true);assert.equal(calm.play,before,'in der Pause läuft die Zeit des Erkundens nicht weiter')
})
test('Blenden: hinauf zügig, hinab langsam, der Kampf setzt fast sofort ein',()=>{
 for(const k of LAYERS)assert.ok(fadeFor(k,true)<fadeFor(k,false))
 assert.ok(fadeFor('combat',true)<=.25)
})
