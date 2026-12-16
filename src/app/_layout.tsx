import { useEffect } from 'react';
import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts, Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold } from '@expo-google-fonts/barlow';
import { BarlowCondensed_600SemiBold, BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { supabase } from '@/lib/supabase';
import { cor } from '@/lib/tema';
import { Carregando } from '@/components/ui';

export default function Raiz() {
  const [fontes] = useFonts({ Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold, BarlowCondensed_600SemiBold, BarlowCondensed_700Bold });

  useEffect(() => {
    // "Lembrar senha" desligado: a sessão não sobrevive ao fechar o app
    if (localStorage.getItem('lembrar_login') === '0') {
      supabase.auth.getSession().then(({ data }) => { if (data.session) supabase.auth.signOut(); });
    }
  }, []);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === 'SIGNED_OUT') router.replace('/');
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (!fontes) return <Carregando />;
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: cor.bg }, animation: 'slide_from_right' }}>
        <Stack.Screen name="checkin" options={{ presentation: 'modal' }} />
        <Stack.Screen name="pro" options={{ presentation: 'modal' }} />
        <Stack.Screen name="modo-treino/[treinoId]" options={{ gestureEnabled: false }} />
      </Stack>
    </SafeAreaProvider>
  );
}
