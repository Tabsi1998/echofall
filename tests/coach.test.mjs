import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,spawn,move,sees,solid,height,terrain,props,route,COACH,BED,STEP,R_BOT} from '../src/sim.ts'
import {zone,ground} from '../src/audio/zones.ts'
const start=(x,z,y=BED)=>{const s=initial(),p=s.players.a={...spawn(),x,z,y};return {s,p}}
const go=(s,p,input,seconds)=>{for(let i=0;i<Math.round(seconds/.05);i++)move(s,p,{x:0,z:0,yaw:0,...input},.05)}
const [door]=COACH.doors

test('Wagen: Boden innen, zwei Trittstufen vor jeder Tür, Gelände bleibt flach',()=>{
 assert.ok(Math.abs(height(COACH.x,0)-COACH.floor)<1e-9)
 assert.equal(terrain(COACH.x,0),BED,'Gelände (Grafik) kennt keinen Wagenboden')
 // Stufen nie höher als STEP: vom Gleisbett zu Fuß hinein
 const levels=[BED,height(COACH.x-COACH.w/2-.45,door),height(COACH.x-COACH.w/2-.15,door),COACH.floor]
 for(let i=1;i<levels.length;i++)assert.ok(levels[i]-levels[i-1]>0&&levels[i]-levels[i-1]<=STEP,'Stufe '+i+': '+(levels[i]-levels[i-1]))
 assert.equal(height(COACH.x-COACH.w/2-.15,0),BED,'zwischen den Türen keine Stufe')
})

test('Wagen: durch die Tür hinein und hinaus, nicht durch die Wand',()=>{
 let {s,p}=start(6.5,door)
 go(s,p,{x:1},.7) // 2,5 m: bis in den Gang, nicht zur Tür gegenüber hinaus
 assert.ok(p.x>COACH.x-.3&&Math.abs(p.y-COACH.floor)<.01,'im Gang auf dem Wagenboden: x '+p.x.toFixed(2)+' y '+p.y.toFixed(2))
 go(s,p,{z:1},2);assert.ok(p.z>door+2,'den Mittelgang entlang')
 go(s,p,{x:-1},1);assert.ok(p.x>COACH.x-COACH.w/2,'Seitenwand hält')
 ;({s,p}=start(6.4,0));go(s,p,{x:1},2)
 assert.ok(p.x<COACH.x-COACH.w/2,'neben der Tür kein Durchkommen: x '+p.x.toFixed(2))
 // Hinaus: nach unten ist nie gesperrt
 ;({s,p}=start(COACH.x,door,COACH.floor));go(s,p,{x:-1},2.5)
 assert.ok(p.x<COACH.x-COACH.w/2-.7&&Math.abs(p.y-BED)<.01,'wieder im Gleisbett')
})

test('Wagen: deckt gegen den Wächter, er selbst kommt nicht hinein',()=>{
 const {s,p}=start(COACH.x,0,COACH.floor)
 Object.assign(s.bot,{x:5.8,z:0,h:Math.PI/2}) // steht 3,2 m daneben und schaut her
 assert.equal(sees(s,p),false,'Wände verdecken')
 p.x=6.6;p.y=BED;assert.equal(sees(s,p),true,'draußen sieht er einen')
 for(let z=COACH.z0;z<=COACH.z1;z+=.5)assert.ok(solid(s,COACH.x,z,R_BOT),'Wächter im Wagen bei z '+z)
 for(const d of COACH.doors)assert.ok(solid(s,COACH.x-COACH.w/2,d,R_BOT),'Tür zu schmal für ihn')
 for(const [x,z] of route)assert.ok(!solid(s,x,z,R_BOT),'Wegpunkt frei: '+x+', '+z)
 assert.ok(props.length>0)
})

test('Wagen: drinnen klingt es wie in einem Raum, Holzboden',()=>{
 assert.equal(zone(COACH.x,0),'inside');assert.equal(ground(COACH.x,0),'wood')
 assert.equal(zone(COACH.x+3,0),'open')
})
