import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Card, Header, Label, Logo, ScreenContainer, TextField } from '@/components/ui-kit';
export default function Auth() {
  const {
    mode
  } = useLocalSearchParams();
  const login = mode === 'login';
  const [visible, setVisible] = useState(false);
  return <ScreenContainer footer={<Button title="Explore demo" onPress={() => router.replace('/(tabs)/home')} />}><Header title={login ? 'Welcome back' : 'A smarter start'} subtitle={login ? 'Your learning journey will be here.' : 'Your next chapter of learning starts with you.'} /><Logo /><Card><Label bold>Account forms are not connected</Label><Label muted size={14}>This is a visual preview. You cannot create an account or sign in yet. Use Explore demo below. Please do not enter a real password.</Label></Card><TextField label="Email address" placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="off" /><TextField label="Password · preview only" placeholder="Use a sample password" secureTextEntry={!visible} autoComplete="off" importantForAutofill="no" /><Button secondary title={visible ? 'Hide password' : 'Show password'} onPress={() => setVisible(!visible)} /><Button disabled title={login ? 'Log in · coming soon' : 'Create account · coming soon'} /><Button secondary title={login ? 'View sign-up form' : 'View login form'} onPress={() => router.replace(login ? '/auth?mode=signup' : '/auth?mode=login')} /><Label muted size={12}>Form values are never submitted or saved by GreatMinds AI.</Label></ScreenContainer>;
}
