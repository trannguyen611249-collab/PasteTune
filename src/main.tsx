import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  BookOpen,
  Check,
  CircleAlert,
  CircleCheck,
  ClipboardPaste,
  CodeXml,
  Copy,
  Eye,
  FileCode2,
  FlaskConical,
  Keyboard,
  Link2,
  LockKeyhole,
  Rows3,
  ShieldCheck,
  Table2,
  Trash2,
  X,
} from 'lucide-react'
import { convert, defaults, readTable, type Grid, type Table } from './table'
import './style.css'

const example = readTable(
  '',
  `<table>
<tr><th>分组</th><th>工具</th><th>用途</th></tr>
<tr><td rowspan="2">前端</td><td><a href="https://vite.dev/">Vite</a></td><td>构建<br>预览</td></tr>
<tr><td><a href="https://react.dev/">React</a></td><td>界面开发</td></tr>
<tr><td rowspan="2">测试</td><td><a href="https://vitest.dev/">Vitest</a></td><td>单元测试</td></tr>
<tr><td><a href="https://playwright.dev/">Playwright</a></td><td>浏览器测试</td></tr>
</table>`,
)
const errors: Record<string, string> = {
  empty: '未读到表格。请从电子表格中复制一个区域，或粘贴制表符分隔的文本。',
  multiple: '检测到多个或嵌套表格。请一次只复制一个表格。',
  size: '内容太大，请分批粘贴。单次最多 100 万字符、200 列、10,000 个单元格。',
  overlap: '合并区域重叠，请在源表格中取消合并后重试。',
  quotes: '引号未配对，请检查文本中带换行的单元格。',
}

function DataGrid({
  rows,
  header,
  links = true,
  breaks = true,
}: {
  rows: Grid
  header: boolean
  links?: boolean
  breaks?: boolean
}) {
  return (
    <table>
      <tbody>
        {rows.map((row, i) => {
          const Tag = !i && header ? 'th' : 'td'
          return (
            <tr key={i}>
              {row.map((cell, j) => (
                <Tag key={j}>
                  {cell.map((part, k) => (
                    <span
                      className={links && part.url ? 'url' : ''}
                      title={links ? part.url : undefined}
                      key={k}
                    >
                      {breaks ? part.text : part.text.replace(/\n/g, ' ')}
                    </span>
                  ))}
                </Tag>
              ))}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

function Source({ text }: { text: string }) {
  return (
    <pre tabIndex={0} aria-label="Markdown 源码">
      {text.split('\n').map((line, i) => (
        <code key={i}>
          <b aria-hidden>{i + 1}</b>
          <span>{line}</span>
        </code>
      ))}
    </pre>
  )
}

function App() {
  const [table, setTable] = useState<Table | null>(example)
  const [options, setOptions] = useState(defaults)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [preview, setPreview] = useState(false)
  const [draft, setDraft] = useState('')
  const guide = useRef<HTMLDialogElement>(null)
  const edit = useRef<HTMLDialogElement>(null)
  const result = table && convert(table, options)

  function load(next: Table | null) {
    setTable(next)
    setError('')
    setCopied(false)
    setDraft('')
    edit.current?.close()
  }
  function accept(text: string, html = '') {
    try {
      load(readTable(text, html))
    } catch (e) {
      setError(errors[(e as Error).message] || '表格解析失败，请检查输入格式。')
    }
  }
  useEffect(() => {
    function paste(event: ClipboardEvent) {
      if (edit.current?.open || guide.current?.open || !event.clipboardData) return
      event.preventDefault()
      accept(event.clipboardData.getData('text/plain'), event.clipboardData.getData('text/html'))
    }
    document.addEventListener('paste', paste)
    return () => document.removeEventListener('paste', paste)
  }, [])
  useEffect(() => {
    if (!copied) return
    const id = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(id)
  }, [copied])

  async function readClipboard() {
    try {
      if (!navigator.clipboard?.read) throw Error()
      const [item] = await navigator.clipboard.read()
      const get = async (type: string) =>
        item.types.includes(type) ? (await item.getType(type)).text() : ''
      accept(await get('text/plain'), await get('text/html'))
    } catch {
      setError('无法直接读取剪贴板，请在本页按 Ctrl + V 粘贴，或选择「手动输入」。')
    }
  }
  async function copy() {
    if (!result) return
    try {
      await navigator.clipboard.writeText(result.markdown)
      setCopied(true)
      setError('')
    } catch {
      setPreview(false)
      setError('浏览器未允许复制，请选中右侧源码手动复制。')
    }
  }
  const notices: string[] = []
  if (table && result) {
    if (table.uneven.length)
      notices.push(
        '第 ' +
          table.uneven.slice(0, 8).join('、') +
          (table.uneven.length > 8 ? ' 等' : '') +
          ' 行列数不足，已在末尾补空。',
      )
    if (table.merged && !result.canFill)
      notices.push('填充后内容过大，仅保留合并区域左上角的值。请分批粘贴。')
    if (table.blocked) notices.push(table.blocked + ' 个非标准或非 HTTP(S) 链接仅保留文字。')
    if (!options.links && result.links) notices.push(result.links + ' 个链接已转为文字。')
    if (result.breaks)
      notices.push(
        result.breaks + (options.breaks ? ' 处换行已转为 <br>。' : ' 处换行已替换为空格。'),
      )
    if (table.width === 1) notices.push('仅读到一列。如需分列，请复制制表符分隔的内容。')
  }
  const message = error && (
    <div className="error" role="alert">
      <CircleAlert />
      {error}
      <button aria-label="关闭提示" onClick={() => setError('')}>
        <X />
      </button>
    </div>
  )
  return (
    <>
      <header>
        <nav>
          <div className="brand">
            <img src="./mark.svg" alt="" />
            PasteTune
          </div>
          <span className="version">v0.2.0</span>
          <span className="grow" />
          <span className="local">
            <LockKeyhole />
            仅在本地处理
          </span>
          <button onClick={() => guide.current?.showModal()}>
            <BookOpen />
            使用指南
          </button>
        </nav>
      </header>
      <main>
        <div className="intro">
          <div>
            <h1>表格转 Markdown</h1>
            <p>从 Excel、WPS 或网页复制表格，粘贴到这里，生成适用于 GitHub 的表格源码。</p>
          </div>
          <div className="actions">
            <button className="outline" onClick={() => load(example)}>
              <FlaskConical />
              载入示例
            </button>
            <button className="primary" onClick={readClipboard}>
              <ClipboardPaste />
              粘贴表格<kbd>Ctrl V</kbd>
            </button>
          </div>
        </div>
        {!edit.current?.open && message}
        <div className="workspace">
          <section>
            <div className="bar">
              <Table2 className="accent" />
              <h2>原始表格</h2>
              {table && <small>{table === example ? '示例' : table.source}</small>}
              <span className="grow" />
              <button
                onClick={() => {
                  setError('')
                  edit.current?.showModal()
                }}
              >
                <Keyboard />
                手动输入
              </button>
              <button title="清空" aria-label="清空" disabled={!table} onClick={() => load(null)}>
                <Trash2 />
              </button>
            </div>
            <div className="viewport">
              {table ? (
                <div className="grid">
                  <DataGrid rows={table.rows} header={options.header} />
                </div>
              ) : (
                <button className="empty" onClick={readClipboard}>
                  <ClipboardPaste />按 Ctrl + V 粘贴表格
                </button>
              )}
            </div>
            <div className="bottom">
              {(
                [
                  ['header', '首行作表头'],
                  ['links', '保留链接'],
                  ['breaks', '保留换行'],
                ] as const
              ).map(([key, label]) => (
                <label key={key}>
                  <input
                    type="checkbox"
                    checked={options[key]}
                    onChange={() => {
                      setOptions({ ...options, [key]: !options[key] })
                      setCopied(false)
                    }}
                  />
                  {label}
                </label>
              ))}
            </div>
          </section>
          <div className="bridge">
            <ArrowRight />
          </div>
          <section>
            <div className="bar">
              <FileCode2 className="accent" />
              <h2>Markdown</h2>
              <span className="grow" />
              <div className="tabs">
                <button aria-pressed={!preview} onClick={() => setPreview(false)}>
                  <CodeXml />
                  源码
                </button>
                <button aria-pressed={preview} onClick={() => setPreview(true)}>
                  <Eye />
                  预览
                </button>
              </div>
            </div>
            <div className={'viewport ' + (preview ? '' : 'editor')}>
              {!result ? (
                <div className="empty">
                  <FileCode2 />
                  转换结果将在这里显示
                </div>
              ) : preview ? (
                <div className="grid">
                  <DataGrid
                    rows={result.rows}
                    header
                    links={options.links}
                    breaks={options.breaks}
                  />
                </div>
              ) : (
                <Source text={result.markdown} />
              )}
            </div>
            <div className="bottom">
              <span className="meta">{result ? result.markdown.length + ' 字符' : '等待输入'}</span>
              <span className="grow" />
              <button className="primary" disabled={!result} onClick={copy}>
                {copied ? (
                  <>
                    <Check />
                    已复制
                  </>
                ) : (
                  <>
                    <Copy />
                    复制 Markdown
                  </>
                )}
              </button>
            </div>
          </section>
        </div>
        <section className="report" aria-live="polite">
          <div className="summary">
            <ShieldCheck className="accent" />
            <h2>转换检查</h2>
            {table && result ? (
              <>
                <span>
                  <Rows3 />
                  {table.rows.length} 行 × {table.width} 列
                </span>
                <span>
                  <Link2 />
                  保留 {options.links ? result.links : 0} 个链接
                </span>
                <span className={notices.length ? 'warn' : 'good'}>
                  {notices.length ? (
                    <>
                      <CircleAlert />
                      {notices.length} 项提示
                    </>
                  ) : (
                    <>
                      <CircleCheck />
                      行列结构正常
                    </>
                  )}
                </span>
              </>
            ) : (
              <span>等待输入</span>
            )}
          </div>
          {table && result && table.merged > 0 && (
            <div className="merge-info">
              <label>
                <input
                  type="checkbox"
                  disabled={!result.canFill}
                  checked={!!options.fill && result.canFill}
                  onChange={(e) => {
                    setOptions({ ...options, fill: e.target.checked })
                    setCopied(false)
                  }}
                />
                填充合并区域
              </label>
              <span>
                {table.merged} 个区域 · {result.ranges.slice(0, 5).join('、')}
                {table.merged > 5 ? '…' : ''}
              </span>
              <span>
                {options.fill && result.canFill ? '已在输出中重复填入原值' : '仅保留左上角的值'}
              </span>
            </div>
          )}
          {notices.map((n) => (
            <p key={n}>{n}</p>
          ))}
        </section>
        <footer>
          GitHub Flavored Markdown <i /> 不上传表格，不保存剪贴板历史
        </footer>
      </main>
      <dialog ref={guide}>
        <div className="bar">
          <h2>使用指南</h2>
          <span className="grow" />
          <button aria-label="关闭指南" onClick={() => guide.current?.close()}>
            <X />
          </button>
        </div>
        <article>
          <h3>1. 复制一块表格</h3>
          <p>
            从电子表格或网页中复制所需区域，回到此页按 Ctrl + V（Mac 用 ⌘ +
            V），即可替换示例。优先读取 HTML 表格，否则使用制表符分列。
          </p>
          <h3>2. 检查转换结果</h3>
          <p>
            首行是数据时，取消「首行作表头」即可自动补列名。有合并单元格时，可在下方「转换检查」切换「填充合并区域」。坐标以粘贴范围的左上角为
            A1。预览展示行列布局，实际渲染以目标编辑器为准。转换检查只覆盖行列、合并区域、换行和可读取的链接。
          </p>
          <h3>3. 复制 Markdown</h3>
          <p>
            复制后可直接粘贴到 GitHub README 或 Issue
            中。图片、样式、公式本身不会保留；已在源软件中丢失的内容无法恢复。
          </p>
        </article>
      </dialog>
      <dialog
        ref={edit}
        onClose={() => {
          setError('')
          setDraft('')
        }}
      >
        <div className="bar">
          <h2>手动输入</h2>
          <span className="grow" />
          <button aria-label="关闭输入" onClick={() => edit.current?.close()}>
            <X />
          </button>
        </div>
        <article>
          <p>每行一条记录，列之间用 Tab 键分隔。也可以粘贴纯文本。</p>
          <textarea
            aria-label="制表符文本"
            value={draft}
            placeholder={'编号\t名称\n001\tPasteTune'}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Tab' && !e.shiftKey) {
                e.preventDefault()
                const box = e.currentTarget
                box.setRangeText('\t', box.selectionStart, box.selectionEnd, 'end')
                setDraft(box.value)
              }
            }}
          />
          {message}
          <button className="primary" onClick={() => accept(draft)}>
            转换表格
            <ArrowRight />
          </button>
        </article>
      </dialog>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
