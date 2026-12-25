import { Linking, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Page } from '../../../components/Page';
import { Paper, PaperText, PaperTitle } from '../../../components/Paper';
import { TabScreen } from '../../../components/TabScreen';
import { Text } from '../../../components/Text';
import { TextLink } from '../../../components/TextLink';
import { theme } from '@spinema/shared';
import { versionName } from '../../../lib/variant';

/** « À propos »: where the films come from (TMDB and JustWatch must be named), and the version. */
export default function About() {
  return (
    <TabScreen
      help="moi"
      title="À propos"
      back={{ label: 'Moi', onPress: () => router.dismissTo('/moi') }}
    >
      <Page>
        <Paper>
          <>
            <PaperTitle>Les films</PaperTitle>
            <PaperText>
              Les fiches, affiches et bandes-annonces viennent de TMDB. Spinema utilise l’API TMDB
              sans être approuvé ni certifié par TMDB.
            </PaperText>
            <TextLink
              label="themoviedb.org"
              ink
              tight
              onPress={() => void Linking.openURL('https://www.themoviedb.org')}
            />
          </>
          <>
            <PaperTitle>Où les regarder</PaperTitle>
            <PaperText>Les plateformes viennent de JustWatch, grâce à TMDB.</PaperText>
          </>
          <>
            <PaperTitle>L’app</PaperTitle>
            <PaperText>
              Spinema est gratuite et sans publicité. Son code est ouvert à tous.
            </PaperText>
          </>
        </Paper>
        <Text style={styles.version}>Version {versionName}</Text>
      </Page>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  version: {
    textAlign: 'center',
    fontFamily: theme.fonts.texte,
    fontSize: 15,
    color: theme.colors.poussiere,
  },
});
