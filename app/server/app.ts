import { Hono } from 'hono';

export const app = new Hono().basePath('/api');

app.get('/health', (c) => c.json({ status: 'ok' }));

app.notFound((c) => c.json({ code: 'not_found', message: 'Not found.' }, 404));

app.onError((error, c) => {
  console.error(error);
  return c.json({ code: 'internal', message: 'Something went wrong. Please try again.' }, 500);
});
