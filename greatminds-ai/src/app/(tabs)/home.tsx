import { useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Card, Label, ScreenContainer, SubjectTile } from '@/components/ui-kit';
import { DashboardIcon } from '@/components/dashboard-icon';
import { DashboardOverlays, type DashboardPanel } from '@/components/dashboard-overlays';
import { dailyTip, subjects, subjectIcons } from '@/data/learning';
import { palette, useApp } from '@/state/app-state';
export default function Home() {
  const {
    preferences,
    colors, dark
  } = useApp();
  const [saved, setSaved] = useState(false);
  const [shareError, setShareError] = useState(false);
  const today = new Date();
  const monday = new Date(today);
  monday.setDate(today.getDate() - (today.getDay() + 6) % 7);
  const tip = dailyTip;
  const [panel, setPanel] = useState<DashboardPanel>(null);
  const accent = dark ? '#8DB4FF' : palette.blue;
  return <ScreenContainer safeBottom={false}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Open learning menu" onPress={() => setPanel('menu')} style={styles.iconButton}><DashboardIcon name="menu" color={colors.text} /></Pressable>
      <View style={styles.actions}>
        <View accessibilityLabel="XP unavailable, demo mode" style={[styles.xp, { backgroundColor: colors.selected }]}><DashboardIcon name="xp" color={accent} size={16} /><View><Label bold size={12}>XP —</Label><Label muted size={10}>Demo</Label></View></View>
        <Pressable accessibilityRole="button" accessibilityLabel="Open music settings preview" onPress={() => setPanel('music')} style={styles.iconButton}><DashboardIcon name="music" color={colors.text} /></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Get Pro subscription preview" onPress={() => setPanel('pro')} style={styles.iconButton}><DashboardIcon name="crown" color={accent} /></Pressable>
      </View>
    </View>
    <View style={{ gap: 6, marginTop: 4, marginBottom: 4 }}><Label bold size={28}>Hey, curious mind 👋</Label><Label muted>What will you discover today?</Label></View>
    <View style={[styles.tip, { backgroundColor: dark ? '#172637' : '#EDF4FF', borderColor: dark ? '#2B4663' : '#D5E4FA' }]}>
      <View style={styles.row}><View style={[styles.tipIcon, { backgroundColor: dark ? '#243F5C' : '#DCEAFF' }]}><DashboardIcon name="tip" color={accent} size={20} /></View><View style={{ flex: 1, gap: 2 }}><Label bold size={15}>A little learning tip</Label><Label muted size={12}>Small habits, steady progress</Label></View></View>
      <Label size={15}>{tip}</Label>
      <View style={[styles.tipActions, { borderTopColor: colors.border }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={saved ? 'Unsave tip' : 'Save tip'} accessibilityState={{ selected: saved }} onPress={() => setSaved(!saved)} style={styles.action}><DashboardIcon name="save" size={18} color={accent} /><Label bold size={12}>{saved ? 'Saved this session' : 'Save tip'}</Label></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Share learning tip" onPress={async () => { try { await Share.share({ message: tip }); setShareError(false); } catch { setShareError(true); } }} style={styles.action}><DashboardIcon name="share" size={18} color={accent} /><Label bold size={12}>Share</Label></Pressable>
      </View>
      {shareError && <Label muted size={12}>Sharing is unavailable here. Please try again later.</Label>}
    </View>
    <View style={{ gap: 14, marginVertical: 4 }}>
      <View style={styles.calendarHeading}><Label bold size={16}>{today.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</Label><View style={styles.row}><DashboardIcon name="streak" size={16} color={colors.muted} /><Label muted size={11}>Streak — · Demo</Label></View></View>
      <View style={{ flexDirection: 'row', gap: 4 }}>{Array.from({ length: 7 }, (_, i) => {
        const day = new Date(monday);
        day.setDate(monday.getDate() + i);
        const active = day.toDateString() === today.toDateString();
        return <View key={i} accessibilityLabel={`${day.toLocaleDateString()}${active ? ', today' : ''}`} style={{ flex: 1, alignItems: 'center', gap: 8 }}><Label muted size={10}>{day.toLocaleDateString(undefined, { weekday: 'short' })}</Label><View style={{ width: '100%', alignItems: 'center', backgroundColor: active ? palette.blue : colors.card, paddingVertical: 11, borderRadius: 14 }}><Text style={{ color: active ? '#FFFFFF' : colors.text, fontSize: 14, fontWeight: '700' }}>{day.getDate()}</Text></View></View>;
      })}</View>
    </View>
    <DashboardOverlays panel={panel} onClose={() => setPanel(null)} />
    <Label bold size={20}>Pick up where you left off</Label><Card><Label bold>📖  Your next chapter awaits</Label><Label muted size={14}>No lessons started yet. Explore your study space to see what’s coming.</Label><Button secondary title="Explore Study" onPress={() => router.navigate('/(tabs)/study')} /></Card><Label bold size={20}>Study a subject</Label><View style={{
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10
    }}>{Array.from(new Set([...preferences.subjects, ...subjects])).map(title => <SubjectTile key={title} title={title} icon={subjectIcons[subjects.indexOf(title)] || '📖'} onPress={() => router.push({
        pathname: '/quiz',
        params: {
          subject: title
        }
      })} />)}</View><Card><Label bold>One small step, every day.</Label><Label muted size={13}>You’re exploring demo mode. Your activity and choices reset when the app reloads.</Label></Card></ScreenContainer>;
}
const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -8 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  xp: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 14 },
  tip: { padding: 18, borderRadius: 22, borderWidth: 1, gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tipIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  tipActions: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, paddingTop: 4, flexWrap: 'wrap' },
  action: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44 },
  calendarHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
});
