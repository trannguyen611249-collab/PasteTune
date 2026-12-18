import { test, expect } from 'vitest'
import { marked } from 'marked'
import { convert, defaults, readTable } from '../src/table'

const md = (text: string) => convert(readTable(text), defaults).markdown

test('keeps IDs, decimals, empty cells and trailing tab', () => {
  expect(md('ID\tPrice\tNote\r\n001\t12.00\t\r\n')).toBe(
    '| ID | Price | Note |\n| --- | --- | --- |\n| 001 | 12.00 |  |',
  )
})
test('uses quoted multiline TSV fields', () => {
  expect(md('A\tB\n1\t"two\n""lines"""')).toContain('two<br>"lines"')
})
test('pads and reports short rows', () => {
  const t = readTable('X\tY\n1\n2\t')
  expect(t.uneven).toEqual([2])
  expect(t.rows[1]).toHaveLength(2)
})
test('prefers HTML when present and preserves links and line breaks', () => {
  const t = readTable(
    'fallback',
    '<table><tr><th>Docs</th></tr><tr><td><a href="https://a.co/b(c)">A</a><br>B</td></tr></table>',
  )
  const out = convert(t, defaults)
  expect(out.links).toBe(1)
  expect(out.markdown).toContain('[A](https://a.co/b%28c%29)<br>B')
  expect(convert(t, { header: false, links: false, breaks: false }).markdown).toBe(
    '| Column 1 |\n| --- |\n| Docs |\n| A B |',
  )
})
test('does not emit active clipboard markup or javascript links', () => {
  const t = readTable(
    '',
    '<table><tr><td><a href="javascript:alert(1)">test</a><script>evil</script></td></tr></table>',
  )
  expect(t.blocked).toBe(1)
  expect(convert(t, defaults).markdown).toBe('| test |\n| --- |')
  expect(md('<img onerror=x>')).not.toContain('<img')
})
test('expands merged areas without shifting the next row', () => {
  const t = readTable(
    '',
    '<table><tr><th colspan="2">Title</th></tr><tr><td rowspan="2">one</td><td>two</td></tr><tr><td>three</td></tr></table>',
  )
  expect(t.merged).toBe(2)
  expect(t.uneven).toEqual([])
  expect(convert(t, defaults).markdown).toContain('|  | three |')
})
test('escapes Markdown formatting characters in GFM', () => {
  const out = md('Column\tValue\nA|B\t**bold**')
  const html = marked.parse(out)
  expect(html).toContain('<td>A|B</td>')
  expect(html).toContain('<td>**bold**</td>')
})
test('falls back to text when there is no HTML table', () => {
  expect(readTable('A\tB', '<span>A B</span>').source).toBe('TSV')
})
test('rejects oversized, ambiguous or malformed input', () => {
  expect(() => readTable(' ')).toThrow('empty')
  expect(() => readTable('a\t"oops')).toThrow('quotes')
  expect(() => readTable('x\t'.repeat(201))).toThrow('size')
  expect(() => readTable('', '<table></table><table></table>')).toThrow('multiple')
  expect(() => readTable('', '<table><tr><td colspan="50000">X</td></tr></table>')).toThrow('size')
})

const clip = (body: string) => readTable('', '<table><tr><td>' + body + '</td></tr></table>')
test('block boundaries ignore HTML indentation without collapsing explicit breaks', () => {
  const t = clip('\n <p>One</p>\n <div>Two<br><br>Three</div>\n Four')
  const output = convert(t, defaults)
  expect(output.markdown).toContain('One<br>Two<br><br>Three<br>Four')
  expect(output.breaks).toBe(4)
  expect(convert(t, { ...defaults, breaks: false }).markdown).toContain('One Two  Three Four')
})
test('uses a link title for icon-only anchors and escapes link destinations', () => {
  const t = clip('<a href="https://a.co/x(y)?a=1&amp;b=2" title="Docs"><img src="ignored"></a>')
  expect(convert(t, defaults).markdown).toContain('[Docs](https://a.co/x%28y%29?a=1&amp;b=2)')
  expect(convert(t, { ...defaults, links: false }).markdown).toContain('| Docs |')
})
test('fill follows a rectangular span, not true blanks; input stays unchanged', () => {
  const t = readTable(
    '',
    '<table><tr><td colspan="2" rowspan="2"><a href="https://a.co">A</a></td><td></td></tr><tr><td>X</td></tr></table>',
  )
  const before = convert(t, defaults)
  const out = convert(t, { ...defaults, fill: true, header: false })
  expect(out.ranges).toEqual(['A1:B2'])
  expect(out.links).toBe(4)
  expect(out.rows[1][2]).toEqual([])
  expect(out.rows[2][2][0].text).toBe('X')
  expect(convert(t, defaults)).toEqual(before)
})
test('rowspan zero stops at the end of a row group', () => {
  const t = readTable(
    '',
    '<table><tbody><tr><td rowspan="0">A</td><td>B</td></tr><tr><td>C</td></tr></tbody><tbody><tr><td>D</td><td>E</td></tr></tbody></table>',
  )
  const out = convert(t, { ...defaults, fill: true })
  expect(out.ranges).toEqual(['A1:A2'])
  expect(out.markdown).toContain('| A | C |\n| D | E |')
})
test('blocks disproportionate fill expansion before generating copies', () => {
  const t = readTable('', '<table><tr><td colspan="200">' + 'x'.repeat(6000) + '</td></tr></table>')
  const out = convert(t, { ...defaults, fill: true })
  expect(out.canFill).toBe(false)
  expect(out.markdown.length).toBeLessThan(10000)
})
