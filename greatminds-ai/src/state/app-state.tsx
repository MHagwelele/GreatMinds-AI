import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { AppState } from 'react-native';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { accessToken, learnerData, loadLearnerProfile, observeIdentity, restoreSession, signOut } from '@/services/account';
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
export type Preferences = {
  displayName: string; subjectIds: string[]; step: number; pathway?: string; academicLevelCode?: string;
  level: string; grade: string; goals: string[]; subjects: string[]; tools: string[];
};
const empty: Preferences = { displayName: '', subjectIds: [], step: 0, level: '', grade: '', goals: [], subjects: [], tools: [] };
type Mode = 'system' | 'light' | 'dark';
const strings = (v: unknown): string[] => Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
function useAppState() {
  const system = useColorScheme();
  const [mode, setMode] = useState<Mode>('system');
  const [preferences, setPreferences] = useState<Preferences>(empty);
  const [identity, setIdentity] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [complete, setComplete] = useState(false);
  const [accountError, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [preview, setPreview] = useState(false);
  const revision = useRef(0);
  const load = useCallback(async (id: string | null) => {
    const rev = ++revision.current;
    setPreview(false); setReady(false); setError(''); setPreferences(empty); setComplete(false); setIdentity(id); setMode('system');
    try {
      if (id) {
        const row = await loadLearnerProfile(id);
        if (rev !== revision.current || !row) return;
        const p = row.preferences || {};
        setPreferences({ displayName: typeof p.displayName === 'string' ? p.displayName : '',
          grade: typeof p.grade === 'string' ? p.grade : '', level: typeof p.level === 'string' ? p.level : '',
          pathway: typeof p.pathway === 'string' ? p.pathway : undefined,
          goals: strings(p.goals), subjects: strings(p.subjects), tools: strings(p.tools),
          subjectIds: strings(row.learner_subjects?.map((s: { offering_id: string }) => s.offering_id)),
          academicLevelCode: row.level_code, step: Number.isInteger(p.step) && p.step >= 0 && p.step <= 5 ? p.step : 0 });
        setComplete(row.onboarding_complete === true && !!row.level_code &&
          typeof p.displayName === 'string' && !!p.displayName.trim() && !!row.learner_subjects?.length);
        setMode(['dark','light'].includes(p.mode) ? p.mode : 'system');
      }
    } catch { if (rev === revision.current) setError('Could not open your learning profile. Retry your connection. If this continues, ask the project owner to check database setup.'); }
    finally { if (rev === revision.current) setReady(true); }
  }, []);
  const reconnect = useCallback(async () => {
    setError(''); setReady(false);
    const previous = revision.current;
    try { const restored = await restoreSession(); if (revision.current === previous) await load(restored?.user.id ?? null); }
    catch { setError('Could not restore your session. Check your connection and secure storage.'); setReady(true); }
  }, [load]);
  useEffect(() => {
    let active = true;
    let observed = false;
    const stop = observeIdentity((id, message) => { if (active) { observed = true; setNotice(message || ''); void load(id); } });
    restoreSession().then(session => { if (active && !observed) void load(session?.user.id ?? null); })
      .catch(() => { if (active) { setReady(true); setError('Could not restore your session. Check your connection.'); } });
    return () => { active = false; stop(); };
  }, [load]);
  useEffect(() => {
    if (!identity) return;
    const refreshWhenActive = () => {
      if (AppState.currentState === 'active') void accessToken().catch(() => {});
    };
    const listener = AppState.addEventListener('change', refreshWhenActive);
    const timer = setInterval(refreshWhenActive, 60_000);
    return () => { clearInterval(timer); listener.remove(); };
  }, [identity]);
  async function saveProfile(next: Preferences, finished: boolean, appearance = mode) {
    const rev = revision.current;
    await learnerData('rpc/save_learning_profile', { selected_level: next.academicLevelCode || null,
      selected_subjects: next.subjectIds, completed: finished, settings: { ...next, mode: appearance } });
    if (rev !== revision.current) return;
    setPreferences(next); setMode(appearance); setComplete(finished);
  }
  async function saveMode(value: Mode) {
    const rev = revision.current;
    await learnerData('rpc/set_learner_appearance',{ appearance:value });
    if (rev === revision.current) setMode(value);
  }
  const dark = (mode === 'system' ? system : mode) === 'dark';
  return {
    ready, identity, complete, accountError, reconnect, signOut, saveProfile, notice,
    preview: __DEV__ && preview,
    enterPreview: () => { if (__DEV__ && (!identity || accountError)) setPreview(true); },
    exitPreview: () => setPreview(false),
    colors: themes[dark ? 'dark' : 'light'],
    dark,
    mode,
    saveMode,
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
