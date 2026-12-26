import { router } from 'expo-router';
import { Button, Card, Header, Label, Logo, ScreenContainer } from '@/components/ui-kit';
export default function Welcome() {
  return <ScreenContainer footer={<Button title="Create my account" onPress={() => router.push('/auth?mode=signup')} />}><Header title="Welcome to your learning space" subtitle="A few small choices help make GreatMinds AI feel like you." /><Logo large /><Card><Label size={19} bold>01  Learn with purpose</Label><Label muted>Start with the subjects and goals that matter to you.</Label></Card><Card><Label size={19} bold>02  Find your rhythm</Label><Label muted>Choose the learning tools you would like to try.</Label></Card><Card><Label size={19} bold>03  Grow your confidence</Label><Label muted>Review your quizzes and track what you learn.</Label></Card><Label muted size={12}>Choose a display name when you set up your profile.</Label></ScreenContainer>;
}
