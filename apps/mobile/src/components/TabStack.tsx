import { Stack } from 'expo-router';
import { theme } from '@spinema/shared';
import { useReduceMotion } from '../lib/useReduceMotion';

/** The pages of a tab, one over the other, under the same tab bar. */
export function TabStack() {
  const still = useReduceMotion();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.colors.mur },
        animation: still ? 'none' : 'default',
      }}
    />
  );
}
