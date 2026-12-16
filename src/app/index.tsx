import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';
import { estadoEntrada } from '@/lib/dados';
import { Carregando } from '@/components/ui';

// Decide para onde ir: login, consentimento, perguntas iniciais ou o app.
export default function Inicio() {
  const [estado, setEstado] = useState<Awaited<ReturnType<typeof estadoEntrada>> | null>(null);
  useEffect(() => { estadoEntrada().then(setEstado).catch(() => setEstado('sem_login')); }, []);
  if (!estado) return <Carregando />;
  if (estado === 'sem_login') return <Redirect href="/entrar" />;
  if (estado === 'perfil') return <Redirect href="/primeiro-perfil" />;
  if (estado === 'consentimento') return <Redirect href="/consentimento" />;
  if (estado === 'perguntas') return <Redirect href="/perguntas" />;
  return <Redirect href="/hoje" />;
}
