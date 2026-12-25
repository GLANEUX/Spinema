import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { theme } from '@spinema/shared';
import { BottomBar } from '../../components/BottomBar';
import { Empty } from '../../components/Empty';
import { FilmPicker } from '../../components/FilmPicker';
import { Key } from '../../components/Key';
import { Note } from '../../components/Memo';
import { TabScreen } from '../../components/TabScreen';
import { fillCollection, getCollection, getMyList, messageOf } from '../../lib/films';
import { filmCount } from '../../lib/format';
import { useFocusLoad } from '../../lib/useFocusLoad';
import { usePicked } from '../../lib/usePicked';
import { Text } from '../../components/Text';

/** The films to see that are not in this box yet. */
async function getRest(id: string, signal?: AbortSignal) {
  const [box, films] = await Promise.all([getCollection(id, signal), getMyList(signal)]);
  const inside = new Set(box.films.map((f) => f.tmdbId));
  return {
    name: box.collection.name,
    films: films.filter((f) => !f.seen && !inside.has(f.tmdbId)),
  };
}

/** « Ajouter », in an open box: tick several films of « À voir » at once. */
export default function FillBox() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const fetcher = useCallback((signal?: AbortSignal) => getRest(id, signal), [id]);
  const { data, error: loadError, refreshing, refresh } = useFocusLoad(fetcher);
  const { picked, toggle } = usePicked();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const close = () => (router.canGoBack() ? router.back() : router.replace(`/carton/${id}`));

  async function add() {
    setBusy(true);
    setError(null);
    try {
      await fillCollection(id, picked);
      close();
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  }

  return (
    <TabScreen
      title="Ajouter des films"
      subtitle={data ? `Dans « ${data.name} »` : undefined}
      back={{ label: 'Annuler', spoken: 'Annuler', onPress: close }}
    >
      <FilmPicker
        films={data?.films ?? []}
        picked={picked}
        onToggle={toggle}
        header={
          <View style={styles.header}>
            {loadError ? (
              <>
                <Note tone="error" on="wall">
                  {loadError}
                </Note>
                <Key
                  label="Réessayer"
                  tone="dark"
                  busy={refreshing}
                  onPress={() => void refresh()}
                />
              </>
            ) : data === null ? (
              <Text style={styles.text}>Je sors tes films…</Text>
            ) : data.films.length > 0 ? (
              <Text style={styles.text}>Touche les films à mettre dedans</Text>
            ) : (
              <Empty
                mood="content"
                title="Tout est rangé"
                text="Aucun autre film de ta liste à mettre ici. Tu peux en chercher de nouveaux."
              >
                <Key
                  label="Rechercher des films"
                  icon="rechercher"
                  onPress={() => router.dismissTo('/rechercher')}
                />
              </Empty>
            )}
          </View>
        }
      />
      {data && data.films.length > 0 ? (
        <BottomBar>
          {error ? (
            <Note tone="error" on="wall">
              {error}
            </Note>
          ) : null}
          <Key
            label={picked.length > 0 ? `Ajouter ${filmCount(picked.length)}` : 'Ajouter'}
            icon="plus"
            disabled={picked.length === 0}
            busy={busy}
            accessibilityHint={picked.length === 0 ? 'Touche d’abord des films' : undefined}
            onPress={() => void add()}
          />
        </BottomBar>
      ) : null}
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  header: { gap: 12, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 14 },
  text: {
    fontFamily: theme.fonts.texte,
    fontSize: 17,
    lineHeight: 24,
    color: theme.colors.etiquette,
  },
});
