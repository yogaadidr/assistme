import { expect, type Page, test } from '@playwright/test';
import {
  createContainer,
  createItem,
  createMember,
  db,
  expectAccessible,
  expectNoSidewaysScroll,
  invite,
  open,
  signIn,
  uniqueEmail,
} from './support.js';

// Words the design system uses in its own labels, which are Indonesian unless the app replaces them.
const indonesian =
  /\b(batal|berhasil|berikutnya|buka|cari|data belum|gagal|hapus|informasi|kembali|lihat|masukkan|memuat|mencari|pilih|sebelumnya|selengkapnya|sembunyikan|silakan|simpan|tampilkan|tidak|tutup|unggah|wajib)\b/i;

async function expectEnglish(page: Page) {
  const texts = await page.evaluate(() => {
    const names = ['alt', 'aria-label', 'aria-description', 'aria-roledescription', 'aria-valuetext', 'placeholder', 'title'];
    const found = [document.title];
    for (const element of document.querySelectorAll('body, body *')) {
      for (const name of names) found.push(element.getAttribute(name) ?? '');
      for (const part of ['::before', '::after']) found.push(getComputedStyle(element, part).content);
      for (const node of element.childNodes) if (node.nodeType === Node.TEXT_NODE) found.push(node.textContent ?? '');
    }
    return found;
  });
  expect.soft(texts.filter((text) => indonesian.test(text))).toEqual([]);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
}

// Each test looks at many screens, twice.
test.describe.configure({ timeout: 90_000 });

const longWord = 'Extraordinarily'.repeat(8);

for (const mode of ['light', 'dark'] as const) {
  test.describe(`${mode} mode`, () => {
    test.use({ colorScheme: mode });

    /** Checks what is on screen now, also at the width of a page zoomed to 400% (WCAG 1.4.10). */
    async function check(page: Page) {
      await expect(page.locator('html')).toHaveAttribute('data-theme', mode);
      await expectAccessible(page);
      await expectEnglish(page);
      const size = page.viewportSize()!;
      await page.setViewportSize({ width: 320, height: 640 });
      await expectNoSidewaysScroll(page);
      await expectAccessible(page);
      await page.setViewportSize(size);
    }

    test('AC-NFR4 sign-in, loading and failures', async ({ page }) => {
      await page.goto('/');
      await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
      await check(page);
      await signIn(page, uniqueEmail('stranger'));
      await expect(page.getByRole('alert')).toBeVisible();
      await check(page);

      const ana = await createMember('Ana');
      let answer = () => {};
      const held = new Promise<void>((resolve) => (answer = resolve));
      await page.route('**/api/session', async (route) => {
        await held;
        await route.abort();
      });
      await signIn(page, ana.email, ana.name);
      await expect(page.getByRole('status')).toHaveText('Loading');
      await check(page);
      answer();
      await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
      await check(page);
    });

    test('AC-NFR4 home, account menu, missing pages and failed loading', async ({ page }) => {
      await open(page, await createMember('Ana'));
      await expect(page.getByRole('heading', { name: 'Home' })).toBeVisible();
      await check(page);
      await page.getByRole('button', { name: 'Ana' }).click();
      await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
      await check(page);
      await page.goto('/nowhere');
      await expect(page.getByRole('heading', { name: 'Not available' })).toBeVisible();
      await check(page);
      await page.route('**/api/notes', (route) => route.abort());
      await page.goto('/notes');
      await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
      await check(page);
    });

    test('AC-NFR4 user management', async ({ page }) => {
      const ana = await createMember('Ana');
      await db.doc(`users/${ana.uid}`).update({ status: 'inactive' });
      const invited = uniqueEmail('invited');
      await invite(invited);
      await open(page, await createMember('Admin', 'admin'), '/users');
      await expect(page.getByText(invited)).toBeVisible();
      await page.getByLabel('Invite by email address').fill(uniqueEmail('new'));
      await page.getByRole('button', { name: 'Invite', exact: true }).click();
      await expect(page.getByText('The app sends no email')).toBeVisible();
      await check(page);
      await page.getByLabel('Invite by email address').fill('nope');
      await page.getByRole('button', { name: 'Invite', exact: true }).click();
      await expect(page.getByRole('alert')).toBeVisible();
      await check(page);
    });

    for (const { path, noun, collection, entry, entryNoun } of [
      { path: 'todo', noun: 'board', collection: 'todoLists', entry: { dueDate: '2020-01-01' }, entryNoun: 'task' },
      {
        path: 'bookmarks',
        noun: 'folder',
        collection: 'bookmarkFolders',
        entry: { url: `https://example.com/${longWord}` },
        entryNoun: 'bookmark',
      },
    ] as const) {
      test(`AC-NFR4 ${path}`, async ({ page }) => {
        const [ana, budi] = [await createMember('Ana'), await createMember('Budi')];
        await open(page, ana, `/${path}`);
        await expect(page.getByText(`You have no ${noun}s yet.`)).toBeVisible();
        await check(page);
        await page.getByRole('button', { name: `New ${noun}` }).click();
        await page.getByRole('button', { name: 'Create' }).click();
        await expect(page.getByText('Enter a title.')).toBeVisible();
        await check(page);

        const entries = [
          { title: longWord, description: longWord, ...entry },
          { title: 'Finished', ...(path === 'todo' && { completedAt: 5 }) },
        ];
        const mine = await createContainer(collection, ana, longWord, entries, { [budi.uid]: 'edit' });
        const theirs = await createContainer(collection, budi, 'Theirs', entries, { [ana.uid]: 'view' });
        await page.goto(`/${path}`);
        await expect(page.getByRole('region', { name: 'Shared with me' }).getByRole('link')).toBeVisible();
        await check(page);
        await page.getByRole('textbox', { name: 'Search' }).fill('extra');
        await page.keyboard.press('Enter');
        await expect(page.getByRole('list', { name: 'Search results' }).getByRole('listitem')).toHaveCount(3);
        await check(page);
        await page.getByRole('textbox', { name: 'Search' }).fill('zebra');
        await page.keyboard.press('Enter');
        await expect(page.getByText('Nothing matches "zebra".')).toBeVisible();
        await check(page);

        await page.goto(`/${path}/${theirs}`);
        await expect(page.getByText('Shared by Budi')).toBeVisible();
        await check(page);
        await page.getByRole('button', { name: 'Give up access' }).click();
        await check(page);

        await page.goto(`/${path}/${mine}`);
        await expect(page.getByRole('button', { name: 'Edit Finished' })).toBeVisible();
        await check(page);
        await page.getByRole('button', { name: `Add ${entryNoun}` }).first().click();
        await page.getByLabel('Title').fill('a'.repeat(201));
        await page.getByLabel('Description').fill('a'.repeat(2001));
        await page.getByRole('form').getByRole('button', { name: `Add ${entryNoun}` }).click();
        await expect(page.getByText('Use at most 200 characters.')).toBeVisible();
        await check(page);
        await page.getByRole('form').getByRole('button', { name: 'Cancel' }).click();
        await page.getByRole('button', { name: 'Edit Finished' }).click();
        await expect(page.getByRole('form', { name: `Edit ${entryNoun}` })).toBeVisible();
        await check(page);
        await page.getByRole('button', { name: 'Cancel' }).click();
        await page.getByRole('button', { name: 'Delete Finished' }).click();
        await check(page);
        await page.getByRole('button', { name: 'Cancel' }).click();
        if (path === 'todo') {
          await page.getByRole('button', { name: 'Customize' }).click();
          await check(page);
          await page.getByRole('button', { name: 'Cancel' }).click();
        }
        await page.getByRole('button', { name: 'Rename' }).click();
        await check(page);
        await page.getByRole('button', { name: 'Cancel' }).click();
        await page.getByRole('button', { name: `Delete ${noun}` }).click();
        await check(page);
      });
    }

    test('AC-NFR4 notes, sharing and leaving without saving', async ({ page }) => {
      const [ana, budi] = [await createMember('Ana'), await createMember('Budi')];
      await open(page, ana, '/notes');
      await expect(page.getByText('You have no notes yet.')).toBeVisible();
      await check(page);

      const body = `# One\n\n## Two\n\n- a [link](https://example.com)\n\n> quoted\n\n\`code\`\n\n    ${longWord}${longWord}\n\n${longWord}`;
      const folders = { outer: { name: longWord.slice(0, 50), parent: '' }, inner: { name: 'Inner', parent: 'outer' } };
      await db.doc(`noteFolders/${ana.uid}`).set({ folders });
      const own = { body, tags: ['a'.repeat(30), 'garden'], folder: 'gone' };
      const id = await createItem('notes', ana, longWord, own, { [budi.uid]: 'view' });
      await createItem('notes', ana, 'Inside', { body, folder: 'inner' });
      await page.goto('/notes/folders/inner');
      await expect(page.getByRole('link', { name: 'Inside' })).toBeVisible();
      await check(page);
      await page.goto('/notes');
      await expect(page.getByRole('region', { name: 'Mine' }).getByRole('link')).toBeVisible();
      await check(page);
      await page.getByRole('link', { name: longWord }).click();
      await expect(page.getByRole('heading', { name: 'Two' })).toBeVisible();
      await check(page);

      await page.getByRole('button', { name: 'Share', exact: true }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByLabel('Access for Budi')).toBeVisible();
      await expect(dialog.getByRole('button', { name: /^Share with/ }).first()).toBeVisible();
      await dialog.getByLabel('Find by name or email').fill('nobody at all');
      await expect(dialog.getByText('No one else matches.')).toBeVisible();
      await check(page);
      await dialog.getByRole('button', { name: 'Close' }).click();
      await page.getByRole('button', { name: 'Delete note' }).click();
      await check(page);

      await page.goto(`/notes/${id}/edit`);
      await page.getByRole('textbox', { name: 'Title' }).fill('');
      await page.getByRole('button', { name: 'Save' }).click();
      await expect(page.getByText('Enter a title.')).toBeVisible();
      await check(page);
      await page.getByRole('textbox', { name: 'Text' }).fill('# One\n\n- [ ] do\n\n| a | b |\n| --- | --- |\n| c | d |');
      await expect(page.getByRole('columnheader', { name: 'a' })).toBeVisible();
      await check(page);
      for (const view of ['Text', 'Visual']) {
        await page.getByRole('button', { name: view, exact: true }).click();
        await check(page);
      }
      await page.getByRole('link', { name: 'Cancel' }).click();
      await expect(page.getByRole('dialog')).toContainText('Leave without saving?');
      await check(page);
      await page.getByRole('button', { name: 'Stay' }).click();

      await page.getByRole('textbox', { name: 'Title' }).fill('Mine');
      await db.doc(`notes/${id}`).update({ version: 2 });
      await page.getByRole('button', { name: 'Save' }).click();
      await expect(page.getByRole('button', { name: 'Replace it with mine' })).toBeVisible();
      await check(page);
      await page.route(`**/api/notes/${id}`, (route) =>
        route.fulfill({ status: 401, json: { code: 'signed_out', message: 'Please sign in again.' } }),
      );
      await page.getByRole('button', { name: 'Replace it with mine' }).click();
      await expect(page.getByRole('dialog')).toContainText('Your session has ended');
      await check(page);
    });
  });
}
