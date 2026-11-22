import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Label } from './ui-kit';
import { palette, useApp } from '@/state/app-state';

/** A compact field with an accessible, scrollable picker for small Android screens. */
export function QuizDropdown({ label, options, value, onChange, disabled, placeholder = 'Select a subject' }: {
  label: string; options: readonly string[]; value: string; onChange: (value: string) => void; disabled?: boolean; placeholder?: string;
}) {
  const { colors } = useApp();
  const [open, setOpen] = useState(false);
  return <View style={{ gap: 8 }}>
    <Label bold size={13}>{label}</Label>
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value || placeholder}`} accessibilityState={{ expanded: open, disabled }} disabled={disabled} onPress={() => setOpen(true)} style={{ minHeight: 54, borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1 }}><Label muted={!value}>{value || placeholder}</Label></View>
      <View style={{ width: 9, height: 9, borderRightWidth: 2, borderBottomWidth: 2, borderColor: colors.text, transform: [{ rotate: '45deg' }], marginBottom: 5 }} />
    </Pressable>
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#00000066' }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Dismiss ${label.toLowerCase()} choices`} onPress={() => setOpen(false)} style={StyleSheet.absoluteFill} />
        <SafeAreaView edges={['left', 'right']} accessibilityViewIsModal style={{ backgroundColor: colors.card, borderRadius: 20, maxHeight: '75%', width: '100%', maxWidth: 480, alignSelf: 'center', overflow: 'hidden' }}>
          <ScrollView contentContainerStyle={{ padding: 18, gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Label bold size={20}>{label}</Label><Pressable accessibilityRole="button" accessibilityLabel={`Close ${label.toLowerCase()} choices`} onPress={() => setOpen(false)} style={{ padding: 12 }}><Label>Close</Label></Pressable></View>
            {options.length ? options.map(option => <Pressable key={option} accessibilityRole="radio" accessibilityState={{ checked: option === value }} onPress={() => { onChange(option); setOpen(false); }} style={{ minHeight: 48, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: option === value ? palette.blue : colors.border, backgroundColor: option === value ? colors.selected : colors.card }}><Label bold={option === value}>{option}</Label></Pressable>) : <Label muted>No suggested topics yet. Enter a custom topic below.</Label>}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  </View>;
}
