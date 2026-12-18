import Papa from 'papaparse'
import { parseFragment, type DefaultTreeAdapterMap } from 'parse5'

type Element = DefaultTreeAdapterMap['element']
type Node = DefaultTreeAdapterMap['childNode']
export type Part = { text: string; url?: string }
export type Cell = Part[]
export type Grid = Cell[][]
type Region = { r: number; c: number; w: number; h: number }
export type Table = {
  rows: Grid
  width: number
  uneven: number[]
  regions: Region[]
  merged: number
  blocked: number
  source: 'HTML' | 'TSV' | 'Text'
}
export type Options = { header: boolean; links: boolean; breaks: boolean; fill?: boolean }
export const defaults: Options = { header: true, links: true, breaks: true }
const maxLength = 1_000_000
const maxCells = 10000

function finish(rows: Grid, source: Table['source'], regions: Region[] = [], blocked = 0): Table {
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0)
  if (!width) throw Error('empty')
  if (rows.length * width > maxCells || width > 200) throw Error('size')
  const uneven: number[] = []
  rows.forEach((row, i) => {
    if (row.length !== width) uneven.push(i + 1)
    for (let c = 0; c < width; c++) row[c] ??= []
  })
  return { rows, width, source, uneven, regions, merged: regions.length, blocked }
}

function isElement(n: Node): n is Element {
  return 'tagName' in n
}
function attr(e: Element, name: string) {
  return e.attrs.find((a) => a.name === name)?.value
}
function find(nodes: Node[], tag: string): Element[] {
  const result: Element[] = []
  const stack = nodes.slice().reverse()
  while (stack.length) {
    const n = stack.pop()!
    if (!isElement(n)) continue
    if (n.tagName === tag) result.push(n)
    for (let i = n.childNodes.length - 1; i >= 0; i--) stack.push(n.childNodes[i])
  }
  return result
}

function safeLink(raw: string) {
  try {
    const url = new URL(raw)
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password)
      return raw.trim()
  } catch {
    /* A relative URL cannot be resolved without a trusted base. */
  }
}

function htmlTable(html: string): Table | undefined {
  // Parse as inert data. Never insert clipboard HTML into the page.
  const tables = find(parseFragment(html).childNodes, 'table')
  if (tables.length > 1) throw Error('multiple')
  if (!tables.length) return
  const lines = find(tables[0].childNodes, 'tr')
  const rows: Grid = lines.map(() => [])
  const regions: Region[] = []
  // rowspan=0 stops at the end of its own thead/tbody/tfoot, not the next group.
  const groupEnds = new Map(lines.map((line, index) => [line.parentNode, index + 1]))
  let blocked = 0,
    occupied = 0

  function parts(el: Element, depth = 0): Part[] {
    if (depth > 80) throw Error('size')
    if (['style', 'script', 'noscript', 'iframe'].includes(el.tagName)) return []
    if (el.tagName === 'br') return [{ text: '\n' }]
    if (el.tagName === 'img') return [{ text: attr(el, 'alt') ?? '' }]
    const result: Part[] = []
    // Source indentation between paragraphs isn't a user-entered line break.
    const blocks = ['div', 'p', 'li']
    const hasBlocks = el.childNodes.some((n) => isElement(n) && blocks.includes(n.tagName))
    let afterBlock = false
    for (const child of el.childNodes) {
      const block = isElement(child) && blocks.includes(child.tagName)
      const content: Part[] = []
      if ('value' in child) {
        const text = hasBlocks ? child.value.replace(/^\s*[\r\n]\s*|[\r\n]\s*$/g, '') : child.value
        if (!text || (hasBlocks && !text.trim() && (afterBlock || !result.length))) continue
        content.push({ text })
      } else if (isElement(child)) {
        for (const part of parts(child, depth + 1)) content.push(part)
      }
      if (!content.length) continue
      if (
        (block || afterBlock) &&
        result.length &&
        !result.at(-1)!.text.endsWith('\n') &&
        !content[0].text.startsWith('\n')
      )
        result.push({ text: '\n' })
      for (const part of content) result.push(part)
      afterBlock = block
    }
    const href = attr(el, 'href')
    if (el.tagName === 'a' && href) {
      const url = safeLink(href)
      if (!url) blocked++
      else {
        const label = result.map((p) => p.text).join('')
        return [{ text: label.trim() ? label : attr(el, 'title')?.trim() || url, url }]
      }
    }
    return result
  }

  lines.forEach((tr, r) => {
    let c = 0
    for (const el of tr.childNodes) {
      if (!isElement(el) || !['td', 'th'].includes(el.tagName)) continue
      while (rows[r][c]) c++
      const w = Math.max(1, parseInt(attr(el, 'colspan') ?? '') || 1)
      const span = parseInt(attr(el, 'rowspan') ?? '')
      const left = groupEnds.get(tr.parentNode)! - r
      const h = Math.min(left, span === 0 ? left : Math.max(1, span || 1))
      occupied += w * h
      if (occupied > maxCells || c + w > 200) throw Error('size')
      if (w * h > 1) regions.push({ r, c, w, h })
      for (let y = r; y < r + h; y++)
        for (let x = c; x < c + w; x++) {
          if (rows[y][x]) throw Error('overlap')
          rows[y][x] = []
        }
      rows[r][c] = parts(el)
      c += w
    }
  })
  return finish(rows, 'HTML', regions, blocked)
}

export function readTable(plain: string, html = ''): Table {
  if (html.length > maxLength || plain.length > maxLength) throw Error('size')
  if (html) {
    const parsed = htmlTable(html)
    if (parsed) return parsed
  }
  if (!plain.trim()) throw Error('empty')
  const text = plain.replace(/\r\n?/g, '\n').replace(/\n$/, '')
  const result = Papa.parse<string[]>(text, {
    delimiter: '\t',
    newline: '\n',
    preview: maxCells + 1,
  })
  if (result.errors.length) throw Error('quotes')
  if (result.data.length > maxCells || result.data.some((row) => row.length > 200))
    throw Error('size')
  return finish(
    result.data.map((row) => row.map((value) => [{ text: value }])),
    text.includes('\t') ? 'TSV' : 'Text',
  )
}

// Protect literal text from GitHub Markdown, without escaping our own links or <br>.
function escapeText(value: string, breaks: boolean) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/([\\|\x60*_[\]~])/g, '\\$1')
    .replace(/\r\n?|\n/g, breaks ? '<br>' : ' ')
}
function destination(url: string) {
  return url
    .replace(/[\s|()<>\\\x60]/g, (encode) =>
      encode === '(' ? '%28' : encode === ')' ? '%29' : encodeURIComponent(encode),
    )
    .replace(/&/g, '&amp;')
}

function address(row: number, col: number) {
  const prefix = col >= 26 ? String.fromCharCode(64 + Math.floor(col / 26)) : ''
  return prefix + String.fromCharCode(65 + (col % 26)) + (row + 1)
}

export function convert(table: Table, options: Options) {
  const ranges = table.regions.map(
    ({ r, c, w, h }) => address(r, c) + ':' + address(r + h - 1, c + w - 1),
  )
  // Bound amplification before materializing copies of rich cells.
  let extra = 0
  for (const { r, c, w, h } of table.regions) {
    const cost = table.rows[r][c].reduce(
      (sum, p) => sum + p.text.length + (p.url?.length ?? 0) + 16,
      0,
    )
    extra += cost * (w * h - 1)
  }
  const canFill = extra <= maxLength
  const fill = options.fill && canFill && ranges.length > 0
  const body = fill ? table.rows.map((row) => row.slice()) : table.rows
  if (fill) {
    for (const { r, c, w, h } of table.regions)
      for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) body[y][x] = table.rows[r][c]
  }
  const rows: Grid = options.header
    ? body
    : [Array.from({ length: table.width }, (_, i) => [{ text: 'Column ' + (i + 1) }]), ...body]
  let links = 0,
    breaks = 0
  const lines = rows.map(
    (row) =>
      '| ' +
      row
        .map((cell) =>
          cell
            .map((part) => {
              if (part.url) links++
              breaks += part.text.match(/\r\n?|\n/g)?.length ?? 0
              const text = escapeText(part.text, options.breaks)
              return part.url && options.links
                ? '[' + text + '](' + destination(part.url) + ')'
                : text
            })
            .join(''),
        )
        .join(' | ') +
      ' |',
  )
  lines.splice(1, 0, '|' + ' --- |'.repeat(table.width))
  return { ranges, canFill, rows, links, breaks, markdown: lines.join('\n') }
}
