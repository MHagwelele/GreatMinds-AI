import { useApp } from '@/state/app-state';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Button, Card, Label, Logo, ScreenContainer } from '@/components/ui-kit';
export default function Start() {
  const { notice, enterPreview } = useApp();
  return <ScreenContainer footer={<><Button title="Get started" onPress={() => router.push('/welcome')} /><Button secondary title="I already have an account" onPress={() => router.push('/auth?mode=login')} />{__DEV__ && <Button secondary title="Development preview" onPress={enterPreview} />}</>}>{!!notice && <Label>{notice}</Label>}<View style={{
      flex: 1,
      justifyContent: 'center',
      gap: 32,
      paddingVertical: 32
    }}><Logo large /><View style={{
        gap: 14,
        alignItems: 'center'
      }}><Label size={12} muted bold>YOUR NEXT CHAPTER STARTS HERE</Label><Label size={36} bold>A little practice.{'\n'}A brighter mind.</Label><Label muted size={17}>Make room for understanding, one study session at a time.</Label></View><Card><Label bold>Made for the way you learn</Label><Label muted>Choose your subjects. Find your focus. Build your confidence.</Label></Card></View><Label size={12} muted>Private learner account</Label></ScreenContainer>;
}
