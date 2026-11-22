import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider, useApp } from '@/state/app-state';
function Navigation() {
  const {
    dark,
    colors
  } = useApp();
  return <><StatusBar style={dark ? 'light' : 'dark'} /><Stack screenOptions={{
      headerShown: false,
      contentStyle: {
        backgroundColor: colors.bg
      },
      animation: 'none'
    }} /></>;
}
export default function Layout() {
  return <SafeAreaProvider><AppProvider><Navigation /></AppProvider></SafeAreaProvider>;
}
