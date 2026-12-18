import { test, expect } from '@playwright/test'

test('pastes, checks, previews and copies a spreadsheet clip', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  await expect(page.locator('pre')).toContainText('Vite')
  await page.evaluate(() => {
    const data = new DataTransfer()
    data.setData('text/plain', 'ID\tName')
    data.setData(
      'text/html',
      '<table><tr><td>ID</td><td>Name</td></tr><tr><td>003</td><td><a href="https://example.org">Test</a></td></tr></table>',
    )
    document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data }))
  })
  await expect(page.locator('pre')).toContainText('[Test](https://example.org)')
  await page.getByText('保留链接').click()
  await expect(page.locator('pre')).not.toContainText('https://')
  await page.getByText('预览', { exact: true }).click()
  await expect(page.locator('table')).toHaveCount(2)
  await page.getByRole('button', { name: '复制 Markdown' }).click()
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain('| 003 | Test |')
  await page.getByTitle('清空').click()
  await expect(page.locator('table')).toHaveCount(0)
  await page.getByRole('button', { name: '手动输入' }).click()
  await page.locator('textarea').fill('A\tB\nC')
  await page.getByText('转换表格', { exact: true }).click()
  await expect(page.locator('.report')).toContainText('第 2 行')
})
test('narrow layouts keep actions accessible', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('/')
  await expect(page.locator('pre')).toContainText('Vite')
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(360)
  await page.getByRole('button', { name: '使用指南' }).click()
  await expect(page.locator('dialog[open]')).toBeVisible()
})

test('reads TSV via paste shortcut and clipboard button', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  await expect(page.locator('pre')).toContainText('Vite')
  await page.evaluate(() => navigator.clipboard.writeText('Id\tQty\n002\t12.00'))
  await page.keyboard.press('ControlOrMeta+v')
  await expect(page.locator('pre')).toContainText('| 002 | 12.00 |')
  await page.getByTitle('清空').click()
  await page
    .getByRole('button', { name: /粘贴表格/ })
    .first()
    .click()
  await expect(page.locator('pre')).toContainText('| 002 | 12.00 |')
})
test('fill can be undone and affects only output, including its preview', async ({ page }) => {
  await page.goto('/')
  const toggle = page.getByLabel('填充合并区域')
  await expect(page.locator('.merge-info')).toContainText('A2:A3、A4:A5')
  await expect(toggle).not.toBeChecked()
  await toggle.check()
  await expect(page.locator('pre')).toContainText('| 前端 | [React]')
  await page.getByRole('button', { name: '预览' }).click()
  const thirdRow = page.locator('tr:nth-child(3) td:first-child')
  await expect(thirdRow).toHaveText(['', '前端'])
  await toggle.uncheck()
  await expect(thirdRow).toHaveText(['', ''])
})
