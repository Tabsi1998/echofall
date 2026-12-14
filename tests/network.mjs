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
await Promise.all([a.leave(),back.leave(),d.leave()])
for(const path of ['/server.cjs','/node.exe','/../package.json'])assert.equal((await fetch(base+path)).status,404)
console.log('Web root OK')
