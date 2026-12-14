import { Tabs } from 'expo-router';
import { theme } from '@spinema/shared';
import { TabBar } from '../../components/TabBar';

/** The four tabs of the mockup: Machine, Étagère, Trouver, Moi. */
export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: theme.colors.mur } }}
    >
      <Tabs.Screen name="index" options={{ title: 'Machine' }} />
      <Tabs.Screen name="etagere" options={{ title: 'Étagère' }} />
      <Tabs.Screen name="trouver" options={{ title: 'Trouver' }} />
      <Tabs.Screen name="moi" options={{ title: 'Moi' }} />
    </Tabs>
  );
}
