import { router, useLocalSearchParams } from 'expo-router';
import { Button, Card, Header, Label, ScreenContainer } from '@/components/ui-kit';
export default function Feature() {
  const {
    title
  } = useLocalSearchParams<{
    title: string;
  }>();
  return <ScreenContainer footer={<Button title="Go to Home" onPress={() => router.navigate('/(tabs)/home')} />}><Header title={title || 'Learning tools'} /><Card><Label size={44}>◇</Label><Label bold size={22}>A new chapter is coming</Label><Label muted>This feature is planned for a later phase. You can explore the onboarding and Home experience today.</Label><Button disabled title="Coming soon" /></Card><Label muted size={13}>No service is connected and no activity is recorded here.</Label></ScreenContainer>;
}
