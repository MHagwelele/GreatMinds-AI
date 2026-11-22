import { router } from 'expo-router';
import { Button, Card, ChoiceCard, Header, Label, Logo, ScreenContainer } from '@/components/ui-kit';
import { useApp } from '@/state/app-state';
export default function Profile() {
  const {
    mode,
    setMode,
    preferences
  } = useApp();
  return <ScreenContainer><Header back={false} title="Your space" subtitle="A learning experience that feels like you." /><Logo /><Card><Label bold>Demo learner</Label><Label muted>{preferences.level ? `${preferences.level} · ${preferences.grade}` : 'Explore at your own pace'}</Label><Label muted size={12}>You are not signed in. Preferences last for this session.</Label></Card><Label bold size={20}>Appearance</Label>{(['system', 'light', 'dark'] as const).map(value => <ChoiceCard key={value} title={value === 'system' ? 'Follow device' : `${value === 'light' ? 'Light' : 'Dark'} mode`} selected={mode === value} onPress={() => setMode(value)} />)}<Button secondary title="Edit learning preferences" onPress={() => router.push('/onboarding?step=0')} /><Button secondary title="Help & Support" onPress={() => router.push('/feature?title=Help%20%26%20Support')} /><Button secondary title="Leave demo" onPress={() => router.replace('/')} /></ScreenContainer>;
}
