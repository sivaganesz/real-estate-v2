/**
 * Shared test fixture: clears localStorage before every page load (fresh seed) unless the test title has @persist,
 * and collects console errors / warnings and page errors so a test can assert the app loads cleanly.
 */
import { test as base, expect, type Page } from '@playwright/test'

type Fixtures = { consoleProblems: string[] }

export const navShell = (page: Page) => page.getByTestId('sidebar').or(page.getByTestId('topnav')).first()

export async function clickNav(page: Page, key: string) {
  const sidebar = page.getByTestId('sidebar')
  if (await sidebar.isVisible()) {
    await sidebar.getByTestId(`nav-${key}`).click()
    return
  }
  const topnav = page.getByTestId('topnav')
  const direct = topnav.getByTestId(`nav-${key}`)
  if (await direct.count()) {
    await direct.click()
    return
  }
  await topnav.getByTestId('topnav-more').click()
  await page.getByRole('menuitem').getByTestId(`nav-${key}`).or(page.getByTestId(`nav-${key}`)).last().click()
}

export async function navHrefs(page: Page): Promise<string[]> {
  const sidebar = page.getByTestId('sidebar')
  if (await sidebar.isVisible()) {
    return sidebar.locator('a[data-testid^="nav-"]').evaluateAll((els) => els.map((e) => e.getAttribute('href') ?? ''))
  }
  const topnav = page.getByTestId('topnav')
  const primary = await topnav.locator('a[data-testid^="nav-"]').evaluateAll((els) => els.map((e) => e.getAttribute('href') ?? ''))
  const more = topnav.getByTestId('topnav-more')
  if (!(await more.count())) return primary
  await more.click()
  const overflow = await page.locator('[role="menu"] a[data-testid^="nav-"]').evaluateAll((els) => els.map((e) => e.getAttribute('href') ?? ''))
  await page.keyboard.press('Escape')
  return [...primary, ...overflow]
}

export const test = base.extend<Fixtures>({
  consoleProblems: [async ({ page }, use, testInfo) => {
    const problems: string[] = []
    if (!testInfo.title.includes('@persist')) {
      await page.addInitScript(() => {
        if (!sessionStorage.getItem('__e2e-cleared')) {
          localStorage.clear()
          sessionStorage.setItem('__e2e-cleared', '1')
        }
      })
    }
    page.on('console', (msg) => {
      if (msg.type() === 'error' || msg.type() === 'warning') problems.push(`${msg.type()}: ${msg.text()}`)
    })
    page.on('pageerror', (err) => problems.push(`pageerror: ${err.message}`))
    await use(problems)
  }, { auto: true }],
})

export { expect }
