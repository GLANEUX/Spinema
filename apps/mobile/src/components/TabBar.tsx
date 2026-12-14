import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Tabs } from 'expo-router';
import { theme } from '@spinema/shared';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

/** Each tab is a strip of tape on the shelf edge, slightly crooked (mockup, « tabs »). */
const TILT = ['-2deg', '1.5deg', '-1deg', '2deg'];

export function TabBar({ state, descriptors, navigateToTab, insets }: TabBarProps) {
  return (
    <View style={[styles.bar, { paddingBottom: 12 + insets.bottom }]} accessibilityRole="tablist">
      {state.routes.map((route, index) => {
        const label = descriptors[route.key]?.options.title ?? route.name;
        const selected = state.index === index;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            onPress={() => {
              if (!selected) navigateToTab(route.key);
            }}
            style={[
              styles.tape,
              selected && styles.selected,
              {
                transform: [
                  { rotate: TILT[index % TILT.length] as string },
                  { translateY: selected ? -3 : 0 },
                ],
              },
            ]}
          >
            <Text style={styles.label}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const c = theme.colors;
const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    gap: 6,
    paddingTop: 10,
    paddingHorizontal: 10,
    backgroundColor: c.bois,
    borderTopWidth: 3,
    borderTopColor: '#4A382B',
  },
  tape: {
    flex: 1,
    minHeight: theme.touche.zoneMin,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(236,222,176,0.45)',
    opacity: 0.75,
  },
  selected: { backgroundColor: c.scotch, opacity: 1 },
  label: { fontFamily: theme.fonts.feutre, fontSize: 15, color: c.feutre },
});
