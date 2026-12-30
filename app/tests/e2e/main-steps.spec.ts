import { expect, type Page, test } from '@playwright/test';
import {
  createMember,
  db,
  expectNoSidewaysScroll,
  invite,
  open,
  openInNewWindow,
  uniqueEmail,
  useGoogleWindow,
} from './support.js';

// These run in every supported browser; the other browser tests run in Chromium only.

const longWord = 'Extraordinarily'.repeat(5);

for (const width of [360, 768, 1440]) {
  test.describe(`AC-NFR2 AC-NFR3 at ${width} px`, () => {
    test.use({ viewport: { width, height: 740 } });

    /** Waits for the screen with this heading, then checks that it fits. */
    async function arrive(page: Page, heading: string) {
      await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
      await expectNoSidewaysScroll(page);
    }

    const go = (page: Page, tool: string) =>
      page.getByRole('navigation', { name: 'Tools' }).getByRole('link', { name: tool }).click();

    test('US1 US2 an admin invites someone and deactivates someone', async ({ page }) => {
      const ana = await createMember('Ana');
      await open(page, await createMember('Admin', 'admin'));
      await page.getByRole('button', { name: 'Admin' }).click();
      await expectNoSidewaysScroll(page);
      await page.getByRole('link', { name: 'User management' }).click();
      await arrive(page, 'User management');
      const email = uniqueEmail('new');
      await page.getByLabel('Invite by email address').fill(email);
      await page.getByRole('button', { name: 'Invite', exact: true }).click();
      await expect(page.getByRole('button', { name: `Cancel invitation for ${email}` })).toBeVisible();
      const row = page.getByRole('listitem').filter({ hasText: ana.email });
      await row.getByRole('button', { name: 'Deactivate Ana' }).click();
      await expect(row.getByText('Inactive')).toBeVisible();
      await expectNoSidewaysScroll(page);
    });

    test('US3 US8 an invited person signs in with Google, picks dark mode and signs out', async ({ page }) => {
      const email = uniqueEmail('new');
      await invite(email);
      await page.goto('/');
      await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
      await expectNoSidewaysScroll(page);
      await useGoogleWindow(page, 'Sign in with Google', email, 'Nia New');
      await arrive(page, 'Home');
      await page.getByRole('button', { name: 'Nia New' }).click();
      await page.getByText('Dark mode').click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
      await page.getByRole('button', { name: 'Sign out' }).click();
      await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
    });

    test('US4 a member tracks tasks with due dates', async ({ page }) => {
      await open(page, await createMember('Ana'));
      await go(page, 'Todo');
      await arrive(page, 'Todo');
      await page.getByRole('button', { name: 'New board' }).click();
      await page.getByRole('textbox', { name: 'Name' }).fill(longWord);
      await expectNoSidewaysScroll(page);
      await page.getByRole('button', { name: 'Create' }).click();
      await arrive(page, longWord);

      const form = page.getByRole('form', { name: 'Add task' });
      const tasks = page.getByRole('list', { name: /^(To do|In progress|Done)$/ }).getByRole('listitem');
      for (const [title, due] of [['Undated', ''], [`Late ${longWord}`, '2020-01-31']] as const) {
        await page.getByRole('button', { name: 'Add task to To do' }).click();
        await form.getByLabel('Title').fill(title);
        await expectNoSidewaysScroll(page);
        await form.getByLabel('Due date').fill(due);
        await form.getByRole('button', { name: 'Add task' }).click();
        await expect(tasks.filter({ hasText: title })).toBeVisible();
        await expect(form).toHaveCount(0);
      }
      await expectNoSidewaysScroll(page);
      await expect(tasks).toContainText(['Overdue', 'Undated']);
      await expect(tasks.first()).toContainText('Due Jan 31, 2020');

      await page.getByRole('checkbox', { name: 'Completed: Late' }).click();
      await expect(tasks).toContainText(['Undated', 'Late']);
      await page.getByRole('button', { name: 'Edit Undated' }).click();
      await expectNoSidewaysScroll(page);
      await page.getByRole('form', { name: 'Edit task' }).getByLabel('Title').fill('Renamed');
      await page.getByRole('button', { name: 'Save' }).click();
      await page.getByRole('button', { name: 'Delete Renamed' }).click();
      await expectNoSidewaysScroll(page);
      await page.getByRole('button', { name: 'Delete for good' }).click();
      await expect(tasks).toHaveCount(1);
    });

    test('US5 a member writes a note and finds it', async ({ page }) => {
      await open(page, await createMember('Ana'));
      await go(page, 'Notes');
      await arrive(page, 'Notes');
      await page.getByRole('link', { name: 'New note' }).click();
      await arrive(page, 'New note');
      await page.getByLabel('Title').fill('Plan');
      await page.getByRole('textbox', { name: 'Text' }).fill(`# Garden\n\n- **water**\n\n    ${longWord}${longWord}\n\n${longWord}`);
      await page.getByRole('button', { name: 'Visual', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Garden' })).toBeVisible();
      await expectNoSidewaysScroll(page);
      await page.getByRole('button', { name: 'Save' }).click();
      await arrive(page, 'Plan');

      await go(page, 'Notes');
      await arrive(page, 'Notes');
      await page.getByRole('textbox', { name: 'Search' }).fill('gard');
      await page.getByRole('button', { name: 'Search' }).click();
      const results = page.getByRole('list', { name: 'Search results' });
      await expect(results.getByRole('listitem')).toHaveCount(1);
      await expectNoSidewaysScroll(page);
      await results.getByRole('link', { name: 'Plan' }).click();
      await arrive(page, 'Plan');
      await page.getByRole('link', { name: 'Edit' }).click();
      await arrive(page, 'Edit note');
      // The view is remembered.
      await page.getByRole('textbox', { name: 'Visual editor' }).click();
      await page.keyboard.press('ControlOrMeta+A');
      await page.keyboard.type('Changed');
      await page.getByRole('button', { name: 'Save' }).click();
      await arrive(page, 'Plan');
      await expect(page.getByText('Changed', { exact: true })).toBeVisible();
    });

    test('US6 a member saves a link and opens it', async ({ page, context }) => {
      await context.route('https://example.com/**', (route) => route.fulfill({ contentType: 'text/html', body: 'Site' }));
      await open(page, await createMember('Ana'));
      await go(page, 'Bookmarks');
      await arrive(page, 'Bookmarks');
      await page.getByRole('button', { name: 'New folder' }).click();
      await page.getByRole('textbox', { name: 'Name' }).fill('Reading');
      await page.getByRole('button', { name: 'Create' }).click();
      await arrive(page, 'Reading');
      await page.getByRole('button', { name: 'Add bookmark' }).click();
      const form = page.getByRole('form', { name: 'Add bookmark' });
      await form.getByLabel('Web address').fill(`example.com/${longWord}`);
      await form.getByRole('button', { name: 'Add bookmark' }).click();
      const link = page.getByRole('list', { name: 'Bookmarks' }).getByRole('link', { name: 'example.com' });
      await expect(link).toBeVisible();
      await expectNoSidewaysScroll(page);
      const opened = page.waitForEvent('popup');
      await link.click();
      await expect((await opened).getByText('Site')).toBeVisible();
      await arrive(page, 'Reading');
    });

    test('US7 a member shares a list, and the colleague works in the same copy', async ({ page, browser }) => {
      const [ana, budi] = [await createMember('Ana'), await createMember('Budi')];
      await open(page, ana, '/todo');
      await page.getByRole('button', { name: 'New board' }).click();
      await page.getByRole('textbox', { name: 'Name' }).fill('Work');
      await page.getByRole('button', { name: 'Create' }).click();
      await arrive(page, 'Work');
      await page.getByRole('button', { name: 'Share', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'Share this board' });
      await dialog.getByLabel('Find by name or email').fill(budi.email);
      await dialog.getByLabel('Access to give').selectOption('edit');
      await dialog.getByRole('button', { name: 'Share with Budi' }).click();
      await expect(dialog.getByLabel('Access for Budi')).toHaveValue('edit');
      await expectNoSidewaysScroll(page);

      const theirs = await openInNewWindow(browser, budi, '/todo');
      await theirs.setViewportSize({ width, height: 740 });
      await theirs.getByRole('region', { name: 'Shared with me' }).getByRole('link', { name: 'Work' }).click();
      await arrive(theirs, 'Work');
      await theirs.getByRole('button', { name: 'Add task to To do' }).click();
      await theirs.getByLabel('Title').fill('From Budi');
      await theirs.getByRole('form').getByRole('button', { name: 'Add task' }).click();
      await expect(theirs.getByRole('checkbox', { name: 'Completed: From Budi' })).toBeVisible();

      await page.reload();
      await expect(page.getByRole('checkbox', { name: 'Completed: From Budi' })).toBeVisible();
      await page.getByRole('button', { name: 'Share', exact: true }).click();
      await dialog.getByRole('button', { name: 'Remove Budi' }).click();
      await expect(dialog.getByText('Only you.')).toBeVisible();
      await theirs.reload();
      await arrive(theirs, 'Not available');
      expect((await db.collection('todoLists').where('ownerId', '==', ana.uid).get()).docs[0]!.get('access')).toEqual({});
    });
  });
}
