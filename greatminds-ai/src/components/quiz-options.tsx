import { Pressable, View } from 'react-native';
import { Label } from '@/components/ui-kit';
import { palette, useApp } from '@/state/app-state';

export function QuizOptions<T extends string>({ label, options, value, onChange, disabled }: { label: string; options: readonly { value: T; label: string }[]; value: T; onChange: (value: T) => void; disabled?: boolean }) {
  const { colors } = useApp();
  return <View style={{ gap: 8 }}><Label bold size={13}>{label}</Label><View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{options.map(option => <Pressable key={option.value} accessibilityRole="radio" accessibilityLabel={option.label} accessibilityState={{ checked: value === option.value, disabled }} disabled={disabled} onPress={() => onChange(option.value)} style={{ minHeight: 44, justifyContent: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, borderColor: value === option.value ? palette.blue : colors.border, backgroundColor: value === option.value ? colors.selected : colors.card, opacity: disabled ? 0.5 : 1 }}><Label size={13} bold={value === option.value}>{option.label}</Label></Pressable>)}</View></View>;
}
