import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { CRITERIA, CRITERION_LABELS, theme, type Criterion } from '@spinema/shared';
import { Carton } from '../../components/Carton';
import { CartonForm } from '../../components/CartonForm';
import { Empty } from '../../components/Empty';
import { Key } from '../../components/Key';
import { Note } from '../../components/Memo';
import { Sorter } from '../../components/Sorter';
import { TabScreen } from '../../components/TabScreen';
import { createCollection, getCategories, getCollections } from '../../lib/films';
import { useFocusLoad } from '../../lib/useFocusLoad';

type Shown = 'mes cartons' | Criterion;
const VIEWS: (readonly [Shown, string])[] = [
  ['mes cartons', 'mes cartons'],
  ...CRITERIA.map((criterion) => [criterion, CRITERION_LABELS[criterion]] as const),
];

async function getBoxes(signal?: AbortSignal) {
  const [mine, automatic] = await Promise.all([getCollections(signal), getCategories(signal)]);
  return { mine, automatic };
}

/** « Catégories »: my boxes, or the films to see sorted by themselves into automatic ones. */
export default function Categories() {
  const { data, setData, error, refreshing, refresh } = useFocusLoad(getBoxes);
  const [view, setView] = useState<Shown>('mes cartons');
  const [creating, setCreating] = useState(false);
  const mine = view === 'mes cartons';
  const automatic = data?.automatic.filter((box) => box.criterion === view) ?? [];

  async function create(name: string) {
    const collection = await createCollection(name);
    setCreating(false);
    setData((d) => d && { ...d, mine: [...d.mine, collection] });
    router.push(`/carton/${collection.id}`);
  }

  return (
    <TabScreen title="Catégories">
      <ScrollView
        testID="boxes"
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
      >
        <Sorter label="Quels cartons" options={VIEWS} value={view} onChange={setView} />
        {error ? (
          <>
            <Note tone="error" on="wall">
              {error}
            </Note>
            <Key label="Réessayer" tone="dark" busy={refreshing} onPress={() => void refresh()} />
          </>
        ) : null}
        {data === null && !error ? <Text style={styles.small}>Je sors les cartons…</Text> : null}

        {data !== null && mine ? (
          creating ? (
            <CartonForm
              title="Nouveau carton"
              submitLabel="Ranger ce carton"
              onSubmit={create}
              onCancel={() => setCreating(false)}
            />
          ) : data.mine.length > 0 ? (
            <Key label="Nouveau carton" icon="plus" onPress={() => setCreating(true)} />
          ) : (
            <Empty
              mood="cherche"
              title="Un premier carton ?"
              text="Range ensemble les films d’une même envie&nbsp;: «&nbsp;Soirée doudou&nbsp;», «&nbsp;Avec les enfants&nbsp;»…"
            >
              <Key label="Nouveau carton" icon="plus" onPress={() => setCreating(true)} />
            </Empty>
          )
        ) : null}

        {data !== null && !mine && automatic.length === 0 ? (
          <Text style={styles.small}>
            Rien à ranger ici pour l’instant : ces cartons se remplissent avec tes films à voir.
          </Text>
        ) : null}

        <View style={styles.grid}>
          {mine
            ? data?.mine.map((box, i) => (
                <View key={box.id} style={styles.cell}>
                  <Carton
                    label={box.name}
                    tmdbIds={box.tmdbIds}
                    tilt={i % 2 ? -2 : 2}
                    onPress={() => router.push(`/carton/${box.id}`)}
                  />
                </View>
              ))
            : automatic.map((box, i) => (
                <View key={box.key} style={styles.cell}>
                  <Carton
                    label={box.label}
                    tmdbIds={box.tmdbIds}
                    tilt={i % 2 ? 2 : -2}
                    onPress={() =>
                      router.push({
                        pathname: '/carton/[id]',
                        params: { id: 'auto', key: box.key },
                      })
                    }
                  />
                </View>
              ))}
        </View>
      </ScrollView>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 40, gap: 20 },
  small: {
    fontFamily: theme.fonts.texte,
    fontSize: 17,
    lineHeight: 24,
    color: theme.colors.etiquette,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 28, columnGap: 14, paddingTop: 12 },
  cell: { width: '47%' },
});
