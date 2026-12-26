import { useState } from 'react';
import { router } from 'expo-router';
import { Button, Card, ChoiceCard, Header, Label, Logo, ScreenContainer } from '@/components/ui-kit';
import { useApp } from '@/state/app-state';
export default function Profile() {
  const {
    mode,
    saveMode, signOut,
    preferences
  } = useApp();
  const [error, setError] = useState('');
  const [saving,setSaving] = useState(false);
  return <ScreenContainer><Header back={false} title="Your space" subtitle="A learning experience that feels like you." /><Logo /><Card><Label bold>{preferences.displayName}</Label><Label muted>{preferences.level ? `${preferences.level} · ${preferences.grade}` : 'Explore at your own pace'}</Label><Label muted size={12}>Private learner profile</Label></Card><Label bold size={20}>Appearance</Label>{(['system', 'light', 'dark'] as const).map(value => <ChoiceCard key={value} title={value === 'system' ? 'Follow device' : `${value === 'light' ? 'Light' : 'Dark'} mode`} selected={mode === value} onPress={() => { if (saving) return; setError(''); setSaving(true); void saveMode(value).catch(() => setError('Could not save your appearance.')).finally(() => setSaving(false)); }} />)}<Button secondary title="Edit learning preferences" onPress={() => router.push('/onboarding?step=0')} /><Button secondary title="Help & Support" onPress={() => router.push('/feature?title=Help%20%26%20Support')} />{!!error && <Label>{error}</Label>}<Button secondary title="Sign out" onPress={() => void signOut().catch(() => setError('Could not clear secure storage. Try again.'))} /></ScreenContainer>;
}
