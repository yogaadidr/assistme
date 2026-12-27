/**
 * AC-NFR1: times screens and saves of the deployed app with the data amounts of NFR7.
 * It fills and changes a separate test project, never the real one. See DEPLOY.md, step 5.
 * With `--local` it tries itself out against local Firebase; those times say nothing about the real app.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import { type Browser, chromium, type Locator, type Page } from '@playwright/test';
import { cert, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const local = process.argv.includes('--local');
const rounds = local ? 1 : 15;
const searches = local ? 1 : 3;
const itemsPerTool = 100;
const entriesPerItem = 500;
const entriesPerPage = 50; // As in server/items.ts.
const users = 25;

const limits = { screen: 2000, save: 1000 };
/** Chrome's own "Fast 4G" setting stands for a normal 4G connection. */
const connections = {
  'this connection': { latency: 0, downloadThroughput: -1, uploadThroughput: -1 },
  '4G': { latency: 165, downloadThroughput: (8.1 * 1024 * 1024) / 8, uploadThroughput: (1.35 * 1024 * 1024) / 8 },
};

const { address, projectId, db } = connect();

function connect() {
  if (local) {
    if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Use "npm run timing:local", which starts local Firebase.');
    const projectId = 'demo-assistant';
    return { address: 'http://localhost:5175', projectId, db: getFirestore(initializeApp({ projectId })) };
  }
  if (!existsSync('.env.timing')) throw new Error('.env.timing is missing. See DEPLOY.md, step 5.');
  const { TIMING_ADDRESS, TIMING_KEY_FILE } = parseEnv(readFileSync('.env.timing', 'utf8'));
  if (!TIMING_ADDRESS || !TIMING_KEY_FILE) throw new Error('.env.timing needs TIMING_ADDRESS and TIMING_KEY_FILE.');
  const key = JSON.parse(readFileSync(TIMING_KEY_FILE, 'utf8'));
  const projectId: string = key.project_id;
  if (!projectId.split('-').includes('test')) {
    throw new Error(`"${projectId}" does not have "test" in its name, so it may be the real project. Nothing was changed.`);
  }
  return { address: new URL(TIMING_ADDRESS).origin, projectId, db: getFirestore(initializeApp({ credential: cert(key) })) };
}

/** Opens the app as the person who runs this, and returns who that is. */
async function signIn(page: Page): Promise<string> {
  const request = page.waitForRequest((request) => request.url() === `${address}/api/session`, { timeout: 300_000 });
  await page.goto(address);
  if (local) {
    await page.waitForFunction(() => 'testSignIn' in window);
    const email = 'first.admin@example.com';
    const token = JSON.stringify({ sub: email, email, email_verified: true, name: 'Admin' });
    await page.evaluate((token) => (window as unknown as { testSignIn: (token: string) => void }).testSignIn(token), token);
  } else {
    console.log('Sign in with Google in the window that opened. This waits up to 5 minutes.');
  }
  const token = (await (await request).headerValue('authorization'))!.replace('Bearer ', '');
  const claims = JSON.parse(Buffer.from(token.split('.')[1]!, 'base64url').toString());
  // The app at this address might use another project than the key does, even the real one.
  if (claims.aud !== projectId) throw new Error(`${address} uses "${claims.aud}", not "${projectId}". Nothing was changed.`);
  await page.getByRole('navigation', { name: 'Tools' }).waitFor();
  return claims.user_id;
}

const id = (index: number) => `00000000-0000-4000-8000-${index.toString(16).padStart(12, '0')}`;
const text = (length: number) => 'Water the plants and call the garden shop. '.repeat(length / 43 + 1).slice(0, length);

/** Writes the same documents each time, which also repairs what an interrupted run left behind. */
async function fill(ownerId: string) {
  const writer = db.bulkWriter();
  const failed: unknown[] = [];
  const set = (path: string, data: object) => void writer.set(db.doc(path), data).catch((error) => failed.push(error));
  const createdAt = Date.now();
  for (let index = 1; index < users; index++) {
    const email = `timing.${index}@example.com`;
    const person = { email, emailLower: email, name: `Timing ${index}`, photoUrl: '', role: 'member', status: 'active' };
    set(`users/timing-${index}`, { ...person, createdAt });
  }
  const common = { ownerId, access: {}, version: 1, createdAt, updatedAt: createdAt };
  for (let index = 0; index < itemsPerTool; index++) {
    const item = { ...common, title: `Timing ${String(index).padStart(3, '0')}` };
    set(`notes/${id(index)}`, { ...item, body: text(2000) });
    for (const collection of ['todoLists', 'bookmarkFolders']) {
      const pages = Math.ceil(entriesPerItem / entriesPerPage);
      set(`${collection}/${id(index)}`, { ...item, pageCounts: Array(pages).fill(entriesPerPage) });
      const own =
        collection === 'todoLists' ? { dueDate: '2030-01-01', completedAt: null } : { url: 'https://example.com/page' };
      for (let page = 0; page < pages; page++) {
        const entries = Array.from({ length: entriesPerPage }, (_, place) => {
          const number = page * entriesPerPage + place;
          const entry = { title: `${number} ${text(40)}`, description: text(100), ...own, version: 1, createdAt: number };
          return [id(number), entry];
        });
        set(`${collection}/${id(index)}/pages/${page}`, { entries: Object.fromEntries(entries) });
      }
    }
  }
  await writer.close();
  if (failed.length > 0) throw new Error(`${failed.length} documents could not be written.`, { cause: failed[0] });
}

type Kind = keyof typeof limits;
interface Timing {
  kind: Kind;
  name: string;
  ms: number;
}

async function measure(page: Page): Promise<Timing[]> {
  const timings: Timing[] = [];
  const time = async (kind: Kind, name: string, act: () => Promise<unknown>, shown: Locator, state: 'visible' | 'detached' = 'visible') => {
    const start = performance.now();
    await act();
    try {
      await shown.waitFor({ state });
    } catch (cause) {
      const screen = await page.locator('body').innerText();
      throw new Error(`"${name}" was not finished after 30 seconds. On screen: ${screen.slice(0, 500)}`, { cause });
    }
    timings.push({ kind, name, ms: performance.now() - start });
  };
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const heading = (name: string) => page.getByRole('heading', { name, level: 1, exact: true });
  const tool = (name: string) => page.getByRole('navigation', { name: 'Tools' }).getByRole('link', { name });
  const item = (index: number) => page.getByRole('link', { name: `Timing ${String(index).padStart(3, '0')}` });
  const last = item(itemsPerTool - 1);

  for (let round = 0; round < rounds; round++) {
    const name = `Timing ${String(round).padStart(3, '0')}`;
    await time('screen', 'Home, first load', () => page.goto(address), heading('Home'));
    await time('screen', 'Todo', () => tool('Todo').click(), last);
    await time('screen', 'List', () => item(round).click(), page.getByRole('checkbox').nth(entriesPerItem - 1));
    await time('screen', 'List, first load', () => page.reload(), page.getByRole('checkbox').nth(entriesPerItem - 1));
    await button('Add task').click();
    await page.getByLabel('Title').fill('Timed');
    const added = page.getByRole('checkbox', { name: 'Completed: Timed', exact: true });
    await time('save', 'Add task', () => page.getByRole('form').getByRole('button', { name: 'Add task' }).click(), added);
    await button('Close').click();
    const completed = page.getByRole('checkbox', { name: 'Completed: Timed', exact: true, checked: true });
    await time('save', 'Complete task', () => added.click(), completed);
    await button('Delete Timed').click();
    await time('save', 'Delete task', () => button('Delete for good').click(), added, 'detached');

    await time('screen', 'Notes', () => tool('Notes').click(), last);
    await time('screen', 'Note', () => item(round).click(), heading(name));
    await page.getByRole('link', { name: 'Edit', exact: true }).click();
    await page.getByRole('textbox', { name: 'Text' }).fill(`${text(2000)} ${Date.now()}`);
    await time('save', 'Save note', () => button('Save').click(), heading(name));

    await time('screen', 'Bookmarks', () => tool('Bookmarks').click(), last);
    const site = page.getByRole('list', { name: 'Bookmarks' }).getByRole('listitem').nth(entriesPerItem - 1);
    await time('screen', 'Folder', () => item(round).click(), site);
    await button('Rename').click();
    await page.getByRole('textbox', { name: 'Name' }).fill(`${name} again`);
    await time('save', 'Rename folder', () => button('Save').click(), heading(`${name} again`));
    await button('Rename').click();
    await page.getByRole('textbox', { name: 'Name' }).fill(name);
    await time('save', 'Rename folder', () => button('Save').click(), heading(name));

    await time('screen', 'User management', () => page.goto(`${address}/users`), page.getByText('timing.1@example.com'));
  }

  for (const name of ['Todo', 'Notes', 'Bookmarks']) {
    for (let search = 0; search < searches; search++) {
      await tool(name).click();
      await heading(name).waitFor();
      // Found in one item, so this times the search and not the drawing of thousands of results.
      await page.getByRole('textbox', { name: 'Search' }).fill('Timing 050');
      await time('screen', `Search ${name}`, () => button('Search').click(), page.getByText('1 match for'));
      await button('Clear').click();
    }
  }
  return timings;
}

const at95 = (times: number[]) => times.toSorted((a, b) => a - b)[Math.ceil(times.length * 0.95) - 1]!;

function report(connection: string, timings: Timing[]): boolean {
  console.log(`\nOn ${connection}:`);
  const groups = Map.groupBy(timings, ({ kind, name }) => `${kind}: ${name}`);
  console.table(
    [...groups].map(([name, group]) => {
      const times = group.map(({ ms }) => ms);
      return { name, count: times.length, 'middle ms': Math.round(times.toSorted((a, b) => a - b)[times.length >> 1]!), 'slowest ms': Math.round(Math.max(...times)) };
    }),
  );
  return (Object.keys(limits) as Kind[])
    .map((kind) => {
      const ms = Math.round(at95(timings.filter((timing) => timing.kind === kind).map((timing) => timing.ms)));
      const met = ms <= limits[kind];
      console.log(`${met ? 'MET    ' : 'NOT MET'} 95% of ${kind}s within ${ms} ms (limit ${limits[kind]} ms)`);
      return met;
    })
    .every(Boolean);
}

/** Google refuses sign-in in a browser that is started for automation, so this starts a plain one and joins it. */
async function openBrowser(profile: string): Promise<Browser> {
  if (local) return chromium.launch();
  const child = spawn(chromium.executablePath(), [`--user-data-dir=${profile}`, '--remote-debugging-port=0', '--no-first-run'], {
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  const endpoint = await new Promise<string>((resolve, reject) => {
    let output = '';
    child.stderr.on('data', (chunk) => {
      output += chunk;
      const found = output.match(/DevTools listening on (ws:\S+)/);
      if (found) resolve(found[1]!);
    });
    child.on('error', reject);
    child.on('exit', () => reject(new Error(`The browser did not start. ${output}`)));
  });
  return chromium.connectOverCDP(endpoint);
}

async function main() {
  const server = local && spawn('npx', ['vite', '--mode', 'e2e', '--port', '5175', '--strictPort', '--bypass-lock'], { stdio: 'inherit', detached: true });
  // The profile holds a sign-in, so it is removed afterwards.
  const profile = mkdtempSync(join(tmpdir(), 'assistant-timing-'));
  let browser: Browser | undefined;
  try {
    for (let tries = 0; server && tries < 100; tries++) {
      if (await fetch(address).then(() => true, () => false)) break;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    browser = await openBrowser(profile);
    const context = browser.contexts()[0] ?? (await browser.newContext());
    const page = context.pages()[0] ?? (await context.newPage());
    const uid = await signIn(page);
    console.log(`Filling ${projectId} with test data.`);
    await fill(uid);
    const devtools = await context.newCDPSession(page);
    let met = true;
    for (const [name, speed] of Object.entries(connections)) {
      await devtools.send('Network.emulateNetworkConditions', { offline: false, ...speed });
      met = report(name, await measure(page)) && met;
    }
    if (!met) process.exitCode = 1;
  } finally {
    if (browser) {
      const devtools = await browser.newBrowserCDPSession();
      await devtools.send('Browser.close').catch(() => {});
      await browser.close();
    }
    if (server) process.kill(-server.pid!);
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

await main();
