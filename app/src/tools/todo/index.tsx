import { IconChecklist } from '@tabler/icons-react';
import type { Container, ItemSummary, Task } from '../../../shared/types';
import { api } from '../../api';
import { ContainerList } from '../../sharing/ContainerList';
import type { Tool } from '../registry';
import { Board, place } from './Board';

export const todo: Tool = {
  path: place.tool,
  name: 'Todo',
  description: 'Boards of tasks with due dates.',
  icon: IconChecklist,
  routes: [
    {
      index: true,
      loader: () => api<ItemSummary[]>('GET', place.api),
      element: <ContainerList<Task> title="Todo" place={place} show={(task) => task.title} />,
    },
    {
      path: ':id',
      loader: ({ params }) => api<Container<Task>>('GET', `${place.api}/${params.id}`),
      element: <Board />,
    },
  ],
};
