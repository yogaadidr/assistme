import { IconChecklist } from '@tabler/icons-react';
import { Page } from '../../ui';
import type { Tool } from '../registry';

export const todo: Tool = {
  path: 'todo',
  name: 'Todo',
  description: 'Lists of tasks with due dates.',
  icon: IconChecklist,
  routes: [{ index: true, element: <Page title="Todo">Coming next.</Page> }],
};
