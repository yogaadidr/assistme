import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { ApiError } from './errors.js';
import { bookmarkRoutes } from './tools/bookmarks.js';
import { noteFolderRoutes } from './tools/noteFolders.js';
import { noteRoutes } from './tools/notes.js';
import { todoRoutes } from './tools/todo.js';
import { userRoutes } from './users.js';

export const app = new Hono().basePath('/api');

app.use(async (c, next) => {
  await next();
  c.header('Cache-Control', 'no-store');
});

app.use(
  bodyLimit({
    maxSize: 1024 * 1024,
    onError: () => {
      throw new ApiError(400, 'invalid', 'This is too large to save.');
    },
  }),
);

app.get('/health', (c) => c.json({ status: 'ok' }));
app.route('/', userRoutes);
app.route('/todo-lists', todoRoutes);
app.route('/notes', noteRoutes);
app.route('/note-folders', noteFolderRoutes);
app.route('/bookmark-folders', bookmarkRoutes);

app.notFound((c) => c.json({ code: 'not_found', message: 'Not found.' }, 404));

app.onError((error, c) => {
  if (error instanceof ApiError) {
    return c.json({ code: error.code, message: error.message, ...error.details }, error.status);
  }
  console.error(error);
  return c.json({ code: 'internal', message: 'Something went wrong. Please try again.' }, 500);
});
