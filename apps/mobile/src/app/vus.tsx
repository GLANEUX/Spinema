import { View } from 'react-native';
import { router, useIsFocused } from 'expo-router';
import { Empty } from '../components/Empty';
import { FilmShelf } from '../components/FilmShelf';
import { Key } from '../components/Key';
import { Note } from '../components/Memo';
import { TabScreen } from '../components/TabScreen';
import { getSeen } from '../lib/films';
import { filmCount } from '../lib/format';
import { useFocusLoad } from '../lib/useFocusLoad';

const openFilm = (tmdbId: number) => router.push(`/film/${tmdbId}`);

/** « Mes films déjà vus », opened from « Moi »: out of the way of the films to see. */
export default function Seen() {
  const { data, error, refreshing, refresh } = useFocusLoad(getSeen);
  const focused = useIsFocused();
  const count = data?.length ?? 0;
  const back = () => (router.canGoBack() ? router.back() : router.replace('/moi'));

  return (
    <TabScreen
      title="Déjà vus"
      subtitle={
        count > 0
          ? filmCount(count)
          : data === null && !error
            ? 'Je cherche tes films vus…'
            : undefined
      }
      back={{ label: 'Moi', onPress: back }}
    >
      <FilmShelf
        films={data ?? []}
        moving={focused}
        onOpen={openFilm}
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
              mood="cherche"
              title="Rien vu pour l’instant"
              text="Sur la fiche d’un film, touche « Je l’ai vu ». Il viendra se ranger ici."
            >
              <Key
                label="Aller à mes films à voir"
                icon="avoir"
                onPress={() => router.dismissTo('/a-voir')}
              />
            </Empty>
          ) : undefined
        }
      />
    </TabScreen>
  );
}
