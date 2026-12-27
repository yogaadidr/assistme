import { IconBookmarks } from '@tabler/icons-react';
import { Page } from '../../ui';
import type { Tool } from '../registry';

export const bookmarks: Tool = {
  path: 'bookmarks',
  name: 'Bookmarks',
  description: 'Links, organized in folders.',
  icon: IconBookmarks,
  routes: [{ index: true, element: <Page title="Bookmarks">Coming next.</Page> }],
};
