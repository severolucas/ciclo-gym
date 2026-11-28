import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '@/lib/supabase';
import type { Exercicio } from '@/lib/dados';
import { cor, fonte, raio } from '@/lib/tema';
import { Chip, T } from '@/components/ui';
import { Icone } from '@/components/Icone';
import { Ilustracao } from '@/components/Ilustracao';

const EQUIP: [string, string][] = [['', 'Todos'], ['barra', 'Barra'], ['halter', 'Halter'], ['maquina', 'Máquina'], ['polia', 'Polia'], ['peso_corporal', 'Peso do corpo']];
const NOME_EQUIP: Record<string, string> = { barra: 'Barra', halter: 'Halter', maquina: 'Máquina', polia: 'Polia', peso_corporal: 'Peso do corpo', cardio: 'Cardio', kettlebell: 'Kettlebell', elastico: 'Elástico' };

export default function Exercicios() {
  const [grupos, setGrupos] = useState<{ id: string; nome: string }[]>([]);
  const [lista, setLista] = useState<Exercicio[]>([]);
  const [grupo, setGrupo] = useState('pernas');
  const [equip, setEquip] = useState('');
  const [busca, setBusca] = useState('');

  useEffect(() => {
    supabase.from('grupos_musculares').select('id, nome').order('ordem').then(({ data }) => setGrupos(data ?? []));
    supabase.from('exercicios').select('*').order('nome').then(({ data }) => setLista((data ?? []) as Exercicio[]));
  }, []);

  const filtrados = useMemo(() => {
    const b = busca.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
    return lista.filter((e) => {
      const nome = e.nome.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
      if (b) return nome.includes(b);
      return e.grupo_id === grupo && (!equip || e.equipamento === equip);
    });
  }, [lista, grupo, equip, busca]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cor.bg }} edges={['top']}>
      <View style={{ padding: 16, paddingBottom: 8, gap: 12 }}>
        <T v="display">Exercícios</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingHorizontal: 12, borderRadius: raio.md, borderWidth: 1, borderColor: cor.lineStrong, backgroundColor: cor.surface2 }}>
          <Icone nome="busca" cor={cor.inkMuted} />
          <TextInput value={busca} onChangeText={setBusca} placeholder="Buscar exercício" placeholderTextColor={cor.inkMuted} accessibilityLabel="Buscar exercício"
            style={{ flex: 1, color: cor.ink, fontFamily: fonte.sans, fontSize: 16 }} />
        </View>
      </View>
      {!busca ? (
        <View style={{ gap: 6 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 16 }}>
            {grupos.map((g) => <Chip key={g.id} titulo={g.nome} ativo={grupo === g.id} onPress={() => setGrupo(g.id)} />)}
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 16 }}>
            {EQUIP.map(([v, t]) => <Chip key={v} titulo={t} ativo={equip === v} onPress={() => setEquip(v)} />)}
          </ScrollView>
        </View>
      ) : null}
      <FlatList
        data={filtrados}
        keyExtractor={(e) => e.id}
        contentContainerStyle={{ padding: 16, paddingTop: 8 }}
        ListHeaderComponent={<T v="rotulo" style={{ marginBottom: 4 }}>{filtrados.length} exercícios</T>}
        ListEmptyComponent={<T v="pequeno">Nenhum exercício com esse filtro.</T>}
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push(`/exercicio/${item.slug}`)} accessibilityRole="button"
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: cor.line }}>
            <View style={{ width: 84, height: 56, borderRadius: raio.md, backgroundColor: cor.surface2, overflow: 'hidden' }}>
              <Ilustracao gerador={item.ilustracao?.gerador} animar={false} tamanho="mini" />
            </View>
            <View style={{ flex: 1 }}>
              <T v="subtitulo">{item.nome}</T>
              <T v="pequeno">{NOME_EQUIP[item.equipamento] ?? item.equipamento} · {item.musculos.slice(0, 2).join(', ')}</T>
            </View>
            <Icone nome="seta" cor={cor.lineStrong} />
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}
