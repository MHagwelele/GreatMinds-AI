import { router } from 'expo-router';
import { Button, Header, Logo, ScreenContainer } from '@/components/ui-kit';
export default function Menu() {
  return <ScreenContainer><Header title="Your learning menu" /><Logo />{['Notifications', 'Syllabus', 'Study Plan', 'Capture Notes', 'Help & Support', 'GreatMinds Pro'].map(title => <Button key={title} secondary title={`${title}`} onPress={() => router.push(title === 'Capture Notes' ? '/quiz' : {
      pathname: '/feature',
      params: {
        title
      }
    })} />)}<Button secondary title="Settings & appearance" onPress={() => router.navigate('/(tabs)/profile')} /></ScreenContainer>;
}
