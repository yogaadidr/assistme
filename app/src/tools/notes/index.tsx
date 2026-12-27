import { IconNotes } from '@tabler/icons-react';
import { Page } from '../../ui';
import type { Tool } from '../registry';

export const notes: Tool = {
  path: 'notes',
  name: 'Notes',
  description: 'Text you want to keep and find again.',
  icon: IconNotes,
  routes: [{ index: true, element: <Page title="Notes">Coming next.</Page> }],
};
