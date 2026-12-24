import { Tabs } from 'expo-router';
import { theme } from '@spinema/shared';
import { TabBar } from '../../components/TabBar';

/** The five tabs. The app opens on the middle one: « / » is the machine. */
export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: theme.colors.mur } }}
    >
      <Tabs.Screen name="a-voir" options={{ title: 'À voir' }} />
      <Tabs.Screen name="categories" options={{ title: 'Catégories' }} />
      <Tabs.Screen name="index" options={{ title: 'Piocher' }} />
      <Tabs.Screen name="rechercher" options={{ title: 'Rechercher' }} />
      <Tabs.Screen name="moi" options={{ title: 'Moi' }} />
    </Tabs>
  );
}
