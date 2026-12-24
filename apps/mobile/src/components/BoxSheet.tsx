import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme, type CollectionSummary } from '@spinema/shared';
import { filmCount } from '../lib/format';
import { CartonForm } from './CartonForm';
import { Icon } from './Icon';
import { Key } from './Key';
import { Note } from './Memo';
import { MiniPoster } from './Poster';

/**
 * « Dans quel carton ? », over the film's page: each touch files the film or takes it out at
 * once, so closing the sheet any way loses nothing.
 */
export function BoxSheet({
  visible,
  boxes,
  inside,
  error,
  onToggle,
  onCreate,
  onClose,
}: {
  visible: boolean;
  /** null while they load. */
  boxes: CollectionSummary[] | null;
  /** Ids of the boxes holding the film. */
  inside: string[];
  error: string | null;
  onToggle: (box: CollectionSummary) => void;
  /** Makes the box and files the film in it; a rejection shows on the memo. */
  onCreate: (name: string) => Promise<void>;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [naming, setNaming] = useState(false);
  const close = () => {
    setNaming(false);
    onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable
        style={styles.veil}
        onPress={close}
        accessible={false}
        importantForAccessibility="no"
      >
        <KeyboardAvoidingView behavior="padding" style={styles.lift}>
          <View
            style={styles.sheet}
            onStartShouldSetResponder={() => true}
            accessibilityViewIsModal
          >
            <ScrollView
              contentContainerStyle={[styles.inner, { paddingBottom: 24 + insets.bottom }]}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.title} accessibilityRole="header">
                Dans quel carton ?
              </Text>
              {error ? (
                <Note tone="error" on="wall">
                  {error}
                </Note>
              ) : null}
              {boxes === null && !error ? (
                <Text style={styles.hint}>Je sors les cartons…</Text>
              ) : null}
              {boxes?.length === 0 && !naming ? (
                <Text style={styles.hint}>
                  Tu n’as pas encore de carton. Le premier peut s’appeler « Soirée doudou ».
                </Text>
              ) : null}
              {boxes?.map((box) => {
                const on = inside.includes(box.id);
                const ink = on ? c.feutre : c.etiquette;
                return (
                  <Pressable
                    key={box.id}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={`${box.name}, ${filmCount(box.tmdbIds.length)}`}
                    onPress={() => onToggle(box)}
                    style={[styles.row, on && styles.rowOn]}
                  >
                    <View style={[styles.tick, { borderColor: ink }, on && styles.tickOn]}>
                      {on ? <Icon name="ok" size={22} color={c.feutre} /> : null}
                    </View>
                    <View style={styles.words}>
                      <Text style={[styles.name, { color: ink }]}>{box.name}</Text>
                      <Text style={[styles.count, on && styles.countOn]}>
                        {filmCount(box.tmdbIds.length)}
                      </Text>
                    </View>
                    <View style={styles.minis}>
                      {box.previews.slice(0, 3).map((film) => (
                        <MiniPoster key={film.tmdbId} film={film} width={32} />
                      ))}
                    </View>
                  </Pressable>
                );
              })}
              {naming ? (
                <CartonForm
                  title="Nouveau carton"
                  submitLabel="Créer et ranger"
                  onSubmit={async (name) => {
                    await onCreate(name);
                    setNaming(false);
                  }}
                  onCancel={() => setNaming(false)}
                />
              ) : (
                <>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Nouveau carton"
                    onPress={() => setNaming(true)}
                    style={[styles.row, styles.rowNew]}
                  >
                    <Icon name="plus" size={24} />
                    <Text style={styles.name}>Nouveau carton</Text>
                  </Pressable>
                  <Key label="C’est bon" onPress={close} />
                </>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  veil: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  lift: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '88%',
    backgroundColor: '#2A2522',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    overflow: 'hidden',
  },
  inner: { padding: 16, paddingTop: 20, gap: 9 },
  title: {
    fontFamily: theme.fonts.feutre,
    fontSize: 26,
    lineHeight: 32,
    color: c.etiquette,
    marginBottom: 5,
  },
  hint: { fontFamily: theme.fonts.texte, fontSize: 17, lineHeight: 24, color: c.etiquette },
  row: {
    minHeight: 66,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: '#4A423D',
  },
  rowOn: { backgroundColor: c.etiquette },
  rowNew: {
    minHeight: 56,
    justifyContent: 'center',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#A9927D',
    backgroundColor: 'transparent',
    marginBottom: 5,
  },
  tick: {
    width: 32,
    height: 32,
    borderRadius: 7,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tickOn: { backgroundColor: c.moutarde },
  words: { flex: 1, gap: 1 },
  name: { fontFamily: theme.fonts.texteFort, fontSize: 17, color: c.etiquette },
  count: { fontFamily: theme.fonts.texte, fontSize: 15, color: '#C9BEB0' },
  countOn: { color: '#4A443C' },
  minis: { flexDirection: 'row', gap: 5 },
});
