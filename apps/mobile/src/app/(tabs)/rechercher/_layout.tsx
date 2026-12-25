import { Stack } from 'expo-router';
import { theme } from '@spinema/shared';

/** A link straight to a shelf still has the video club behind it. */
export const unstable_settings = { initialRouteName: 'index' };

/** « Rechercher »: the video club, and its open shelves over it, under the same tab bar. */
export default function FindLayout() {
  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.mur } }}
    />
  );
}
