import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DashboardIcon, type DashboardIconName } from './dashboard-icon';
import { useApp, palette } from '@/state/app-state';

const tabs: { name: string; title: string; icon: DashboardIconName }[] = [
  { name: 'home', title: 'Home', icon: 'home' }, { name: 'study', title: 'Study', icon: 'study' },
  { name: 'tutor', title: 'AI Tutor', icon: 'tutor' }, { name: 'progress', title: 'Progress', icon: 'progress' },
  { name: 'profile', title: 'Profile', icon: 'profile' },
];
type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];
function FloatingBar({ state, emitter, navigateToTab }: TabBarProps) {
  const { colors, dark } = useApp();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  return <View style={{ backgroundColor: colors.bg, paddingBottom: Math.max(insets.bottom, 12), paddingTop: 8, paddingLeft: Math.max(insets.left, 16), paddingRight: Math.max(insets.right, 16) }}>
    <View style={[styles.pill, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {state.routes.map((route, index) => {
        const tab = tabs.find(item => item.name === route.name);
        if (!tab) return null;
        const active = state.index === index;
        const color = active ? (dark ? '#8DB4FF' : palette.blue) : colors.muted;
        return <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={tab.title} accessibilityState={{ selected: active }}
          onPress={() => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!active && !event.defaultPrevented) navigateToTab(route.key);
          }} onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
          style={({ pressed }) => [styles.tab, { opacity: pressed ? 0.65 : 1 }]}>
          <View style={styles.icon}>{active && <Animated.View entering={reducedMotion ? undefined : FadeIn.duration(160)} style={[StyleSheet.absoluteFill, { borderRadius: 16, backgroundColor: colors.selected }]} />}<DashboardIcon name={tab.icon} color={color} /></View>
          <Text style={{ color, fontSize: 10, lineHeight: 14, fontWeight: active ? '700' : '500', textAlign: 'center' }}>{tab.title}</Text>
        </Pressable>;
      })}
    </View>
  </View>;
}
export function TabBar() {
  return <Tabs tabBar={props => <FloatingBar {...props} />} screenOptions={{ headerShown: false, animation: 'fade', tabBarHideOnKeyboard: true }}>
    {tabs.map(tab => <Tabs.Screen key={tab.name} name={tab.name} options={{ title: tab.title }} />)}
  </Tabs>;
}
const styles = StyleSheet.create({
  pill: { width: '100%', maxWidth: 488, alignSelf: 'center', flexDirection: 'row', padding: 6, borderRadius: 36, borderWidth: 1, elevation: 5, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.09, shadowRadius: 12 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 54 },
  icon: { width: 44, height: 30, alignItems: 'center', justifyContent: 'center' },
});
