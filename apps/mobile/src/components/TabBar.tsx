import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Tabs } from 'expo-router';
import { theme } from '@spinema/shared';
import { spotRef } from '../lib/guide';
import { Icon } from './Icon';
import type { IconName } from './icons';
import { Text } from './Text';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

/** The tab in the middle: route « index », the machine. */
const DRAW = 'index';
const TAB_ICONS: Record<string, IconName> = {
  'a-voir': 'avoir',
  categories: 'categories',
  [DRAW]: 'piocher',
  rechercher: 'rechercher',
  moi: 'moi',
};
/** Each tab is a strip of tape on the shelf edge, slightly crooked. */
const TILT = ['-1.2deg', '1deg', '0deg', '-1deg', '1.2deg'];
/** The two long words need more room. */
const WIDE = ['categories', 'rechercher'];
/** How far « Piocher » sticks out above the bar. */
const OVERHANG = 22;

/** The five tabs, with a bigger key in the middle for what the app is about: drawing a film. */
export function TabBar({ state, descriptors, navigateToTab, insets }: TabBarProps) {
  return (
    // The strip above the bar only holds the top of the big key: touches go through around it.
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={styles.wood} />
      <View style={[styles.bar, { paddingBottom: 10 + insets.bottom }]} accessibilityRole="tablist">
        {state.routes.map((route, index) => {
          const label = descriptors[route.key]?.options.title ?? route.name;
          const selected = state.index === index;
          const draw = route.name === DRAW;
          return (
            <Pressable
              key={route.key}
              ref={spotRef(`tab-${route.name}`)}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
              onPress={() => {
                if (!selected) navigateToTab(route.key);
              }}
              style={
                draw
                  ? [styles.draw, selected && styles.drawSelected]
                  : [
                      styles.tape,
                      WIDE.includes(route.name) && styles.wide,
                      selected && styles.selected,
                      {
                        transform: [
                          { rotate: TILT[index % TILT.length] as string },
                          { translateY: selected ? -4 : 0 },
                        ],
                      },
                    ]
              }
            >
              <Icon
                name={TAB_ICONS[route.name] ?? 'cassette'}
                size={draw ? 33 : 25}
                color={draw || selected ? c.feutre : c.etiquette}
              />
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[styles.label, draw && styles.drawLabel, selected && styles.selectedLabel]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  wrap: { marginTop: -OVERHANG, paddingTop: OVERHANG },
  wood: {
    ...StyleSheet.absoluteFill,
    top: OVERHANG,
    backgroundColor: c.bois,
    borderTopWidth: 3,
    borderTopColor: '#5E4938',
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
    paddingTop: 13,
    paddingHorizontal: 5,
  },
  tape: {
    flex: 1,
    minHeight: 56,
    paddingVertical: 4,
    paddingHorizontal: 2,
    gap: 3,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 2,
    backgroundColor: '#54443A',
  },
  wide: { flex: 1.5 },
  selected: { backgroundColor: c.scotch },
  draw: {
    width: 74,
    minHeight: 78,
    marginTop: -OVERHANG,
    paddingVertical: 4,
    gap: 3,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    borderWidth: 3,
    borderBottomWidth: 7,
    borderColor: c.moutardeOmbre,
    backgroundColor: c.moutarde,
    elevation: 6,
  },
  drawSelected: { borderColor: c.etiquette },
  label: { fontFamily: theme.fonts.texteFort, fontSize: 13, color: c.etiquette },
  selectedLabel: { color: c.feutre },
  drawLabel: { fontSize: 15, color: c.feutre },
});
