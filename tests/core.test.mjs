import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn,initial,move,interact,tick,near,places,grounded,height,BED} from '../src/sim.ts'
const at=(p,k,dx=0,dz=0)=>Object.assign(p,{x:places[k][0]+dx,z:places[k][1]+dz})
test('Zugang, Kollision, Distanzen und exklusive Vergabe',()=>{
 const s=initial(),p=s.players.a=spawn(),go=(x,z,n)=>{for(let i=0;i<n;i++)move(s,p,{x,z,yaw:0},.05)}
 s.bot.hold=true
 assert.equal(interact(s,'a','cell'),false)
 // Vom Spawn am Südende den Bahnsteig entlang zu Elena
 go(0,-1,80)
 assert.equal(near(s,p),'elena')
 assert.ok(interact(s,'a','accept'))
 // Bahnhofswand blockiert (außer an der Tür)
 Object.assign(p,{x:-8.4,z:8});go(-1,0,20)
 assert.ok(p.x>-9.1,'Wand muss blockieren, x='+p.x)
 // Gleisbett ist tiefer als der Bahnsteig, Höhe folgt dem Boden
 Object.assign(p,{x:1.8,z:10});go(0,0,12)
 assert.ok(p.y<-.5)
 at(p,'gate',0,1.5)
 assert.ok(interact(s,'a','gate'))
 at(p,'cell',0,1)
 s.players.b={...p}
 assert.ok(interact(s,'a','cell'))
 assert.equal(interact(s,'b','cell'),false)
 assert.equal(s.owner,'a')
 assert.equal(initial().owner,'')
})
for(const choice of ['both','archive','water'])test('Stromverteilung und Abschluss '+choice,()=>{
 const s=initial(),p=s.players.a=spawn()
 const use=cmd=>interact(s,'a',cmd)
 at(p,'grid')
 assert.equal(use(choice),false)
 Object.assign(s,{met:true,open:true,owner:'a'})
 assert.equal(use('both'),false)
 if(choice==='both'){
  at(p,'spare');assert.ok(use('spare'));assert.ok(!use('spare'))
  at(p,'grid')
 }
 assert.ok(use(choice));assert.ok(!use('water'))
 at(p,'tower')
 assert.ok(use('tower'));assert.equal(s.done,true)
 assert.equal(s.grid,choice)
})
test('ECHO, Schaden und Heilung',()=>{
 const s=initial(),p=s.players.a=spawn()
 Object.assign(p,{x:s.bot.x,z:s.bot.z+2})
 tick(s,.05);assert.equal(p.hp,80)
 assert.ok(interact(s,'a','aid'));assert.equal(p.hp,100)
 assert.ok(interact(s,'a','pulse'));assert.equal(p.energy,50)
 const t=s.patrol;tick(s,.05);assert.equal(t,s.patrol)
})
test('Maschine patrouilliert, sieht und sucht',()=>{
 const s=initial(),p=s.players.a=spawn()
 const x0=s.bot.x,z0=s.bot.z
 for(let i=0;i<100;i++)tick(s,.05)
 assert.ok(Math.hypot(s.bot.x-x0,s.bot.z-z0)>1,'muss sich bewegen')
 assert.equal(s.bot.mode,'patrol')
 // Spieler direkt vor dem Sichtkegel
 const b=s.bot;Object.assign(p,{x:b.x+Math.sin(b.h)*8,z:b.z+Math.cos(b.h)*8})
 tick(s,.05);assert.equal(s.bot.mode,'hunt')
 // Im Gebäude verborgen: Maschine verliert Sicht und geht in Suche über
 Object.assign(p,{x:-13,z:2})
 const modes=new Set();for(let i=0;i<600;i++){tick(s,.05);modes.add(s.bot.mode)}
 assert.ok(modes.has('search'),'muss suchen');assert.equal(s.bot.mode,'patrol','kehrt zur Patrouille zurück')
})

test('Vom Bahnsteig auf die Gleise fallen, mit Sprung zurück, kein Doppelsprung',()=>{
 const s=initial(),p=s.players.a=spawn();s.bot.hold=true
 const go=(x,z,n,jump=false)=>{for(let i=0;i<n;i++)move(s,p,{x,z,yaw:0,jump},.05)}
 Object.assign(p,{x:-3.6,z:0,y:0})
 go(1,0,30)
 assert.ok(p.x>-2.5&&Math.abs(p.y-BED)<.01,'steht im Gleisbett, x='+p.x+' y='+p.y)
 // Ohne Sprung hält die Bahnsteigkante auf
 go(-1,0,30)
 assert.ok(p.x>-3.3&&p.y===BED,'Kante blockiert ohne Sprung, x='+p.x)
 // Mit Sprung kommt man hinauf
 go(-1,0,30,true)
 assert.ok(p.x<-3.3&&p.y>=0,'oben auf dem Bahnsteig, x='+p.x+' y='+p.y)
 // In der Luft kein zweiter Absprung: Scheitel bleibt unter 1 m
 Object.assign(p,{x:-6,z:0,y:0,vy:0});let top=0
 for(let i=0;i<40;i++){move(s,p,{x:0,z:0,yaw:0,jump:true},.025);top=Math.max(top,p.y);if(i>2&&grounded(p))break}
 assert.ok(top>.75&&top<1,'Sprunghöhe '+top)
 // Wand bleibt auch im Sprung zu
 Object.assign(p,{x:-8.4,z:8,y:0,vy:0});go(-1,0,20,true)
 assert.ok(p.x>-9.1)
})

test('Im Sprung ohne oder mit kaputter Eingabe fällt man trotzdem herunter',()=>{
 const s=initial(),p=s.players.a=spawn();Object.assign(p,{x:-6,z:0,y:0,vy:0})
 move(s,p,{x:0,z:0,yaw:0,jump:true},.05);assert.ok(p.y>0)
 for(let i=0;i<30;i++)move(s,p,i%2?null:{x:NaN,z:0,yaw:0},.05)
 assert.equal(p.y,0);assert.equal(p.vy,0)
})
