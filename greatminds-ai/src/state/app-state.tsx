import React, { createContext, useContext, useState } from 'react';
import { useColorScheme } from '@/hooks/use-color-scheme';
export const palette = {
  blue: '#1958D8',
  sage: '#DDECE3',
  amber: '#F4B65B',
  sky: '#B9D8FB'
};
const themes = {
  light: {
    bg: '#F7F8FA',
    card: '#FFFFFF',
    text: '#101210',
    muted: '#626B76',
    border: '#DCE1E8',
    selected: '#EAF2FF'
  },
  dark: {
    bg: '#101210',
    card: '#1C201F',
    text: '#FFFFFF',
    muted: '#B4BDB8',
    border: '#39413D',
    selected: '#172E4C'
  }
};
type Preferences = {
  pathway?: string;
  level: string;
  grade: string;
  goals: string[];
  subjects: string[];
  tools: string[];
};
function useAppState() {
  const system = useColorScheme();
  const [mode, setMode] = useState<'system' | 'light' | 'dark'>('system');
  const [preferences, setPreferences] = useState<Preferences>({
    level: '',
    grade: '',
    goals: [],
    subjects: [],
    tools: []
  });
  const dark = (mode === 'system' ? system : mode) === 'dark';
  return {
    colors: themes[dark ? 'dark' : 'light'],
    dark,
    mode,
    setMode,
    preferences,
    setPreferences
  };
}
const Context = createContext<ReturnType<typeof useAppState> | null>(null);
export function AppProvider({
  children
}: React.PropsWithChildren) {
  const state = useAppState();
  return <Context.Provider value={state}>{children}</Context.Provider>;
}
export function useApp() {
  const value = useContext(Context);
  if (!value) throw new Error('AppProvider required');
  return value;
}
