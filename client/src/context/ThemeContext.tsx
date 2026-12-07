import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { Preferences } from '../lib/api';
export const defaults: Preferences = {
  themeMode: 'dark',
  darkBackground: '#041c16',
  lightBackground: '#f1f8f3',
  accentColor: '#6ee7b7',
};
type Theme = {
  choice: Preferences['themeMode'];
  resolved: 'dark' | 'light';
  preferences: Preferences;
  update: (mode: Preferences['themeMode']) => void;
  applyPreferences: (p: Preferences) => void;
};
const Context = createContext<Theme | undefined>(undefined);
function read(): Preferences {
  try {
    const p = JSON.parse(localStorage.getItem('largenote-appearance') ?? 'null');
    if (
      p &&
      ['dark', 'light', 'system'].includes(p.themeMode) &&
      [p.darkBackground, p.lightBackground, p.accentColor].every(
        (v) => typeof v === 'string' && /^#[a-f\d]{6}$/i.test(v),
      )
    )
      return p;
  } catch {}
  return { ...defaults };
}
function rgb(s: string) {
  return [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
}
function lum(s: string) {
  return rgb(s)
    .map((v) => v / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
}
function contrast(a: string, b: string) {
  const x = lum(a),
    y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
function fg(bg: string) {
  return contrast('#ffffff', bg) > contrast('#000000', bg) ? '#ffffff' : '#000000';
}
function mix(a: string, b: string, t: number) {
  const y = rgb(b);
  return (
    '#' +
    rgb(a)
      .map((v, i) =>
        Math.round(v * (1 - t) + y[i] * t)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [p, setP] = useState<Preferences>(read);
  const [system, setSystem] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);
  const resolved = p.themeMode === 'system' ? (system ? 'dark' : 'light') : p.themeMode;
  useEffect(() => {
    const q = matchMedia('(prefers-color-scheme: dark)');
    const cb = () => setSystem(q.matches);
    q.addEventListener('change', cb);
    return () => q.removeEventListener('change', cb);
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem('largenote-appearance', JSON.stringify(p));
    } catch {}
  }, [p]);
  useLayoutEffect(() => {
    const bg = resolved === 'dark' ? p.darkBackground : p.lightBackground;
    const text = fg(bg),
      panel = mix(bg, text === '#ffffff' ? '#000000' : '#ffffff', 0.08);
    const root = document.documentElement;
    root.dataset.theme = resolved;
    root.style.colorScheme = resolved;
    const vars = {
      '--bg': bg,
      '--panel': panel,
      '--text': text,
      '--muted':
        contrast(mix(bg, text, 0.76), bg) >= 4.5 && contrast(mix(bg, text, 0.76), panel) >= 4.5
          ? mix(bg, text, 0.76)
          : text,
      '--line': mix(bg, text, 0.22),
      '--accent': p.accentColor,
      '--accent-text': contrast(p.accentColor, bg) > 4.5 ? p.accentColor : text,
      '--on-accent': fg(p.accentColor),
      '--danger': resolved === 'dark' ? '#fda4af' : '#a12626',
    };
    Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));
  }, [p, resolved]);
  const value = useMemo<Theme>(
    () => ({
      choice: p.themeMode,
      resolved,
      preferences: p,
      update: (mode) => setP((old) => ({ ...old, themeMode: mode })),
      applyPreferences: setP,
    }),
    [p, resolved],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useTheme() {
  const c = useContext(Context);
  if (!c) throw new Error('ThemeProvider is missing');
  return c;
}
