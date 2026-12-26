import { useEffect, useState } from 'react';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';
import { router } from 'expo-router';
import { Button, Label, ScreenContainer } from '@/components/ui-kit';
import { completeGoogle } from '@/services/google';

export default function AuthCallback() {
  const link = Linking.useLinkingURL();
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    const raw = Platform.OS === 'web' ? window.location.href : link;
    if (Platform.OS === 'web') window.history.replaceState(window.history.state, '', '/auth-callback');
    void completeGoogle(raw || '').catch(reason => {
      if (active) setError(reason instanceof Error ? reason.message : 'Google sign-in could not be completed.');
    });
    return () => { active = false; };
  }, [link]);
  return <ScreenContainer><Label>{error || 'Finishing Google sign-in…'}</Label>
    {!!error && <Button title="Return to sign in" onPress={() => router.replace('/auth?mode=login')} />}</ScreenContainer>;
}
