import { useEffect, useState } from 'react';
import { Platform, AccessibilityInfo, Animated, Image, Modal, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Label } from '@/components/ui-kit';
import { useApp } from '@/state/app-state';
import { readingPeriod, Scenario } from '@/types/quiz';

export function ScenarioOverlay({ scenario, introduction, onClose }: { scenario: Scenario; introduction: boolean; onClose: () => void }) {
  const { colors } = useApp();
  const [ready, setReady] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [imageRatio, setImageRatio] = useState<number>();
  const [motion] = useState(() => new Animated.Value(0));
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
      if (!active) return;
      Animated.timing(motion, { toValue: 1, duration: reduced ? 0 : 240, useNativeDriver: Platform.OS !== 'web' }).start();
    }).catch(() => { if (active) motion.setValue(1); });
    const timeout = setTimeout(() => setReady(true), readingPeriod(scenario.description));
    return () => { active = false; clearTimeout(timeout); motion.stopAnimation(); };
  }, [motion, scenario.description]);
  return <Modal transparent visible animationType="fade" onRequestClose={onClose} accessibilityViewIsModal>
    <SafeAreaView style={styles.backdrop}>
      <Animated.View style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.border, opacity: motion, transform: [{ translateY: motion.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }] }]}>
        <View style={styles.handle} />
        <Label bold size={18}>{introduction ? 'Read the scenario carefully' : 'Scenario'}</Label>
        <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 12 }}>
          <Label bold size={24}>{scenario.title}</Label>
          {scenario.imageReference && !imageFailed && <Image accessibilityLabel={`Illustration for ${scenario.title}`} source={{ uri: scenario.imageReference }} style={imageRatio ? [styles.image, { aspectRatio: imageRatio }] : styles.loadingImage}
            resizeMode="contain"
            accessible={!!imageRatio}
            onLoad={({ nativeEvent: { source } }) => {
              if (source.width > 0 && source.height > 0) setImageRatio(Math.max(1.35, Math.min(3, source.width / source.height)));
              else setImageFailed(true);
            }}
            onError={() => setImageFailed(true)} />}
          <Label size={17}>{scenario.description}</Label>
          <Label muted>The scenario stays available through the blue circle. Your quiz timer is paused while you read.</Label>
        </ScrollView>
        {introduction && <Label muted size={13}>{ready ? 'Take all the time you need. Begin when you are ready.' : `Suggested reading time: about ${Math.ceil(readingPeriod(scenario.description) / 1000)} seconds. Begin whenever you are ready.`}</Label>}
        <Button title={introduction ? 'Begin answering' : 'Back to question'} onPress={onClose} />
      </Animated.View>
    </SafeAreaView>
  </Modal>;
}
const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#00000088', justifyContent: 'center', padding: 16 },
  sheet: { width: '100%', maxWidth: 520, maxHeight: '94%', alignSelf: 'center', borderWidth: 1, borderRadius: 24, padding: 20, gap: 14, flexShrink: 1 },
  handle: { width: 48, height: 5, borderRadius: 4, backgroundColor: '#929AA5', alignSelf: 'center' },
  image: { width: '100%', borderRadius: 18 },
  loadingImage: { position: 'absolute', width: 1, height: 1, opacity: 0 },
});
