import { expect, test } from 'vitest';
import entry from '../../api/index.js';

const get = (path: string) => entry.fetch(new Request(`http://localhost${path}`));

test('the health check answers', async () => {
  const response = await get('/api/health');
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: 'ok' });
});

test('an unknown API address gives a JSON error', async () => {
  const response = await get('/api/unknown');
  expect(response.status).toBe(404);
  expect(await response.json()).toMatchObject({ code: 'not_found' });
});
