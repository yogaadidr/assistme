import { expect, test } from '@playwright/test';

test('the app opens and reaches its API', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Assistant' })).toBeVisible();
  await expect(page.getByText('The app and its API are running.')).toBeVisible();
});

test('a failed API call shows an error, and trying again recovers', async ({ page }) => {
  await page.route('**/api/health', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByText('The API could not be reached.')).toBeVisible();
  await page.unroute('**/api/health');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('The app and its API are running.')).toBeVisible();
});
