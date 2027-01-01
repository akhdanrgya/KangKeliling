import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, font } from '@/lib/theme';
import { useSession } from '@/state/session';

const icon = (name: ComponentProps<typeof MaterialCommunityIcons>['name']) =>
  function TabIcon(props: { color: unknown; size: number }) {
    return <MaterialCommunityIcons name={name} size={props.size} color={props.color as string} />;
  };

export default function TabsLayout() {
  const { user } = useSession();
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: color.orange,
        tabBarInactiveTintColor: '#B9C3D9',
        tabBarStyle: {
          backgroundColor: color.navy,
          borderTopWidth: 0,
          height: 70 + bottom,
          paddingTop: 6,
          paddingBottom: bottom + 8,
        },
        tabBarLabelStyle: { fontFamily: font.bold, fontSize: 12, lineHeight: 17 },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Peta', tabBarIcon: icon('map-marker-radius') }} />
      <Tabs.Screen name="katalog" options={{ title: 'Katalog', tabBarIcon: icon('storefront') }} />
      <Tabs.Screen
        name="jualan"
        options={{ title: 'Jualan', tabBarIcon: icon('bullhorn'), href: user?.vendorId ? undefined : null }}
      />
      <Tabs.Screen name="akun" options={{ title: 'Akun', tabBarIcon: icon('account') }} />
    </Tabs>
  );
}
