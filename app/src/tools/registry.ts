import type { RouteObject } from 'react-router';
import type { BoardColor } from '../../shared/types';
import type { Icon } from '../colors';
import { bookmarks } from './bookmarks';
import { notes } from './notes';
import { todo } from './todo';

export interface Tool {
  /** First part of the tool's address, such as `notes`. */
  path: string;
  name: string;
  description: string;
  icon: Icon;
  /** The color of its icon. */
  color: BoardColor;
  /** Screens below the tool's address. */
  routes: RouteObject[];
}

/** Every tool in the app. The navigation, home screen and routes all follow this list. */
export const tools: Tool[] = [todo, notes, bookmarks];
