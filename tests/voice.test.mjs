import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import de from '../src/text/de.ts'

const cfg=JSON.parse(readFileSync(new URL('../tools/voice/voices.json',import.meta.url),'utf8'))
const index=JSON.parse(readFileSync(new URL('../public/assets/voice/index.json',import.meta.url),'utf8'))
const known=w=>w in cfg.figures||Object.values(cfg.figures).some(f=>(f.alias||[]).includes(w))
test('Stimmen: jede sprechende Figur hat eine feste Stimme',()=>{
 for(const k of Object.keys(de).filter(k=>k.startsWith('line.')))assert.ok(known(k.split('.')[1]),k)
 for(const w of ['elena','marcus','emma','jonas']){const f=cfg.figures[w];assert.ok(f.ref&&f.seed!==undefined&&f.probe.length===3,w)}
 assert.ok(known('daniel'),'alter Name der Hauptfigur')
})
test('Stimmen: die Liste im Spiel nennt nur Zeilen, die es gibt',()=>{
 for(const [k,e] of Object.entries(index)){assert.ok(k in de,k);assert.ok(e.seconds>0,k)}
})
