import {Room,Server} from '@colyseus/core'
import {WebSocketTransport} from '@colyseus/ws-transport'
import express from 'express'
import {join} from 'node:path'
import {initial,move,spawn,interact,tick,fire,COOP} from './sim'
const [host='127.0.0.1',port='3100',web=join(__dirname,'public')]=process.argv.slice(2)
// Erlaubte Browser-Herkünfte: lokal, zusätzlich ECHOFALL_ORIGINS (alter Name GIG_ORIGINS gilt weiter) (Komma-Liste, z. B. https://spiel.example.org).
// Mit Host 0.0.0.0 (Heimnetz) jede Adresse auf demselben Port.
const allowed=new Set(['http://'+host+':'+port,'http://localhost:'+port,'http://127.0.0.1:'+port,...(process.env.ECHOFALL_ORIGINS||process.env.GIG_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean)])
if(process.env.GIG_ORIGINS&&!process.env.ECHOFALL_ORIGINS)console.warn('Hinweis: GIG_ORIGINS heißt jetzt ECHOFALL_ORIGINS.')
const lan=host==='0.0.0.0'
const accepted=(origin)=>!origin||allowed.has(origin)||(lan&&/^http:\/\/[^/]+:(\d+)$/.exec(origin)?.[1]===port)
const rooms=new Map()
class Depot extends Room{
 // Story-Koop bis 4 Spieler (Entscheidung 14.12.2026; 8 erst im Team-Deathmatch)
 maxClients=COOP.players
 sim={...initial(),coop:true}
 inputs=new Map()
 onCreate(){
  this.maxMessagesPerSecond=55
  rooms.set(this.roomId,this)
  this.onMessage('move',(c,data)=>{if(data&&typeof data.x==='number'&&typeof data.z==='number'&&typeof data.yaw==='number')this.inputs.set(c.sessionId,{...data,at:Date.now()})})
  this.onMessage('use',(c,cmd)=>{if(typeof cmd==='string'&&cmd.length<=24)interact(this.sim,c.sessionId,cmd)})
  // Schuss: nur Blickrichtung kommt vom Client, Munition, Schussfolge und Treffer rechnet der Server
  this.onMessage('fire',(c,aim)=>{if(aim&&typeof aim.yaw==='number'&&typeof aim.pitch==='number')fire(this.sim,c.sessionId,{yaw:aim.yaw,pitch:aim.pitch,ads:aim.ads===true})})
  this.setSimulationInterval(()=>{
   // Jeder Spieler wird jeden Takt gerechnet, ohne frische Eingabe nur die Schwerkraft
   for(const id in this.sim.players){const input=this.inputs.get(id);move(this.sim,this.sim.players[id],input&&Date.now()-input.at<250?input:null,1/20)}
   tick(this.sim,.05)
   this.broadcast('frame',this.sim)
  },50)
 }
 onJoin(c,options){
  const name=String(options?.name||'Gast').replace(/[^a-zA-Z0-9äöüÄÖÜß _-]/g,'').trim().slice(0,16)||'Gast'
  this.sim.players[c.sessionId]={...spawn(Object.keys(this.sim.players).length),name}
 }
 async onDrop(c){this.inputs.delete(c.sessionId);try{await this.allowReconnection(c,20)}catch{}}
 onLeave(c){this.inputs.delete(c.sessionId);delete this.sim.players[c.sessionId]}
 onDispose(){rooms.delete(this.roomId)}
}
const server=new Server({greet:false,transport:new WebSocketTransport({maxPayload:8192,verifyClient:info=>accepted(info.origin)}),
 express:app=>{
 app.disable('x-powered-by')
 app.use((req,res,next)=>{
  if(!accepted(req.headers.origin))return res.sendStatus(403)
  res.set('X-Content-Type-Options','nosniff');res.set('Cache-Control','no-cache');next()
 })
 app.get('/healthz',(_,res)=>res.json({app:'echofall',version:'0.4.0-dev'}))
 app.get('/rooms',(_,res)=>res.json([...rooms].map(([id,r])=>({id,n:Object.keys(r.sim.players).length,max:r.maxClients,leader:Object.values(r.sim.players)[0]?.name||'Gast',done:r.sim.done}))))
 app.use(express.static(web,{index:'index.html',dotfiles:'deny'}))
}})
server.define('grayford02',Depot)
server.listen(Number(port),host).catch(e=>{console.error(e);process.exit(1)})
