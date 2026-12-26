import React, { useState } from 'react';
import { formatDisplayChildren, formatDisplayText } from './display-text';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { palette, useApp } from '@/state/app-state';
export function Label({
  children,
  muted = false,
  size = 15,
  bold = false
}: React.PropsWithChildren<{
  muted?: boolean;
  size?: number;
  bold?: boolean;
}>) {
  const {
    colors
  } = useApp();
  return <Text style={{
    color: muted ? colors.muted : colors.text,
    fontSize: size,
    lineHeight: size * 1.4,
    fontWeight: bold ? '700' : '400'
  }}>{formatDisplayChildren(children)}</Text>;
}
export function ScreenContainer({
  children,
  footer,
  safeBottom = true
}: React.PropsWithChildren<{
  footer?: React.ReactNode;
  safeBottom?: boolean;
}>) {
  const {
    colors
  } = useApp();
  return <SafeAreaView edges={safeBottom ? ['top', 'right', 'bottom', 'left'] : ['top', 'right', 'left']} style={{
    flex: 1,
    backgroundColor: colors.bg
  }}><KeyboardAvoidingView style={{
      flex: 1
    }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><View style={s.frame}><ScrollView style={s.scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>{children}</ScrollView>{footer && <View style={s.footer}>{footer}</View>}</View></KeyboardAvoidingView></SafeAreaView>;
}
export function Button({
  title,
  onPress,
  secondary = false,
  disabled = false
}: {
  title: string;
  onPress?: () => void;
  secondary?: boolean;
  disabled?: boolean;
}) {
  const {
    colors
  } = useApp();
  return <Pressable accessibilityRole="button" accessibilityState={{
    disabled
  }} disabled={disabled} onPress={onPress} style={({
    pressed
  }) => [s.button, {
    backgroundColor: secondary ? colors.card : palette.blue,
    borderColor: secondary ? colors.border : palette.blue,
    opacity: disabled ? 0.45 : pressed ? 0.75 : 1
  }]}><Text style={{
      color: secondary ? colors.text : '#FFFFFF',
      fontWeight: '700',
      fontSize: 16
    }}>{formatDisplayText(title, true)}</Text></Pressable>;
}
export function Card({
  children
}: React.PropsWithChildren) {
  const {
    colors
  } = useApp();
  return <View style={[s.card, {
    backgroundColor: colors.card,
    borderColor: colors.border
  }]}>{children}</View>;
}
export function ChoiceCard({
  title,
  subtitle,
  icon,
  selected,
  onPress
}: {
  title: string;
  subtitle?: string;
  icon?: string;
  selected: boolean;
  onPress: () => void;
}) {
  const {
    colors
  } = useApp();
  return <Pressable accessibilityRole="checkbox" accessibilityState={{
    checked: selected
  }} onPress={onPress} style={({
    pressed
  }) => [s.choice, {
    backgroundColor: selected ? colors.selected : colors.card,
    borderColor: selected ? palette.blue : colors.border,
    opacity: pressed ? 0.7 : 1
  }]}>{icon && <Text style={{
      fontSize: 28,
      width: 40
    }}>{icon}</Text>}<View style={{
      flex: 1
    }}><Label bold>{title}</Label>{subtitle && <Label muted size={13}>{subtitle}</Label>}</View><Text style={{
      color: selected ? palette.blue : colors.muted,
      fontSize: 23
    }}>{selected ? '●' : '○'}</Text></Pressable>;
}
export function TextField({ label, trailing, style, onFocus, onBlur, ...props }: TextInputProps & {
  label: string;
  trailing?: React.ReactNode;
}) {
  const { colors } = useApp();
  const [focused, setFocused] = useState(false);
  return <View style={{ gap: 6 }}>
    <Label bold size={13}>{label}</Label>
    <View style={[s.field, { borderColor: focused ? palette.blue : colors.border, backgroundColor: colors.card }]}>
      <TextInput {...props} accessibilityLabel={label} onFocus={event => { setFocused(true); onFocus?.(event); }}
        onBlur={event => { setFocused(false); onBlur?.(event); }} placeholderTextColor={colors.muted}
        style={[s.input, { color: colors.text }, style]} />
      {trailing}
    </View>
  </View>;
}
export function ProgressIndicator({
  step,
  total
}: {
  step: number;
  total: number;
}) {
  const {
    colors
  } = useApp();
  return <View accessibilityRole="progressbar" accessibilityValue={{
    min: 0,
    max: total,
    now: step
  }} style={{
    height: 6,
    borderRadius: 8,
    backgroundColor: colors.border,
    flex: 1,
    overflow: 'hidden'
  }}><View style={{
      width: `${step / total * 100}%`,
      height: 6,
      backgroundColor: palette.blue,
      borderRadius: 8
    }} /></View>;
}
export function Header({
  title,
  subtitle,
  back = true
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
}) {
  return <View style={{
    gap: 8,
    marginBottom: 8
  }}>{back && <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.canGoBack() ? router.back() : router.replace('/')} style={{
      minHeight: 44,
      justifyContent: 'center'
    }}><Label size={28}>‹</Label></Pressable>}<Label size={28} bold>{title}</Label>{subtitle && <Label muted>{subtitle}</Label>}</View>;
}
export function BrandMark({ size }: { size: number }) {
  return <Image source={require('../../assets/images/greatminds-logo.png')} accessibilityLabel="GreatMinds AI logo"
    resizeMode="contain" style={{ width: size, height: size }} />;
}
export function Logo({ large = false }: { large?: boolean }) {
  return <View style={{ alignItems: 'center', gap: 6 }}>
    <BrandMark size={large ? 96 : 52} />
    <Label bold size={large ? 24 : 18}>GreatMinds AI</Label>
  </View>;
}
export function SubjectTile({
  title,
  icon,
  onPress
}: {
  title: string;
  icon: string;
  onPress: () => void;
}) {
  const {
    colors
  } = useApp();
  return <Pressable accessibilityRole="button" onPress={onPress} style={[s.choice, {
    flex: 1,
    minWidth: '44%',
    backgroundColor: colors.card,
    borderColor: colors.border
  }]}><Text style={{
      fontSize: 24
    }}>{icon}</Text><View style={{ flex: 1 }}><Label bold size={14}>{title}</Label></View></Pressable>;
}
export const s = StyleSheet.create({
  frame: {
    flex: 1,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center'
  },
  scroll: { flex: 1 },
  content: {
    padding: 24,
    gap: 16,
    flexGrow: 1
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 16,
    paddingTop: 12,
    gap: 10
  },
  button: {
    minHeight: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderWidth: 1
  },
  card: {
    padding: 18,
    borderWidth: 1,
    borderRadius: 20,
    gap: 10
  },
  choice: {
    minHeight: 64,
    padding: 16,
    borderWidth: 1,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14
  },
  input: {
    minHeight: 50,
    minWidth: 0,
    flex: 1,
    paddingHorizontal: 14,
    fontSize: 16
  }
});
