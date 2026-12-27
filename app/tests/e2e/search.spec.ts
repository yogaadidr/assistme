import { expect, test } from '@playwright/test';
import { createContainer, createItem, createMember, expectAccessible, type Member, open } from './support.js';

type Access = Record<string, 'view'>;
const tools = [
  {
    path: 'notes',
    make: (owner: Member, title: string, access?: Access) =>
      createItem('notes', owner, title, { body: 'About the Garden' }, access),
    found: '',
  },
  {
    path: 'todo',
    make: (owner: Member, title: string, access?: Access) =>
      createContainer('todoLists', owner, title, [{ title: 'Water the Garden' }, { title: 'Call' }], access),
    found: 'Water the Garden',
  },
  {
    path: 'bookmarks',
    make: (owner: Member, title: string, access?: Access) =>
      createContainer('bookmarkFolders', owner, title, [{ title: 'Garden shop' }, { title: 'Other' }], access),
    found: 'Garden shop',
  },
];

for (const { path, make, found } of tools) {
  test(`AC12.1 AC12.2 AC12.3 searching ${path}`, async ({ page }) => {
    const [ana, budi] = [await createMember('Ana'), await createMember('Budi')];
    const mine = await make(ana, 'My things');
    await make(budi, 'Shared things', { [ana.uid]: 'view' });
    await make(budi, 'Private things');
    const addresses: string[] = [];
    page.on('request', (request) => addresses.push(request.url()));
    await open(page, ana, `/${path}`);

    await page.getByRole('textbox', { name: 'Search' }).fill('gARDe');
    await page.keyboard.press('Enter');
    const results = page.getByRole('list', { name: 'Search results' }).getByRole('listitem');
    await expect(results).toHaveCount(2);
    await expect(results.filter({ hasText: 'My things' })).toContainText(found);
    await expect(results.filter({ hasText: 'Shared things' })).toContainText('Shared by Budi');
    await expect(page.getByText('Private things')).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'Mine' })).toHaveCount(0);
    await expectAccessible(page);

    await page.getByRole('textbox', { name: 'Search' }).fill('zebra');
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(page.getByRole('status')).toHaveText('Nothing matches "zebra".');
    await page.getByRole('button', { name: 'Clear' }).click();
    await expect(page.getByRole('textbox', { name: 'Search' })).toHaveValue('');
    await expect(page.getByRole('region', { name: 'Mine' })).toBeVisible();

    await page.getByRole('textbox', { name: 'Search' }).fill('garde');
    await page.keyboard.press('Enter');
    await results.getByRole('link', { name: 'My things' }).click();
    await expect(page).toHaveURL(`/${path}/${mine}`);
    expect(addresses.filter((address) => /garde|zebra/i.test(address))).toEqual([]);
  });
}
