import { expect, test } from '@playwright/test';
import { createMember, db, expectAccessible, open, openInNewWindow, uniqueEmail } from './support.js';

test('AC2.1 AC2.2 AC2.3 an admin invites, sees the reason for a repeat, and cancels', async ({ page }) => {
  await open(page, await createMember('Admin', 'admin'), '/users');
  const email = uniqueEmail('new');
  const field = page.getByLabel('Invite by email address');
  await field.fill('nope');
  await page.getByRole('button', { name: 'Invite', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Enter a valid email address.');
  await expect(field).toHaveValue('nope');

  await field.fill(email);
  await field.press('Enter');
  await expect(page.getByRole('button', { name: `Cancel invitation for ${email}` })).toBeVisible();
  await expect(page.getByText('The app sends no email')).toBeVisible();

  await field.fill(email.toUpperCase());
  await field.press('Enter');
  await expect(page.getByRole('alert')).toContainText('already has an open invitation');

  await page.getByRole('button', { name: `Cancel invitation for ${email}` }).click();
  await expect(page.getByText(email, { exact: true })).toHaveCount(0);
  expect((await db.doc(`invitations/${email}`).get()).exists).toBe(false);
});

test('AC3.1 AC4.3 an admin changes a role, deactivates and reactivates', async ({ page, browser }) => {
  const ana = await createMember('Ana');
  await open(page, await createMember('Admin', 'admin'), '/users');
  await expectAccessible(page);
  const row = page.getByRole('listitem').filter({ hasText: ana.email });
  await row.getByLabel('Role of Ana').selectOption('admin');
  await expect.poll(async () => (await db.doc(`users/${ana.uid}`).get()).get('role')).toBe('admin');
  await row.getByRole('button', { name: 'Deactivate Ana' }).click();
  await expect(row.getByText('Inactive')).toBeVisible();
  await row.getByRole('button', { name: 'Reactivate Ana' }).click();
  await expect(row.getByText('Active', { exact: true })).toBeVisible();
  await openInNewWindow(browser, ana);
});

test('AC3.2 a member who opens the address is refused', async ({ page }) => {
  await open(page, await createMember('Ana'), '/users');
  await expect(page.getByRole('alert')).toContainText('Only admins can do this.');
});

test('AC3.3 a refused change shows its reason', async ({ page }) => {
  const admin = await createMember('Admin', 'admin');
  await page.route('**/api/admin/users/*', (route) =>
    route.fulfill({ status: 409, json: { code: 'last_admin', message: 'The app needs at least one active admin.' } }),
  );
  await open(page, admin, '/users');
  const row = page.getByRole('listitem').filter({ hasText: admin.email });
  await row.getByRole('button', { name: 'Deactivate Admin' }).click();
  await expect(row.getByRole('alert')).toContainText('at least one active admin');
  await expect(row.getByText('Active', { exact: true })).toBeVisible();
});
