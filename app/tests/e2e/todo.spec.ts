import { expect, type Page, test } from '@playwright/test';
import { createContainer, createMember, db, expectAccessible, open, openInNewWindow } from './support.js';

const tasks = (page: Page) => page.getByRole('list', { name: /^(To do|In progress|Done)$/ }).getByRole('listitem');

/** A date this many days from today, by the calendar of the test's device. */
const inDays = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toLocaleDateString('sv');
};

test('AC6.2 AC7.2 a list is created, renamed and still there after a reload', async ({ page }) => {
  await open(page, await createMember('Ana'), '/todo');
  await expect(page.getByText('You have no boards yet.')).toBeVisible();
  await page.getByRole('button', { name: 'New board' }).click();
  await page.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByText('Enter a title.')).toBeVisible();
  await page.getByRole('textbox', { name: 'Name' }).fill('Work');
  await expectAccessible(page);
  await page.getByRole('button', { name: 'Create' }).dblclick();
  await expect(page.getByRole('heading', { name: 'Work', level: 1 })).toBeVisible();

  await page.getByRole('button', { name: 'Rename' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Office');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'Office', level: 1 })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Office', level: 1 })).toBeVisible();
  await page.getByRole('navigation').getByRole('link', { name: 'Todo' }).click();
  await expect(page.getByRole('region', { name: 'Mine' }).getByRole('link')).toHaveText(['Office']);
});

test('AC8.1 AC8.5 a task is added in a dialog to the column it was started from, and a refused one keeps its text', async ({ page }) => {
  const ana = await createMember('Ana');
  await open(page, ana, `/todo/${await createContainer('todoLists', ana, 'Work')}`);
  await expect(page.getByText('There are no tasks here yet.')).toBeVisible();
  const form = page.getByRole('dialog', { name: 'New task' }).getByRole('form');
  await page.getByRole('button', { name: 'Add task to In progress' }).click();
  await expect(form.getByLabel('Column')).toHaveValue('doing');
  // The dialog finishes opening before the focus settles.
  await page.waitForTimeout(300);
  await expect(form.getByLabel('Title')).toBeFocused();
  await page.keyboard.type('Call');
  await page.keyboard.press('Enter');
  await expect(form).toHaveCount(0);
  await expect(column(page, 'In progress')).toContainText(['Call']);

  await page.getByRole('button', { name: 'Add task to To do' }).click();
  await form.getByLabel('Description').fill('Keep me');
  await form.getByRole('button', { name: 'Add task' }).click();
  await expect(form.getByText('Enter a title.')).toBeVisible();
  await form.getByLabel('Title').fill('a'.repeat(201));
  await form.getByRole('button', { name: 'Add task' }).click();
  await expect(form.getByText('Use at most 200 characters.')).toBeVisible();
  await expect(form.getByLabel('Description')).toHaveValue('Keep me');
  await expectAccessible(page);
  await form.getByLabel('Title').fill('Write');
  await form.getByLabel('Due date').fill('2030-12-31');
  await form.getByRole('button', { name: 'Add task' }).dblclick();
  await expect(form).toHaveCount(0);
  await expect(column(page, 'To do')).toHaveCount(1);
  await expect(column(page, 'To do')).toContainText(['Due Dec 31, 2030']);

  await page.getByRole('button', { name: 'Add task to Done' }).click();
  await form.getByLabel('Title').fill('Finished');
  await form.getByRole('button', { name: 'Add task' }).click();
  await expect(page.getByRole('checkbox', { name: 'Completed: Finished' })).toBeChecked();
});

test('AC8.8 a description is written with Markdown buttons and shown formatted', async ({ page }) => {
  const ana = await createMember('Ana');
  await open(page, ana, `/todo/${await createContainer('todoLists', ana, 'Work', [{ title: 'Call', description: 'one\ntwo' }])}`);
  await page.getByRole('button', { name: 'Edit Call' }).click();
  const text = page.getByLabel('Description');
  const use = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await text.press('ControlOrMeta+a');
  await use('Bulleted list');
  await expect(text).toHaveValue('- one\n- two');
  await use('Bulleted list');
  await expect(text).toHaveValue('one\ntwo');
  await use('Numbered list');
  await expect(text).toHaveValue('1. one\n2. two');
  await text.press('ControlOrMeta+z');
  await expect(text).toHaveValue('one\ntwo');

  await text.fill('fresh');
  await text.press('ControlOrMeta+a');
  await use('Bold');
  await expect(text).toHaveValue('**fresh**');
  await use('Italic');
  await expect(text).toHaveValue('***fresh***');
  await use('Italic');
  await use('Bold');
  await expect(text).toHaveValue('fresh');
  await use('Bold');
  await text.press('End');
  await text.pressSequentially(' ');
  await use('Link');
  await page.keyboard.type('https://example.com/shop');
  await expect(text).toHaveValue('**fresh** [link](https://example.com/shop)');
  await use('Preview');
  await expect(page.getByRole('region', { name: 'Preview' }).locator('strong')).toHaveText('fresh');
  await expectAccessible(page);
  await use('Save');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(column(page, 'To do').locator('strong')).toHaveText('fresh');

  // A link in a card opens its page, not the task.
  await page.context().route('https://example.com/**', (route) => route.fulfill({ contentType: 'text/html', body: 'Site' }));
  const opened = page.waitForEvent('popup');
  await column(page, 'To do').getByRole('link', { name: 'link' }).click();
  await expect((await opened).getByText('Site')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('AC7.3 AC7.4 a board gets its own columns and color', async ({ page }) => {
  const ana = await createMember('Ana');
  const id = await createContainer('todoLists', ana, 'Work', [{ title: 'Call', started: true }, { title: 'Write' }]);
  await open(page, ana, `/todo/${id}`);
  await page.getByRole('button', { name: 'Customize' }).click();
  const dialog = page.getByRole('dialog', { name: 'Customize this board' });
  await dialog.getByRole('radio', { name: 'Red' }).check();
  await dialog.getByRole('button', { name: 'Delete In progress' }).click();
  await dialog.getByRole('button', { name: 'Add column' }).click();
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByText('Enter a name.')).toBeVisible();
  await expectAccessible(page);
  await dialog.getByRole('textbox', { name: 'Column 2' }).fill('Review');
  await dialog.getByRole('button', { name: 'Move Review up' }).click();
  await expect(dialog.getByRole('textbox', { name: 'Column 1' })).toHaveValue('Review');
  await expect(dialog.getByRole('textbox', { name: 'Column 1' })).toBeFocused();
  await dialog.getByRole('button', { name: 'Move Review down' }).click();
  await dialog.getByRole('textbox', { name: 'Column 3' }).fill('Shipped');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText([/^To do/, /^Review/, /^Shipped/]);

  // The task of the deleted column is in the first one now.
  await expect(column(page, 'To do')).toHaveCount(2);
  await column(page, 'To do').filter({ hasText: 'Call' }).dragTo(page.getByRole('region', { name: 'Review' }));
  await column(page, 'To do').filter({ hasText: 'Write' }).dragTo(page.getByRole('region', { name: 'Shipped' }));
  await expect(page.getByRole('checkbox', { name: 'Completed: Write' })).toBeChecked();
  await expect.poll(async () => {
    const stored = (await db.doc(`todoLists/${id}/pages/0`).get()).get('entries') as object;
    return Object.values(stored).filter((task) => task.version === 2).length;
  }).toBe(2);
  await page.reload();
  await expect(column(page, 'Review')).toContainText(['Call']);
  await expect(column(page, 'Shipped')).toContainText(['Write']);
  await expect(page.getByRole('region', { name: 'Review' })).toHaveCSS('border-top-color', 'rgb(239, 68, 68)');
});

test('AC8.2 AC8.3 AC8.4 order, overdue in words, completing and reopening', async ({ page }) => {
  const ana = await createMember('Ana');
  const id = await createContainer('todoLists', ana, 'Work', [
    { title: 'Undated' },
    { title: 'Today', dueDate: inDays(0) },
    { title: 'Yesterday', dueDate: inDays(-1) },
    { title: 'Done', dueDate: inDays(-9), completedAt: 5 },
  ]);
  await open(page, ana, `/todo/${id}`);
  await expect(tasks(page)).toContainText(['Yesterday', 'Today', 'Undated', 'Done']);
  await expect(tasks(page).filter({ hasText: 'Overdue' })).toHaveCount(1);
  await expect(tasks(page).first()).toContainText('Overdue');
  await expectAccessible(page);

  await page.getByRole('checkbox', { name: 'Completed: Yesterday' }).click();
  await expect(tasks(page)).toContainText(['Today', 'Undated', 'Yesterday', 'Done']);
  await expect(page.getByText('Overdue')).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'Completed: Yesterday' }).click();
  await expect(tasks(page)).toContainText(['Yesterday', 'Today', 'Undated', 'Done']);
});

const column = (page: Page, name: string) => page.getByRole('list', { name, exact: true }).getByRole('listitem');

test('AC8.6 AC8.4 a task moves by dragging or by choosing a column in its dialog, and stays there', async ({ page }) => {
  const ana = await createMember('Ana');
  // Stored before boards existed, so without a column.
  const id = await createContainer('todoLists', ana, 'Work', [{ title: 'Call' }, { title: 'Write' }]);
  await open(page, ana, `/todo/${id}`);
  await expect(column(page, 'To do')).toHaveCount(2);
  await column(page, 'To do').filter({ hasText: 'Call' }).dragTo(page.getByRole('region', { name: 'In progress' }));
  await expect(column(page, 'In progress')).toContainText(['Call']);
  // Cards have no list of columns.
  await expect(page.getByRole('main').getByRole('combobox')).toHaveCount(0);
  await page.getByRole('button', { name: 'Edit Write' }).click();
  await page.getByLabel('Column').selectOption('Done');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(column(page, 'Done')).toContainText(['Write']);
  await expect(page.getByRole('checkbox', { name: 'Completed: Write' })).toBeChecked();

  // Completing and reopening returns a task to the column it came from.
  await page.getByRole('checkbox', { name: 'Completed: Call' }).click();
  await expect(column(page, 'Done')).toHaveCount(2);
  await page.getByRole('checkbox', { name: 'Completed: Call' }).click();
  await expect(column(page, 'In progress')).toContainText(['Call']);
  // The version shows that all three moves of the first task are saved.
  await expect.poll(async () => {
    const entries = (await db.doc(`todoLists/${id}/pages/0`).get()).get('entries') as Record<string, { title: string; column?: string; completedAt: number | null; version: number }>;
    return Object.values(entries).map(({ title, column, completedAt, version }) => [title, column ?? null, completedAt !== null, version]).sort();
  }).toEqual([['Call', 'doing', false, 4], ['Write', null, true, 2]]);
  await page.reload();
  await expect(column(page, 'In progress')).toContainText(['Call']);
  await expect(column(page, 'Done')).toContainText(['Write']);
});

test('AC8.7 a move shows at once and goes back with the reason if it is not saved', async ({ page }) => {
  const ana = await createMember('Ana');
  const id = await createContainer('todoLists', ana, 'Work', [{ title: 'Call' }, { title: 'Write' }]);
  await open(page, ana, `/todo/${id}`);
  let answer = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route('**/entries/*', async (route) => {
    await held;
    await route.abort();
  });
  await column(page, 'To do').filter({ hasText: 'Call' }).dragTo(page.getByRole('region', { name: 'Done' }));
  await expect(column(page, 'Done')).toContainText(['Call']);
  answer();
  await expect(column(page, 'To do')).toContainText(['Call', 'Write']);
  await expect(column(page, 'To do').first().getByRole('alert')).toContainText('could not be reached');

  // Someone else changed the task meanwhile.
  await page.unroute('**/entries/*');
  const page0 = db.doc(`todoLists/${id}/pages/0`);
  const entries = Object.entries((await page0.get()).get('entries') as object);
  await page0.set({ entries: Object.fromEntries(entries.map(([key, task]) => [key, { ...task, version: 2 }])) });
  await column(page, 'To do').filter({ hasText: 'Call' }).dragTo(page.getByRole('region', { name: 'In progress' }));
  await page.getByRole('button', { name: 'Replace it with mine' }).click();
  await expect(column(page, 'In progress')).toContainText(['Call']);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('AC8.6 actions right after each other on one task are all saved', async ({ page }) => {
  const ana = await createMember('Ana');
  const id = await createContainer('todoLists', ana, 'Work', [{ title: 'Call' }]);
  await open(page, ana, `/todo/${id}`);
  await page.route('**/entries/*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.continue();
  });
  await column(page, 'To do').filter({ hasText: 'Call' }).dragTo(page.getByRole('region', { name: 'In progress' }));
  await page.getByRole('checkbox', { name: 'Completed: Call' }).click();
  await expect(column(page, 'Done')).toHaveCount(1);
  await page.getByRole('button', { name: 'Edit Call' }).click();
  await page.getByLabel('Title').fill('Write');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(column(page, 'Done')).toContainText(['Write']);
  await page.getByRole('checkbox', { name: 'Completed: Write' }).click();
  await expect(column(page, 'In progress')).toContainText(['Write']);
});

test('a click on a task opens it, ready for typing', async ({ page }) => {
  const ana = await createMember('Ana');
  await open(page, ana, `/todo/${await createContainer('todoLists', ana, 'Work', [{ title: 'Call' }])}`);
  await page.getByText('Call', { exact: true }).click();
  const title = page.getByRole('dialog', { name: 'Edit task' }).getByLabel('Title');
  // The dialog finishes opening before the focus settles.
  await page.waitForTimeout(300);
  await expect(title).toBeFocused();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('Write');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(column(page, 'To do')).toContainText(['Write']);
});

test('a task is edited and deleted, after asking', async ({ page }) => {
  const ana = await createMember('Ana');
  const id = await createContainer('todoLists', ana, 'Work', [{ title: 'Call', description: 'Old', dueDate: '2030-01-01' }]);
  await open(page, ana, `/todo/${id}`);
  await page.getByRole('button', { name: 'Edit Call' }).click();
  const form = page.getByRole('form', { name: 'Edit task' });
  await expect(form.getByLabel('Due date')).toHaveValue('2030-01-01');
  await form.getByLabel('Description').fill('New');
  await form.getByLabel('Due date').fill('');
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(tasks(page)).toContainText(['New']);
  await expect(page.getByText('Due Jan')).toHaveCount(0);

  await page.getByRole('button', { name: 'Delete Call' }).click();
  await expect(page.getByRole('dialog')).toContainText('"Call" will be deleted and cannot be recovered.');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(tasks(page)).toHaveCount(1);
  await page.getByRole('button', { name: 'Delete Call' }).click();
  await page.getByRole('button', { name: 'Delete for good' }).click();
  await expect(tasks(page)).toHaveCount(0);
});

for (const choice of ['load', 'replace'] as const) {
  test(`AC14.1 after a conflict on a task, a person can ${choice}`, async ({ page }) => {
    const ana = await createMember('Ana');
    const id = await createContainer('todoLists', ana, 'Work', [{ title: 'Call' }]);
    await open(page, ana, `/todo/${id}`);
    await page.getByRole('button', { name: 'Edit Call' }).click();
    await page.getByLabel('Title').fill('Mine');
    const entries = Object.entries((await db.doc(`todoLists/${id}/pages/0`).get()).get('entries') as object);
    const changed = entries.map(([key, task]) => [key, { ...task, title: 'Theirs', version: 2 }]);
    await db.doc(`todoLists/${id}/pages/0`).set({ entries: Object.fromEntries(changed) });
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('alert')).toContainText('Someone else changed this');
    await expect(page.getByLabel('Title')).toHaveValue('Mine');
    if (choice === 'load') {
      await page.getByRole('button', { name: 'load the latest' }).click();
      await expect(page.getByLabel('Title')).toHaveValue('Theirs');
      await page.getByRole('button', { name: 'Save' }).click();
      await expect(tasks(page)).toContainText(['Theirs']);
    } else {
      await page.getByRole('button', { name: 'Replace it with mine' }).click();
      await expect(tasks(page)).toContainText(['Mine']);
    }
  });
}

test('AC13.1 AC13.2 AC15.2 a shared list: view only, then edit, then deleted for everyone', async ({ page, browser }) => {
  const [ana, budi] = [await createMember('Ana'), await createMember('Budi')];
  const id = await createContainer('todoLists', ana, 'Work', [{ title: 'Call' }, { title: 'Write' }]);
  await open(page, ana, `/todo/${id}`);
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await page.getByLabel('Find by name or email').fill(budi.email);
  await page.getByRole('button', { name: 'Share with Budi' }).click();
  await expect(page.getByLabel('Access for Budi')).toHaveValue('view');

  const theirs = await openInNewWindow(browser, budi, '/todo');
  await theirs.getByRole('region', { name: 'Shared with me' }).getByRole('link', { name: 'Work' }).click();
  await expect(theirs.getByText('Shared by Ana')).toBeVisible();
  await expect(tasks(theirs)).toHaveCount(2);
  await expect(theirs.getByRole('checkbox', { name: 'Completed: Call' })).toBeDisabled();
  await expect(theirs.getByRole('main').getByRole('button')).toHaveText(['Give up access']);

  await page.getByLabel('Access for Budi').selectOption('edit');
  await expect.poll(async () => (await db.doc(`todoLists/${id}`).get()).get('access')).toEqual({ [budi.uid]: 'edit' });
  await theirs.reload();
  await theirs.getByRole('checkbox', { name: 'Completed: Call' }).click();
  await expect(theirs.getByRole('checkbox', { name: 'Completed: Call' })).toBeChecked();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Completed: Call' })).toBeChecked();

  await page.getByRole('button', { name: 'Delete board' }).click();
  await expect(page.getByRole('dialog')).toContainText(
    '"Work" and its 2 tasks will be deleted and cannot be recovered. 1 person will lose access.',
  );
  await page.getByRole('button', { name: 'Delete for good' }).click();
  await expect(page).toHaveURL('/todo');

  await theirs.getByRole('checkbox', { name: 'Completed: Call' }).click();
  await expect(theirs.getByRole('alert')).toContainText('This is no longer available.');
});
