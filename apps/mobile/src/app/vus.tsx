import { View } from 'react-native';
import { router } from 'expo-router';
import { Empty } from '../components/Empty';
import { Key } from '../components/Key';
import { Note } from '../components/Memo';
import { Planks } from '../components/Planks';
import { TabScreen } from '../components/TabScreen';
import { getSeen } from '../lib/films';
import { useFocusLoad } from '../lib/useFocusLoad';

/** « Mes films déjà vus », opened from « Moi »: out of the way of the films to see. */
export default function Seen() {
  const { data, error, refreshing, refresh } = useFocusLoad(getSeen);
  const count = data?.length ?? 0;
  const back = () => (router.canGoBack() ? router.back() : router.replace('/moi'));

  return (
    <TabScreen
      title="Déjà vus"
      subtitle={
        count > 0
          ? `${count} film${count > 1 ? 's' : ''}`
          : data === null && !error
            ? 'Je cherche tes films vus…'
            : undefined
      }
      back={{ label: 'Moi', onPress: back }}
    >
      <Planks
        films={data ?? []}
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
              mood="cherche"
              title="Rien vu pour l’instant"
              text="Sur la fiche d’un film, touche « Je l’ai vu ». Il viendra se ranger ici."
            >
              <Key
                label="Aller à mes films à voir"
                icon="avoir"
                onPress={() => router.navigate('/a-voir')}
              />
            </Empty>
          ) : undefined
        }
      />
    </TabScreen>
  );
}
