import { router } from 'expo-router';
import { Button, Card, Header, Label, ScreenContainer } from '@/components/ui-kit';
export default function Screen() {
  return <ScreenContainer><Header back={false} title="Your study space" subtitle="A little practice goes a long way. Choose a tool to see what’s next." /><Card><Label size={40}>▤</Label><Label bold>Choose your next learning tool</Label><Label muted>Create a quiz from a subject and topic, or revisit your answers.</Label></Card><Button secondary title="Quizzes" onPress={() => router.push({
      pathname: '/quiz'
    })} /><Button secondary title="Quiz history" onPress={() => router.push('/history')} /><Button secondary title="Flashcards" onPress={() => router.push({
      pathname: '/feature',
      params: {
        title: 'Flashcards'
      }
    })} /><Button secondary title="Syllabus" onPress={() => router.push({
      pathname: '/feature',
      params: {
        title: 'Syllabus'
      }
    })} /><Button secondary title="Study Plan" onPress={() => router.push({
      pathname: '/feature',
      params: {
        title: 'Study Plan'
      }
    })} /><Button secondary title="Capture Notes" onPress={() => router.push({
      pathname: '/quiz'
    })} /><Button secondary title="Back to Home" onPress={() => router.navigate('/(tabs)/home')} /></ScreenContainer>;
}
