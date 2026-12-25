import { useLayoutEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Tabs } from 'expo-router';
import { theme } from '@spinema/shared';
import { Guide } from '../../components/Guide';
import { TabBar } from '../../components/TabBar';
import { goTo, greet, useStage } from '../../lib/guide';
import { useAccount } from '../../lib/useAccount';

/**
 * The five tabs. The app opens on the middle one: « / » is the machine. Bobine comes over them to
 * welcome a new account, or to show them round.
 */
export default function TabsLayout() {
  const { email } = useAccount();
  const stage = useStage();
  // Before anything shows: a new account does not see the machine first.
  useLayoutEffect(() => {
    greet(email);
    return () => goTo(null);
  }, [email]);

  return (
    <View style={styles.fill}>
      {/* While Bobine talks, TalkBack only reads Bobine. */}
      <View
        style={styles.fill}
        importantForAccessibility={stage ? 'no-hide-descendants' : 'auto'}
        testID="tabs"
      >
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
      </View>
      {stage ? <Guide stage={stage} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
