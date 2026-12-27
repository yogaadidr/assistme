import { execFileSync } from 'node:child_process';
import { expect, test } from 'vitest';

test('the server libraries load on Vercel, which cannot require() an ES module', () => {
  const load = "for (const part of ['app', 'auth', 'firestore']) require(`firebase-admin/${part}`); console.log('loaded')";
  const output = execFileSync(process.execPath, ['--no-experimental-require-module', '-e', load], { encoding: 'utf8' });
  expect(output).toContain('loaded');
});
