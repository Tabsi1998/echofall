// ECHOFALL Desktop (#54): Electron-Hülle um dasselbe Spiel wie im Browser.
// - Ohne Serveradresse startet sie den mitgelieferten Server (dist/server.cjs) nur für diesen Rechner (127.0.0.1) und spielt darauf.
//   Koop mit anderen läuft über einen gemeinsamen Server (README: Heimnetz oder Docker).
// - Mit Serveradresse (Einstellung "server" oder --server=https://…) lädt sie das Spiel direkt von dort: gleicher Raum wie die
//   Browser-Spieler (Crossplay) und immer derselbe Stand wie der Server (Aktualisierung kommt mit dem Server).
// - Vollbild (F11 wechselt), Fenstergröße und Server stehen in config.json im Benutzerordner (app.getPath('userData')).
// - Grafik: ?desktop=1 startet ohne gespeicherte Wahl auf Ultra (src/render/quality.ts), im Spiel weiter umstellbar.
const {app, BrowserWindow, shell, Menu} = require('electron')
const {spawn} = require('node:child_process')
const {readFileSync, writeFileSync, mkdirSync} = require('node:fs')
const {join} = require('node:path')
const net = require('node:net')

const DEFAULTS = {server: '', fullscreen: true, width: 1920, height: 1080}
const configFile = () => join(app.getPath('userData'), 'config.json')
const stored = () => {try {return JSON.parse(readFileSync(configFile(), 'utf8')) || {}} catch {return {}}}
function readConfig() {
 const c = stored()
 // Befehlszeile geht vor: --server=URL, --windowed, --size=1600x900
 for (const a of process.argv) {
  if (a.startsWith('--server=')) c.server = a.slice(9)
  if (a === '--windowed') c.fullscreen = false
  const m = /^--size=(\d{3,4})x(\d{3,4})$/.exec(a)
  if (m) {c.width = +m[1]; c.height = +m[2]}
 }
 return {...DEFAULTS, ...c}
}
function saveConfig(c) {
 try {mkdirSync(app.getPath('userData'), {recursive: true}); writeFileSync(configFile(), JSON.stringify(c, null, 1))} catch {}
}
// Nur http(s) mit Host, sonst lokal spielen
function serverUrl(raw) {
 try {const u = new URL(raw); return /^https?:$/.test(u.protocol) && u.host ? u.origin : ''} catch {return ''}
}
const freePort = () => new Promise((ok, fail) => {
 const s = net.createServer().once('error', fail).listen(0, '127.0.0.1', () => {const {port} = s.address(); s.close(() => ok(port))})
})
// Mitgelieferter Server: läuft mit der Node-Laufzeit von Electron (ELECTRON_RUN_AS_NODE), nur auf 127.0.0.1
let local = null
async function startLocal() {
 const game = app.isPackaged ? join(process.resourcesPath, 'game') : join(__dirname, '..', 'dist')
 const port = String(await freePort())
 local = spawn(process.execPath, [join(game, 'server.cjs'), '127.0.0.1', port, join(game, 'public')], {env: {...process.env, ELECTRON_RUN_AS_NODE: '1'}, stdio: 'inherit', windowsHide: true})
 const base = 'http://127.0.0.1:' + port
 for (let i = 0; i < 100; i++) {
  try {if ((await fetch(base + '/healthz')).ok) return base} catch {}
  await new Promise(r => setTimeout(r, 100))
 }
 throw new Error('Lokaler Server startet nicht')
}
async function main() {
 const c = readConfig()
 const base = serverUrl(c.server) || await startLocal()
 Menu.setApplicationMenu(null)
 const win = new BrowserWindow({
  width: c.width, height: c.height, fullscreen: c.fullscreen, backgroundColor: '#05070a', title: 'ECHOFALL', autoHideMenuBar: true,
  webPreferences: {contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false},
 })
 // Nur das Spiel selbst im Fenster; fremde Links öffnen im Browser
 const own = u => {try {return new URL(u).origin === base} catch {return false}}
 win.webContents.setWindowOpenHandler(({url}) => {if (/^https?:/.test(url)) shell.openExternal(url); return {action: 'deny'}})
 win.webContents.on('will-navigate', (e, url) => {if (!own(url)) {e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url)}})
 win.webContents.on('before-input-event', (e, i) => {
  if (i.type === 'keyDown' && i.key === 'F11') {e.preventDefault(); win.setFullScreen(!win.isFullScreen())}
 })
 // Beim Schließen Vollbild und Fenstergröße merken (Befehlszeilen-Werte werden nicht gespeichert)
 win.on('close', () => {const {width, height} = win.getNormalBounds(); saveConfig({...DEFAULTS, ...stored(), fullscreen: win.isFullScreen(), width, height})})
 await win.loadURL(base + '/?desktop=1')
}
app.on('window-all-closed', () => app.quit())
app.on('quit', () => local?.kill())
app.whenReady().then(main).catch(e => {console.error(e); app.quit()})
