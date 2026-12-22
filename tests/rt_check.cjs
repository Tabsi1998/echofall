// Raytracing-Probe (#36): Rasterbild und Bildzeit gegen Strahlverfolgung im WebGPU-Compute-Shader.
// node tests/rt_check.cjs <ausgabeordner> [label]
// Je Kamerapunkt: Rasterbild (heutiges Spiel), Bildzeit mit und ohne Neuzeichnen der Schattenkarte,
// dann ECHODEV.rt(): Bilder (Licht, Schatten, Spiegelung per Strahl, Spiegelung im Bildschirmraum) und GPU-Zeiten.
// ECHOFALL_Q (Standard &q=ultra), ECHOFALL_SIZE, ECHOFALL_UNCAP=1, ECHOFALL_RT_RUNS (Messläufe), ECHOFALL_RT_SCALE (Auflösungsanteil der Strahlen)
const {chromium}=require(process.env.PW_PATH||'playwright')
const env=require('./env.cjs')
const fs=require('node:fs'),path=require('node:path')
const url=env('URL')||'http://127.0.0.1:32171'
const out=process.argv[2]||'rt',label=process.argv[3]||'rt'
fs.mkdirSync(out,{recursive:true})
// Gleiche Punkte wie tests/shots.cjs (x, z, Blick, Neigung); Bahnsteig und Gleise zeigen nasse Flächen
const views=JSON.parse(env('VIEWS')||'null')||{
 elena:[-6.4,6.6,.0,-.05],
 street:[-6,20,0,0],
 machine:[-3.6,8,-.25,.08],
 platform:[-3.8,26,-.2,.02],
 tracks:[2.6,24,.05,0],
}
const frames=p=>p.evaluate(()=>new Promise(res=>{let n=0,t=performance.now();const f=()=>{if(++n<90)requestAnimationFrame(f);else res(+((performance.now()-t)/n).toFixed(2))};requestAnimationFrame(f)}))
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-webgpu','--enable-webgpu-developer-features',...(env('UNCAP')?['--disable-frame-rate-limit','--disable-gpu-vsync']:[])]})
 const [W,H]=(env('SIZE')||'1600x900').split('x').map(Number)
 const p=await b.newPage({viewport:{width:W,height:H}})
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
 p.setDefaultTimeout(180000)
 await p.goto(url+'/?dev=1'+(env('Q')||'&q=ultra'))
 await p.evaluate(()=>localStorage.clear())
 await p.click('#solo');await p.locator('#skip').waitFor();await p.click('#skip');await p.locator('#hud').waitFor();await p.waitForTimeout(5000)
 const gpu=await p.evaluate(()=>{const c=document.createElement('canvas').getContext('webgl2');const d=c.getExtension('WEBGL_debug_renderer_info');return d?c.getParameter(d.UNMASKED_RENDERER_WEBGL):'?'})
 const report={label,gpu,viewport:W+'x'+H,uncapped:!!env('UNCAP'),views:{}}
 let fail=false
 for(const [name,v] of Object.entries(views)){
  await p.evaluate(v=>window.ECHODEV.cam(...v),v);await p.waitForTimeout(2400)
  const rasterMs=await frames(p)
  // Kosten der heutigen Schattenlösung: Schattenkarte einfrieren statt jedes Bild neu zeichnen
  await p.evaluate(()=>{ECHOSCENE.moon.shadow.autoUpdate=false});const noShadowMs=await frames(p)
  await p.evaluate(()=>{ECHOSCENE.moon.shadow.autoUpdate=true})
  await p.screenshot({path:path.join(out,`${label}-${name}-raster.png`)})
  const rt=await p.evaluate(o=>window.ECHODEV.rt(o),{runs:+(env('RT_RUNS')||10),scale:+(env('RT_SCALE')||1)})
  if(!rt.ok||rt.validation){fail=true;console.log('RT FEHLER',name,JSON.stringify(rt))}
  if(rt.stackFull){fail=true;console.log('RT STAPEL VOLL',name,rt.stackFull,'Knoten verworfen')}
  for(const [k,data] of Object.entries(rt.images||{}))fs.writeFileSync(path.join(out,`${label}-${name}-rt-${k}.png`),Buffer.from(data.split(',')[1],'base64'))
  delete rt.images
  report.views[name]={rasterMs,shadowMapMs:+(rasterMs-noShadowMs).toFixed(2),...rt}
  const t=rt.times||{}
  console.log(name.padEnd(9),`Raster ${rasterMs} ms (Schattenkarte ${report.views[name].shadowMapMs} ms)`,
   Object.entries(t).map(([k,x])=>`${k} ${isNaN(x.gpuMs)||x.gpuMs===null?x.wallMs+'*':x.gpuMs}`).join(' | '),`ms; spiegelnd ${rt.reflective||0} px`)
 }
 report.errors=errors
 fs.writeFileSync(path.join(out,label+'-report.json'),JSON.stringify(report,null,1))
 console.log('Bericht:',path.join(out,label+'-report.json'),'(* = Uhrzeit statt GPU-Zeitstempel)')
 if(errors.length)console.log('Seitenfehler:',errors)
 await b.close()
 process.exit(fail?1:0)
})()
