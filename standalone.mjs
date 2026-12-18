// Produce a self-contained page that also opens from file://.
import { readFileSync, writeFileSync } from 'node:fs'
const read = (file) => readFileSync('dist/' + file, 'utf8')
const logo = 'data:image/svg+xml;base64,' + Buffer.from(read('mark.svg')).toString('base64')
const inlineLogo = (text) => text.replaceAll('./mark.svg', logo)
const html = inlineLogo(read('index.html'))
  .replace(
    /<script [^>]*src="\.\/([^"]+)"><\/script>/,
    (_, file) =>
      '<script type="module">' +
      inlineLogo(read(file)).replace(/<\/script/gi, '<\\/script') +
      '</script>',
  )
  .replace(
    /<link rel="stylesheet" [^>]*href="\.\/([^"]+)">/,
    (_, file) => '<style>' + read(file) + '</style>',
  )
if (html.includes('./assets/')) throw new Error('Assets not inlined')
writeFileSync('dist/PasteTune.html', html)
