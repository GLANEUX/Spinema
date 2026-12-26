import { useEffect, useRef, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
// One file at a time: the whole package would put every weight of the font in the APK.
import { Archivo_400Regular } from '@expo-google-fonts/archivo/400Regular';
import { Archivo_600SemiBold } from '@expo-google-fonts/archivo/600SemiBold';
import { Archivo_900Black_Italic } from '@expo-google-fonts/archivo/900Black_Italic';
import { Caveat_700Bold } from '@expo-google-fonts/caveat/700Bold';
import { PermanentMarker_400Regular } from '@expo-google-fonts/permanent-marker/400Regular';
import { IBMPlexMono_600SemiBold } from '@expo-google-fonts/ibm-plex-mono/600SemiBold';
import { theme } from '@spinema/shared';
import { authClient } from '../lib/auth';
import { loadComfort } from '../lib/comfort';
import { loadWelcome } from '../lib/guide';
import { useReduceMotion } from '../lib/useReduceMotion';
import { VariantRibbon } from '../components/VariantRibbon';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Archivo_400Regular,
    Archivo_600SemiBold,
    Archivo_900Black_Italic,
    Caveat_700Bold,
    PermanentMarker_400Regular,
    IBMPlexMono_600SemiBold,
  });

  // Before the first screen, or its handwriting would change under one's eyes.
  const [settled, setSettled] = useState(false);
  useEffect(
    () => void Promise.all([loadComfort(), loadWelcome()]).then(() => setSettled(true)),
    [],
  );
  const still = useReduceMotion();

  // The session comes from expo-secure-store first, then from the API (docs/comptes.md).
  const { data: session, isPending } = authClient.useSession();
  // The session kept on the phone opens the app at once, without waiting for the network: if the
  // API then says it is over, the guard below goes back to the sign-in screen.
  // Only the first check holds the splash screen. Better Auth checks again each time the app comes
  // back to the front, and signed out that sets isPending: unmounting the Stack then would send
  // the person back to the sign-in screen, losing what they were typing.
  const known = useRef(false);
  if (!isPending || session) known.current = true;
  const ready = (loaded || Boolean(error)) && settled && known.current;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;
  const signedIn = Boolean(session);
  const up = { animation: still ? 'none' : 'slide_from_bottom' } as const;

  return (
    <KeyboardProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.mur },
          animation: still ? 'none' : 'default',
        }}
      >
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" />
          {/* The back of the box comes up over the list, which still shows around it. */}
          <Stack.Screen
            name="film/[id]"
            options={{
              presentation: 'transparentModal',
              animation: still ? 'none' : 'fade',
              contentStyle: { backgroundColor: 'transparent' },
            }}
          />
          <Stack.Screen name="carton/nouveau" options={up} />
          <Stack.Screen name="carton/ajouter" options={up} />
          <Stack.Screen name="carton/[id]" options={up} />
          <Stack.Screen name="aide" options={up} />
        </Stack.Protected>
        <Stack.Protected guard={!signedIn}>
          {/* The first one is where a signed-out person lands. */}
          <Stack.Screen name="entree" />
          <Stack.Screen name="connexion" />
          <Stack.Screen name="inscription" />
          <Stack.Screen name="verifie-ta-boite" />
          <Stack.Screen name="mot-de-passe-oublie" />
        </Stack.Protected>
        {/* Reset link from the e-mail: works signed in or not. */}
        <Stack.Screen name="reinitialiser" />
      </Stack>
      <VariantRibbon />
    </KeyboardProvider>
  );
}
