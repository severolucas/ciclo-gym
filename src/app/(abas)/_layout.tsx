import { View } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cor, fonte } from '@/lib/tema';
import { Icone } from '@/components/Icone';

const abas = [
  { name: 'hoje', title: 'Hoje', icone: 'hoje' },
  { name: 'treino', title: 'Treino', icone: 'treino' },
  { name: 'exercicios', title: 'Exercícios', icone: 'lista' },
  { name: 'evolucao', title: 'Evolução', icone: 'evolucao' },
  { name: 'perfil', title: 'Perfil', icone: 'perfil' },
];

export default function Abas() {
  // Reserva a área dos botões do Android/iPhone para a barra não ficar por baixo deles.
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: cor.accentInk,
        tabBarInactiveTintColor: cor.inkMuted,
        tabBarStyle: { backgroundColor: cor.bg, borderTopColor: cor.line, height: 64 + insets.bottom, paddingTop: 6, paddingBottom: insets.bottom, paddingHorizontal: 8 },
        tabBarItemStyle: { height: 52 },
        tabBarLabelStyle: { fontFamily: fonte.sansSemi, fontSize: 12 },
        sceneStyle: { backgroundColor: cor.bg },
      }}
    >
      {abas.map((a) => (
        <Tabs.Screen
          key={a.name}
          name={a.name}
          options={{
            title: a.title,
            // Pílula arredondada atrás do ícone da aba ativa. O fundo nativo do Android ignora o arredondamento.
            tabBarIcon: ({ color, focused }) => (
              <View style={{ width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? cor.accentSoft : 'transparent' }}>
                <Icone nome={a.icone} cor={String(color)} tamanho={22} />
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
