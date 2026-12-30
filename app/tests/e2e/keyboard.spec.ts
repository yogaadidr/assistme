import { expect, type Locator, type Page, test } from '@playwright/test';
import { createMember, open, uniqueEmail } from './support.js';

// Each test presses Tab many times and looks at the focus.
test.describe.configure({ timeout: 60_000 });

/** Moves to something with Tab alone, as someone without a mouse would, and checks the focus can be seen. */
async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeAttached();
  for (let presses = 0; presses < 300; presses++) {
    if (await target.evaluate((element) => element === document.activeElement)) {
      const marked = await target.evaluate(async (element) => {
        await Promise.allSettled(document.getAnimations().map((fade) => fade.effect?.getTiming().iterations !== Infinity && fade.finished));
        const light = (color: string) => {
          const [red, green, blue] = color.match(/[\d.]+/g)!.map((part) => {
            const share = Number(part) / 255;
            return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
        };
        const page = light(getComputedStyle(document.body).backgroundColor);
        // Marks need a contrast of 3 with the page (WCAG 1.4.11).
        const stands = (color: string) => (Math.max(light(color), page) + 0.05) / (Math.min(light(color), page) + 0.05) >= 3;
        // The design system marks some controls on the box around or beside them.
        const boxes = [element, element.parentElement, element.nextElementSibling].filter((box) => box !== null);
        return boxes.map((box) => getComputedStyle(box)).some(
          ({ outlineStyle, outlineWidth, outlineColor, boxShadow }) =>
            (outlineStyle !== 'none' && outlineWidth !== '0px' && stands(outlineColor)) ||
            (boxShadow.match(/rgb\([^)]*\)/g) ?? []).some(stands),
        );
      });
      expect.soft(marked, `focus is visible on ${target}`).toBe(true);
      return;
    }
    await page.keyboard.press('Tab');
  }
  throw new Error(`${target} was not reached with Tab.`);
}

async function press(page: Page, target: Locator, key = 'Enter') {
  await tabTo(page, target);
  await page.keyboard.press(key);
}

/** Opens a dialog, which takes the focus a moment after it appears. */
async function openDialog(page: Page, target: Locator) {
  await press(page, target);
  await expect(page.getByRole('dialog').locator(':focus')).toHaveCount(1);
}

async function type(page: Page, target: Locator, text: string) {
  await tabTo(page, target);
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type(text);
}

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const arrive = (page: Page, name: string) => expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();

for (const mode of ['light', 'dark'] as const) {
  test.describe(`${mode} mode`, () => {
    test.use({ colorScheme: mode });

    test('AC-NFR4 by keyboard: tasks, sharing and dialogs', async ({ page }) => {
      const [ana, budi] = [await createMember('Ana'), await createMember('Budi')];
      await open(page, ana);
      await press(page, page.getByRole('navigation').getByRole('link', { name: 'Todo' }));
      await arrive(page, 'Todo');

      // Closing a dialog brings the person back to where they were.
      await openDialog(page, button(page, 'New board'));
      await expect(page.getByRole('textbox', { name: 'Name' })).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(button(page, 'New board')).toBeFocused();

      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog');
      // Tab stays inside an open dialog.
      await expect(dialog).toBeVisible();
      for (let presses = 0; presses < 8; presses++) {
        await page.keyboard.press('Tab');
        // Between the last and the first part, the focus may visit the browser's own controls.
        expect(await dialog.evaluate((element) => [...element.querySelectorAll('*'), document.body].includes(document.activeElement!))).toBe(true);
      }
      await type(page, page.getByRole('textbox', { name: 'Name' }), 'Work');
      await page.keyboard.press('Enter');
      await arrive(page, 'Work');

      await openDialog(page, button(page, 'Add task to To do'));
      await expect(page.getByRole('form').getByLabel('Title')).toBeFocused();
      await page.keyboard.type('Call');
      await tabTo(page, page.getByLabel('Due date'));
      await page.keyboard.type('01312020');
      await press(page, page.getByRole('form').getByRole('button', { name: 'Add task' }));
      await expect(page.getByText('Due Jan 31, 2020')).toBeVisible();
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await press(page, page.getByRole('checkbox', { name: 'Completed: Call' }), 'Space');
      await expect(page.getByRole('checkbox', { name: 'Completed: Call' })).toBeChecked();
      // The card is in another column now, and the focus went with it.
      await expect(page.getByRole('checkbox', { name: 'Completed: Call' })).toBeFocused();

      await openDialog(page, button(page, 'Edit Call'));
      await type(page, page.getByRole('form').getByLabel('Title'), 'Write');
      await press(page, button(page, 'Bold'));
      await page.keyboard.type('now');
      await expect(page.getByLabel('Description')).toHaveValue('**now**');
      await tabTo(page, page.getByLabel('Column'));
      await page.keyboard.press('ArrowUp');
      await press(page, button(page, 'Save'));
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect(page.getByRole('list', { name: 'In progress' }).getByRole('listitem')).toHaveCount(1);

      await openDialog(page, button(page, 'Customize'));
      await press(page, button(page, 'Add column'));
      await expect(page.getByRole('textbox', { name: 'Column 3' })).toBeFocused();
      await page.keyboard.type('Review');
      await press(page, button(page, 'Save'));
      await expect(page.getByRole('list', { name: 'Review' })).toBeAttached();
      await openDialog(page, button(page, 'Delete Write'));
      await press(page, button(page, 'Delete for good'));
      await expect(page.getByText('There are no tasks here yet.')).toBeVisible();

      await openDialog(page, button(page, 'Rename'));
      await type(page, page.getByRole('textbox', { name: 'Name' }), 'Office');
      await page.keyboard.press('Enter');
      await arrive(page, 'Office');

      await openDialog(page, button(page, 'Share'));
      await type(page, page.getByLabel('Find by name or email'), budi.email);
      await press(page, button(page, 'Share with Budi'));
      await tabTo(page, page.getByLabel('Access for Budi'));
      await page.keyboard.press('ArrowDown');
      await expect(page.getByLabel('Access for Budi')).toHaveValue('edit');
      await press(page, button(page, 'Remove Budi'));
      await expect(page.getByText('Only you.')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);

      await openDialog(page, button(page, 'Delete board'));
      await press(page, button(page, 'Delete for good'));
      await arrive(page, 'Todo');
    });

    test('AC-NFR4 by keyboard: notes, search and leaving without saving', async ({ page }) => {
      await open(page, await createMember('Ana'), '/notes');
      await press(page, page.getByRole('link', { name: 'Skip to content' }));
      await press(page, page.getByRole('link', { name: 'New note' }));
      await arrive(page, 'New note');
      await type(page, page.getByRole('textbox', { name: 'Title' }), 'Plan');
      await type(page, page.getByRole('textbox', { name: 'Text' }), '# Garden');
      await press(page, button(page, 'Visual'));
      await expect(page.getByRole('heading', { name: 'Garden' })).toBeVisible();
      await openDialog(page, page.getByRole('link', { name: 'Cancel' }));
      await press(page, button(page, 'Stay'));
      await press(page, button(page, 'Save'));
      await arrive(page, 'Plan');

      await press(page, page.getByRole('navigation').getByRole('link', { name: 'Notes' }));
      await arrive(page, 'Notes');
      await type(page, page.getByRole('textbox', { name: 'Search' }), 'gard');
      await page.keyboard.press('Enter');
      await press(page, page.getByRole('list', { name: 'Search results' }).getByRole('link', { name: 'Plan' }));
      await arrive(page, 'Plan');
      await press(page, page.getByRole('link', { name: 'Edit', exact: true }));
      await arrive(page, 'Edit note');
    });

    test('AC-NFR4 by keyboard: bookmarks', async ({ page, context }) => {
      await context.route('https://example.com/', (route) => route.fulfill({ contentType: 'text/html', body: 'Site' }));
      await open(page, await createMember('Ana'), '/bookmarks');
      await openDialog(page, button(page, 'New folder'));
      await type(page, page.getByRole('textbox', { name: 'Name' }), 'Reading');
      await page.keyboard.press('Enter');
      await arrive(page, 'Reading');
      await openDialog(page, button(page, 'Add bookmark'));
      await expect(page.getByLabel('Web address')).toBeFocused();
      await page.keyboard.type('example.com');
      await page.keyboard.press('Enter');
      const opened = page.waitForEvent('popup');
      await press(page, page.getByRole('list', { name: 'Bookmarks' }).getByRole('link', { name: 'example.com' }));
      await expect((await opened).getByText('Site')).toBeVisible();
    });

    test('AC-NFR4 by keyboard: signing in, user management, dark mode and signing out', async ({ page }) => {
      await page.goto('/');
      const popup = page.waitForEvent('popup');
      await press(page, button(page, 'Sign in with Google'));
      await (await popup).close();

      const admin = await createMember('Admin', 'admin');
      await open(page, admin);
      await press(page, page.getByRole('banner').getByRole('button'));
      await press(page, page.getByRole('link', { name: 'User management' }));
      await arrive(page, 'User management');
      const other = uniqueEmail('other');
      await type(page, page.getByLabel('Invite by email address'), other);
      await page.keyboard.press('Enter');
      await press(page, button(page, `Cancel invitation for ${other}`));
      await expect(button(page, `Cancel invitation for ${other}`)).toHaveCount(0);

      await press(page, page.getByRole('banner').getByRole('button'));
      await press(page, page.getByRole('checkbox', { name: 'Dark mode' }), 'Space');
      await expect(page.locator('html')).toHaveAttribute('data-theme', mode === 'light' ? 'dark' : 'light');
      await press(page, button(page, 'Sign out'));
      await expect(button(page, 'Sign in with Google')).toBeVisible();
    });

    test('AC-NFR4 by keyboard: signing in again over another dialog, which stays open behind it', async ({ page }) => {
      await open(page, await createMember('Ana'), '/todo');
      await openDialog(page, button(page, 'New board'));
      await type(page, page.getByRole('textbox', { name: 'Name' }), 'Kept');
      await page.route('**/api/todo-lists', (route) =>
        route.fulfill({ status: 401, json: { code: 'signed_out', message: 'Please sign in again.' } }),
      );
      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog', { name: 'Please sign in again' });
      await expect(dialog.getByRole('heading')).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('textbox', { name: 'Name', includeHidden: true })).toHaveValue('Kept');
      await tabTo(page, dialog.getByRole('button', { name: 'Continue with Google' }));
    });
  });
}
