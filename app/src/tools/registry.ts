import type { ComponentType } from 'react';
import type { RouteObject } from 'react-router';
import { bookmarks } from './bookmarks';
import { notes } from './notes';
import { todo } from './todo';

export interface Tool {
  /** First part of the tool's address, such as `notes`. */
  path: string;
  name: string;
  description: string;
  icon: ComponentType<{ size?: number; 'aria-hidden'?: boolean }>;
  /** Screens below the tool's address. */
  routes: RouteObject[];
}

/** Every tool in the app. The navigation, home screen and routes all follow this list. */
export const tools: Tool[] = [todo, notes, bookmarks];
