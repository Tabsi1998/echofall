import test from 'node:test'
import assert from 'node:assert/strict'
import {parse,inline} from '../src/ui/markdown.ts'
import {step} from '../src/ui/nav.ts'
import {menuScene,approach,HEAD,CAMERA} from '../src/menu.ts'

test('Credits-Leser: Überschriften, Absätze, Listen, Tabellen',()=>{
 const b=parse('# Titel\n\nErste Zeile\nzweite Zeile.\n\n## Teil\n\n| A | B |\n|---|---|\n| 1 | 2 |\n| 3 | 4 |\n\n- eins\n- zwei\n')
 assert.deepEqual(b.map(x=>x.type),['h','p','h','table','ul'])
 assert.equal(b[1].spans[0].text,'Erste Zeile zweite Zeile.')
 assert.equal(b[2].level,2)
 assert.deepEqual(b[3].head.map(c=>c[0].text),['A','B'])
 assert.deepEqual(b[3].rows.map(r=>r.map(c=>c[0].text)),[['1','2'],['3','4']])
 assert.deepEqual(b[4].items.map(i=>i[0].text),['eins','zwei'])
})
test('Credits-Leser: nur http-Links werden klickbar, Markup bleibt Text',()=>{
 assert.deepEqual(inline('Siehe [Poly Haven](https://polyhaven.com) und `code`, **fett**.'),[{text:'Siehe '},{text:'Poly Haven',href:'https://polyhaven.com'},{text:' und code, fett.'}])
 assert.deepEqual(inline('[böse](javascript:alert(1))').map(s=>s.href),[undefined,undefined])
 assert.equal(parse('<script>alert(1)</script>')[0].spans[0].text,'<script>alert(1)</script>')
})
test('Menü-Navigation: weiter, zurück, Umbruch am Ende, Start ohne Fokus',()=>{
 assert.equal(step(4,0,1),1);assert.equal(step(4,3,1),0);assert.equal(step(4,0,-1),3)
 assert.equal(step(4,-1,1),0);assert.equal(step(4,-1,-1),3);assert.equal(step(0,-1,1),-1)
})
test('Übergang ins Spiel: Kamera fährt von der Menü-Einstellung an Jonas heran',()=>{
 const shot=menuScene().shot(0,1,true)
 assert.deepEqual(approach(shot,0).pos,shot.pos);assert.equal(approach(shot,0).fov,CAMERA.fov)
 const end=approach(shot,1);end.pos.forEach((v,i)=>assert.ok(Math.abs(v-HEAD[i])<1e-9));assert.equal(end.fov,CAMERA.fov-12)
 const mid=approach(shot,.5);assert.ok(mid.pos[2]<shot.pos[2]&&mid.pos[2]>HEAD[2]);assert.deepEqual(mid.look,shot.look);assert.deepEqual(mid.figure,shot.figure)
 assert.deepEqual(approach(shot,5).pos,end.pos,'über 1 hinaus bleibt die Kamera stehen')
})
test('Reduzierte Bewegung: Menükamera steht still',()=>{
 const m=menuScene();m.point(1,1)
 assert.deepEqual(m.shot(3,1,true).pos,[...CAMERA.pos]);assert.deepEqual(m.shot(40,1,true),m.shot(3,1,true))
})
