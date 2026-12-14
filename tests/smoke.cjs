const {chromium}=require(process.env.PW_PATH||'playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 const errors=[]
 try{
 const open=async()=>{let p=await b.newPage({viewport:{width:1152,height:648}})
 p.on('pageerror',e=>{errors.push(e.message);console.error('page',e.message)})
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))})
 p.setDefaultTimeout(16000);await p.goto('http://127.0.0.1:32171');return p}
 const a=await open()
 await a.screenshot({path:'menu02.png'})
 await a.click('#solo');await a.locator('#skip').waitFor();await a.waitForTimeout(500);await a.screenshot({path:'intro02.png'});await a.click('#skip');await a.locator('#hud').waitFor();await a.waitForTimeout(1200);console.log(await a.locator('#error').textContent())
 await a.screenshot({path:'station02.png'})
 const walk=async(p,txt)=>{await p.keyboard.down('w');try{await p.locator('#prompt').filter({hasText:txt}).waitFor()}finally{await p.keyboard.up('w')}}
 await walk(a,'Elena');await a.screenshot({path:'elena02.png'});await a.keyboard.press('e');await a.locator('#choices button').first().click()
 await a.keyboard.press('m');await a.screenshot({path:'map02.png'});await a.keyboard.press('m')
 await a.reload();await a.click('#resume');await a.locator('#goal').filter({hasText:'Depot'}).waitFor()
 await a.keyboard.press('Escape');await a.locator('#choices button').last().click()
 await a.click('#lan');await a.click('#create')
 await a.waitForTimeout(600);console.log(await a.locator('#error').textContent())
 const c=await open();await c.click('#lan');await c.click('#list button')
 await a.getByText('2 / 8 IM RAUM').waitFor()
 await walk(a,'Elena');await a.screenshot({path:'elena02.png'});await a.keyboard.press('e');await a.locator('#choices button').first().click()
 await c.locator('#goal').filter({hasText:'Depot'}).waitFor()
 await c.screenshot({path:'lan02.png'})
 console.log('Coop dialogue and resume OK')
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})()
