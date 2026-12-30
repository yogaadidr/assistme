import { readFile } from 'node:fs/promises';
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
  await page.getByRole('button', { name: 'Visual' }).click();
  await expect(page.getByRole('textbox', { name: 'Visual editor' }).getByRole('heading', { name: 'Shopping' })).toBeVisible();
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
  await expect(page.getByRole('img', { name: 'Cover picture' })).toBeVisible();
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

test('AC9.6 notes are kept in folders, two levels deep', async ({ page }) => {
  await open(page, await createMember('Ana'), '/notes');
  const create = async (name: string) => {
    await page.getByRole('button', { name: 'New folder' }).click();
    await page.getByRole('textbox', { name: 'Name' }).fill(name);
    await page.getByRole('button', { name: 'Create' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('region', { name: 'Folders' }).getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
  };
  await create('Work');
  await create('Plans');
  await expect(page.getByRole('button', { name: 'New folder' })).toHaveCount(0);
  await expectAccessible(page);

  await page.getByRole('link', { name: 'New note' }).click();
  await expect(page.getByRole('combobox', { name: 'Folder' }).locator('option:checked')).toHaveText('Work / Plans');
  await page.getByLabel('Title').fill('Budget');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'Budget', level: 1 })).toBeVisible();
  const today = new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(Date.now());
  await expect(page.getByText(`Created ${today}`)).toBeVisible();
  const path = page.getByRole('navigation', { name: 'Folder' });
  await expect(path).toHaveText('Notes / Work / Plans');
  await path.getByRole('link', { name: 'Plans' }).click();
  await expect(page.getByRole('region', { name: 'Notes' }).getByRole('link')).toContainText([`Created ${today}`]);
  await path.getByRole('link', { name: 'Notes' }).click();
  await expect(page.getByRole('region', { name: 'Folders' }).getByRole('link')).toContainText(['1 note']);
  await expect(page.getByText('All your notes are in folders.')).toBeVisible();

  // To the outer folder, by editing the note.
  await page.getByRole('link', { name: 'Work' }).click();
  await page.getByRole('link', { name: 'Plans' }).click();
  await page.getByRole('link', { name: 'Budget' }).click();
  await page.getByRole('link', { name: 'Edit' }).click();
  await page.getByRole('combobox', { name: 'Folder' }).selectOption('Work');
  await page.getByRole('button', { name: 'Save' }).click();
  await path.getByRole('link', { name: 'Work' }).click();
  await expect(page.getByRole('region', { name: 'Notes' }).getByRole('link', { name: 'Budget' })).toBeVisible();

  await page.getByRole('button', { name: 'Rename' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Office');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'Office', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Delete folder' }).click();
  await expect(page.getByRole('dialog')).toContainText('The notes are kept');
  await expectAccessible(page);
  await page.getByRole('dialog').getByRole('button', { name: 'Delete folder' }).click();
  await expect(page).toHaveURL('/notes');
  await expect(page.getByRole('region', { name: 'Mine' }).getByRole('link', { name: 'Budget' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Folders' })).toHaveCount(0);
});

test('AC9.7 AC12.1 notes are tagged, filtered by tag and found by tag or title', async ({ page }) => {
  const [ana, budi] = [await createMember('Ana'), await createMember('Budi')];
  await createItem('notes', ana, 'Holiday', { body: '', tags: ['travel'] });
  await createItem('notes', budi, 'From Budi', { body: '', tags: ['garden'] }, { [ana.uid]: 'view' });
  await open(page, ana, '/notes/new');
  await page.getByLabel('Title').fill('Seeds');
  await page.getByLabel('Tags').fill('Garden, #shopping, garden');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('main')).toContainText('Tags: gardenshopping');
  await page.getByRole('link', { name: 'Edit' }).click();
  await expect(page.getByLabel('Tags')).toHaveValue('garden, shopping');
  await page.getByLabel('Tags').fill('a'.repeat(31));
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Use at most 30 characters for each tag.')).toBeVisible();
  await page.getByLabel('Tags').fill('garden, shopping');
  await page.getByRole('link', { name: 'Cancel' }).click();
  await page.getByRole('navigation').getByRole('link', { name: 'Notes' }).click();

  const filter = page.getByRole('group', { name: 'Filter by tag' });
  await expect(filter.getByRole('button')).toHaveText(['garden', 'shopping', 'travel']);
  await filter.getByRole('button', { name: 'garden' }).click();
  const tagged = page.getByRole('region', { name: 'Tagged "garden"' }).getByRole('link');
  await expect(tagged).toHaveCount(2);
  await expectAccessible(page);
  await filter.getByRole('button', { name: 'garden' }).click();
  await expect(page.getByRole('region', { name: 'Mine' }).getByRole('link')).toHaveCount(2);

  const results = page.getByRole('list', { name: 'Search results' }).getByRole('listitem');
  for (const [text, title] of [['TRAV', 'Holiday'], ['seed', 'Seeds']] as const) {
    await page.getByRole('textbox', { name: 'Search' }).fill(text);
    await page.keyboard.press('Enter');
    await expect(results).toHaveCount(1);
    await expect(results).toContainText([title]);
  }
  await expectAccessible(page);
});

test('AC9.8 a note is exported as a Markdown file, also by someone who can only view it', async ({ page }) => {
  const [ana, budi] = [await createMember('Ana'), await createMember('Budi')];
  const id = await createItem('notes', budi, 'Plan: a/b', { body: text }, { [ana.uid]: 'view' });
  await open(page, ana, `/notes/${id}`);
  const started = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export' }).click();
  const file = await started;
  expect(file.suggestedFilename()).toBe('Plan- a-b.md');
  expect(await readFile(await file.path(), 'utf8')).toBe(`# Plan: a/b\n\n${text}\n`);
});

test('AC9.9 text and visual editor show the same note, and either one can be edited', async ({ page }) => {
  await open(page, await createMember('Ana'), '/notes/new');
  const source = page.getByLabel('Text');
  const visual = page.getByRole('textbox', { name: 'Visual editor' });
  const use = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await page.getByLabel('Title').fill('Both');
  await source.fill('# Plan\n\n- [x] milk\n- [ ] ~~tea~~ bread');
  await expect(visual.getByRole('heading', { name: 'Plan' })).toBeVisible();
  await expect(visual.getByRole('checkbox')).toHaveCount(2);
  await expect(visual.locator('s')).toHaveText('tea');
  // A task's box stands beside its words.
  const box = (await visual.getByRole('checkbox').first().boundingBox())!;
  const words = (await visual.locator('p', { hasText: 'milk' }).boundingBox())!;
  expect(box.y + box.height).toBeGreaterThan(words.y);
  expect(box.x + box.width).toBeLessThanOrEqual(words.x);
  expect(box.y).toBeLessThan(words.y + words.height);
  await expectAccessible(page);

  // The buttons follow the part that was used last.
  await visual.locator('p', { hasText: 'bread' }).click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('eggs');
  await expect(source).toHaveValue('# Plan\n\n- [x] milk\n- [ ] ~~tea~~ bread\n- [ ] eggs');
  await expect(page.getByRole('button', { name: 'Task list' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Shift+Home');
  await use('Bold');
  await expect(source).toHaveValue(/- \[ \] \*\*eggs\*\*$/);
  await expect(page.getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-pressed', 'true');
  await use('Link');
  const dialog = page.getByRole('dialog', { name: 'Add a link' });
  await dialog.getByLabel('Web address').fill('javascript:alert(1)');
  await dialog.getByRole('button', { name: 'Add link' }).click();
  await expect(dialog.getByText('Enter a valid web address')).toBeVisible();
  await expectAccessible(page);
  await dialog.getByLabel('Web address').fill('example.com');
  await dialog.getByLabel('Web address').press('Enter');
  await expect(dialog).toHaveCount(0);
  await expect(source).toHaveValue(/eggs.*\(https:\/\/example\.com\)/);
  await expect(page).toHaveURL('/notes/new');

  await source.fill('Start');
  await use('Table');
  await expect(visual.getByRole('columnheader')).toHaveText(['Column 1', 'Column 2']);
  await use('Visual');
  await expect(source).toHaveCount(0);
  await visual.getByText('Start').click();
  await use('Heading');
  await use('Save');
  await expect(page.getByRole('heading', { name: 'Both', level: 1 })).toBeVisible();
  await expect(page.getByRole('main').getByRole('heading', { name: 'Start' })).toBeVisible();
  await expect(page.getByRole('cell')).toHaveText(['Text', 'Text']);
  await expectAccessible(page);
  // The view is remembered.
  await page.getByRole('link', { name: 'Edit' }).click();
  await expect(page.getByRole('button', { name: 'Visual', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('AC9.10 looking at a note in the visual editor changes nothing, and it never drops what it cannot show', async ({ page }) => {
  const ana = await createMember('Ana');
  const plain = '* one\n* two\n\n\nsnake_case & <3\n\n    code\n';
  const id = await createItem('notes', ana, 'Plain', { body: plain });
  await open(page, ana, `/notes/${id}/edit`);
  const visual = page.getByRole('textbox', { name: 'Visual editor' });
  await expect(visual.getByRole('listitem')).toHaveText(['one', 'two']);
  await visual.getByText('one').click();
  await expect(page.getByLabel('Text')).toHaveValue(plain);
  // Leaving without a warning shows that nothing counts as changed.
  await page.getByRole('link', { name: 'Cancel' }).click();
  await expect(page).toHaveURL(`/notes/${id}`);

  await page.getByRole('link', { name: 'Edit' }).click();
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  for (const risky of ['![p](https://example.com/track.png)', '<b onclick="x">hi</b>', '[a][1]\n\n[1]: https://example.com']) {
    await page.getByLabel('Text').fill(risky);
    await expect(page.getByText('would be lost here')).toBeVisible();
    await expect(visual).toHaveCount(0);
    await expect(page.getByLabel('Text')).toHaveValue(risky);
    await page.getByLabel('Text').fill('fine again');
    await expect(visual).toHaveText('fine again');
  }
  expect(requests.filter((url) => url.includes('track.png'))).toEqual([]);
});

test('without the visual editor, the text can still be changed and saved', async ({ page }) => {
  await page.route(/VisualEditor/, (route) => route.abort());
  await open(page, await createMember('Ana'), '/notes/new');
  await expect(page.getByText('The visual editor could not be loaded.')).toBeVisible();
  await page.getByLabel('Title').fill('Kept');
  await page.getByLabel('Text').fill('typed');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('typed')).toBeVisible();
});
