import { SymbolView, type SymbolViewProps } from 'expo-symbols';

const names = {
  home: ['house', 'home'], study: ['book', 'menu_book'], tutor: ['bubble.left.and.bubble.right', 'forum'],
  progress: ['chart.bar', 'bar_chart'], profile: ['person.crop.circle', 'account_circle'],
  menu: ['line.3.horizontal', 'menu'], music: ['music.note', 'music_note'], crown: ['crown', 'crown'],
  xp: ['bolt', 'bolt'], streak: ['flame', 'local_fire_department'], tip: ['lightbulb', 'lightbulb'],
  save: ['bookmark', 'bookmark'], share: ['square.and.arrow.up', 'ios_share'], close: ['xmark', 'close'],
  eye: ['eye', 'visibility'], eyeOff: ['eye.slash', 'visibility_off'],
  settings: ['gearshape', 'settings'],
} as const;
export type DashboardIconName = keyof typeof names;
export function DashboardIcon({ name, color, size = 22 }: { name: DashboardIconName; color: string; size?: number }) {
  const [ios, android] = names[name];
  return <SymbolView name={{ ios, android, web: android } as SymbolViewProps['name']} size={size} tintColor={color} />;
}
