import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {t,languages,setLanguage,language} from '../src/text/index.ts'
import de from '../src/text/de.ts'
import {places,initial,spawn,goal,action,ENDINGS} from '../src/sim.ts'
import {order} from '../src/render/quality.ts'
import {BUSES} from '../src/audio/mix.ts'

const files=(dir)=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(dir+'/'+e.name):e.name.endsWith('.ts')&&!dir.endsWith('text')?[dir+'/'+e.name]:[])
test('Platzhalter werden eingesetzt, unbekannte Schlüssel bleiben sichtbar',()=>{
 assert.equal(t('hud.range',{name:'Depot 07',m:12}),'Depot 07   /   12 m')
 assert.equal(t('percent',{v:0}),'0 %')
 assert.equal(t('gibt.es.nicht'),'gibt.es.nicht')
 assert.equal(t('hud.range',{name:'X'}),'X   /   {m} m','fehlender Wert bleibt als Platzhalter stehen')
})
test('Unbekannte Sprache wird abgelehnt, Deutsch bleibt',()=>{
 assert.equal(setLanguage('xx'),'de');assert.equal(language(),'de');assert.ok(languages.de.name)
})
test('Jeder im Code und in der Seite benutzte Schlüssel steht in der Sprachdatei',()=>{
 const used=new Set()
 for(const f of files('src'))for(const m of readFileSync(f,'utf8').matchAll(/\bt\('([a-z0-9_.]+)'[,)]/g))used.add(m[1])
 for(const m of readFileSync('public/index.html','utf8').matchAll(/data-t(?:-label|-hint)?="([^"]+)"/g))used.add(m[1])
 for(const m of readFileSync('src/client.ts','utf8').matchAll(/radio\('(\w+)',(?:[^'()]*\?)?'(line\.[a-z_.]+)'(?::'(line\.[a-z_.]+)')?\)/g)){used.add('who.'+m[1]);used.add(m[2]);if(m[3])used.add(m[3])}
 assert.ok(used.size>100,'Suche findet zu wenig: '+used.size)
 const missing=[...used].filter(k=>!(k in de))
 assert.deepEqual(missing,[])
})
test('Zusammengesetzte Schlüssel: Orte, Ziele, Aktionen, Enden, Profile, Lautstärken, Sprecher',()=>{
 const need=[...Object.keys(places).map(k=>'place.'+k),...order.map(k=>'quality.'+k),...['master',...BUSES].map(k=>'volume.'+k),
  ...ENDINGS.flatMap(k=>['ending.'+k+'.title','ending.'+k+'.text','journal.grid.'+k]),...['marcus','elena','emma','system','morpheus'].map(k=>'who.'+k),'intro.emma','intro.marcus','intro.plus.emma','intro.plus.morpheus','intro.plus.label']
 // Alle Ziele und Aktionen, die die Spiellogik liefern kann
 for(const met of [false,true])for(const open of [false,true])for(const owner of ['','solo'])for(const grid of ['','both']){
  const s=Object.assign(initial(),{met,open,owner,grid});need.push(goal(s))
  for(const k of Object.keys(places)){const p=s.players.solo={...spawn(),x:places[k][0],z:places[k][1]-(k==='cell'?.5:0)};const a=action(s,p);if(a)need.push(a)}
 }
 assert.deepEqual([...new Set(need)].filter(k=>!(k in de)),[])
 assert.ok(need.some(k=>k.endsWith('.locked')))
})
test('Kein Schlüssel ist leer, kein Text steht doppelt unter line.*',()=>{
 for(const [k,v] of Object.entries(de))assert.ok(typeof v==='string'&&v.length>0,k)
 const lines=Object.entries(de).filter(([k])=>k.startsWith('line.')).map(([,v])=>v)
 assert.equal(new Set(lines).size,lines.length)
})
