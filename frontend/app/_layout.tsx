import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  useFonts as useOutfit,
  Outfit_600SemiBold,
  Outfit_700Bold,
  Outfit_900Black,
} from "@expo-google-fonts/outfit";
import {
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
} from "@expo-google-fonts/manrope";

import { useIconFonts } from "@/src/hooks/use-icon-fonts";
import { AuthProvider } from "@/src/context/AuthContext";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [iconsLoaded, iconsError] = useIconFonts();
  const [textLoaded] = useOutfit({
    Outfit_600SemiBold,
    Outfit_700Bold,
    Outfit_900Black,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
  });

  useEffect(() => {
    if ((iconsLoaded || iconsError) && textLoaded) {
      SplashScreen.hideAsync();
    }
  }, [iconsLoaded, iconsError, textLoaded]);

  if ((!iconsLoaded && !iconsError) || !textLoaded) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AuthProvider>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#F8FAFC" } }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="bills/new" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
            <Stack.Screen name="bills/[id]" />
            <Stack.Screen name="customers/new" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
            <Stack.Screen name="customers/[id]" />
            <Stack.Screen name="items/new" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
            <Stack.Screen name="items/[id]" />
            <Stack.Screen name="settings/company" />
          </Stack>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
