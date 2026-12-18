# PasteTune

Copy a range of cells and turn it into a GitHub Markdown table. Inspect the result before you paste it into a README or issue. No server, account, or AI API required.

[Download v0.2.0 · Offline HTML](https://github.com/trannguyen611249-collab/PasteTune/releases/download/v0.2.0/PasteTune.html) · [中文说明](README.zh-CN.md)

![PasteTune — spreadsheet to Markdown](docs/preview.png)

## Try it

Open the standalone `PasteTune.html` in a modern browser, or start the development server below. The interface is in Chinese in v0.2.

1. Copy one table from a spreadsheet or a web page. Press **Ctrl+V** (macOS: **⌘V**) anywhere on the main page. This replaces the example.
2. Turn off **首行作表头** to generate column names. Choose whether to keep links and line breaks.
3. Check **转换检查** for padded rows or flattened cells. Use **复制 Markdown** to copy the source.

If the browser blocks direct clipboard access, paste with the keyboard or use **手动输入** for tab-separated text.

### Example

A two-column range with an ID and a literal pipe becomes:

```markdown
| ID | Name |
| --- | --- |
| 001 | A\|B |
```

## What is preserved?

- A single HTML table takes priority over plain text. Otherwise, input is parsed as tab-separated values, including quoted multiline fields. Numbers are kept as strings.
- Absolute HTTP(S) links with no credentials are kept when supplied in HTML. Relative links become text. Merged regions keep their value in the top-left cell by default. Enable **填充合并区域** in the report to repeat labels across their original ranges, without changing ordinary blank cells. Addresses start at A1 in the pasted selection. Excessively large expansions are disabled.
- The report checks row lengths, merges, links and line breaks. Preview shows the table layout, not a complete GitHub renderer. Formatting, images and formulas are not exported. Markdown may collapse whitespace. Content missing from the clipboard cannot be recovered.
- Maximum per paste: 1,000,000 characters per representation, 200 columns and 10,000 cells after expansion. Nested and multiple tables are rejected.

The app processes the pasted content in the current tab. It has no clipboard history, analytics or upload endpoint. Use synthetic examples when reporting bugs.

## Development

Use Node.js 24 LTS and npm. Run these commands in the repository root.

```sh
npm ci
npm run dev
```

| Command | Purpose |
| --- | --- |
| `npm test` | Run conversion tests with Vitest |
| `npm run test:browser` | Run Playwright against installed Google Chrome; port 5197 must be free |
| `npm run build` | Type-check and build the static site in `dist/` |
| `npm run standalone` | Build the site and bundle `dist/PasteTune.html` for offline use |

Parsing and serialization live in `src/table.ts`. When changing a conversion rule, add a minimal input and the expected output to `tests/table.test.ts`.
