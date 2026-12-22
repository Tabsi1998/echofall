import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import de from '../src/text/de.ts'

// Drehbuch Kapitel 1 und Sprachdatei müssen übereinstimmen (#28): jede Tabellenzeile | `id` | Sprecher | Text | … |
const script=readFileSync('docs/story/drehbuch-01-grayford.md','utf8')
const rows=[...script.matchAll(/^\| `([a-z0-9_.]+)` \| [^|]+ \| ([^|]+) \|/gm)].map(m=>[m[1],m[2].trim()])

test('Jede Zeile im Drehbuch steht wortgleich in der Sprachdatei',()=>{
 assert.ok(rows.length>60,'zu wenige Zeilen gefunden: '+rows.length)
 for(const [k,v] of rows){assert.ok(k in de,'fehlt in de.ts: '+k);assert.equal(v,de[k].trim(),k)}
})
test('Keine gesprochene Zeile, kein Fundstück und kein Ausgang fehlt im Drehbuch',()=>{
 const listed=new Set(rows.map(([k])=>k))
 const need=Object.keys(de).filter(k=>/^(line|lore\.01|ending)\./.test(k)||k==='intro.emma'||k==='intro.marcus')
 assert.deepEqual(need.filter(k=>!listed.has(k)),[])
 assert.equal(listed.size,rows.length,'eine ID steht doppelt im Drehbuch')
})
test('Story-Bibel: 16 Kapitel, 8 Hubs, 4 Enden, 6 Gegnerklassen, Meilensteine je Region',()=>{
 for(const f of ['README','welt','figuren','kapitel','hubs','enden','systeme','meilensteine'])assert.ok(existsSync(`docs/story/${f}.md`),f)
 const read=f=>readFileSync(`docs/story/${f}.md`,'utf8')
 assert.equal(read('kapitel').match(/^### Kapitel \d\d – /gm).length,16)
 assert.equal(read('hubs').match(/^## \d · /gm).length,8)
 assert.equal(read('enden').match(/^## Ende [A-D] – /gm).length,4)
 assert.equal(read('systeme').match(/^\| \*\*[^*]+\*\* \(/gm).length,6)
 assert.equal(read('meilensteine').match(/^## M\d+ · Region [2-8] /gm).length,7)
})
