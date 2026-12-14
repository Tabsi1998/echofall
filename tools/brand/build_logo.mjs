// Erzeugt das ECHOFALL-Logo „Funksignal“ und die Symbole aus einer Beschreibung:
//   public/logo.svg        bewegt (Flackern, Ring-Puls, wandernde Störlinie; ruht bei „reduzierte Bewegung“)
//   public/logo-still.svg  ruhig (README, Einstellung „Flackern aus“)
//   public/favicon.svg     Ring-Zeichen fürs Tab
//   public/icons/*.png     App-Symbole (nur mit Playwright: PW_PATH setzen)
// Aufruf: node tools/brand/build_logo.mjs
// Eigenes Schriftbild aus Linien, keine Schriftdatei nötig. Buchstabenhöhe 100, das O ist der ECHO-Ring.
import {writeFileSync, mkdirSync} from 'node:fs'

const INK = '#f5f4ed', ICE = '#7de3db', NIGHT = '#07131b'
const GAP = 46, PAD = 34, TOP = 34, H = 100
// Buchstabe: Breite, Pfad (Ursprung oben links), optional matt
const GLYPHS = {
 E: [56, 'M56 0H0V100H56M0 50H45'],
 C: [84, 'M84 21A50 50 0 1 0 84 79'],
 H: [60, 'M0 0V100M60 0V100M0 50H60'],
 O: [96, null],
 F: [54, 'M54 0H0V100M0 50H41'],
 A: [68, 'M0 100L34 0L68 100', .38],
 L: [50, 'M0 0V100H50'],
}
const WORD = 'ECHOFALL'

function logo(animated) {
 let x = PAD, parts = ''
 WORD.split('').forEach((ch, i) => {
  const [w, d, dim] = GLYPHS[ch]
  if (ch === 'O') {
   const cx = x + w / 2, cy = TOP + H / 2
   parts += `<g class="ring"><circle class="r3" cx="${cx}" cy="${cy}" r="64" stroke-width="7" opacity=".09"/><circle class="r2" cx="${cx}" cy="${cy}" r="54" stroke-width="7" opacity=".22"/><circle cx="${cx}" cy="${cy}" r="42" stroke-width="16" opacity=".35" filter="url(#glow)"/><circle cx="${cx}" cy="${cy}" r="42" stroke-width="8"/></g>`
  } else parts += `<path class="l l${i}" transform="translate(${x} ${TOP})" d="${d}"${dim ? ` opacity="${dim}"` : ''}/>`
  x += w + GAP
 })
 const W = x - GAP + PAD, Ht = TOP * 2 + H
 const css = animated ? `<style>
.l{animation:drop 9s steps(1) infinite}.l1{animation-duration:13s;animation-delay:-3s}.l2{animation-duration:17s;animation-delay:-8s}.l4{animation-duration:11s;animation-delay:-5s}.l5{animation-duration:7s;animation-delay:-2s}.l6{animation-duration:19s;animation-delay:-11s}.l7{animation-duration:23s;animation-delay:-4s}
.r2,.r3{transform-box:fill-box;transform-origin:center;animation:pulse 3.4s ease-out infinite}.r3{animation-delay:.5s}
.line{animation:wander 8s linear infinite}
@keyframes drop{0%,100%{visibility:visible}90%{visibility:hidden}91%{visibility:visible}94%{visibility:hidden}94.6%{visibility:visible}}
@keyframes pulse{0%{transform:scale(.8);stroke-opacity:1}70%,100%{transform:scale(1.12);stroke-opacity:0}}
@keyframes wander{0%{transform:translateY(-62px);opacity:0}8%{opacity:1}46%{opacity:.25}50%{opacity:1}92%{opacity:1}100%{transform:translateY(52px);opacity:0}}
@media (prefers-reduced-motion:reduce){.l,.r2,.r3,.line{animation:none}}
</style>` : ''
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${Ht}" role="img" aria-label="ECHOFALL" fill="none" stroke-linecap="butt" stroke-linejoin="miter">
<title>ECHOFALL</title>
<defs><filter id="glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="9"/></filter>
<linearGradient id="sweep" x1="0" x2="1"><stop offset="0" stop-color="${ICE}" stop-opacity="0"/><stop offset=".5" stop-color="${ICE}"/><stop offset="1" stop-color="${ICE}" stop-opacity="0"/></linearGradient></defs>${css}
<g stroke="${INK}" stroke-width="7">${parts.replace(/<g class="ring">/, `<g class="ring" stroke="${ICE}">`)}</g>
<rect class="line" x="0" y="${TOP + 58}" width="${W}" height="2.5" fill="url(#sweep)"/>
</svg>
`
}
// Tab- und App-Symbol: der Ring allein auf Nachtblau, mit Störlinie
const icon = (round = 22) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none">
<rect width="128" height="128" rx="${round}" fill="${NIGHT}"/>
<circle cx="64" cy="64" r="50" stroke="${ICE}" stroke-width="5" opacity=".16"/>
<circle cx="64" cy="64" r="30" stroke="${ICE}" stroke-width="11"/>
<rect x="6" y="73" width="116" height="4" fill="${ICE}" opacity=".55"/>
</svg>
`
mkdirSync('public/icons', {recursive: true})
writeFileSync('public/logo.svg', logo(true))
writeFileSync('public/logo-still.svg', logo(false))
writeFileSync('public/favicon.svg', icon())
writeFileSync('public/site.webmanifest', JSON.stringify({name: 'ECHOFALL', short_name: 'ECHOFALL', display: 'fullscreen', orientation: 'landscape', background_color: NIGHT, theme_color: NIGHT,
 icons: [192, 512].map(s => ({src: `icons/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png'}))}, null, 1) + '\n')
console.log('SVG geschrieben.')

// PNG-Symbole über den Browser rastern (Playwright liegt außerhalb des Repos)
if (process.env.PW_PATH) {
 const {chromium} = (await import('node:module')).createRequire(import.meta.url)(process.env.PW_PATH)
 const b = await chromium.launch({channel: 'chrome', headless: true})
 for (const [size, round] of [[32, 22], [180, 0], [192, 0], [512, 0]]) {
  const p = await b.newPage({viewport: {width: size, height: size}})
  await p.setContent(`<body style="margin:0;background:transparent">${icon(round).replace('<svg ', `<svg width="${size}" height="${size}" `)}`)
  await p.screenshot({path: `public/icons/icon-${size}.png`, omitBackground: true})
  await p.close()
 }
 await b.close()
 console.log('PNG-Symbole geschrieben.')
} else console.log('PW_PATH fehlt: PNG-Symbole nicht neu erzeugt.')
