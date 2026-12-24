import { Pressable, StyleSheet, Text, View } from 'react-native';
import { theme } from '@spinema/shared';
import { SORT_KEYS, SORTS, type Sort } from '../lib/sort';
import {
  Lcd,
  RemoteShell,
  RemoteTop,
  RoundKey,
  RUBBER_INK,
  RubberKey,
  RubberKeys,
} from './RemoteShell';

/**
 * The remote that sorts a list of films: rubber keys and a rocker for the order. Each press sorts
 * at once, the list shows above; the LCD says where things are.
 */
export function SortRemote({
  visible,
  sort,
  onChange,
  onClose,
}: {
  visible: boolean;
  sort: Sort | null;
  onChange: (sort: Sort | null) => void;
  onClose: () => void;
}) {
  // Without a sort, the list runs from the last added: the LCD says so, no key is down.
  const current = SORTS[sort?.key ?? 'ajout'];
  return (
    <RemoteShell visible={visible} onClose={onClose}>
      <RemoteTop>
        <RoundKey label="Sans tri" icon="arret" red onPress={() => onChange(null)} />
        <Lcd
          big={sort ? current.label : 'Sans tri'}
          small={current.orders[sort?.reversed ? 1 : 0]}
        />
        <RoundKey label="Fermer" icon="fermer" onPress={onClose} />
      </RemoteTop>

      <RubberKeys label="Trier par">
        {SORT_KEYS.map((key, i) => (
          <RubberKey
            key={key}
            label={SORTS[key].label}
            icon={SORTS[key].icon}
            wide={i > 2}
            on={sort?.key === key}
            onPress={() => onChange({ key, reversed: false })}
          />
        ))}
      </RubberKeys>

      <View
        style={styles.rocker}
        accessibilityRole="radiogroup"
        accessibilityLabel="Dans quel ordre"
      >
        {current.orders.map((label, i) => {
          const on = (sort?.reversed ?? false) === (i === 1);
          return (
            <Pressable
              key={label}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={label}
              onPress={() => onChange({ key: sort?.key ?? 'ajout', reversed: i === 1 })}
              style={[styles.side, on ? styles.sideDown : styles.sideUp]}
            >
              <View style={[styles.lamp, on && styles.lampOn]} />
              <Text style={[styles.sideText, on && styles.sideTextOn]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </RemoteShell>
  );
}

const styles = StyleSheet.create({
  rocker: {
    flexDirection: 'row',
    minHeight: 72,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: '#0D0D0E',
    boxShadow: '0 6px 7px 2px rgba(0, 0, 0, 0.7)',
  },
  side: {
    flex: 1,
    paddingHorizontal: 6,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  sideDown: {
    backgroundColor: '#19191B',
    boxShadow: 'inset 0 4px 10px rgba(0, 0, 0, 0.8)',
  },
  sideUp: {
    backgroundColor: '#4B4B51',
    boxShadow: 'inset 0 2px 1px rgba(255, 255, 255, 0.22), inset 0 -4px 5px rgba(0, 0, 0, 0.35)',
  },
  lamp: { width: 22, height: 5, borderRadius: 3, backgroundColor: '#17171A' },
  lampOn: { backgroundColor: '#FFB52E', boxShadow: '0 0 9px 1px #ffb52e' },
  sideText: {
    fontFamily: theme.fonts.texteFort,
    fontSize: 16,
    textAlign: 'center',
    color: RUBBER_INK,
  },
  sideTextOn: { color: '#FFC95E' },
});
