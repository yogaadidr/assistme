import { itemInput, itemPatch, taskInput, taskPatch } from '../../shared/schemas.js';
import { itemRoutes } from '../items.js';

export const todoRoutes = itemRoutes({
  collection: 'todoLists',
  input: itemInput,
  patch: itemPatch,
  entries: {
    input: taskInput,
    patch: taskPatch,
    searched: ['title', 'description'],
    settle: ({ completed, ...sent }, current) => {
      const started = sent.started ?? current?.started ?? false;
      const completedAt = (current?.completedAt ?? null) as number | null;
      // Completing a task again keeps the first time.
      if (completed === undefined || completed === (completedAt !== null)) return { ...sent, started, completedAt };
      return { ...sent, started, completedAt: completed ? Date.now() : null };
    },
  },
});
