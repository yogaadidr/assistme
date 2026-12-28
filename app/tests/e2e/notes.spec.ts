import { expect, test } from '@playwright/test';
import { createItem, createMember, db, expectAccessible, open, useGoogleWindow } from './support.js';

const text = `# Shopping
- milk
- **fresh** bread

See [the shop](https://example.com/shop).`;

test('AC6.2 AC9.1 the first note is written, previewed, saved and shown formatted', async ({ page }) => {
  await open(page, await createMember('Ana'), '/notes');
  await expect(page.getByText('You have no notes yet.')).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('link', { name: 'New note' }).click();
  await page.getByLabel('Title').fill('Weekend');
  await page.getByLabel('Text').fill(text);
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Preview' }).click();
  await expect(page.getByRole('region', { name: 'Preview' }).getByRole('heading', { name: 'Shopping' })).toBeVisible();
  await page.getByRole('button', { name: 'Save' }).click();

  await expect(page.getByRole('heading', { name: 'Weekend', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Shopping' })).toBeVisible();
  await expect(page.getByRole('main').getByRole('listitem')).toHaveText(['milk', 'fresh bread']);
  await expect(page.locator('strong')).toHaveText('fresh');
  await expect(page.getByRole('link', { name: 'the shop' })).toHaveAttribute('href', 'https://example.com/shop');
  await expectAccessible(page);
});

test('AC9.2 HTML, scripts and unsafe links in a note never run, and stay as typed', async ({ page }) => {
  const risky = [
    '<script>window.ran = 1</script>',
    '<img src=x onerror="window.ran = 1">',
    '[click](javascript:window.ran=1)',
    '![picture](https://example.com/track.png)',
  ].join('\n\n');
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await open(page, await createMember('Ana'), '/notes/new');
  await page.getByLabel('Title').fill('<b>Risky</b>');
  await page.getByLabel('Text').fill(risky);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: '<b>Risky</b>' })).toBeVisible();
  await expect(page.getByText('<script>window.ran = 1</script>')).toBeVisible();
  await page.getByText('click', { exact: true }).click();
  expect(await page.evaluate(() => 'ran' in window)).toBe(false);
  expect(requests.filter((url) => url.includes('track.png'))).toEqual([]);
  await page.getByRole('link', { name: 'Edit' }).click();
  await expect(page.getByLabel('Text')).toHaveValue(risky);
});

test('AC9.3 leaving with unsaved text asks first', async ({ page }) => {
  await open(page, await createMember('Ana'), '/notes/new');
  await page.getByLabel('Title').fill('Draft');
  const warning = page.getByRole('dialog', { name: 'Leave without saving?' });

  await page.getByRole('navigation').getByRole('link', { name: 'Todo' }).click();
  await expect(warning).toBeVisible();
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Stay' }).click();
  await expect(warning).toBeHidden();
  await expect(page.getByLabel('Title')).toHaveValue('Draft');

  await page.getByRole('button', { name: 'Ana' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(warning).toBeVisible();
  await page.getByRole('button', { name: 'Stay' }).click();
  await expect(warning).toBeHidden();

  await page.getByRole('navigation').getByRole('link', { name: 'Todo' }).click();
  await page.getByRole('button', { name: 'Leave', exact: true }).click();
  await expect(page).toHaveURL('/todo');
});

test('AC6.1 AC9.4 own and shared notes are separate, newest change first', async ({ page }) => {
  const [ana, budi] = [await createMember('Ana'), await createMember('Budi')];
  await createItem('notes', ana, 'Older', { body: '', updatedAt: 1000 });
  await createItem('notes', ana, 'Newer', { body: '', updatedAt: 2000 });
  await createItem('notes', budi, 'From Budi', { body: 'Hi' }, { [ana.uid]: 'view' });
  await open(page, ana, '/notes');
  const mine = page.getByRole('region', { name: 'Mine' }).getByRole('link');
  await expect(mine).toContainText(['Newer', 'Older']);
  const shared = page.getByRole('region', { name: 'Shared with me' }).getByRole('link');
  await expect(shared).toHaveCount(1);
  await expect(shared).toContainText('Shared by Budi');

  await mine.last().click();
  await page.getByRole('link', { name: 'Edit' }).click();
  await page.getByLabel('Text').fill('changed');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'Older', level: 1 })).toBeVisible();
  await page.getByRole('navigation').getByRole('link', { name: 'Notes' }).click();
  await expect(mine).toContainText(['Older', 'Newer']);

  await shared.click();
  await expect(page.getByRole('heading', { name: 'From Budi' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Edit' })).toHaveCount(0);
});

test('AC8.5 an empty title and a failed save keep what was typed', async ({ page }) => {
  await open(page, await createMember('Ana'), '/notes/new');
  await page.getByLabel('Text').fill('Keep me');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Enter a title.')).toBeVisible();
  await page.getByLabel('Title').fill('Draft');
  await page.route('**/api/notes', (route) => route.abort());
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('alert')).toContainText('could not be reached');
  await expect(page.getByLabel('Text')).toHaveValue('Keep me');
  await page.unroute('**/api/notes');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'Draft' })).toBeVisible();
});

test('pressing save twice creates one note', async ({ page }) => {
  const ana = await createMember('Ana');
  await open(page, ana, '/notes/new');
  await page.getByLabel('Title').fill('Once');
  await page.getByRole('button', { name: 'Save' }).dblclick();
  await expect(page.getByRole('heading', { name: 'Once' })).toBeVisible();
  expect((await db.collection('notes').where('ownerId', '==', ana.uid).get()).size).toBe(1);
});

test('a list that fails to load shows an error and a retry, not an empty state', async ({ page }) => {
  const ana = await createMember('Ana');
  await page.route('**/api/notes', (route) => route.abort());
  await open(page, ana, '/notes');
  await expect(page.getByRole('alert')).toContainText('could not be reached');
  await expect(page.getByText('You have no notes yet.')).toHaveCount(0);
  await page.unroute('**/api/notes');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('You have no notes yet.')).toBeVisible();
});

test('when the session ends while typing, signing in again continues the save', async ({ page }) => {
  const ana = await createMember('Ana');
  await open(page, ana, '/notes/new');
  await page.getByLabel('Title').fill('Kept');
  let expired = true;
  await page.route('**/api/notes', (route) =>
    expired && route.request().method() === 'POST'
      ? route.fulfill({ status: 401, json: { code: 'signed_out', message: 'Please sign in again.' } })
      : route.continue(),
  );
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog')).toContainText('any unsaved text is lost');
  await expect(page.getByLabel('Title')).toHaveValue('Kept');
  await expectAccessible(page);

  await useGoogleWindow(page, 'Continue with Google', 'someone.else@example.com', 'Else');
  await expect(page.getByRole('alert')).toContainText(`Please use ${ana.email}`);
  await expect(page.getByLabel('Title')).toHaveValue('Kept');
  expired = false;
  await useGoogleWindow(page, 'Continue with Google', ana.email, ana.name);
  await expect(page.getByRole('heading', { name: 'Kept' })).toBeVisible();
});

test('AC9.5 a note gets a cover, which its card shows', async ({ page }) => {
  const ana = await createMember('Ana');
  await createItem('notes', ana, 'Plain', { body: '', updatedAt: 1 });
  await open(page, ana, '/notes/new');
  await page.getByLabel('Title').fill('Trip');
  const file = page.locator('input[type=file]');
  await file.setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('nope') });
  await expect(page.getByRole('alert')).toContainText('could not be read');
  // Noise barely compresses, so this picture has to be made smaller.
  const large = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1600;
    const context = canvas.getContext('2d')!;
    const noise = context.createImageData(1600, 1600);
    for (let start = 0; start < noise.data.length; start += 65_536) {
      crypto.getRandomValues(noise.data.subarray(start, start + 65_536));
    }
    context.putImageData(noise, 0, 0);
    return canvas.toDataURL('image/png').split(',')[1]!;
  });
  await file.setInputFiles({ name: 'large.png', mimeType: 'image/png', buffer: Buffer.from(large, 'base64') });
  await expect(page.getByRole('img', { name: 'Cover of this note' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'Trip', level: 1 })).toBeVisible();

  await page.getByRole('navigation').getByRole('link', { name: 'Notes' }).click();
  const cards = page.getByRole('region', { name: 'Mine' }).getByRole('link');
  await expect(cards).toContainText(['Trip', 'Plain']);
  await expect(cards.first().locator('img')).toHaveAttribute('src', /^data:image\/jpeg/);
  await expect(cards.last().locator('img')).toHaveCount(0);
  const [first, second] = [await cards.first().boundingBox(), await cards.last().boundingBox()];
  expect(first!.y).toBe(second!.y);
  await expectAccessible(page);

  await cards.first().click();
  await page.getByRole('link', { name: 'Edit' }).click();
  await page.getByRole('button', { name: 'Remove cover' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'Trip', level: 1 })).toBeVisible();
  await expect(page.getByRole('main').locator('img')).toHaveCount(0);
});
