import { useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type FlatList,
  type TextInputInstance,
} from 'react-native';
import { router } from 'expo-router';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { theme, type FilmSummary } from '@spinema/shared';
import { BottomBar } from '../../components/BottomBar';
import { CARDBOARD } from '../../components/Carton';
import { FilmPicker } from '../../components/FilmPicker';
import { Key } from '../../components/Key';
import { Note } from '../../components/Memo';
import { NameField } from '../../components/NameField';
import { TabScreen } from '../../components/TabScreen';
import { createCollection, getCollections, getMyList, messageOf } from '../../lib/films';
import { filmCount } from '../../lib/format';
import { useFocusLoad } from '../../lib/useFocusLoad';
import { useLargeText } from '../../lib/useLargeText';
import { usePicked } from '../../lib/usePicked';

const IDEAS = [
  'Soirée pizza',
  'À deux',
  'Jour de pluie',
  'Classiques',
  'Soirée doudou',
  'Avec les enfants',
  'Entre amis',
  'Films qui font peur',
];

const same = (a: string, b: string) =>
  a.trim().localeCompare(b, 'fr', { sensitivity: 'accent' }) === 0;

/** The films to choose from, and the ideas of names not taken yet. */
async function getStart(signal?: AbortSignal) {
  const [films, boxes] = await Promise.all([getMyList(signal), getCollections(signal)]);
  return {
    films: films.filter((f) => !f.seen),
    ideas: IDEAS.filter((idea) => !boxes.some((box) => same(box.name, idea))),
  };
}

const close = () => (router.canGoBack() ? router.back() : router.replace('/categories'));

/** « Nouveau carton »: its name, and the films to put in it at once. */
export default function NewBox() {
  const { data, error: loadError, refreshing, refresh } = useFocusLoad(getStart);
  const { picked, toggle } = usePicked();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const field = useRef<TextInputInstance>(null);
  const list = useRef<FlatList<FilmSummary[]>>(null);
  const large = useLargeText();
  const ideas = data?.ideas ?? IDEAS;

  async function create() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Donne un nom au carton.');
      list.current?.scrollToOffset({ offset: 0, animated: false });
      field.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const box = await createCollection(trimmed, picked);
      // The way back goes to the boxes, not to this form.
      router.replace(`/carton/${box.id}`);
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  }

  const chips = ideas.map((idea) => {
    const on = same(name, idea);
    return (
      <Pressable
        key={idea}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        accessibilityHint="Donne ce nom au carton"
        onPress={() => {
          setName(idea);
          setError(null);
        }}
        style={[styles.chip, on && styles.chipOn]}
      >
        <Text style={[styles.chipText, on && styles.chipTextOn]}>{idea}</Text>
      </Pressable>
    );
  });

  return (
    <TabScreen
      title="Nouveau carton"
      back={{ label: 'Annuler', spoken: 'Annuler', onPress: close }}
    >
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <FilmPicker
          films={data?.films ?? []}
          picked={picked}
          onToggle={toggle}
          listRef={list}
          header={
            <View style={styles.header}>
              <View style={styles.box}>
                <NameField
                  ref={field}
                  value={name}
                  onChange={(next) => {
                    setName(next);
                    setError(null);
                  }}
                  onSubmit={() => {}}
                />
              </View>
              {large ? (
                <View style={[styles.chips, styles.wrap]}>{chips}</View>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={styles.chips}
                >
                  {chips}
                </ScrollView>
              )}
              {loadError ? (
                <View style={styles.message}>
                  <Note tone="error" on="wall">
                    {loadError}
                  </Note>
                  <Key
                    label="Réessayer"
                    tone="dark"
                    busy={refreshing}
                    onPress={() => void refresh()}
                  />
                </View>
              ) : (
                <Text style={styles.text}>
                  {data === null
                    ? 'Je sors tes films…'
                    : data.films.length > 0
                      ? 'Touche les films à mettre dedans'
                      : 'Ta liste est vide pour l’instant : tu rempliras ce carton plus tard.'}
                </Text>
              )}
            </View>
          }
        />
        <BottomBar>
          {error ? (
            <Note tone="error" on="wall">
              {error}
            </Note>
          ) : null}
          <Key
            label={
              picked.length > 0
                ? `Créer le carton avec ${filmCount(picked.length)}`
                : 'Créer le carton'
            }
            busy={busy}
            onPress={() => void create()}
          />
        </BottomBar>
      </KeyboardAvoidingView>
    </TabScreen>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { gap: 14, paddingTop: 4, paddingBottom: 14 },
  box: {
    marginHorizontal: 16,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 16,
    borderRadius: 4,
    ...CARDBOARD,
    boxShadow: '0 8px 12px rgba(0, 0, 0, 0.5)',
  },
  chips: { flexDirection: 'row', gap: 8, paddingHorizontal: 16 },
  wrap: { flexWrap: 'wrap' },
  chip: {
    minHeight: theme.touche.zoneMin,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderWidth: 2,
    borderColor: '#A9927D',
    borderRadius: theme.touche.zoneMin / 2,
  },
  chipOn: { borderColor: c.etiquette, backgroundColor: c.etiquette },
  chipText: { fontFamily: theme.fonts.texteFort, fontSize: 15, color: c.etiquette },
  chipTextOn: { color: c.feutre },
  message: { gap: 12, paddingHorizontal: 16 },
  text: {
    paddingHorizontal: 16,
    fontFamily: theme.fonts.texte,
    fontSize: 17,
    lineHeight: 24,
    color: c.etiquette,
  },
});
