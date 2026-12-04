import '@/global.css';
import 'react-native-gesture-handler';

import { MaterialSymbols_500Medium } from '@expo-google-fonts/material-symbols/500Medium';
import { MaterialSymbols_500Medium_Filled } from '@expo-google-fonts/material-symbols/500Medium_Filled';
import { useFonts } from 'expo-font';
import { SNPro_400Regular } from '@expo-google-fonts/sn-pro/400Regular';
import { SNPro_600SemiBold } from '@expo-google-fonts/sn-pro/600SemiBold';
import { SNPro_700Bold } from '@expo-google-fonts/sn-pro/700Bold';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useUniwind } from 'uniwind';

import { AuthProvider } from '@/auth';
import { MapPanelProvider } from '@/map-panel';

SplashScreen.preventAutoHideAsync();

// El mapa siempre queda debajo, aunque se abra directo una ficha o el perfil.
export const unstable_settings = { anchor: 'index' };

/**
 * SN Pro en sus tres pesos. En Android se suman los Material Symbols (contorno y
 * relleno) que dibujan los iconos; en iOS los iconos son SF Symbols del sistema.
 */
const FONTS = {
  SNPro_400Regular,
  SNPro_600SemiBold,
  SNPro_700Bold,
  ...(Platform.OS === 'android' ? { MaterialSymbols_500Medium, MaterialSymbols_500Medium_Filled } : {}),
};

/**
 * En Android el stack nativo desconecta la pantalla de abajo cuando otra opaca
 * la tapa; al volver, el WebView del mapa se redibuja y se ve un destello.
 * Como capa transparente (con su propio fondo blanco) el mapa sigue conectado
 * debajo y la ficha o el perfil se deslizan encima sin cortes. En iOS se usa la
 * transición nativa normal (push y hoja modal).
 */
const PLACE_OPTIONS =
  Platform.OS === 'android'
    ? ({
        presentation: 'transparentModal',
        // La animación la hace `SlideOver` (más rápida que la nativa); el fondo
        // transparente deja ver el mapa mientras la ficha entra y sale.
        animation: 'none',
        contentStyle: { backgroundColor: 'transparent' },
      } as const)
    : ({ animation: 'default' } as const);

const PROFILE_OPTIONS =
  Platform.OS === 'android'
    ? ({ presentation: 'transparentModal', animation: 'slide_from_bottom' } as const)
    : ({ presentation: 'modal', animation: 'default' } as const);

/** Si el mapa no llega a pedir que se oculte el splash, se oculta igual. */
const SPLASH_FALLBACK_MS = 6000;

export default function RootLayout() {
  const [loaded, error] = useFonts(FONTS);
  const { theme } = useUniwind();

  useEffect(() => {
    // El velo de arranque del mapa oculta el splash al montarse; esto es respaldo.
    const timer = setTimeout(() => {
      void SplashScreen.hideAsync();
    }, SPLASH_FALLBACK_MS);
    return () => clearTimeout(timer);
  }, []);

  if (!loaded && !error) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <MapPanelProvider>
            <Stack
              screenOptions={{
                headerShown: false,
                // Fondo de cada pantalla mientras entra: el mismo `surface` del tema.
                contentStyle: { backgroundColor: theme === 'dark' ? '#131415' : '#ffffff' },
              }}
            >
              <Stack.Screen name="index" options={{ animation: 'none' }} />
              <Stack.Screen name="place/[code]" options={PLACE_OPTIONS} />
              <Stack.Screen name="profile" options={PROFILE_OPTIONS} />
            </Stack>
          </MapPanelProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
