# PasteTune

把电子表格或网页中的表格转为 GitHub Markdown。复制结果之前，可以检查编号、超链接、换行和行列结构。

[下载 v0.2.0 离线版](https://github.com/trannguyen611249-collab/PasteTune/releases/download/v0.2.0/PasteTune.html) · [English](README.md)

![PasteTune — spreadsheet to Markdown](docs/preview.png)

## 使用

1. 用浏览器打开离线版 `PasteTune.html`，或按下方步骤启动开发版。
2. 从 Excel、WPS 或网页复制一块表格，在主页按 **Ctrl + V** 覆盖示例。浏览器禁止读取剪贴板时，也可以选择「手动输入」并粘贴制表符分隔的文本。
3. 如果第一行是数据而非标题，取消「首行作表头」。根据需要保留链接和换行。
4. 查看「转换检查」，点击「复制 Markdown」，粘贴到 README 或 Issue 中。

## 转换边界

- 优先读取剪贴板内的单个 HTML 表格，否则按制表符分列。支持用双引号包裹的多行字段，不自动把编号转成数字。
- 仅保留不带登录信息的绝对 HTTP(S) 链接。缺列的行在末尾补空并提示。
- 合并区域默认只保留左上角的值。在「转换检查」勾选「填充合并区域」，即可为分组下的每一行重复填入标签，不影响普通空白单元格。坐标以粘贴区域左上角为 A1。展开内容过大时会禁用填充。
- 预览用于检查布局，不代表 GitHub 最终渲染。Markdown 可能折叠空白；不导出图片、公式和样式，也不能恢复源软件没有提供的内容。
- 每种输入表示最多 100 万字符，展开后最多 200 列、10,000 个单元格。不支持嵌套表格或一次粘贴多个表格。
- 不上传表格、不记录剪贴板历史。反馈问题请使用虚构样例，不要提交个人信息。

## 开发

使用 Node.js 24 LTS 和 npm，进入仓库目录后运行：

```sh
npm ci
npm run dev
```

- `npm test`：转换逻辑测试。
- `npm run test:browser`：浏览器测试，需要本机安装 Chrome 并留出 5197 端口。
- `npm run build`：类型检查和静态站点构建。
- `npm run standalone`：生成可独立打开的 `dist/PasteTune.html`。

核心转换代码位于 `src/table.ts`。修改规则时，请在 `tests/table.test.ts` 中加入最小复现样例与预期结果。
