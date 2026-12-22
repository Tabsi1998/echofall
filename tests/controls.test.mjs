import test from 'node:test'
import assert from 'node:assert/strict'
import {ACTIONS,KEYS,PAD,PAD_ACTIONS,keymap,padmap,rebind,actionsOf,bindable,stick,look} from '../src/controls.ts'

test('Standardbelegung: jede Aktion hat eine eigene Taste, Gamepad ohne Doppelbelegung',()=>{
 const codes=ACTIONS.map(a=>KEYS[a]);assert.equal(new Set(codes).size,codes.length)
 assert.equal(KEYS.use,'KeyF');assert.equal(KEYS.leanL,'KeyQ');assert.equal(KEYS.leanR,'KeyE');assert.equal(KEYS.fire,'Mouse0')
 const pad=PAD_ACTIONS.map(a=>PAD[a]).filter(b=>b>=0);assert.equal(new Set(pad).size,pad.length)
 assert.ok(!pad.includes(9),'Start bleibt Pause')
})
test('Umbelegen tauscht mit der bisherigen Aktion, nichts bleibt doppelt',()=>{
 const m=rebind(KEYS,'jump','KeyF')
 assert.equal(m.jump,'KeyF');assert.equal(m.use,'Space');assert.equal(KEYS.jump,'Space','Standard bleibt unverändert')
 assert.deepEqual(actionsOf(m,'KeyF'),['jump'])
 const p=rebind(PAD,'fire',0);assert.equal(p.fire,0);assert.equal(p.jump,7)
 const free=rebind(PAD,'journal',-1);assert.equal(free.journal,-1);assert.equal(free.echo,-1,'„nicht belegt“ wird nicht getauscht')
})
test('Escape, Strg und Start sind nicht belegbar',()=>{
 assert.equal(rebind(KEYS,'jump','Escape'),KEYS);assert.equal(rebind(KEYS,'jump','ControlLeft'),KEYS);assert.equal(rebind(PAD,'jump',9),PAD)
 assert.ok(!bindable('Escape'));assert.ok(bindable('Mouse3'))
})
test('Gespeicherte Belegung: kaputte Einträge fallen auf den Standard zurück',()=>{
 assert.deepEqual(keymap(null),KEYS);assert.deepEqual(keymap('x'),KEYS)
 const m=keymap({jump:'KeyB',use:'Escape',run:42,fremd:'KeyZ'})
 assert.equal(m.jump,'KeyB');assert.equal(m.use,'KeyF');assert.equal(m.run,'ShiftLeft');assert.ok(!('fremd' in m))
 const p=padmap({jump:3,use:9,fire:2.5,aim:-1})
 assert.equal(p.jump,3);assert.equal(p.use,PAD.use);assert.equal(p.fire,PAD.fire);assert.equal(p.aim,-1)
})
test('Sticks: Totzone, weicher Anstieg, Umkehren der Senkrechten',()=>{
 assert.deepEqual(stick(.1,.1),[0,0])
 const [x,y]=stick(1,0);assert.equal(x,1);assert.equal(y,0)
 assert.ok(stick(.5,0)[0]>0&&stick(.5,0)[0]<.5)
 const up=look(0,-1,1,false,.1),inv=look(0,-1,1,true,.1)
 assert.ok(up[1]>0,'Stick nach vorn schaut hoch');assert.equal(inv[1],-up[1])
 assert.ok(look(1,0,1,false,.1)[0]<0,'Stick rechts dreht nach rechts');assert.ok(Math.abs(look(1,0,2,false,.1)[0])>Math.abs(look(1,0,1,false,.1)[0]))
})
test('Texte: jede Aktion hat einen Namen, jede Gamepad-Taste eine Beschriftung',async()=>{
 const {default:de}=await import('../src/text/de.ts')
 for(const a of ACTIONS)assert.ok(de['bind.'+a],'bind.'+a)
 for(let i=0;i<18;i++)assert.ok(de['pad.'+i],'pad.'+i)
 for(const k of ['goal','direction','radar','vitals','gear','items','prompt','cross','glitch'])assert.ok(de['settings.hud.'+k],'settings.hud.'+k)
 for(const k of ['full','low','off'])assert.ok(de['settings.shake.'+k]);for(const k of ['normal','deutan','tritan'])assert.ok(de['settings.color.'+k]);for(const k of ['normal','big','huge'])assert.ok(de['settings.font.'+k])
})
