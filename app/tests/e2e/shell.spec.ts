import { expect, test } from '@playwright/test';
import { createMember, db, expectAccessible, open } from './support.js';

for (const width of [360, 1440]) {
  test(`AC5.1 every tool is one step away at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    await open(page, await createMember('Ana'));
    for (const name of ['Todo', 'Notes', 'Bookmarks']) {
      await page.getByRole('navigation').getByRole('link', { name }).click();
      await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  });
}

test('AC5.2 dark mode is still on after a reload', async ({ page }) => {
  await open(page, await createMember('Ana'));
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Ana' }).click();
  await page.getByText('Dark mode').click();
  await expect(page.getByRole('checkbox', { name: 'Dark mode' })).toBeChecked();
  await expectAccessible(page);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Home' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('AC5.3 only admins see user management, and a new role shows on the next screen', async ({ page }) => {
  const member = await createMember('Ana');
  await open(page, member);
  await page.getByRole('button', { name: 'Ana' }).click();
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'User management' })).toHaveCount(0);
  await db.doc(`users/${member.uid}`).update({ role: 'admin' });
  await page.keyboard.press('Escape');
  await page.getByRole('navigation').getByRole('link', { name: 'Todo' }).click();
  await expect(page.getByRole('heading', { name: 'Todo', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Ana' }).click();
  await expect(page.getByRole('link', { name: 'User management' })).toBeVisible();
});

test('AC-NFR8 a tool added to the registry appears without changing the others', async ({ page }) => {
  await page.route('**/src/tools/registry.ts*', async (route) => {
    const response = await route.fetch();
    const sample = `tools.push({ ...tools[0], path: 'sample', name: 'Sample', routes: tools[0].routes });`;
    await route.fulfill({ response, body: `${await response.text()}\n${sample}` });
  });
  await open(page, await createMember('Ana'));
  const links = page.getByRole('navigation').getByRole('link');
  await expect(links).toHaveText(['Home', 'Todo', 'Notes', 'Bookmarks', 'Sample']);
  await links.last().click();
  await expect(page).toHaveURL('/sample');
});
