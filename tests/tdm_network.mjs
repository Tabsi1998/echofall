// Team-Deathmatch über den echten Server (#55): 8 Verbindungen, ein neunter wird abgewiesen, kaputte und geschummelte
// Nachrichten ändern nichts, und eine Runde mit 8 Spielern läuft ohne Abbruch. Server vorher starten:
// node dist/server.cjs 127.0.0.1 32171   dann   node tests/tdm_network.mjs   (ECHOFALL_URL für eine andere Adresse, ECHOFALL_SECONDS für die Dauer)
import {Client} from '@colyseus/sdk'
import assert from 'node:assert/strict'
const base=process.env.ECHOFALL_URL||'http://127.0.0.1:32171',c=new Client(base),wait=ms=>new Promise(r=>setTimeout(r,ms))
const frames=[],rooms=[],add=r=>{const i=rooms.push(r)-1;r.onMessage('frame',f=>frames[i]=f);return r}
const first=add(await c.create('tdm',{name:'Spieler 0'}))
for(let i=1;i<8;i++)add(await c.joinById(first.roomId,{name:'Spieler '+i}))
await wait(300)
const s=()=>frames[0],me=i=>s().players[rooms[i].sessionId]
assert.equal(Object.keys(s().players).length,8)
const teams=[0,1].map(t=>Object.values(s().players).filter(p=>p.team===t).length);assert.deepEqual(teams,[4,4])
await assert.rejects(c.joinById(first.roomId,{name:'neun'}),'der neunte kommt nicht rein')
console.log('8 players, 4:4 OK')
// Schummeln: Position, Treffer, Punkte oder Team aus dem Client zählen nicht
const x0=me(1).x,team=me(1).team
rooms[1].send('move',{x:500,z:0,yaw:0,team:1-team,hp:9999,px:30});rooms[1].send('fire',{yaw:0,pitch:0,hit:rooms[2].sessionId,damage:500})
rooms[1].send('pick','railgun');for(const bad of [null,{},'x',{yaw:NaN,pitch:0}])rooms[1].send('fire',bad)
await wait(300)
assert.ok(Math.abs(me(1).x-x0)<=4.2*.3+.01,'Tempo begrenzt: '+(me(1).x-x0));assert.equal(me(1).team,team);assert.ok(me(1).hp<=100)
assert.deepEqual(s().score,[0,0]);assert.ok(me(1).weapon in {pistol:1,carbine:1,shotgun:1})
console.log('Anti-cheat OK')
// Feuer mit Höchsttempo: der Server lässt nur die Schussfolge der Waffe zu
const fired=s().fired;for(let i=0;i<20;i++)rooms[3].send('fire',{yaw:0,pitch:1})
await wait(200);assert.ok(s().fired-fired<=2,'20 Nachrichten auf einmal: '+(s().fired-fired)+' Schüsse')
console.log('Fire rate OK')
// Runde: alle laufen aufeinander zu und schießen auf den nächsten Gegner
const seconds=Number(process.env.ECHOFALL_SECONDS||25),t0=Date.now(),hz=[]
let last=Date.now(),gaps=0
rooms[0].onMessage('frame',f=>{frames[0]=f;const n=Date.now();hz.push(n-last);if(n-last>250)gaps++;last=n})
// Wie der echte Client: Bewegung 20-mal je Sekunde, Schüsse höchstens 10-mal (der Server trennt ab 55 Nachrichten je Sekunde)
let tickN=0
while(Date.now()-t0<seconds*1000){
 tickN++
 const f=s()
 rooms.forEach((r,i)=>{
  const p=f.players[r.sessionId];if(!p)return
  const foe=Object.values(f.players).filter(q=>q.team!==p.team&&q.dead<=0).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0]
  if(!foe)return
  const dx=foe.x-p.x,dz=foe.z-p.z,yaw=Math.atan2(-dx,-dz),pitch=Math.atan2(1.2-1.6,Math.hypot(dx,dz))
  r.send('move',{x:Math.sign(dx)*.4+(Math.random()-.5),z:Math.sign(dz)*.8,yaw,run:Math.random()<.5})
  if(tickN%2)r.send('fire',{yaw:yaw+(Math.random()-.5)*.06,pitch,ads:true});else if(p.mag===0)r.send('reload')
 })
 await wait(50)
}
const f=s(),kills=f.kills
assert.equal(Object.keys(f.players).length,8,'alle noch da');assert.ok(kills>=5,'es wurde gekämpft: '+kills+' Abschüsse')
assert.ok(f.score[0]+f.score[1]===kills||f.round>1,'Punkte passen zu den Abschüssen')
const avg=hz.reduce((a,b)=>a+b,0)/hz.length
assert.ok(avg<70&&gaps<3,'Takt stabil: '+avg.toFixed(1)+' ms im Mittel, '+gaps+' Lücken > 250 ms')
console.log(`Round OK: ${seconds} s, ${kills} kills, score ${f.score.join(':')}, frame ${avg.toFixed(1)} ms, ${gaps} gaps`)
// Weggehen gleicht die Teams wieder aus
await Promise.all(rooms.slice(0,3).map(r=>r.leave()))
// Alle Bilder kommen in einem Prozess an, der Rückstau kann kurz dauern: bis 3 s auf das neue Bild warten
for(let i=0;i<60&&Object.keys(frames[3].players).length!==5;i++)await wait(50)
const left=frames[3],n=[0,1].map(t=>Object.values(left.players).filter(p=>p.team===t).length)
assert.equal(n[0]+n[1],5);assert.ok(Math.abs(n[0]-n[1])<=1,'ausgeglichen: '+n.join(':'))
const list=await (await fetch(base+'/arenas')).json();assert.ok(list.some(a=>a.id===first.roomId&&a.n===5))
console.log('Leave + balance OK')
await Promise.all(rooms.slice(3).map(r=>r.leave()))
