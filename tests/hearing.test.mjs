// Hörhilfen (#44), Klangsprache der Maschinen (#43), MORPHEUS (#42): reine Logik und gelieferte Dateien
import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {DYNAMICS,hearing} from '../src/audio/mix.ts'
import {SPEAKERS,speakers,zone} from '../src/audio/zones.ts'
import {CLASSES,STATES,PRESENT,SIGNALS,MORPHEUS,LINES,SAYS,ANNOUNCE,signal} from '../src/audio/signals.ts'
import {CUES,cue,arrow,spot} from '../src/ui/cues.ts'
import de from '../src/text/de.ts'

test('Hörhilfen: Vorgaben und kaputte Werte',()=>{
 assert.deepEqual(hearing(null),{range:'normal',mono:false})
 assert.deepEqual(hearing({range:'night',mono:true}),{range:'night',mono:true})
 assert.deepEqual(hearing({range:'laut',mono:'ja'}),{range:'normal',mono:false})
 assert.deepEqual(hearing({range:'toString'}),{range:'normal',mono:false},'geerbte Namen gelten nicht')
})
test('Dynamik: Kino unverändert, Nacht drückt am stärksten und gleicht am meisten aus',()=>{
 assert.equal(DYNAMICS.cinema.ratio,1);assert.equal(DYNAMICS.cinema.makeup,1)
 assert.ok(DYNAMICS.night.ratio>DYNAMICS.normal.ratio&&DYNAMICS.normal.ratio>DYNAMICS.cinema.ratio)
 assert.ok(DYNAMICS.night.threshold<DYNAMICS.normal.threshold)
 assert.ok(DYNAMICS.night.makeup>DYNAMICS.normal.makeup)
 for(const d of Object.values(DYNAMICS)){assert.ok(d.threshold<=0&&d.threshold>=-100);assert.ok(d.ratio>=1&&d.ratio<=20);assert.ok(d.knee>=0&&d.knee<=40)}
})
test('Lautsprecher: unter dem Dach, nächster zuerst, Verzögerung nach Schall',()=>{
 assert.ok(SPEAKERS.filter(([x,z])=>zone(x,z)==='roof').length>=3)
 const l=speakers(-6,0)
 assert.ok(l.length>=3);assert.ok(l[0].d<5)
 for(let i=1;i<l.length;i++){assert.ok(l[i].d>=l[i-1].d);assert.ok(l[i].gain<=l[i-1].gain)}
 assert.ok(Math.abs(l[1].delay-l[1].d/343)<1e-9)
 assert.deepEqual(speakers(300,300),[],'weit weg hört man nichts')
})
test('Klangsprache: jede Klasse hat jeden Zustand als Datei, geladen wird nur, was im Spiel ist',()=>{
 assert.equal(CLASSES.length,6);assert.deepEqual([...STATES],['search','alert','call','calm'])
 for(const c of CLASSES)for(const st of STATES)assert.ok(existsSync(`public/assets/audio/sig_${c}_${st}.ogg`),c+' '+st)
 for(const c of PRESENT)for(const st of STATES)assert.ok(SIGNALS[signal(c,st)])
 assert.equal(Object.keys(SIGNALS).filter(k=>k.startsWith('sig.')).length,PRESENT.length*STATES.length)
 for(const files of [...Object.values(SIGNALS),...Object.values(MORPHEUS)])for(const f of files)assert.ok(existsSync(`public/assets/audio/${f}.ogg`),f)
 assert.ok(existsSync('docs/hoerproben/maschinen_signale.ogg'))
})
test('MORPHEUS: jeder Satz hat Text und Aufnahme, Durchsagen und Maschine nutzen nur bekannte Sätze',()=>{
 for(const k of LINES)assert.ok(de['line.morpheus.'+k],k)
 for(const k of Object.keys(de).filter(k=>k.startsWith('line.morpheus.')))assert.ok(LINES.includes(k.slice(14)),'Satz ohne Aufnahme: '+k)
 for(const k of ANNOUNCE.lines)assert.ok(LINES.includes(k))
 for(const w of Object.values(SAYS))assert.ok(LINES.includes(w.line))
 assert.ok(ANNOUNCE.every[0]<ANNOUNCE.every[1]);assert.ok(de['who.morpheus'])
 for(const v of 'abc')assert.ok(existsSync(`docs/hoerproben/morpheus_${v}.ogg`),'Hörprobe '+v)
 assert.match(readFileSync('public/CREDITS.md','utf8'),/thorsten/i)
})
test('Geräusche anzeigen: Hörweite, Pfeile, Ring',()=>{
 assert.equal(cue('step',10),'cue.step');assert.equal(cue('step',31),null);assert.equal(cue('cover',1),null,'Einschläge zeigt die Anzeige nicht')
 for(const c of Object.values(CUES))assert.ok(de[c.key],c.key)
 assert.equal(arrow(0),'↑');assert.equal(arrow(Math.PI/2),'→');assert.equal(arrow(-Math.PI/2),'←');assert.equal(arrow(Math.PI),'↓');assert.equal(arrow(-Math.PI),'↓');assert.equal(arrow(Math.PI/4),'↗')
 const [x,y]=spot(Math.PI/2);assert.ok(x>60&&Math.abs(y-50)<1e-9,'rechts')
 assert.ok(spot(0)[1]<50,'vorn: oben');assert.ok(spot(Math.PI)[1]>50,'hinten: unten')
})
test('Optionen: jede Wahl im Menü hat einen Text',()=>{
 for(const k of ['range','range.cinema','range.normal','range.night','range.note','mono','mono.on','mono.off','mono.note','subs.huge','subbg','subbg.none','subbg.dim','subbg.solid','cues','cues.on','cues.off','cues.note'])assert.ok(de['settings.'+k],k)
})
