import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {initial,spawn,places,interact,tick,move,fire,sees,COOP,downed,fallen,FIGHT} from '../src/sim.ts'
import {HOLD} from '../src/live.ts'
import de from '../src/text/de.ts'

// Koop-Raum wie auf dem Server: coop gesetzt, n Spieler am Start
const room=(n)=>{const s={...initial(),coop:true};for(let i=0;i<n;i++)s.players['p'+i]={...spawn(i),name:'P'+i};return s}
// Trifft p mit Schaden, bis er fällt (über den Tritt des Wächters, ohne Zufall)
const knock=(s,id)=>{const p=s.players[id];Object.assign(s.bot,{x:p.x,z:p.z+1.5,mode:'patrol'});for(let i=0;i<200&&!downed(p)&&p.hits===0;i++){p.cool=0;tick(s,.05)}}

test('Story-Koop: höchstens 4 Spieler, Server nutzt den Wert',()=>{
 assert.equal(COOP.players,4)
 const src=readFileSync('src/server.ts','utf8')
 assert.match(src,/maxClients=COOP\.players/);assert.match(src,/coop:true/)
 assert.equal(HOLD.revive>0,true)
})
test('Einzelspiel: Fallen schickt wie bisher zum Start',()=>{
 const s=initial();s.players.solo={...spawn(),x:-1,z:0};knock(s,'solo')
 const p=s.players.solo
 assert.equal(downed(p),false);assert.equal(p.hits,1);assert.equal(p.hp,100)
})
test('Koop: Wer fällt, liegt am Boden, wird nicht beschossen und kann nichts tun',()=>{
 const s=room(2);Object.assign(s.players.p0,{x:-1,z:0});knock(s,'p0')
 const p=s.players.p0
 assert.equal(downed(p),true);assert.equal(p.hp,0);assert.equal(p.hits,0);assert.equal(p.duck,true)
 assert.equal(sees(s,p),false,'am Boden ist man kein Ziel')
 const x=p.x;move(s,p,{x:1,z:0,yaw:0},.1);assert.equal(p.x,x,'kein Laufen am Boden')
 assert.equal(fire(s,'p0',{yaw:0,pitch:0}),false);assert.equal(interact(s,'p0','scan'),false)
})
test('Koop: Mitspieler in Reichweite hilft auf, zu weit weg nicht',()=>{
 const s=room(3),a=s.players.p0,b=s.players.p1
 Object.assign(a,{x:-1,z:0});knock(s,'p0');Object.assign(s.bot,{x:12,z:-30})
 Object.assign(b,{x:-1+COOP.reach+.5,z:0})
 assert.equal(fallen(s,'p1'),'');assert.equal(interact(s,'p1','revive'),false)
 b.x=-1+COOP.reach-.5
 assert.equal(fallen(s,'p1'),'p0');assert.equal(fallen(s,'p0'),'','wer liegt, hilft keinem')
 assert.equal(interact(s,'p1','revive'),true)
 assert.equal(downed(a),false);assert.equal(a.hp,COOP.back);assert.equal(a.hits,0,'kein Zurück zum Start');assert.ok(a.shield>0)
 assert.equal(s.revived,1);assert.equal(interact(s,'p1','revive'),false,'keiner mehr am Boden')
})
test('Koop: Zeit abgelaufen oder keiner steht mehr → zurück zum Start',()=>{
 const s=room(2);Object.assign(s.players.p0,{x:-1,z:0});knock(s,'p0');Object.assign(s.bot,{x:12,z:-30,mode:'patrol'})
 for(let t=0;t<COOP.bleed+.5;t+=.5)tick(s,.5)
 assert.equal(downed(s.players.p0),false);assert.equal(s.players.p0.hits,1)
 const r=room(2);Object.assign(r.players.p0,{x:-1,z:0});knock(r,'p0')
 Object.assign(r.players.p1,{x:-1,z:2});knock(r,'p1')
 assert.equal(downed(r.players.p1),false,'der Letzte fällt nicht, er geht zum Start');assert.equal(r.players.p1.hits,1)
 tick(r,.05);assert.equal(downed(r.players.p0),false,'steht keiner mehr, geht es für alle zum Start');assert.equal(r.players.p0.hits,1)
})
test('Gemeinsames Gespräch: nur bei Elena und nur bekannte Form',()=>{
 const s=room(2),p=s.players.p0
 assert.equal(interact(s,'p0','say:first'),false,'weit weg von Elena')
 Object.assign(p,{x:places.elena[0],z:places.elena[1]+1})
 assert.equal(interact(s,'p0','say:first'),true);assert.deepEqual({n:s.talk.n,node:s.talk.node,by:s.talk.by},{n:1,node:'first',by:'p0'})
 for(const bad of ['say:','say:<b>','say:'+'x'.repeat(30)])assert.equal(interact(s,'p0',bad),false,bad)
 assert.equal(s.talk.n,1)
})
test('Neue Koop-Texte stehen in der Sprachdatei',()=>{
 for(const k of ['hud.downed','hud.revive','hud.mate','rooms.full','line.marcus.downed','line.marcus.revived'])assert.ok(de[k],k)
 assert.match(de['hud.people'],/\{max\}/);assert.match(de['rooms.entry'],/\{max\}/)
})
test('Mithören sperrt weder Schießen, Scan, Mausrad noch Waffenwechsel',()=>{
 const c=readFileSync(new URL('../src/client.ts',import.meta.url),'utf8')
 assert.match(c,/const asked=\(\)=>!!ask&&ask\.kind!=='hear'/)
 const body=name=>c.slice(c.indexOf(name),c.indexOf('\n}',c.indexOf(name)))
 assert.doesNotMatch(body('function shoot(){'),/\|\|ask\|\|/,'shoot() nutzt asked()')
 assert.doesNotMatch(body('onwheel='),/\|\|ask\|\|/,'Mausrad nutzt asked()')
 assert.match(c,/if\(!asked\(\)\)\{\n  if\(e\.code==='Digit1'\)/,'1/2/R nutzen asked()')
 assert.match(c,/ads:ads&&gunOut&&!asked\(\)/,'Zielen nutzt asked()')
})
