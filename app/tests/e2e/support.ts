import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { type Browser, expect, type Page } from '@playwright/test';
import { auth, db } from '../../server/firebase.js';
import type { Role } from '../../shared/types.js';
import { googleIdToken } from '../firebase.js';

export { db };

/** A different email for every test, because the tests share one database and run side by side. */
export const uniqueEmail = (name: string) => `${name}.${randomUUID().slice(0, 8)}@example.com`;

export const invite = (email: string) => db.doc(`invitations/${email}`).set({ email, createdAt: Date.now() });

const testGoogleToken = (email: string, name: string) =>
  JSON.stringify({ sub: email, email, email_verified: true, name });

export async function signIn(page: Page, email: string, name = email.split('.')[0]!) {
  await page.waitForFunction(() => 'testSignIn' in window);
  await page.evaluate(
    (token) => (window as unknown as { testSignIn: (token: string) => Promise<void> }).testSignIn(token),
    testGoogleToken(email, name),
  );
}

export interface Member {
  uid: string;
  email: string;
  name: string;
}

/** Creates an active user directly, without opening a browser. */
export async function createMember(name: string, role: Role = 'member'): Promise<Member> {
  const email = uniqueEmail(name.toLowerCase());
  const { uid } = await auth.verifyIdToken(await googleIdToken(email, { name }));
  await db.doc(`users/${uid}`).set({
    email,
    emailLower: email,
    name,
    photoUrl: '',
    role,
    status: 'active',
    createdAt: Date.now(),
  });
  return { uid, email, name };
}

/** Opens an address as this member. */
export async function open(page: Page, member: Member, path = '/') {
  await page.goto(path);
  await signIn(page, member.email, member.name);
  await expect(page.getByRole('navigation', { name: 'Tools' })).toBeVisible();
}

export async function openInNewWindow(browser: Browser, member: Member, path = '/') {
  const page = await (await browser.newContext()).newPage();
  await open(page, member, path);
  return page;
}

export async function expectAccessible(page: Page) {
  // Colors are only final once fades are over.
  await page.evaluate(async () => {
    // A dialog starts its fade a moment after it is added.
    for (let frame = 0; frame < 3; frame++) await new Promise(requestAnimationFrame);
    const fades = document.getAnimations().filter((animation) => animation.effect?.getTiming().iterations !== Infinity);
    await Promise.allSettled(fades.map((fade) => fade.finished));
  });
  const { violations, incomplete } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  // The tool leaves text in exactly the color of its background for a person to judge. Here it is always a mistake.
  const invisible = incomplete
    .filter(({ id }) => id === 'color-contrast')
    .map((rule) => ({ ...rule, nodes: rule.nodes.filter(({ any }) => any[0]?.data?.messageKey === 'equalRatio') }));
  const problems = [...violations, ...invisible].flatMap(({ id, nodes }) =>
    nodes.map((node) => `${id}: ${node.html} ${node.failureSummary}`),
  );
  // Soft, so that one run lists the problems of every screen.
  expect.soft(problems).toEqual([]);
}

/** The page never scrolls sideways, and nothing people press is cut off at the edges. */
export async function expectNoSidewaysScroll(page: Page) {
  const tooWide = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const controls = [...document.querySelectorAll('a, button, input, select, textarea')].filter((control) => {
      const { left, right, width: size } = control.getBoundingClientRect();
      return size > 1 && (left < -1 || right > width + 1);
    });
    const pageWidth = document.documentElement.scrollWidth;
    return [...(pageWidth > width ? [`page: ${pageWidth} px`] : []), ...controls.map((control) => control.outerHTML)];
  });
  expect.soft(tooWide).toEqual([]);
}

/** Signs in through the window of local Firebase, which stands in for Google's. */
export async function useGoogleWindow(page: Page, button: string, email: string, name: string) {
  const opened = page.waitForEvent('popup');
  await page.getByRole('button', { name: button }).click();
  const popup = await opened;
  const emailField = popup.locator('#email-input');
  await expect(async () => {
    await popup.getByText('Add new account').click();
    await expect(emailField).toBeVisible({ timeout: 500 });
  }).toPass();
  await emailField.fill(email);
  await popup.locator('#display-name-input').fill(name);
  await popup.locator('#sign-in').click();
}

/** Stores an item directly, as if its owner had created and shared it. */
export async function createItem(
  collection: 'notes' | 'todoLists' | 'bookmarkFolders',
  owner: Member,
  title: string,
  content: object = {},
  access: Record<string, 'view' | 'edit'> = {},
): Promise<string> {
  const id = randomUUID();
  const now = Date.now();
  await db.collection(collection).doc(id).set({
    ownerId: owner.uid,
    access,
    title,
    version: 1,
    createdAt: now,
    updatedAt: now,
    ...content,
  });
  return id;
}

/** Stores a todo list or folder with these entries in its first page. */
export async function createContainer(
  collection: 'todoLists' | 'bookmarkFolders',
  owner: Member,
  title: string,
  entries: object[] = [],
  access: Record<string, 'view' | 'edit'> = {},
): Promise<string> {
  const id = await createItem(collection, owner, title, { pageCounts: entries.length ? [entries.length] : [] }, access);
  const blank = collection === 'todoLists' ? { dueDate: '', completedAt: null } : { url: 'https://example.com' };
  const stored = entries.map((entry, index) => [
    randomUUID(),
    { title: '', description: '', ...blank, version: 1, createdAt: index, ...entry },
  ]);
  if (entries.length) await db.doc(`${collection}/${id}/pages/0`).set({ entries: Object.fromEntries(stored) });
  return id;
}
