import { DevelopmentPreview } from '@/components/development-preview';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider, useApp } from '@/state/app-state';
import { Button, Label, ScreenContainer } from '@/components/ui-kit';

function Navigation() {
  const { dark, colors, ready, identity, complete, accountError, reconnect, signOut, preview, enterPreview, exitPreview } = useApp();
  if (__DEV__ && preview) return <DevelopmentPreview onExit={exitPreview} />;
  if (!ready || accountError) return <ScreenContainer><Label>{accountError || 'Opening your learning space…'}</Label>
    {!!accountError && <><Button title="Retry connection" onPress={reconnect} /><Button secondary title="Sign out on this device" onPress={signOut} />{__DEV__ && <Button secondary title="Development preview" onPress={enterPreview} />}</>}</ScreenContainer>;
  return <><StatusBar style={dark ? 'light' : 'dark'} /><Stack key={identity || 'welcome'} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'none' }}>
    <Stack.Protected guard={!identity}><Stack.Screen name="index" /><Stack.Screen name="welcome" /><Stack.Screen name="auth" /><Stack.Screen name="auth-callback" /></Stack.Protected>
    <Stack.Protected guard={!!identity && complete}><Stack.Screen name="(tabs)" /><Stack.Screen name="quiz" /><Stack.Screen name="history" /><Stack.Screen name="menu" /><Stack.Screen name="feature" /><Stack.Screen name="explore" /></Stack.Protected>
    <Stack.Protected guard={!!identity}><Stack.Screen name="onboarding" /></Stack.Protected>
  </Stack></>;
}
export default function Layout() { return <SafeAreaProvider><AppProvider><Navigation /></AppProvider></SafeAreaProvider>; }
