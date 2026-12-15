import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,spawn,tick,interact,ECHO,BED} from '../src/sim.ts'
const start=(x,z,bot)=>{const s=initial(),p=s.players.a={...spawn(),x,z,y:BED};Object.assign(s.bot,bot);return {s,p}}
const run=(s,seconds)=>{for(let i=0;i<Math.round(seconds/.05);i++)tick(s,.05)}

test('Scan: kostet Energie, zeigt den Waechter fuer einige Sekunden, auch durch Waende',()=>{
 const {s,p}=start(5,30,{x:5,z:-10,h:Math.PI,hold:true}) // 40 m entfernt, Wagen dazwischen
 assert.ok(interact(s,'a','scan'))
 assert.equal(p.energy,100-ECHO.scan);assert.equal(s.bot.scan,ECHO.show);assert.equal(s.scans,1);assert.deepEqual(s.scanAt,[5,30,1,s.time])
 run(s,ECHO.show-1);assert.ok(s.bot.scan>0&&s.bot.scan<1.1)
 run(s,1.2);assert.equal(s.bot.scan,0)
})

test('Scan: Abklingzeit und leerer Akku sperren',()=>{
 const {s,p}=start(5,30,{x:5,z:-10,hold:true})
 assert.ok(interact(s,'a','scan'));assert.ok(!interact(s,'a','scan'),'sofort noch einmal geht nicht')
 assert.equal(p.energy,100-ECHO.scan)
 run(s,ECHO.gap+.1);assert.ok(interact(s,'a','scan'))
 p.energy=ECHO.scan-1;p.scan=0;assert.ok(!interact(s,'a','scan'),'zu wenig Energie');assert.equal(s.scans,2)
 p.energy=NaN;assert.ok(!interact(s,'a','scan'))
})

test('Scan ausser Reichweite: Energie weg, nichts gefunden',()=>{
 const {s,p}=start(5,30,{x:5,z:-30,hold:true})
 assert.ok(interact(s,'a','scan'));assert.equal(p.energy,100-ECHO.scan);assert.ok(!s.bot.scan);assert.equal(s.scanAt[2],0)
})

test('Preis: in der Naehe bemerkt der Waechter das Signal und sieht am Sender nach',()=>{
 let {s}=start(5,20,{x:5,z:0,h:Math.PI,mode:'patrol'}) // 20 m, schaut weg
 assert.ok(interact(s,'a','scan'))
 assert.equal(s.bot.mode,'search');assert.equal(s.bot.tx,5);assert.equal(s.bot.tz,20);assert.ok(s.bot.look>=ECHO.look)
 // Weiter weg als `notice`: er bleibt auf Streife, wird aber angezeigt
 ;({s}=start(5,32,{x:5,z:0,h:Math.PI,mode:'patrol'}))
 assert.ok(interact(s,'a','scan'));assert.equal(s.bot.mode,'patrol');assert.equal(s.bot.scan,ECHO.show)
 // In der Jagd aendert der Scan nichts am Ziel
 ;({s}=start(5,20,{x:5,z:0,mode:'hunt',tx:1,tz:2}))
 assert.ok(interact(s,'a','scan'));assert.equal(s.bot.mode,'hunt');assert.equal(s.bot.tx,1)
 // Heruntergefahren: wird angezeigt, wacht davon nicht auf
 ;({s}=start(5,20,{x:5,z:0,mode:'down',down:30,hp:0}))
 assert.ok(interact(s,'a','scan'));assert.equal(s.bot.mode,'down');assert.equal(s.bot.scan,ECHO.show)
 // Laufende Suche wird nicht verkuerzt
 ;({s}=start(5,20,{x:5,z:0,mode:'search',look:11,tx:0,tz:0}))
 assert.ok(interact(s,'a','scan'));assert.equal(s.bot.look,11);assert.equal(s.bot.tz,20)
})

test('Impuls und Scan teilen sich den Akku',()=>{
 const {s,p}=start(5,8,{x:5,z:0,mode:'patrol'})
 assert.ok(interact(s,'a','scan'));assert.ok(interact(s,'a','pulse'));assert.equal(p.energy,100-ECHO.scan-ECHO.pulse);assert.equal(s.freeze,ECHO.freeze)
 run(s,ECHO.freeze+.1);p.scan=0;p.energy=ECHO.pulse-10
 assert.ok(!interact(s,'a','pulse'),'Akku reicht nicht fuer einen zweiten Impuls')
 assert.ok(interact(s,'a','scan'),'aber noch fuer einen Scan');assert.equal(p.energy,ECHO.pulse-10-ECHO.scan)
 run(s,3);assert.ok(Math.abs(p.energy-(ECHO.pulse-10-ECHO.scan+18))<.01,'laedt 6 je Sekunde: '+p.energy)
})

test('Alter Spielstand ohne Scan-Felder laeuft weiter',()=>{
 const {s,p}=start(5,30,{x:5,z:-10,hold:true})
 delete s.bot.scan;delete p.scan;delete s.scans;delete s.scanAt
 run(s,.2);assert.equal(s.bot.scan,0);assert.ok(interact(s,'a','scan'));assert.equal(s.scans,1)
})
