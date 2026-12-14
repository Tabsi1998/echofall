const {chromium}=require(process.env.PW_PATH||'playwright'),http=require('node:http'),fs=require('node:fs')
const names=fs.readdirSync('public').filter(n=>n.endsWith('.glb'))
const server=http.createServer((req,res)=>{
 if(req.url=='/'){res.setHeader('content-type','text/html');return res.end('<body style="margin:0"><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script></body>')}
 const f='.'+req.url
 if(!/^\.\/(public|node_modules\/three)\/[a-zA-Z0-9_./-]+$/.test(f)||f.includes('..')||!fs.existsSync(f)){res.statusCode=404;return res.end()}
 res.setHeader('content-type',f.endsWith('.js')?'application/javascript':'model/gltf-binary');fs.createReadStream(f).pipe(res)
}).listen(32994,'127.0.0.1')
;(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{let p=await b.newPage({viewport:{width:1250,height:Math.ceil(names.length/5)*250}})
await p.goto('http://127.0.0.1:32994/')
await p.evaluate(async names=>{
 const T=await import('three'),{GLTFLoader}=await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js')
 const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(innerWidth,innerHeight);document.body.appendChild(r.domElement);r.setClearColor(0x8995a0);r.setScissorTest(true)
 for(const [i,n] of names.entries()){
 const s=new T.Scene(),c=new T.PerspectiveCamera(33,1,.01,100);c.position.set(.4,.26,3.8);c.lookAt(0,0,0)
 const g=await new GLTFLoader().loadAsync('/public/'+n);s.add(g.scene,new T.HemisphereLight(0xffffff,0xccccee,2));const sun=new T.DirectionalLight(0xffeecc,2.4);sun.position.set(1,2,2);s.add(sun)
 const x=i%5*250,y=innerHeight-(Math.floor(i/5)+1)*250
 r.setViewport(x,y,250,250);r.setScissor(x,y,250,250);r.render(s,c)
 const div=document.createElement('div');div.style='position:absolute;background:black;color:white;left:'+x+'px;bottom:'+y+'px';div.textContent=n;document.body.append(div)
 }
},names)
await p.screenshot({path:'models02.png'})}finally{await b.close();server.close()}})()
