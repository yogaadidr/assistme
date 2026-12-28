import { expect, type Page, test } from '@playwright/test';
import { createContainer, createMember, expectAccessible, open } from './support.js';

const bookmarks = (page: Page) => page.getByRole('list', { name: 'Bookmarks' }).getByRole('listitem');

test('AC10.1 a folder is created, renamed and still there after a reload', async ({ page }) => {
  await open(page, await createMember('Ana'), '/bookmarks');
  await expect(page.getByText('You have no folders yet.')).toBeVisible();
  await page.getByRole('button', { name: 'New folder' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Reading');
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByRole('heading', { name: 'Reading', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Rename' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Library');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'Library', level: 1 })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Library', level: 1 })).toBeVisible();
});

test('AC11.1 AC11.2 AC11.3 bookmarks are added, refused with the reason, edited and deleted', async ({ page }) => {
  const ana = await createMember('Ana');
  await open(page, ana, `/bookmarks/${await createContainer('bookmarkFolders', ana, 'Reading')}`);
  await page.getByRole('button', { name: 'Add bookmark' }).click();
  const form = page.getByRole('dialog', { name: 'New bookmark' }).getByRole('form');
  await form.getByLabel('Web address').fill('javascript:alert(1)');
  await form.getByRole('button', { name: 'Add bookmark' }).click();
  await expect(form.getByText('Enter a valid web address that starts with http:// or https://.')).toBeVisible();
  await expect(form.getByLabel('Web address')).toHaveValue('javascript:alert(1)');
  await expectAccessible(page);

  await form.getByLabel('Web address').fill('example.com/page');
  await form.getByRole('button', { name: 'Add bookmark' }).click();
  await expect(bookmarks(page).getByRole('link', { name: 'example.com' })).toHaveAttribute(
    'href',
    'https://example.com/page',
  );
  await expect(form).toHaveCount(0);
  await page.getByRole('button', { name: 'Add bookmark' }).click();
  await form.getByLabel('Web address').fill('https://example.org');
  await form.getByLabel('Title').fill('A first one');
  await form.getByRole('button', { name: 'Add bookmark' }).click();
  await expect(bookmarks(page)).toContainText(['A first one', 'example.com']);
  await expectAccessible(page);

  await page.getByRole('button', { name: 'Edit A first one' }).click();
  await page.getByRole('dialog', { name: 'Edit bookmark' }).getByLabel('Title').fill('Zebra');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(bookmarks(page)).toContainText(['example.com', 'Zebra']);
  await page.getByRole('button', { name: 'Delete Zebra' }).click();
  await page.getByRole('button', { name: 'Delete for good' }).click();
  await expect(bookmarks(page)).toHaveCount(1);
});

test('AC11.4 a site opens in a new tab that cannot control the app', async ({ page, context }) => {
  const ana = await createMember('Ana');
  const id = await createContainer('bookmarkFolders', ana, 'Reading', [{ title: 'Site', url: 'https://example.com/' }]);
  await context.route('https://example.com/', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<script>document.title = String(window.opener)</script>' }),
  );
  await open(page, ana, `/bookmarks/${id}`);
  const opened = context.waitForEvent('page');
  await page.getByRole('link', { name: 'Site' }).click();
  const site = await opened;
  await expect(site).toHaveURL('https://example.com/');
  await expect(site).toHaveTitle('null');
  await expect(page.getByRole('heading', { name: 'Reading', level: 1 })).toBeVisible();
});

test('AC13.1 AC15.2 a shared folder is view only, and deleting it says what is lost', async ({ page, browser }) => {
  const [ana, budi] = [await createMember('Ana'), await createMember('Budi')];
  const id = await createContainer('bookmarkFolders', ana, 'Reading', [{ title: 'Site' }], { [budi.uid]: 'view' });
  await open(page, budi, '/bookmarks');
  await page.getByRole('region', { name: 'Shared with me' }).getByRole('link', { name: 'Reading' }).click();
  await expect(bookmarks(page)).toContainText(['Site']);
  await expect(page.getByRole('main').getByRole('button')).toHaveText(['Give up access']);

  const owners = await (await browser.newContext()).newPage();
  await open(owners, ana, `/bookmarks/${id}`);
  await owners.getByRole('button', { name: 'Delete folder' }).click();
  await expect(owners.getByRole('dialog')).toContainText('"Reading" and its 1 bookmark will be deleted');
  await expect(owners.getByRole('dialog')).toContainText('1 person will lose access.');
});
