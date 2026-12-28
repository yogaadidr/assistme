import { boardPatch, itemInput, taskInput, taskPatch } from '../../shared/schemas.js';
import { boardColors, defaultColumns, doneColumn } from '../../shared/types.js';
import { itemRoutes } from '../items.js';

export const todoRoutes = itemRoutes({
  collection: 'todoLists',
  empty: { color: boardColors[0], columns: defaultColumns },
  input: itemInput,
  patch: boardPatch,
  entries: {
    input: taskInput,
    patch: taskPatch,
    searched: ['title', 'description'],
    settle: ({ column, ...sent }, current) => {
      const completedAt = (current?.completedAt ?? null) as number | null;
      if (column === undefined) return { ...sent, completedAt };
      // A completed task remembers the column it came from, and completing it again keeps the first time.
      if (column === doneColumn) return { ...sent, completedAt: completedAt ?? Date.now() };
      return { ...sent, column, completedAt: null };
    },
  },
});
