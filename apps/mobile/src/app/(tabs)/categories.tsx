import { useEffect, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { router } from 'expo-router';
import { CRITERION_LABELS, theme, type BoxPreview, type Criterion } from '@spinema/shared';
import { Carton } from '../../components/Carton';
import { Empty } from '../../components/Empty';
import { GroupRemote } from '../../components/GroupRemote';
import { Key } from '../../components/Key';
import { REMOTE_HINT, SmallKey } from '../../components/ListBar';
import { Note } from '../../components/Memo';
import { Segment } from '../../components/Segment';
import { TabScreen } from '../../components/TabScreen';
import { getCategories, getCollections } from '../../lib/films';
import {
  DEFAULT_CATEGORIES,
  loadCategoriesSettings,
  saveCategoriesSettings,
  type CategoriesSettings,
} from '../../lib/settings';
import { useFocusLoad } from '../../lib/useFocusLoad';
import { useLargeText } from '../../lib/useLargeText';

const SIDES = [
  { key: 'mes-cartons', label: 'Mes cartons', icon: 'categories' },
  { key: 'automatiques', label: 'Automatiques', icon: 'baguette' },
] as const;

/** Why there is no box, when there are films to see. */
const NOTHING: Partial<Record<Criterion, string>> = {
  realisateur: 'Un réalisateur a son carton dès que deux de ses films sont dans ta liste.',
  note: 'Ici viendront tes films notés 7,5 sur 10 ou plus.',
};

interface Box {
  id: string;
  label: string;
  count: number;
  previews: BoxPreview[];
}

async function getBoxes(signal?: AbortSignal) {
  const [mine, automatic] = await Promise.all([getCollections(signal), getCategories(signal)]);
  return { mine, automatic };
}

const openMine = (id: string) => router.push(`/carton/${id}`);
const openAutomatic = (key: string) =>
  router.push({ pathname: '/carton/[id]', params: { id: 'auto', key } });
const newBox = () => router.push('/carton/nouveau');

/** « Catégories »: my boxes, or the films to see sorted by themselves into automatic ones. */
export default function Categories() {
  const { data, error, refreshing, refresh } = useFocusLoad(getBoxes);
  const [settings, setSettings] = useState<CategoriesSettings>(DEFAULT_CATEGORIES);
  const [remote, setRemote] = useState(false);
  const { width } = useWindowDimensions();
  const large = useLargeText();
  useEffect(() => {
    void loadCategoriesSettings().then(setSettings);
  }, []);

  function change(patch: Partial<CategoriesSettings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    void saveCategoriesSettings(next);
  }

  const { side, criterion } = settings;
  const mine = side === 'mes-cartons';
  const boxes: Box[] = mine
    ? (data?.mine.map((box) => ({
        id: box.id,
        label: box.name,
        count: box.tmdbIds.length,
        previews: box.previews,
      })) ?? [])
    : (data?.automatic
        .filter((box) => box.criterion === criterion)
        .map((box) => ({
          id: box.key,
          label: box.label,
          count: box.tmdbIds.length,
          previews: box.previews,
        })) ?? []);
  const columns = large ? 1 : 2;
  const cell = (width - SIDE * 2 - GAP * (columns - 1)) / columns;

  const top = (
    <View style={styles.top}>
      <Segment
        label="Quelles catégories"
        options={SIDES}
        value={side}
        onChange={(next) => change({ side: next })}
      />
      {mine ? (
        boxes.length > 0 ? (
          <View style={styles.line}>
            <Text style={styles.count}>
              {boxes.length} carton{boxes.length > 1 ? 's' : ''}
            </Text>
            <SmallKey main label="Nouveau carton" icon="plus" onPress={newBox} />
          </View>
        ) : null
      ) : data?.automatic.length ? (
        <View style={styles.line}>
          <Text style={styles.count}>
            Rangés par{' '}
            <Text style={styles.strong}>{CRITERION_LABELS[criterion].toLocaleLowerCase('fr')}</Text>
          </Text>
          <SmallKey
            label="Ranger par"
            icon="telecommande"
            accessibilityHint={REMOTE_HINT}
            onPress={() => setRemote(true)}
          />
        </View>
      ) : null}
    </View>
  );

  const message = error ? (
    <>
      <Note tone="error" on="wall">
        {error}
      </Note>
      <Key label="Réessayer" tone="dark" busy={refreshing} onPress={() => void refresh()} />
    </>
  ) : data === null ? (
    <Text style={styles.small}>Je sors les cartons…</Text>
  ) : boxes.length > 0 ? null : mine ? (
    <Empty
      mood="cherche"
      title="Un premier carton ?"
      text="Range ensemble les films d’une même envie&nbsp;: «&nbsp;Soirée doudou&nbsp;», «&nbsp;Avec les enfants&nbsp;»…"
    >
      <Key label="Nouveau carton" icon="plus" onPress={newBox} />
    </Empty>
  ) : data.automatic.length > 0 ? (
    <Text style={styles.small}>{NOTHING[criterion] ?? 'Rien à ranger ici pour l’instant.'}</Text>
  ) : (
    <Empty
      mood="dort"
      title="Rien à ranger"
      text="Ajoute des films à voir&nbsp;: je les classe ici tout seul, par genre, par durée, par époque…"
    >
      <Key
        label="Rechercher des films"
        icon="rechercher"
        onPress={() => router.navigate('/rechercher')}
      />
    </Empty>
  );

  return (
    <TabScreen title="Catégories">
      {/* Large text leaves too little room under it: it then scrolls with the boxes. */}
      {large ? null : top}
      <FlatList
        // Another side or number of columns starts again from the top.
        key={`${side}-${criterion}-${columns}`}
        testID="boxes"
        data={boxes}
        keyExtractor={(box) => box.id}
        numColumns={columns}
        initialNumToRender={6}
        windowSize={7}
        columnWrapperStyle={columns > 1 ? styles.row : undefined}
        contentContainerStyle={styles.page}
        ListHeaderComponent={
          <>
            {large ? top : null}
            {message ? <View style={styles.message}>{message}</View> : null}
          </>
        }
        renderItem={({ item }) => (
          <View style={[styles.cell, columns === 1 && styles.alone, { width: cell }]}>
            <Carton {...item} onOpen={mine ? openMine : openAutomatic} />
          </View>
        )}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
            colors={[theme.colors.moutarde]}
            progressBackgroundColor={theme.colors.plastique}
          />
        }
      />
      <GroupRemote
        visible={remote}
        value={criterion}
        onChange={(next) => change({ criterion: next })}
        onClose={() => setRemote(false)}
      />
    </TabScreen>
  );
}

const SIDE = 20;
const GAP = 20;
const c = theme.colors;
const styles = StyleSheet.create({
  top: { paddingHorizontal: 16, paddingBottom: 8, gap: 12 },
  line: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 10,
    rowGap: 6,
  },
  count: { flexShrink: 1, fontFamily: theme.fonts.texte, fontSize: 17, color: c.etiquette },
  strong: { fontFamily: theme.fonts.texteFort },
  page: { paddingTop: 10, paddingBottom: 48 },
  row: { gap: GAP, paddingHorizontal: SIDE },
  cell: { paddingBottom: 24 },
  alone: { marginHorizontal: SIDE },
  message: { gap: 12, paddingHorizontal: 16 },
  small: {
    paddingTop: 8,
    fontFamily: theme.fonts.texte,
    fontSize: 17,
    lineHeight: 24,
    color: c.etiquette,
  },
});
