// Prüfbilder von Jonas im Hauptmenü: Gesamtbild, Nahaufnahme von hinten, Seite, Hase.
// node tests/jonas_shots.cjs <ausgabeordner>   (Server muss laufen; PW_PATH, ECHOFALL_URL wie bei shots.cjs)
const {chromium}=require(process.env.PW_PATH||'playwright')
const env=require('./env.cjs')
const fs=require('node:fs'),path=require('node:path')
const url=env('URL')||'http://127.0.0.1:32171',out=process.argv[2]||'shots'
fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']})
 const p=await b.newPage({viewport:{width:1600,height:900}});const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});p.setDefaultTimeout(90000)
 await p.goto(url+'/?dev=1&q='+(env('Q')||'hoch'));await p.locator('body.live').waitFor();await p.waitForTimeout(2500)
 await p.screenshot({path:path.join(out,'jonas-menue.png')})
 const info=await p.evaluate(()=>{const h=window.ECHOSCENE.hero,T=window.ECHOTHREE,box=new T.Box3().setFromObject(h.root);let meshes=0;h.root.traverse(o=>{if(o.isMesh)meshes++});return {visible:h.root.visible,pos:h.root.position.toArray().map(v=>+v.toFixed(2)),height:+(box.max.y-box.min.y).toFixed(2),meshes}})
 console.log('Figur',JSON.stringify(info))
 // Nahaufnahmen: Menütext ausblenden, Kamera frei setzen, Blitzlicht festhalten, damit man die Ausstattung beurteilen kann
 await p.addStyleTag({content:'#menu{visibility:hidden}'})
 const [x,z]=info.pos.filter((_,i)=>i!==1)
 const views={hinten:[[x-.25,1.5,z+1.7],[x,1.25,z]],seite:[[x-1.7,1.45,z+.5],[x,1.2,z]],hase:[[x-.5,1.15,z+.65],[x-.12,1.05,z+.12]],vorn:[[x+.6,1.6,z-1.8],[x,1.3,z]]}
 for(const light of [0,.55])for(const [name,[pos,look]] of Object.entries(views)){
  await p.evaluate(([pos,look,fig,light])=>{window.ECHODEV.shot({pos,look,fov:42,figure:fig});window.ECHODEV.holdFlash(light)},[pos,look,await p.evaluate(()=>window.ECHODEV.menu.shot(0).figure),light])
  await p.waitForTimeout(700);await p.screenshot({path:path.join(out,'jonas-'+name+(light?'-hell':'')+'.png')})
 }
 console.log(errors.length?'FEHLER '+JSON.stringify(errors):'Keine Seitenfehler');await b.close();process.exit(errors.length?1:0)
})()
