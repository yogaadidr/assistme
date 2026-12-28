import type { ComponentType } from 'react';
import type { BoardColor } from '../shared/types';

/** Shades that stand out from both the light and the dark background (WCAG 1.4.11). */
export const shades: Record<BoardColor, string> = {
  blue: '#3b82f6',
  teal: '#0d9488',
  green: '#16a34a',
  yellow: '#b98900',
  orange: '#ea580c',
  red: '#ef4444',
  pink: '#ec4899',
  purple: '#a855f7',
  gray: '#7c8493',
};

export type Icon = ComponentType<{ size?: number; color?: string; 'aria-hidden'?: boolean }>;

/** An icon on a light tint of its own color. */
export function IconTile({ icon: Icon, color }: { icon: Icon; color: BoardColor }) {
  const shade = shades[color];
  return (
    <span
      className="flex size-10 shrink-0 items-center justify-center rounded-lg"
      style={{ background: `color-mix(in srgb, ${shade} 16%, transparent)` }}
    >
      <Icon size={24} color={shade} aria-hidden />
    </span>
  );
}
