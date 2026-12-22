import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

// Desktop-Hülle (#54): nur statische Prüfung, Electron selbst ist kein Teil der Haupt-Abhängigkeiten
const main=readFileSync('desktop/main.cjs','utf8'),pkg=JSON.parse(readFileSync('desktop/package.json','utf8'))
test('Desktop: Fenster ohne Node-Zugriff, fremde Seiten nicht im Spielfenster',()=>{
 assert.match(main,/contextIsolation: true/);assert.match(main,/nodeIntegration: false/);assert.match(main,/sandbox: true/)
 assert.match(main,/will-navigate/);assert.match(main,/setWindowOpenHandler/)
})
test('Desktop: lokaler Server nur auf 127.0.0.1, Spiel mit ?desktop=1',()=>{
 assert.match(main,/'127\.0\.0\.1', port/);assert.match(main,/\/\?desktop=1/)
 assert.match(readFileSync('src/render/quality.ts','utf8'),/has\('desktop'\)\) return 'ultra'/)
})
test('Desktop: Installer packt Server und Spiel, Version wie das Spiel',()=>{
 assert.equal(pkg.main,'main.cjs');assert.equal(pkg.build.win.target,'nsis')
 const res=pkg.build.extraResources[0];assert.equal(res.from,'../dist');assert.deepEqual(res.filter,['server.cjs','public/**/*'])
 assert.equal(pkg.version,JSON.parse(readFileSync('package.json','utf8')).version)
})
