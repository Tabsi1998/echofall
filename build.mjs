import {build} from 'esbuild'
import {cpSync,rmSync} from 'node:fs'
rmSync('dist',{recursive:true,force:true})
cpSync('public','dist/public',{recursive:true})
await build({entryPoints:['src/server.ts'],platform:'node',bundle:true,target:'node24',outfile:'dist/server.cjs',external:['msgpackr-extract','bufferutil','utf-8-validate'],legalComments:'eof'})
await build({entryPoints:['src/client.ts'],platform:'browser',bundle:true,target:'es2022',minify:true,sourcemap:true,outfile:'dist/public/app.js',legalComments:'eof',
 alias:{'ez-tree-src':'./node_modules/@dgreenheck/ez-tree/src/lib/index.js'},loader:{'.png':'file','.jpg':'file','.json':'json'},assetNames:'assets/ez/[name]-[hash]',publicPath:''})
