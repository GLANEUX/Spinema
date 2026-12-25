import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@spinema/shared';
import { HELP, type HelpTopic } from '../lib/help';
import { useLargeText } from '../lib/useLargeText';
import { useReduceMotion } from '../lib/useReduceMotion';
import { Bobine, BobineFace } from './Bobine';
import { Icon } from './Icon';
import { Key } from './Key';
import { Text } from './Text';

/** Bobine at the top right of a page: touched, it explains the page. */
export function HelpKey({ topic }: { topic: HelpTopic }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Aide de Bobine"
        accessibilityHint="Explique cette page"
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.key, pressed && styles.down]}
      >
        <BobineFace size={30} />
      </Pressable>
      <HelpSheet
        topic={topic}
        visible={open}
        onClose={close}
        onMore={() => {
          close();
          router.push('/aide');
        }}
      />
    </>
  );
}

/** A cream sheet over the page, Bobine sitting on it. */
function HelpSheet({
  topic,
  visible,
  onClose,
  onMore,
}: {
  topic: HelpTopic;
  visible: boolean;
  onClose: () => void;
  onMore: () => void;
}) {
  const insets = useSafeAreaInsets();
  const still = useReduceMotion();
  const large = useLargeText();
  const { title, lines } = HELP[topic];
  return (
    <Modal
      visible={visible}
      transparent
      animationType={still ? 'none' : 'slide'}
      onRequestClose={onClose}
    >
      {/* Touching outside closes it; TalkBack uses « J'ai compris » instead. */}
      <Pressable
        style={styles.veil}
        onPress={onClose}
        accessible={false}
        importantForAccessibility="no"
      >
        <View style={styles.lift} onStartShouldSetResponder={() => true} accessibilityViewIsModal>
          <View style={styles.sitting}>
            <Bobine mood="salut" size={124} />
          </View>
          <View style={[styles.sheet, { paddingBottom: 22 + insets.bottom }]}>
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.words}
              alwaysBounceVertical={false}
            >
              <Text style={styles.title} accessibilityRole="header">
                {title}
              </Text>
              {lines.map(([icon, text]) => (
                <View key={icon} style={styles.line}>
                  <View style={styles.tile}>
                    <Icon name={icon} size={25} color={theme.colors.feutre} />
                  </View>
                  <Text style={styles.text}>{text}</Text>
                </View>
              ))}
            </ScrollView>
            <View style={[styles.keys, large && styles.stacked]}>
              <View style={large ? null : styles.half}>
                <Key label="Autre question" tone="ink" compact onPress={onMore} />
              </View>
              <View style={large ? null : styles.half}>
                <Key label="J’ai compris" compact onPress={onClose} />
              </View>
            </View>
          </View>
        </View>
      </Pressable>
    </Modal>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  key: {
    width: theme.touche.zoneMin,
    height: theme.touche.zoneMin,
    borderRadius: theme.touche.zoneMin / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4A3A2F',
  },
  down: { opacity: 0.8 },
  veil: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0, 0, 0, 0.6)' },
  lift: { maxHeight: '94%' },
  /** Its legs hang over the edge of the sheet. */
  sitting: { zIndex: 1, alignSelf: 'flex-end', marginRight: 14, marginBottom: -7 },
  sheet: {
    flexShrink: 1,
    gap: 16,
    paddingHorizontal: 18,
    paddingTop: 20,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: c.papier,
  },
  scroll: { flexGrow: 0, flexShrink: 1 },
  words: { gap: 13 },
  title: { fontFamily: theme.fonts.feutre, fontSize: 27, lineHeight: 32, color: c.feutre },
  line: { flexDirection: 'row', gap: 14 },
  tile: {
    width: 40,
    height: 40,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.etiquette,
  },
  text: {
    flex: 1,
    paddingTop: 7,
    fontFamily: theme.fonts.texte,
    fontSize: 17,
    lineHeight: 24,
    color: c.feutre,
  },
  keys: { flexDirection: 'row', gap: 11 },
  stacked: { flexDirection: 'column' },
  half: { flex: 1 },
});
