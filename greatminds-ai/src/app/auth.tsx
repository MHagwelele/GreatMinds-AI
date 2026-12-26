import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Button, Header, Label, Logo, ScreenContainer, TextField } from '@/components/ui-kit';
import { DashboardIcon } from '@/components/dashboard-icon';
import { accountSetupIssue, clearRecovery, confirmSignup, recover, resendConfirmation, resetPassword, signIn, validateConfirmation } from '@/services/account';
import { googleNeedsBuild, startGoogle } from '@/services/google';
import { useApp } from '@/state/app-state';

const titles = {
  login: 'Sign in', signup: 'Create account', confirm: 'Confirm email', recover: 'Send recovery code', reset: 'Set new password',
};
type Mode = keyof typeof titles;

function AccountLink({ title, disabled, onPress }: { title: string; disabled: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={{ minHeight: 48, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 6 }}>
    <Label bold size={14}>{title}</Label>
  </Pressable>;
}

export default function Auth() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const { colors, dark, enterPreview } = useApp();
  const [name, setName] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [googleBusy, setGoogleBusy] = useState(false);
  const [mode, setMode] = useState<Mode>(params.mode === 'login' ? 'login' : 'signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [message, setMessage] = useState('');
  const needsPassword = mode === 'login' || mode === 'signup' || mode === 'reset';
  const needsCode = mode === 'confirm' || mode === 'reset';
  useEffect(() => clearRecovery, []);

  function changeMode(next: Mode, notice = '') {
    clearRecovery();
    setMode(next);
    setMessage(notice);
    setPassword('');
    setConfirmation('');
    setCode('');
    setVisible(false);
  }

  async function submit(resend = false, google = false) {
    if (submitting.current || accountSetupIssue) return;
    submitting.current = true;
    setBusy(true);
    setGoogleBusy(google);
    setMessage('');
    try {
      if (google) { await startGoogle(); return; }
      if (mode === 'signup' || mode === 'reset') validateConfirmation(password, confirmation);
      if (resend) {
        await resendConfirmation(email);
        setMessage('Check your inbox for a new confirmation email.');
      } else if (mode === 'recover') {
        await recover(email);
        changeMode('reset', 'Check your email for a recovery code.');
      } else if (mode === 'reset') await resetPassword(email, code, password);
      else if (mode === 'confirm') await confirmSignup(email, code);
      else if (!await signIn(email, password, mode === 'signup', name)) {
        changeMode('confirm', 'Check your inbox for a confirmation code. If you already have an account, return to sign in or reset your password.');
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Please try again.');
    } finally {
      submitting.current = false;
      setBusy(false);
      setGoogleBusy(false);
    }
  }

  return <ScreenContainer>
    <Header title={titles[mode]} />
    <Logo />
    {!!accountSetupIssue && <View accessibilityLiveRegion="polite"><Label>{accountSetupIssue}</Label></View>}
    {mode === 'signup' && <TextField label="Name or nickname" autoComplete="name" editable={!busy}
      maxLength={60} value={name} onChangeText={setName} />}
    <TextField label="Email address" keyboardType="email-address" autoComplete="email" autoCapitalize="none" autoCorrect={false}
      editable={!busy} value={email} onChangeText={setEmail} maxLength={254} />
    {needsCode && <TextField label={mode === 'confirm' ? 'Email confirmation code' : 'Email recovery code'} keyboardType="number-pad"
      autoComplete="one-time-code" editable={!busy} value={code} onChangeText={setCode} maxLength={10} />}
    {needsPassword && <TextField label={mode === 'reset' ? 'New password' : 'Password'} secureTextEntry={!visible}
      autoComplete={mode === 'login' ? 'current-password' : 'new-password'} autoCapitalize="none" autoCorrect={false}
      editable={!busy} value={password} onChangeText={setPassword}
      trailing={<Pressable accessibilityRole="button" accessibilityLabel={visible ? 'Hide password' : 'Show password'}
        onPress={() => setVisible(value => !value)} style={{ width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
        <DashboardIcon name={visible ? 'eyeOff' : 'eye'} color={colors.muted} />
      </Pressable>} />}
    {(mode === 'signup' || mode === 'reset') && <TextField label="Confirm password" secureTextEntry={!visible}
      autoComplete="new-password" autoCapitalize="none" autoCorrect={false} editable={!busy} value={confirmation} onChangeText={setConfirmation} />}
    {!!message && <View accessibilityLiveRegion="polite"><Label>{message}</Label></View>}
    <Button title={busy ? 'Please wait…' : titles[mode]} disabled={busy || !!accountSetupIssue || !email.trim() || (needsPassword && !password) || (needsCode && !code) || (mode === 'signup' && !name.trim()) || ((mode === 'signup' || mode === 'reset') && !confirmation)} onPress={() => submit()} />
    {(mode === 'login' || mode === 'signup') && <>
      <Pressable accessibilityRole="button" accessibilityLabel="Continue with Google"
        accessibilityState={{ disabled: busy || !!accountSetupIssue || googleNeedsBuild, busy: googleBusy }}
        disabled={busy || !!accountSetupIssue || googleNeedsBuild} onPress={() => submit(false, true)}
        style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
          borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, borderColor: dark ? '#8E918F' : '#747775',
          backgroundColor: dark ? '#131314' : '#FFFFFF', opacity: busy || accountSetupIssue || googleNeedsBuild ? 0.65 : 1 }}>
        {googleBusy ? <ActivityIndicator color={colors.text} /> : <Image source={require('../../assets/images/google-g.png')}
          resizeMode="contain" style={{ width: 24, height: 24, backgroundColor: '#FFFFFF', borderRadius: 12 }} />}
        <Text style={{ fontWeight: '500', color: dark ? '#E3E3E3' : '#1F1F1F', fontSize: 16 }}>Continue with Google</Text>
      </Pressable>
      {googleNeedsBuild && <Label muted>Google sign-in requires the installed development build on this device.</Label>}
    </>}
    {__DEV__ && !!accountSetupIssue && <AccountLink disabled={busy} title="Development preview" onPress={enterPreview} />}
    <Button secondary disabled={busy} title={mode === 'login' ? 'Create an account' : 'Return to sign in'} onPress={() => changeMode(mode === 'login' ? 'signup' : 'login')} />
    {mode === 'login' && <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly' }}>
      <AccountLink disabled={busy} title="Forgot password?" onPress={() => changeMode('recover')} />
      <AccountLink disabled={busy} title="Enter confirmation code" onPress={() => changeMode('confirm')} />
    </View>}
    {mode === 'confirm' && <AccountLink disabled={busy || !!accountSetupIssue || !email.trim()} title="Resend confirmation email" onPress={() => submit(true)} />}
    {mode === 'reset' && <AccountLink disabled={busy} title="Request another code" onPress={() => changeMode('recover')} />}
  </ScreenContainer>;
}
