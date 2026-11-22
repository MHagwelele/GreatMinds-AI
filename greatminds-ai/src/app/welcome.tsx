import { router } from 'expo-router';
import { Button, Card, Header, Label, Logo, ScreenContainer } from '@/components/ui-kit';
export default function Welcome() {
  return <ScreenContainer footer={<Button title="Personalize my experience" onPress={() => router.push('/onboarding?step=0')} />}><Header title="Welcome to your learning space" subtitle="A few small choices help make GreatMinds AI feel like you." /><Logo large /><Card><Label size={23}>01  Learn with purpose</Label><Label muted>Start with the subjects and goals that matter to you.</Label></Card><Card><Label size={23}>02  Find your rhythm</Label><Label muted>Choose the learning tools you would like to try.</Label></Card><Card><Label size={23}>03  Grow your confidence</Label><Label muted>Explore a preview of your study space. More tools are on the way.</Label></Card><Label muted size={12}>Your choices stay in memory during this session only.</Label></ScreenContainer>;
}
