import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,spawn,tick,interact,places} from '../src/sim.ts'
import {SEQ,cue,pose,cues,skippable,lastSay} from '../src/sequence.ts'
import de from '../src/text/de.ts'
const run=(s,seconds)=>{for(let i=0;i<Math.round(seconds/.05);i++)tick(s,.05)}
// Spieler am Tonband im Wartungsraum, Maschine fest im Süden
const atTape=()=>{const s=initial();s.players.a={...spawn(),x:places.tape[0],z:places.tape[1]+.5,y:0};Object.assign(s.bot,{x:12.6,z:31,hold:true});return s}

test('Start: das Tonband löst die Sequenz aus, im Takt und für alle (Zustand im Spielstand)',()=>{
 const s=atTape()
 run(s,.2);assert.equal(s.seq,null,'vorher läuft nichts')
 assert.ok(interact(s,'a','tape'))
 tick(s,.05)
 assert.equal(s.seq?.id,'tape');assert.ok(Math.abs(s.seq.at-s.time)<1e-9);assert.deepEqual(s.cut,['tape'])
 // Ein Mitspieler im Koop bekommt denselben Spielstand: gleicher Start, gleiche Zeit
 const copy=JSON.parse(JSON.stringify(s));run(copy,1);run(s,1);assert.deepEqual(copy.seq,s.seq)
})

test('Ende: nach ihrer Länge ist die Sequenz vorbei und startet nicht noch einmal',()=>{
 const s=atTape();interact(s,'a','tape');tick(s,.05)
 run(s,SEQ.tape.len-.3);assert.equal(s.seq?.id,'tape')
 run(s,.5);assert.equal(s.seq,null)
 run(s,3);assert.equal(s.seq,null);assert.deepEqual(s.cut,['tape'])
})

test('Kameraweg: beginnt und endet ohne Versatz (nahtlos), dazwischen geführt; Hände heben das Gerät',()=>{
 const a=pose('tape',0),m=pose('tape',2.5),e=pose('tape',SEQ.tape.len)
 assert.deepEqual([a.yaw,a.pitch,a.hands,a.done],[0,0,0,false])
 assert.ok(m.pitch<-.3&&m.hands===1&&!m.done,'Blick senkt sich zum Gerät')
 assert.deepEqual([e.yaw,e.pitch,e.hands,e.done],[0,0,0,true])
 // stetig: kleine Zeitschritte ändern den Blick nur wenig
 for(let t=0;t<SEQ.tape.len;t+=.02)assert.ok(Math.abs(pose('tape',t+.02).pitch-pose('tape',t).pitch)<.03,'Sprung bei '+t)
 assert.ok(pose('gibt.es.nicht',1).done)
})

test('Klänge und Untertitel kommen je einmal zu ihrer Zeit',()=>{
 let sound=[],say=[]
 for(let t=0;t<SEQ.tape.len+.5;t+=.05){const c=cues('tape',t,t+.05);sound.push(...c.sound);say.push(...c.say)}
 assert.deepEqual(sound,SEQ.tape.sound.map(c=>c[1]))
 assert.deepEqual(say,[['emma','line.emma.tape'],['system','line.system.veil_ready']])
 for(const [,,line] of SEQ.tape.say)assert.ok(line in de,line)
 assert.deepEqual(cues('tape',2,2),{sound:[],say:[]})
})

test('Überspringen erst ab dem zweiten Mal; die letzte Zeile (Freischaltung) bleibt',()=>{
 assert.ok(!skippable(null,'tape'));assert.ok(!skippable([],'tape'));assert.ok(!skippable('tape','tape'))
 assert.ok(skippable(['tape'],'tape'))
 assert.deepEqual(lastSay('tape',.5),['system','line.system.veil_ready'])
 assert.equal(lastSay('tape',SEQ.tape.len),undefined,'schon gesagt: nichts nachholen')
})

test('Alter Spielstand: schon gefundenes Band spielt keine Sequenz nach',()=>{
 const s=atTape();s.tape=true;delete s.cut;delete s.seq
 run(s,.5);assert.equal(s.seq??null,null);assert.deepEqual(s.cut,['tape'])
 // unbekannte Sequenz im Spielstand wird beendet
 s.seq={id:'weg',at:0};cue(s);assert.equal(s.seq,null)
})

test('Koop: während der Sequenz sind alle geschützt, der Wächter sieht und trifft niemanden',()=>{
 const s=atTape()
 // Mitspieler draußen, nah vor der Maschine (ohne Schutz würde sie ihn sehen und schießen)
 s.players.b={...spawn(),x:12.6,z:26,y:0};Object.assign(s.bot,{hold:false})
 interact(s,'a','tape');tick(s,.05)
 assert.equal(s.seq?.id,'tape')
 assert.ok(s.players.a.shield>=SEQ.tape.len-.1&&s.players.b.shield>=SEQ.tape.len-.1,'Schutz für alle')
 const hp=s.players.b.hp;run(s,SEQ.tape.len-.5)
 assert.equal(s.players.b.hp,hp,'Mitspieler bleibt unversehrt, solange die Sequenz läuft')
})
