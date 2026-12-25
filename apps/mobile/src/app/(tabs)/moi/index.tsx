import { router, useIsFocused } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView, StyleSheet, View } from 'react-native';
import { theme } from '@spinema/shared';
import { Cassette } from '../../../components/Cassette';
import { HelpKey } from '../../../components/HelpKey';
import { Logo } from '../../../components/Logo';
import { RowKey } from '../../../components/RowKey';
import { getMyFilms } from '../../../lib/films';
import { filmCount } from '../../../lib/format';
import { useAccount } from '../../../lib/useAccount';
import { useFocusLoad } from '../../../lib/useFocusLoad';

/** « 12 films, dont 5 que tu as aimés » */
function seenLine(seen: number, liked: number) {
  if (seen === 0) return 'Ils se rangeront ici';
  if (liked === 0) return filmCount(seen);
  if (seen === 1) return '1 film, que tu as aimé';
  return `${filmCount(seen)}, dont ${liked} que tu as aimé${liked > 1 ? 's' : ''}`;
}

/** « Moi »: a cassette with my name on it, then what is mine: films seen, settings, account. */
export default function Me() {
  const { name } = useAccount();
  const { data } = useFocusLoad(getMyFilms);
  const focused = useIsFocused();
  const toSee = data?.toSee.length ?? 0;
  const seen = data?.seen.length ?? 0;

  return (
    <SafeAreaView style={styles.wall} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.top}>
          <Logo size={18} />
          <HelpKey topic="moi" />
        </View>
        <Cassette
          name={name}
          line={
            data
              ? `${filmCount(toSee)} à voir, ${seen} déjà vu${seen > 1 ? 's' : ''}`
              : 'Cette cassette est à toi'
          }
          seen={seen / Math.max(1, toSee + seen)}
          moving={focused}
        />
        <RowKey
          icon="vu"
          label="Mes films déjà vus"
          text={data ? seenLine(seen, data.liked.length) : 'Et ceux que tu as aimés'}
          opens
          onPress={() => router.navigate('/moi/vus')}
        />
        <RowKey
          icon="reglages"
          label="Réglages"
          text="Sons, écriture, animations"
          opens
          onPress={() => router.navigate('/moi/reglages')}
        />
        <RowKey
          icon="aide"
          label="Demander à Bobine"
          text="Comment marche l’app"
          opens
          onPress={() => router.push('/aide')}
        />
        <RowKey
          icon="compte"
          label="Mon compte"
          text="E-mail, mot de passe, déconnexion"
          opens
          onPress={() => router.navigate('/moi/compte')}
        />
        <RowKey
          icon="apropos"
          label="À propos"
          text="D’où viennent les films"
          opens
          onPress={() => router.navigate('/moi/a-propos')}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wall: { flex: 1, backgroundColor: theme.colors.mur },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  page: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 48, gap: 10 },
});
