import { View } from 'react-native';
import { router } from 'expo-router';
import { Empty } from '../../components/Empty';
import { Key } from '../../components/Key';
import { Note } from '../../components/Memo';
import { Planks } from '../../components/Planks';
import { TabScreen } from '../../components/TabScreen';
import { getMyList } from '../../lib/films';
import { useFocusLoad } from '../../lib/useFocusLoad';

/** « À voir »: the films I want to watch, as cassettes on planks. Those I saw are in « Moi ». */
export default function ToSee() {
  const { data, error, refreshing, refresh } = useFocusLoad(getMyList);
  const films = data?.filter((f) => !f.seen) ?? [];
  const count = films.length;

  return (
    <TabScreen
      title="Mes films à voir"
      subtitle={
        count > 0
          ? `${count} film${count > 1 ? 's' : ''}, touche une cassette pour sa fiche`
          : data === null && !error
            ? 'Je range tes films…'
            : undefined
      }
    >
      <Planks
        films={films}
        onOpen={(tmdbId) => router.push(`/film/${tmdbId}`)}
        refreshing={refreshing}
        onRefresh={() => void refresh()}
        header={
          error ? (
            <View style={{ gap: 12 }}>
              <Note tone="error" on="wall">
                {error}
              </Note>
              <Key label="Réessayer" tone="dark" busy={refreshing} onPress={() => void refresh()} />
            </View>
          ) : data !== null && count === 0 ? (
            <Empty
              mood="dort"
              title="Je dors, réveille-moi"
              text="Ajoute deux films qui te tentent, et je pourrai piocher dedans."
            >
              <Key
                label="Rechercher des films"
                icon="rechercher"
                onPress={() => router.navigate('/rechercher')}
              />
            </Empty>
          ) : undefined
        }
      />
    </TabScreen>
  );
}
