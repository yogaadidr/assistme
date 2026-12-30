import { bookmarkInput, bookmarkPatch, itemInput, itemPatch } from '../../shared/schemas.js';
import { itemRoutes } from '../items.js';

export const bookmarkRoutes = itemRoutes({
  collection: 'bookmarkFolders',
  input: itemInput,
  patch: itemPatch,
  entries: {
    input: bookmarkInput,
    patch: bookmarkPatch,
    covers: true,
    searched: ['title', 'description', 'url'],
    settle: (sent, current) =>
      sent.title === '' ? { ...sent, title: siteName((sent.url ?? current?.url) as string) } : { ...sent },
  },
});

const siteName = (url: string) => new URL(url).hostname.slice(0, 200);
