import { expect, test } from '@playwright/test';
import { createMember, db, expectAccessible, invite, open, signIn, uniqueEmail, useGoogleWindow } from './support.js';

test('AC1.1 an invited person signs in through the Google window and lands on Home', async ({ page }) => {
  const email = uniqueEmail('new');
  await invite(email);
  await page.goto('/');
  await useGoogleWindow(page, 'Sign in with Google', email, 'Nia New');
  await expect(page.getByRole('heading', { name: 'Home' })).toBeVisible();
  await expect(page.getByText('Hello, Nia New.')).toBeVisible();
});

test('AC1.2 an uninvited person is told access is by invitation', async ({ page }) => {
  await page.goto('/');
  await signIn(page, uniqueEmail('stranger'));
  await expect(page.getByRole('alert')).toContainText('Access is by invitation');
  await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
  await expect(page.getByRole('navigation')).toHaveCount(0);
});

test('AC1.4 the address asked for opens after signing in', async ({ page }) => {
  const member = await createMember('Ana');
  await open(page, member, '/notes');
  await expect(page).toHaveURL('/notes');
  await expect(page.getByRole('heading', { name: 'Notes', level: 1 })).toBeVisible();
});

test('AC1.5 closing the Google window leaves a usable sign-in screen that says so', async ({ page }) => {
  await page.goto('/');
  const popupOpened = page.waitForEvent('popup');
  const button = page.getByRole('button', { name: 'Sign in with Google' });
  await button.click();
  const popup = await popupOpened;
  await popup.waitForLoadState();
  await popup.close();
  await expect(page.getByRole('alert')).toContainText('Sign-in was not completed', { timeout: 20_000 });
  await expect(button).toBeEnabled();
  await expectAccessible(page);
});

test('AC4.1 going back after signing out shows no private content', async ({ page }) => {
  const member = await createMember('Ana');
  await open(page, member);
  await page.getByRole('navigation').getByRole('link', { name: 'Notes' }).click();
  await expect(page.getByRole('heading', { name: 'Notes' })).toBeVisible();
  await page.getByRole('button', { name: 'Ana' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
  await expect(page.getByText(member.email)).toHaveCount(0);
});

test('signing out in one tab signs out the others', async ({ page, context }) => {
  const member = await createMember('Ana');
  await open(page, member);
  const other = await context.newPage();
  await other.goto('/');
  await other.getByRole('button', { name: 'Ana' }).click();
  await other.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
});

test('AC4.2 a deactivated user is told so on their next step', async ({ page }) => {
  const member = await createMember('Ana');
  await open(page, member);
  await db.doc(`users/${member.uid}`).update({ status: 'inactive' });
  await page.getByRole('navigation').getByRole('link', { name: 'Todo' }).click();
  await expect(page.getByRole('alert')).toContainText('Your account is inactive');
});

test('a failed start offers another try', async ({ page }) => {
  const member = await createMember('Ana');
  await page.route('**/api/session', (route) => route.abort());
  await page.goto('/');
  await signIn(page, member.email, member.name);
  await expect(page.getByRole('alert')).toContainText('could not be reached');
  await page.unroute('**/api/session');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Home' })).toBeVisible();
});
