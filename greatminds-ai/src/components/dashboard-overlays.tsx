import { Image, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, type Href } from 'expo-router';
import { Button, Label } from './ui-kit';
import { DashboardIcon, type DashboardIconName } from './dashboard-icon';
import { palette, useApp } from '@/state/app-state';

export type DashboardPanel = 'menu' | 'music' | 'pro' | null;
const destinations: { title: string; icon: DashboardIconName; href: Href }[] = [
  { title: 'Home', icon: 'home', href: '/(tabs)/home' }, { title: 'Study', icon: 'study', href: '/(tabs)/study' },
  { title: 'AI Tutor', icon: 'tutor', href: '/(tabs)/tutor' }, { title: 'Progress', icon: 'progress', href: '/(tabs)/progress' },
  { title: 'Profile & appearance', icon: 'settings', href: '/(tabs)/profile' },
];
export function DashboardOverlays({ panel, onClose }: { panel: DashboardPanel; onClose: () => void }) {
  const { colors } = useApp();
  const drawer = panel === 'menu';
  return <Modal visible={panel !== null} transparent animationType="fade" onRequestClose={onClose}>
    <View style={[styles.overlay, { justifyContent: drawer ? 'flex-start' : 'center' }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Dismiss panel" onPress={onClose} style={StyleSheet.absoluteFill} />
      <SafeAreaView accessibilityViewIsModal style={[{ backgroundColor: colors.card }, drawer ? styles.drawer : styles.preview]}>
        <ScrollView contentContainerStyle={{ padding: 24, gap: 20 }}>
          <View style={styles.heading}>{drawer && <Image accessibilityLabel="GreatMinds AI logo" source={require('../../assets/images/greatminds-logo.png')} style={{ width: 44, height: 44, borderRadius: 12 }} />}<View style={{ flex: 1, paddingLeft: drawer ? 10 : 0 }}><Label bold size={20}>{drawer ? 'GreatMinds AI' : panel === 'pro' ? 'Get Pro · Preview' : 'Music settings · Preview'}</Label></View><Pressable accessibilityRole="button" accessibilityLabel="Close panel" onPress={onClose} style={styles.close}><DashboardIcon name="close" color={colors.text} /></Pressable></View>
          {drawer ? <>
            <Label muted size={13}>YOUR LEARNING SPACE</Label>
            {destinations.map(item => <Pressable key={item.title} accessibilityRole="button" onPress={() => { onClose(); router.navigate(item.href); }} style={styles.row}><DashboardIcon name={item.icon} color={colors.muted} /><Label bold>{item.title}</Label></Pressable>)}
            <View style={{ height: 1, backgroundColor: colors.border }} />
            {['Notifications', 'Syllabus', 'Study Plan', 'Capture Notes', 'Help & Support'].map(title => <Pressable key={title} accessibilityRole="button" onPress={() => { onClose(); router.push(title === 'Capture Notes' ? '/quiz' : { pathname: '/feature', params: { title } }); }} style={{ paddingVertical: 12 }}><Label>{title}</Label></Pressable>)}
            <Label muted size={12}>Demo mode · Activity resets when the app reloads.</Label>
          </> : <>
            <DashboardIcon name={panel === 'pro' ? 'crown' : 'music'} color={palette.blue} size={30} />
            <Label bold size={22}>{panel === 'pro' ? 'More room to grow' : 'Find your study rhythm'}</Label>
            <Label muted>{panel === 'pro' ? 'Subscriptions are not available yet. This is a preview only; no plan is selected and no purchase or payment will be made.' : 'Music settings are coming soon. Playback, playlists, and volume controls are not connected in this preview. No audio is playing.'}</Label>
            <Button title="Back to learning" onPress={onClose} />
          </>}
        </ScrollView>
      </SafeAreaView>
    </View>
  </Modal>;
}
const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: '#00000066' },
  drawer: { width: '86%', maxWidth: 360, height: '100%', borderTopRightRadius: 24, borderBottomRightRadius: 24 },
  preview: { marginHorizontal: 20, borderRadius: 24, maxWidth: 460, width: '90%', maxHeight: '85%', alignSelf: 'center', overflow: 'hidden' },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' },
  close: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
});
