import { setBrandTheme, setThemeMode, type ThemeMode } from '@idds/react';

const key = 'theme';

export const currentTheme = (): ThemeMode => {
  const saved = localStorage.getItem(key);
  if (saved === 'light' || saved === 'dark') return saved;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

export function chooseTheme(mode: ThemeMode) {
  localStorage.setItem(key, mode);
  setThemeMode(mode);
}

export function startTheme() {
  setBrandTheme('default');
  setThemeMode(currentTheme());
}
