import { Hono } from 'hono';
import { ApiError } from './errors.js';
import { userRoutes } from './users.js';

export const app = new Hono().basePath('/api');

app.use(async (c, next) => {
  await next();
  c.header('Cache-Control', 'no-store');
});

app.get('/health', (c) => c.json({ status: 'ok' }));
app.route('/', userRoutes);

app.notFound((c) => c.json({ code: 'not_found', message: 'Not found.' }, 404));

app.onError((error, c) => {
  if (error instanceof ApiError) {
    return c.json({ code: error.code, message: error.message, ...error.details }, error.status);
  }
  console.error(error);
  return c.json({ code: 'internal', message: 'Something went wrong. Please try again.' }, 500);
});
