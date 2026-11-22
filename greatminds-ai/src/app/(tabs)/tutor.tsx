import { router } from 'expo-router';
import { Button, Card, Header, Label, ScreenContainer } from '@/components/ui-kit';
export default function Screen() {
  return <ScreenContainer><Header back={false} title="Meet your AI tutor" subtitle="A space to ask questions and work through tricky ideas." /><Card><Label size={40}>◉</Label><Label bold>Coming in a later phase</Label><Label muted>This preview has no connected AI service or saved conversations.</Label></Card><Button secondary title="Back to Home" onPress={() => router.navigate('/(tabs)/home')} /></ScreenContainer>;
}
