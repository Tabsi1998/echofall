import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {HOLD,holdStep,idle,choiceKey,TALK,opening,gridChoices,FOUND} from '../src/live.ts'
import {initial,spawn,places,interact,near} from '../src/sim.ts'
import de from '../src/text/de.ts'

// Hält k für die Dauer secs in Schritten von dt; liefert Zahl der Abschlüsse und letzten Fortschritt
const run=(h,k,secs,dt=.05,down=true)=>{let done=0,v=0;for(let t=0;t<secs-1e-9;t+=dt){const r=holdStep(h,k,down,dt);h=r.h;v=r.v;if(r.done)done++}return {h,done,v}}
test('Halten: erst nach der vollen Dauer fertig, genau einmal',()=>{
 for(const k of Object.keys(HOLD)){
  const half=run(idle(),k,HOLD[k]/2)
  assert.equal(half.done,0,k);assert.ok(half.v>.4&&half.v<.6,k+' Fortschritt '+half.v)
  const full=run(idle(),k,HOLD[k]+.5)
  assert.equal(full.done,1,k+': weiterhalten löst nicht erneut aus')
 }
})
test('Halten: Loslassen bricht ab und setzt zurück',()=>{
 let {h}=run(idle(),'gate',1)
 const r=holdStep(h,'gate',false,.05)
 assert.equal(r.v,0);assert.equal(r.done,false);assert.deepEqual(r.h,idle())
 assert.equal(run(r.h,'gate',HOLD.gate-.2).done,0,'nach dem Loslassen beginnt es von vorn')
})
test('Halten: Zielwechsel oder nichts Haltbares im Blick sperrt bis zum Loslassen',()=>{
 let {h}=run(idle(),'cell',.6)
 let r=holdStep(h,'spare',true,.05)
 assert.equal(r.v,0);assert.equal(r.h.spent,true)
 assert.equal(run(r.h,'spare',3).done,0,'weiterhalten auf neuem Ziel startet nicht von selbst')
 // E schon gedrückt, bevor ein Ziel da ist (z. B. beim Hinlaufen): kein Start
 r=holdStep(idle(),'',true,.05);assert.equal(run(r.h,'gate',3).done,0)
 r=holdStep(idle(),'elena',true,.05);assert.equal(r.h.spent,true,'Elena wird angesprochen, nicht gehalten')
 assert.equal(run(holdStep(r.h,'',false,.05).h,'gate',HOLD.gate+.1).done,1,'nach dem Loslassen geht es wieder')
})
test('Auswahl: Ziffern und Ziffernblock, E nimmt die erste, sonst nichts',()=>{
 assert.equal(choiceKey('Digit1',3),0);assert.equal(choiceKey('Digit3',3),2);assert.equal(choiceKey('Numpad2',3),1)
 assert.equal(choiceKey('Digit4',3),-1);assert.equal(choiceKey('Digit0',3),-1);assert.equal(choiceKey('KeyF',3),0);assert.equal(choiceKey('KeyE',3),-1,'E lehnt, wählt nichts')
 assert.equal(choiceKey('KeyF',0),-1,'reine Sprechzeile: F wählt nichts');assert.equal(choiceKey('KeyW',3),-1);assert.equal(choiceKey('Space',2),-1)
})
test('Gespräch mit Elena: Zusage über beide Wege, „Später“ ändert nichts, Rückweg führt zum Anfang',()=>{
 assert.equal(opening(initial()),'first');assert.equal(opening({...initial(),met:true}),'again')
 const walk=(path)=>{let n=TALK.first,cmd;for(const i of path){const c=n.choices[i];cmd=c.cmd;if(c.next)n=TALK[c.next];else break}return cmd}
 assert.equal(walk([0]),'accept');assert.equal(walk([1,0]),'accept');assert.equal(walk([2]),undefined);assert.equal(walk([1,1,0]),'accept')
 for(const n of Object.values(TALK))for(const c of n.choices)if(c.next)assert.ok(TALK[c.next],c.next)
 // Der Befehl wirkt in sim.ts nur bei Elena
 const s=initial(),p=s.players.a=spawn();Object.assign(p,{x:places.elena[0]+1.5,z:places.elena[1]})
 assert.equal(near(s,p),'elena');assert.ok(interact(s,'a',walk([1,0])));assert.equal(s.met,true)
})
test('Schaltwarte: „Beide“ nur mit Reservezelle, jede Wahl ist in sim.ts gültig',()=>{
 assert.deepEqual(gridChoices(initial()).map(c=>c.cmd),['archive','water',undefined])
 assert.deepEqual(gridChoices({...initial(),spare:true}).map(c=>c.cmd),['both','archive','water',undefined])
 for(const spare of [false,true])for(const c of gridChoices({...initial(),spare}))if(c.cmd){
  const s=Object.assign(initial(),{met:true,open:true,owner:'a',spare}),p=s.players.a=spawn();Object.assign(p,{x:places.grid[0],z:places.grid[1]})
  assert.ok(interact(s,'a',c.cmd),c.cmd);assert.equal(s.grid,c.cmd)
 }
})
test('Halte-Befehle sind die Befehle aus sim.ts',()=>{
 const s=Object.assign(initial(),{met:true}),p=s.players.a=spawn()
 const at=(k,dz=0)=>Object.assign(p,{x:places[k][0],z:places[k][1]+dz})
 at('gate',1.5);assert.equal(near(s,p),'gate');assert.ok(interact(s,'a','gate'))
 at('cell',1);assert.ok(interact(s,'a','cell'))
 at('spare');assert.ok(interact(s,'a','spare'))
 s.grid='both';at('tower');assert.ok(interact(s,'a','tower'));assert.equal(s.done,true)
 for(const k of Object.keys(HOLD))if(k!=='revive')assert.ok(k in places,k) // revive gilt einem Mitspieler, keinem Ort
})
test('Alle Texte der Live-Abläufe stehen in der Sprachdatei, HUD-Elemente gibt es in der Seite',()=>{
 const keys=[...Object.values(TALK).flatMap(n=>[n.tag,n.line,...n.choices.map(c=>c.text)]),...gridChoices({spare:true}).map(c=>c.text),...Object.values(FOUND).flatMap(f=>[f.title,f.text])]
 assert.deepEqual(keys.filter(k=>!(k in de)),[])
 const html=readFileSync('public/index.html','utf8')
 for(const id of ['ring','ringFill','ask','askTag','askLine','askNote','askChoices','askHint','found','foundTitle','foundText','foundMore'])assert.ok(html.includes('id="'+id+'"'),id)
})
