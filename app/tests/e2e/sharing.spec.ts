import { expect, test } from '@playwright/test';
import { createItem, createMember, db, expectAccessible, open, openInNewWindow } from './support.js';

test('AC13.1 AC13.2 AC13.4 AC13.7 an owner shares, changes and removes access', async ({ page, browser }) => {
  const [ana, budi, citra] = [await createMember('Ana'), await createMember('Budi'), await createMember('Citra')];
  await db.doc(`users/${citra.uid}`).update({ status: 'inactive' });
  const id = await createItem('notes', ana, 'Plan', { body: 'Start' });
  await open(page, ana, `/notes/${id}`);
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Share this note' });
  await expect(dialog.getByText('Only you.')).toBeVisible();

  for (const missing of [ana, citra]) {
    await dialog.getByLabel('Find by name or email').fill(missing.email);
    await expect(dialog.getByText('No one else matches.')).toBeVisible();
  }
  await dialog.getByLabel('Find by name or email').fill(budi.email.toUpperCase());
  await dialog.getByRole('button', { name: 'Share with Budi' }).click();
  const access = dialog.getByLabel('Access for Budi');
  await expect(access).toHaveValue('view');
  await expectAccessible(page);

  const theirs = await openInNewWindow(browser, budi, '/notes');
  await theirs.getByRole('region', { name: 'Shared with me' }).getByRole('link', { name: 'Plan' }).click();
  await expect(theirs.getByText('Start')).toBeVisible();
  await expect(theirs.getByRole('link', { name: 'Edit' })).toHaveCount(0);

  await access.selectOption('edit');
  await expect.poll(async () => (await db.doc(`notes/${id}`).get()).get('access')).toEqual({ [budi.uid]: 'edit' });
  await theirs.reload();
  await theirs.getByRole('link', { name: 'Edit' }).click();
  await theirs.getByLabel('Text').fill('From Budi');
  await theirs.getByRole('button', { name: 'Save' }).click();
  // The heading shows that the note was saved; its text is also in the editor.
  await expect(theirs.getByRole('heading', { name: 'Plan', level: 1 })).toBeVisible();
  await expect(theirs.getByText('From Budi')).toBeVisible();

  await access.selectOption('view');
  await expect.poll(async () => (await db.doc(`notes/${id}`).get()).get('access')).toEqual({ [budi.uid]: 'view' });
  await theirs.reload();
  await expect(theirs.getByText('From Budi')).toBeVisible();
  await expect(theirs.getByRole('link', { name: 'Edit' })).toHaveCount(0);

  await dialog.getByRole('button', { name: 'Remove Budi' }).click();
  await expect(dialog.getByText('Only you.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByText('From Budi')).toBeVisible();
  await theirs.reload();
  await expect(theirs.getByText('no longer available to you')).toBeVisible();
});

test('AC13.6 giving up access takes the item off the list', async ({ page }) => {
  const [ana, budi] = [await createMember('Ana'), await createMember('Budi')];
  const id = await createItem('notes', ana, 'Plan', { body: '' }, { [budi.uid]: 'view' });
  await open(page, budi, `/notes/${id}`);
  await page.getByRole('button', { name: 'Give up access' }).click();
  const dialog = page.getByRole('dialog', { name: 'Give up access?' });
  await expect(dialog).toContainText('Only Ana can share it with you again.');
  await dialog.getByRole('button', { name: 'Give up access' }).click();
  await expect(page).toHaveURL('/notes');
  await expect(page.getByRole('link', { name: 'Plan' })).toHaveCount(0);
});

test('AC13.5 text stays when edit access was changed to view', async ({ page }) => {
  const [ana, budi] = [await createMember('Ana'), await createMember('Budi')];
  const id = await createItem('notes', ana, 'Plan', { body: '' }, { [budi.uid]: 'edit' });
  await open(page, budi, `/notes/${id}/edit`);
  await page.getByLabel('Text').fill('My words');
  await db.doc(`notes/${id}`).update({ [`access.${budi.uid}`]: 'view' });
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('alert')).toContainText('you can no longer change it');
  await expect(page.getByLabel('Text')).toHaveValue('My words');
});

for (const choice of ['load', 'replace'] as const) {
  test(`AC14.1 after a conflict, a person can ${choice}`, async ({ page }) => {
    const ana = await createMember('Ana');
    const id = await createItem('notes', ana, 'Plan', { body: 'Start' });
    await open(page, ana, `/notes/${id}/edit`);
    await page.getByLabel('Text').fill('Mine');
    await db.doc(`notes/${id}`).update({ body: 'Theirs', version: 2 });
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('alert')).toContainText('Someone else changed this');
    await expect(page.getByLabel('Text')).toHaveValue('Mine');
    await expectAccessible(page);
    if (choice === 'load') {
      await page.getByRole('button', { name: 'load the latest' }).click();
      await expect(page.getByLabel('Text')).toHaveValue('Theirs');
      await expect(page.getByRole('alert')).toHaveCount(0);
      await page.getByLabel('Text').fill('Theirs and mine');
      await page.getByRole('button', { name: 'Save' }).click();
      await expect(page.getByText('Theirs and mine')).toBeVisible();
    } else {
      await page.getByRole('button', { name: 'Replace it with mine' }).click();
      await expect(page.getByRole('heading', { name: 'Plan' })).toBeVisible();
      await expect(page.getByText('Mine', { exact: true })).toBeVisible();
    }
  });
}

test('AC15.1 AC15.2 deleting asks first and says what is lost', async ({ page }) => {
  const [ana, budi] = [await createMember('Ana'), await createMember('Budi')];
  const id = await createItem('notes', ana, 'Plan', { body: '' }, { [budi.uid]: 'view' });
  await open(page, ana, `/notes/${id}`);
  await page.getByRole('button', { name: 'Delete note' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete this note?' });
  await expect(dialog).toContainText('"Plan" will be deleted and cannot be recovered. 1 person will lose access.');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  expect((await db.doc(`notes/${id}`).get()).exists).toBe(true);
  await page.getByRole('button', { name: 'Delete note' }).click();
  await dialog.getByRole('button', { name: 'Delete for good' }).click();
  await expect(page).toHaveURL('/notes');
  expect((await db.doc(`notes/${id}`).get()).exists).toBe(false);
});

test('AC15.3 acting on something already deleted says it is no longer available', async ({ page }) => {
  const [ana, budi] = [await createMember('Ana'), await createMember('Budi')];
  const id = await createItem('notes', ana, 'Plan', { body: '' }, { [budi.uid]: 'edit' });
  await open(page, budi, `/notes/${id}/edit`);
  await db.doc(`notes/${id}`).delete();
  await page.getByLabel('Text').fill('Too late');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('alert')).toContainText('This is no longer available.');
  await expect(page.getByLabel('Text')).toHaveValue('Too late');
});
