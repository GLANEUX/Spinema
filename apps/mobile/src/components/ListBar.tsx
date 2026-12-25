import { Pressable, StyleSheet, View } from 'react-native';
import { theme } from '@spinema/shared';
import type { ListSettings } from '../lib/settings';
import { SORTS, type Sorts } from '../lib/sort';
import { Icon } from './Icon';
import type { IconName } from './icons';
import { Text } from './Text';

export const REMOTE_HINT = 'Sort la télécommande';

/** Above a list of films: how many, posters or lying boxes, and the key that takes the remote. */
export function ListBar({
  count,
  settings,
  sorts = SORTS,
  onChange,
  onSort,
  paper = false,
}: {
  count: string;
  settings: ListSettings;
  sorts?: Sorts;
  onChange: (patch: Partial<ListSettings>) => void;
  onSort: () => void;
  /** Inside a cream box: ink rather than cream, and a mustard key. */
  paper?: boolean;
}) {
  const { view, sort } = settings;
  const way = sort ? sorts[sort.key] : null;
  return (
    <View style={styles.bar}>
      <Text style={[styles.count, paper && styles.ink]}>{count}</Text>
      <View style={styles.views} accessibilityRole="radiogroup" accessibilityLabel="Affichage">
        <ViewKey
          label="Affiches"
          icon="affiches"
          on={view === 'affiches'}
          paper={paper}
          onPress={() => onChange({ view: 'affiches' })}
        />
        <ViewKey
          label="Tranches"
          icon="tranches"
          on={view === 'tranches'}
          paper={paper}
          onPress={() => onChange({ view: 'tranches' })}
        />
      </View>
      <SmallKey
        label={way ? way.label : 'Trier'}
        icon="trier"
        accessibilityLabel={
          way ? `Trier, trié par ${way.label}, ${way.orders[sort?.reversed ? 1 : 0]}` : 'Trier'
        }
        accessibilityHint={REMOTE_HINT}
        onPress={onSort}
      />
    </View>
  );
}

/** A key above a list: dark, or mustard for what one comes to do. */
export function SmallKey({
  label,
  icon,
  main = false,
  accessibilityLabel = label,
  accessibilityHint,
  onPress,
}: {
  label: string;
  icon: IconName;
  main?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={[styles.key, styles.words, main && styles.main]}
    >
      <Icon name={icon} size={main ? 22 : 20} color={main ? c.feutre : c.etiquette} />
      <Text style={[styles.keyText, main && styles.mainText]}>{label}</Text>
    </Pressable>
  );
}

function ViewKey({
  label,
  icon,
  on,
  paper,
  onPress,
}: {
  label: string;
  icon: IconName;
  on: boolean;
  paper: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={[styles.key, styles.view, on && (paper ? styles.main : styles.on)]}
    >
      <Icon name={icon} size={24} color={on ? c.feutre : c.etiquette} />
    </Pressable>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  count: { flexGrow: 1, fontFamily: theme.fonts.texte, fontSize: 16, color: c.etiquette },
  ink: { color: c.feutre },
  views: { flexDirection: 'row', gap: 4 },
  key: {
    minHeight: theme.touche.zoneMin,
    borderRadius: 6,
    borderBottomWidth: 3,
    borderBottomColor: '#120F0D',
    backgroundColor: '#4A423D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  view: { width: theme.touche.zoneMin },
  on: { backgroundColor: c.etiquette, borderBottomColor: '#9C8F72' },
  main: { backgroundColor: c.moutarde, borderBottomColor: c.moutardeOmbre },
  words: { flexDirection: 'row', gap: 8, paddingLeft: 10, paddingRight: 14 },
  keyText: { fontFamily: theme.fonts.texteFort, fontSize: 15, color: c.etiquette },
  mainText: { fontSize: 16, color: c.feutre },
});
