import { PassionOne_700Bold } from '@expo-google-fonts/passion-one/700Bold';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { color, font } from '@/lib/theme';
import { LocationProvider } from '@/state/location';
import { SessionProvider, useSession } from '@/state/session';
import { VendorsProvider } from '@/state/vendors';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, failed] = useFonts({ PassionOne_700Bold, PlusJakartaSans_500Medium, PlusJakartaSans_700Bold });
  if (!loaded && !failed) return null;
  return (
    <SessionProvider>
      <LocationProvider>
        <VendorsProvider>
          <StatusBar style="auto" />
          <Navigator />
        </VendorsProvider>
      </LocationProvider>
    </SessionProvider>
  );
}

function Navigator() {
  const { ready, user } = useSession();
  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);
  if (!ready) return null;
  return (
    <Stack
      screenOptions={{
        headerTintColor: color.navy,
        headerTitleStyle: { fontFamily: font.bold, fontSize: 17 },
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: color.paper },
      }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'KangKeliling' }} />
      <Stack.Screen name="pedagang/[id]" options={{ title: '' }} />
      <Stack.Screen name="masuk" options={{ title: '' }} />
      <Stack.Protected guard={!!user}>
        <Stack.Screen name="kenalan" options={{ title: '' }} />
        <Stack.Screen name="lapak" options={{ title: 'Lapak' }} />
      </Stack.Protected>
      <Stack.Protected guard={!!user?.vendorId}>
        <Stack.Screen name="menu" options={{ title: 'Menu' }} />
      </Stack.Protected>
    </Stack>
  );
}
