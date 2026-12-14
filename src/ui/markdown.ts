// Kleiner Markdown-Leser für die Credits im Spiel: Überschriften, Absätze, Listen, Tabellen, Links.
// Liefert Daten statt HTML, damit fremder Text nie als Markup im Dokument landet.
export type Span = {text: string, href?: string}
export type Block = {type: 'h', level: number, spans: Span[]} | {type: 'p', spans: Span[]} | {type: 'ul', items: Span[][]} | {type: 'table', head: Span[][], rows: Span[][][]}

// Zeilentext: Links werden klickbar (nur http/https), Hervorhebungen und Code werden zu einfachem Text
export function inline(text: string): Span[] {
 const out: Span[] = [], plain = (s: string) => s.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1')
 let rest = text
 for (let m; (m = /\[([^\]]+)\]\(([^)\s]+)\)/.exec(rest));) {
  if (m.index) out.push({text: plain(rest.slice(0, m.index))})
  out.push(/^https?:\/\//.test(m[2]) ? {text: plain(m[1]), href: m[2]} : {text: plain(m[1])})
  rest = rest.slice(m.index + m[0].length)
 }
 if (rest) out.push({text: plain(rest)})
 return out
}
const cells = (line: string) => line.trim().replace(/^\||\|$/g, '').split('|').map(c => inline(c.trim()))

export function parse(md: string): Block[] {
 const out: Block[] = [], lines = md.replace(/\r/g, '').split('\n')
 for (let i = 0; i < lines.length; i++) {
  const line = lines[i].trim()
  if (!line) continue
  const h = /^(#{1,4})\s+(.*)$/.exec(line)
  if (h) {out.push({type: 'h', level: h[1].length, spans: inline(h[2])}); continue}
  if (line.startsWith('|') && /^\|[\s:|-]+\|?$/.test((lines[i + 1] || '').trim())) {
   const head = cells(line), rows: Span[][][] = []
   for (i += 2; i < lines.length && lines[i].trim().startsWith('|'); i++) rows.push(cells(lines[i]))
   i--; out.push({type: 'table', head, rows}); continue
  }
  if (/^[-*]\s+/.test(line)) {
   const items: Span[][] = []
   for (; i < lines.length && /^[-*]\s+/.test(lines[i].trim()); i++) items.push(inline(lines[i].trim().replace(/^[-*]\s+/, '')))
   i--; out.push({type: 'ul', items}); continue
  }
  const text = [line]
  for (; i + 1 < lines.length && lines[i + 1].trim() && !/^(#{1,4}\s|\||[-*]\s)/.test(lines[i + 1].trim()); i++) text.push(lines[i + 1].trim())
  out.push({type: 'p', spans: inline(text.join(' '))})
 }
 return out
}
