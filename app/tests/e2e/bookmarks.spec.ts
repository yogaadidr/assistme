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

test('AC11.5 bookmarks are cards with a cover, and a click anywhere on one opens the site', async ({ page, context }) => {
  const ana = await createMember('Ana');
  const id = await createContainer('bookmarkFolders', ana, 'Reading', [{ title: 'Plain', createdAt: Date.UTC(2026, 0, 15, 12) }]);
  await context.route('https://example.com/', (route) => route.fulfill({ contentType: 'text/html', body: 'Site' }));
  await open(page, ana, `/bookmarks/${id}`);
  await expect(bookmarks(page)).toContainText(['Created Jan 15, 2026']);
  await page.getByRole('button', { name: 'Edit Plain' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit bookmark' });
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  await dialog.locator('input[type=file]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await expect(dialog.getByRole('img', { name: 'Cover picture' })).toBeVisible();
  await expectAccessible(page);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toHaveCount(0);
  const cover = bookmarks(page).first().locator('img');
  await expect(cover).toHaveAttribute('src', /^data:image\/jpeg/);
  await expectAccessible(page);
  const opened = context.waitForEvent('page');
  await cover.click({ force: true });
  await expect((await opened).getByText('Site')).toBeVisible();

  await page.getByRole('button', { name: 'Edit Plain' }).click();
  await expect(dialog.getByRole('img', { name: 'Cover picture' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Remove cover' }).click();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(cover).toHaveCount(0);
});

test('AC11.6 a bookmark moves to another folder from its dialog', async ({ page }) => {
  const [ana, budi] = [await createMember('Ana'), await createMember('Budi')];
  const id = await createContainer('bookmarkFolders', ana, 'Reading', [{ title: 'Site' }]);
  await open(page, ana, `/bookmarks/${id}`);
  const dialog = page.getByRole('dialog', { name: 'Edit bookmark' });
  const choice = dialog.getByRole('combobox', { name: 'Folder' });
  // With nowhere to go, there is no choice.
  await page.getByRole('button', { name: 'Edit Site' }).click();
  await expect(dialog.getByLabel('Title')).toHaveValue('Site');
  await expect(choice).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  const work = await createContainer('bookmarkFolders', ana, 'Work');
  await createContainer('bookmarkFolders', budi, 'Shared', [], { [ana.uid]: 'edit' });
  await createContainer('bookmarkFolders', budi, 'Only viewed', [], { [ana.uid]: 'view' });
  await page.getByRole('button', { name: 'Edit Site' }).click();
  await expect(choice).toHaveValue(id);
  await expect(choice.getByRole('option')).toHaveText(['Reading', 'Shared (from Budi)', 'Work']);
  await expectAccessible(page);
  await choice.selectOption('Work');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(bookmarks(page)).toHaveCount(0);
  await page.goto(`/bookmarks/${work}`);
  await expect(bookmarks(page)).toContainText(['Site']);
});
