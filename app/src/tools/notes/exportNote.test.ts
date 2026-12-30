import { expect, test } from 'vitest';
import { fileName } from './exportNote';

test('AC9.8 a title becomes a file name that every system accepts', () => {
  expect(fileName('Weekly plan')).toBe('Weekly plan.md');
  expect(fileName('Café 好')).toBe('Café 好.md');
  expect(fileName('../a/b: "c"?')).toBe('-a-b- -c-.md');
  expect(fileName('Done...')).toBe('Done.md');
  expect(fileName('...')).toBe('note.md');
});
