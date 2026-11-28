import 'expo-sqlite/localStorage/install';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

// A chave pública pode ficar no app; a de serviço nunca.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://qamwwzertflrvuhpusjm.supabase.co';
const chave = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? 'sb_publishable_x4W3fztcL0McML98m66FxQ_RIOgLxLA';

export const supabase = createClient(url, chave, {
  auth: {
    storage: localStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (estado) => {
    if (estado === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
