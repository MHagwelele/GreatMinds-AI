import { router } from 'expo-router';
import { Button, Card, Header, Label, ScreenContainer } from '@/components/ui-kit';
export default function Screen() {
  return <ScreenContainer><Header back={false} title="Every step counts" subtitle="Your learning activity will appear here once tracking is available." /><Card><Label size={40}>▥</Label><Label bold>Coming in a later phase</Label><Label muted>This preview has no connected analytics. No learning activity has been recorded.</Label></Card><Button secondary title="Back to Home" onPress={() => router.navigate('/(tabs)/home')} /></ScreenContainer>;
}
