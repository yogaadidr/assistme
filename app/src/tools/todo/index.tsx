import { IconChecklist } from '@tabler/icons-react';
import { type Board as BoardData, boardColors, type ItemSummary, type Task } from '../../../shared/types';
import { api } from '../../api';
import { IconTile } from '../../colors';
import { ContainerList } from '../../sharing/ContainerList';
import type { Tool } from '../registry';
import { Board, place } from './Board';

export const todo: Tool = {
  path: place.tool,
  name: 'Todo',
  description: 'Boards of tasks with due dates.',
  icon: IconChecklist,
  color: 'green',
  routes: [
    {
      index: true,
      loader: () => api<ItemSummary[]>('GET', place.api),
      element: (
        <ContainerList<Task>
          title="Todo"
          place={place}
          show={(task) => task.title}
          icon={({ color }) => <IconTile icon={IconChecklist} color={color ?? boardColors[0]} />}
        />
      ),
    },
    {
      path: ':id',
      loader: ({ params }) => api<BoardData>('GET', `${place.api}/${params.id}`),
      element: <Board />,
    },
  ],
};
