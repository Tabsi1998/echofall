// Ingame-Screenshots und Bildzeitmessung. Portabel: PW_PATH auf Playwright setzen, ECHOFALL_URL auf den Testserver.
// node tests/shots.cjs <ausgabeordner> [label]
const {chromium}=require(process.env.PW_PATH||'playwright')
const env=require('./env.cjs')
const fs=require('node:fs'),path=require('node:path')
const url=env('URL')||'http://127.0.0.1:32171'
const out=process.argv[2]||'shots',label=process.argv[3]||'shot'
fs.mkdirSync(out,{recursive:true})
// Kamerapositionen: x,z,yaw,pitch (Meter, Bogenmaß). Gleich vor und nach Änderungen.
const views=JSON.parse(env('VIEWS')||'null')||{
 elena:[-6.4,6.6,.0,-.05],
 closeup:[-6.5,5.3,.0,-.02],
 street:[-6,20,0,0],
 machine:[-3.6,8,-.25,.08],
 platform:[-3.8,26,-.2,.02],
 tracks:[2.6,24,.05,0],
 coach:[9,9.2,0,-.06],          // im begehbaren Wagen, Blick den Gang entlang (#23)
 coachside:[5.4,-2,-1.25,.06],   // Wagenseite vom Nachbargleis
 walkerside:[-3.6,-4,-1.11,.22,[4.5,-8,0]],
 walkerfront:[-4,-17,-.25,.25,[1.8,-26,-.6]],
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-webgpu',...(env('UNCAP')?['--disable-frame-rate-limit','--disable-gpu-vsync']:[])]})
 // ECHOFALL_SIZE=2560x1440 misst in anderer Auflösung, ECHOFALL_UNCAP=1 ohne Bildratenbegrenzung (echte Bildzeit statt Monitor-Deckel)
 const [W,H]=(env('SIZE')||'1600x900').split('x').map(Number)
 const p=await b.newPage({viewport:{width:W,height:H}})
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 p.setDefaultTimeout(60000)
 const t0=Date.now()
 await p.goto(url+'/?dev=1'+(env('Q')||''))
 await p.evaluate(()=>localStorage.clear())
 await p.click('#solo');try{await p.locator('#skip').waitFor()}catch(e){console.log('START FEHLER',await p.locator('#error').textContent(),errors);await p.screenshot({path:path.join(out,label+'-fehler.png')});await b.close();process.exit(1)}const loaded=Date.now()-t0
 await p.click('#skip');await p.locator('#hud').waitFor();await p.waitForTimeout(+(env('WARM')||5000))
 const gpu=await p.evaluate(()=>{const c=document.createElement('canvas').getContext('webgl2');const d=c.getExtension('WEBGL_debug_renderer_info');return d?c.getParameter(d.UNMASKED_RENDERER_WEBGL):'?'})
 const report={label,gpu,viewport:W+'x'+H,uncapped:!!env('UNCAP'),loadMs:loaded,views:{}}
 for(const [name,v] of Object.entries(views)){
  if(v[4])await p.evaluate(b=>window.ECHODEV?.bot(...b),v[4]),await p.waitForTimeout(1500)
  const ok=await p.evaluate(v=>window.ECHODEV?.cam(...v),v)
  if(env('EVAL'))console.log('EVAL',JSON.stringify(await p.evaluate(env('EVAL'))))
  await p.waitForTimeout(+(env('WAIT')||1200))
  await p.waitForTimeout(1200)
  const stats=await p.evaluate(()=>new Promise(res=>{let n=0,t=performance.now(),worst=0,last=t;const f=()=>{const now=performance.now();worst=Math.max(worst,now-last);last=now;if(++n<90)requestAnimationFrame(f);else res({fps:+(n*1000/(now-t)).toFixed(1),ms:+((now-t)/n).toFixed(2),worstMs:+worst.toFixed(1),info:window.ECHODEV?.info?.()})};requestAnimationFrame(f)}))
  report.views[name]={cam:ok!==undefined,...stats}
  await p.screenshot({path:path.join(out,label+'-'+name+'.png')})
 }
 report.errors=errors
 fs.writeFileSync(path.join(out,label+'-report.json'),JSON.stringify(report,null,1))
 console.log(JSON.stringify(report,null,1))
 await b.close()
})()
