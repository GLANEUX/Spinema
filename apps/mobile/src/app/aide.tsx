import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View, type TextInstance } from 'react-native';
import { router } from 'expo-router';
import { theme } from '@spinema/shared';
import { Bobine } from '../components/Bobine';
import { Icon } from '../components/Icon';
import { Key } from '../components/Key';
import { Logo } from '../components/Logo';
import { Note } from '../components/Memo';
import { TITLE_SCALE } from '../components/TabScreen';
import { Text } from '../components/Text';
import { Wall } from '../components/Wall';
import { startTour } from '../lib/guide';
import { QUESTIONS } from '../lib/help';
import { useLargeText } from '../lib/useLargeText';
import { useReadFirst } from '../lib/useReadFirst';

const MAIL = 'contact@spinema.fr';
const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** « Demander à Bobine »: every question and its answer, the tour, and someone to write to. */
export default function Help() {
  const [open, setOpen] = useState<number | null>(0);
  const [noMail, setNoMail] = useState(false);
  const large = useLargeText();
  const title = useReadFirst<TextInstance>('help');

  return (
    <Wall
      head={<Logo size={18} />}
      aside={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Fermer l’aide"
          onPress={close}
          style={styles.cross}
        >
          <Icon name="fermer" />
        </Pressable>
      }
    >
      <View style={[styles.head, large && styles.stacked]}>
        <Bobine mood="salut" size={108} />
        <Text
          ref={title}
          style={[styles.title, !large && styles.fill]}
          accessibilityRole="header"
          maxFontSizeMultiplier={TITLE_SCALE}
        >
          Qu’est-ce que tu cherches&nbsp;?
        </Text>
      </View>
      <View style={styles.cards}>
        {QUESTIONS.map(([question, answer], i) => {
          const shown = open === i;
          return (
            <View key={question} style={styles.card}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={question}
                accessibilityState={{ expanded: shown }}
                onPress={() => setOpen(shown ? null : i)}
                style={styles.question}
              >
                <Text style={styles.asked}>{question}</Text>
                <View style={{ transform: [{ rotate: shown ? '90deg' : '-90deg' }] }}>
                  <Icon name="retour" size={20} color={theme.colors.feutre} />
                </View>
              </Pressable>
              {shown ? <Text style={styles.answer}>{answer}</Text> : null}
            </View>
          );
        })}
      </View>
      <View style={[styles.keys, large && styles.stacked]}>
        <View style={large ? null : styles.fill}>
          <Key
            label="Voir la visite"
            tone="cream"
            compact
            onPress={() => {
              router.dismissTo('/a-voir');
              startTour();
            }}
          />
        </View>
        <View style={large ? null : styles.fill}>
          <Key
            label="Écrire un e-mail"
            tone="cream"
            compact
            onPress={() => void Linking.openURL(`mailto:${MAIL}`).catch(() => setNoMail(true))}
          />
        </View>
      </View>
      {noMail ? (
        <Note on="wall">Ton téléphone n’a pas d’app d’e-mails. Écris à {MAIL}.</Note>
      ) : null}
    </Wall>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  cross: {
    width: theme.touche.zoneMin,
    height: theme.touche.zoneMin,
    borderRadius: theme.touche.zoneMin / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4A3A2F',
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: -8 },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  fill: { flex: 1 },
  title: { fontFamily: theme.fonts.feutre, fontSize: 26, lineHeight: 31, color: c.etiquette },
  cards: { gap: 9 },
  card: { borderRadius: 4, backgroundColor: c.papier },
  question: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  asked: {
    flex: 1,
    fontFamily: theme.fonts.texteFort,
    fontSize: 17,
    lineHeight: 22,
    color: c.feutre,
  },
  answer: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    fontFamily: theme.fonts.texte,
    fontSize: 16,
    lineHeight: 23,
    color: c.feutre,
  },
  keys: { flexDirection: 'row', gap: 11, paddingTop: 4 },
});
