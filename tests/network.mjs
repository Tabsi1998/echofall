import {Client} from '@colyseus/sdk'
import assert from 'node:assert/strict'
const base=process.env.ECHOFALL_URL||process.env.GIG_URL||'http://127.0.0.1:32171', c=new Client(base)
const a=await c.create('grayford02'),b=await c.joinById(a.roomId),d=await c.create('grayford02')
let one,two
a.onMessage('frame',s=>one=s);b.onMessage('frame',()=>{});d.onMessage('frame',s=>two=s)
await new Promise(r=>setTimeout(r,300))
assert.equal(Object.keys(one.players).length,2)
assert.equal(Object.keys(two.players).length,1)
assert.notEqual(a.roomId,d.roomId)
console.log('Room separation OK')
const token=b.reconnectionToken
b.reconnection.enabled=false
b.connection.close(4001)
await new Promise(r=>setTimeout(r,500))
const back=await c.reconnect(token)
back.onMessage('frame',()=>{})
assert.equal(back.sessionId,b.sessionId)
console.log('Reconnect OK')
// Sprung über den Server: eine Eingabe mit jump, danach nichts mehr senden – der Spieler muss trotzdem wieder landen
d.send('move',{x:0,z:0,yaw:0,jump:true})
let top=0;for(let i=0;i<8;i++){await new Promise(r=>setTimeout(r,50));top=Math.max(top,two.players[d.sessionId].y)}
await new Promise(r=>setTimeout(r,900))
assert.ok(top>.3,'Sprung kommt an, Höhe '+top);assert.equal(two.players[d.sessionId].y,0)
console.log('Jump OK')
// Live-Interaktion im Koop: Befehle kommen wie im Einzelspiel erst nach Gespräch bzw. Halten, der Server prüft Nähe und Reihenfolge
a.send('use','gate');await new Promise(r=>setTimeout(r,200));assert.equal(one.open,false,'Tor nur nach Zusage und in der Nähe')
for(let i=0;i<100&&one.players[a.sessionId].z>5.2;i++){a.send('move',{x:0,z:-1,yaw:0});await new Promise(r=>setTimeout(r,50))}
a.send('use','accept');await new Promise(r=>setTimeout(r,200))
assert.equal(one.met,true,'Zusage bei Elena kommt über den Server an, z='+one.players[a.sessionId].z)
a.send('use','gate');await new Promise(r=>setTimeout(r,200));assert.equal(one.open,false,'Tor weiter nur in der Nähe')
console.log('Live interaction OK')
// Pistole im Koop: Der Server rechnet Munition und Schussfolge, kaputte Nachrichten ändern nichts
const me=()=>two.players[d.sessionId]
for(const bad of [null,{},{yaw:'x',pitch:0},{yaw:NaN,pitch:0},{yaw:0,pitch:Infinity},'fire'])d.send('fire',bad)
await new Promise(r=>setTimeout(r,200));assert.equal(me().mag,8,'kaputte Schuss-Nachrichten zählen nicht');assert.equal(two.fired,0)
d.send('fire',{yaw:0,pitch:.9});d.send('fire',{yaw:0,pitch:.9});await new Promise(r=>setTimeout(r,250))
assert.equal(me().mag,7,'zwei Nachrichten direkt hintereinander: ein Schuss');assert.equal(two.fired,1);assert.equal(two.fire[0].by,d.sessionId);assert.equal(two.fire[0].k,'air')
for(let i=0;i<12;i++){d.send('fire',{yaw:0,pitch:.9});await new Promise(r=>setTimeout(r,230))}
assert.equal(me().mag,0,'mehr als das Magazin geht nicht');assert.equal(two.fired,8)
d.send('use','reload');for(let i=0;i<80&&me().mag<8;i++)await new Promise(r=>setTimeout(r,50))
assert.equal(me().mag,8);assert.equal(me().rounds,8,'Nachladen über den Server')
console.log('Gun OK')
// ECHO-Scan im Koop: Der Server rechnet Akku und Abklingzeit, beide Spieler im Raum bekommen die Welle
const e0=me().energy;d.send('use','scan');d.send('use','scan');await new Promise(r=>setTimeout(r,250))
assert.equal(two.scans,1,'zwei Nachrichten direkt hintereinander: ein Scan');assert.ok(me().energy<e0-12&&me().energy>e0-20.1,'Scan kostet Energie: '+me().energy)
assert.equal(two.scanAt.length,4);assert.ok(Math.abs(two.scanAt[0]-me().x)<.01)
console.log('Scan OK')
// Story-Koop bis 4 (#53): der fünfte kommt nicht mehr hinein, die Raumliste nennt die Grenze
const more=[await c.joinById(a.roomId),await c.joinById(a.roomId)];for(const m of more)m.onMessage('frame',()=>{})
await assert.rejects(c.joinById(a.roomId),'fünfter Spieler');await new Promise(r=>setTimeout(r,150))
assert.equal(Object.keys(one.players).length,4)
assert.equal((await (await fetch(base+'/rooms')).json()).find(r=>r.id===a.roomId).max,4)
// Gemeinsames Gespräch: Befehl kommt an, kaputte Befehle ändern nichts
for(const bad of [null,{},42,'say:'+'x'.repeat(40)])a.send('use',bad)
a.send('use','say:first');await new Promise(r=>setTimeout(r,200));assert.equal(one.talk?.by,a.sessionId,'Gespräch geteilt')
await Promise.all(more.map(m=>m.leave()))
console.log('Coop 4 OK')
await Promise.all([a.leave(),back.leave(),d.leave()])
for(const path of ['/server.cjs','/node.exe','/../package.json'])assert.equal((await fetch(base+path)).status,404)
console.log('Web root OK')
