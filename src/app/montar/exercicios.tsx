import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '@/lib/supabase';
import type { Exercicio } from '@/lib/dados';
import { getRascunho, itemPadrao, MAX_ITENS, setRascunho } from '@/lib/montagem';
import { cor, fonte, raio } from '@/lib/tema';
import { Botao, Chip, T } from '@/components/ui';
import { Icone } from '@/components/Icone';
import { Ilustracao } from '@/components/Ilustracao';

const NOME_EQUIP: Record<string, string> = { barra: 'Barra', halter: 'Halter', maquina: 'Máquina', polia: 'Polia', peso_corporal: 'Peso do corpo', cardio: 'Cardio', kettlebell: 'Kettlebell', elastico: 'Elástico' };

export default function EscolherExercicios() {
  const { treino } = useLocalSearchParams<{ treino: string }>();
  const idx = Number(treino ?? 0);
  const [grupos, setGrupos] = useState<{ id: string; nome: string }[]>([]);
  const [lista, setLista] = useState<Exercicio[]>([]);
  const [grupo, setGrupo] = useState('pernas');
  const [busca, setBusca] = useState('');
  const [jaNoTreino] = useState<string[]>(() => getRascunho().treinos[idx]?.itens.map((i) => i.exercicio.id) ?? []);
  const [escolhidos, setEscolhidos] = useState<Exercicio[]>([]);

  useEffect(() => {
    supabase.from('grupos_musculares').select('id, nome').order('ordem').then(({ data }) => setGrupos(data ?? []));
    supabase.from('exercicios').select('*').eq('ativo', true).order('nome').then(({ data }) => setLista((data ?? []) as Exercicio[]));
  }, []);

  const filtrados = useMemo(() => {
    const b = busca.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
    return lista.filter((e) => {
      if (jaNoTreino.includes(e.id)) return false;
      const nome = e.nome.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
      if (b) return nome.includes(b);
      return e.grupo_id === grupo;
    });
  }, [lista, grupo, busca, jaNoTreino]);

  const cabe = MAX_ITENS - jaNoTreino.length;

  function alternar(e: Exercicio) {
    setEscolhidos((atual) => {
      if (atual.some((x) => x.id === e.id)) return atual.filter((x) => x.id !== e.id);
      if (atual.length >= cabe) return atual;
      return [...atual, e];
    });
  }

  function confirmar() {
    const r = getRascunho();
    const t = r.treinos[idx];
    if (!t) return router.back();
    const novos = escolhidos.map(itemPadrao);
    const treinos = r.treinos.map((x, i) => (i === idx ? { ...x, itens: [...x.itens, ...novos] } : x));
    setRascunho({ ...r, treinos });
    router.back();
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cor.bg }} edges={['top']}>
      <View style={{ padding: 16, paddingBottom: 8, gap: 12 }}>
        <T v="display">Escolher exercícios</T>
        <T v="pequeno">{jaNoTreino.length} no treino · até {MAX_ITENS}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingHorizontal: 12, borderRadius: raio.md, borderWidth: 1, borderColor: cor.lineStrong, backgroundColor: cor.surface2 }}>
          <Icone nome="busca" cor={cor.inkMuted} />
          <TextInput value={busca} onChangeText={setBusca} placeholder="Buscar exercício" placeholderTextColor={cor.inkMuted} accessibilityLabel="Buscar exercício"
            style={{ flex: 1, color: cor.ink, fontFamily: fonte.sans, fontSize: 16 }} />
        </View>
      </View>
      {!busca ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 16 }}>
          {grupos.map((g) => <Chip key={g.id} titulo={g.nome} ativo={grupo === g.id} onPress={() => setGrupo(g.id)} />)}
        </ScrollView>
      ) : null}
      <FlatList
        data={filtrados}
        keyExtractor={(e) => e.id}
        contentContainerStyle={{ padding: 16, paddingTop: 8, paddingBottom: 120 }}
        ListEmptyComponent={<T v="pequeno">Nenhum exercício disponível nesse filtro.</T>}
        renderItem={({ item }) => {
          const marcado = escolhidos.some((x) => x.id === item.id);
          return (
            <Pressable onPress={() => alternar(item)} accessibilityRole="checkbox" accessibilityState={{ checked: marcado }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: cor.line }}>
              <View style={{ width: 84, height: 56, borderRadius: raio.md, backgroundColor: cor.surface2, overflow: 'hidden' }}>
                <Ilustracao gerador={item.ilustracao?.gerador} animar={false} tamanho="mini" />
              </View>
              <View style={{ flex: 1 }}>
                <T v="subtitulo">{item.nome}</T>
                <T v="pequeno">{NOME_EQUIP[item.equipamento] ?? item.equipamento} · {item.musculos.slice(0, 2).join(', ')}</T>
              </View>
              <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 1.5, borderColor: marcado ? cor.accent : cor.lineStrong, backgroundColor: marcado ? cor.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                {marcado ? <T style={{ color: cor.onAccent, fontSize: 14, fontFamily: fonte.sansSemi }}>✓</T> : null}
              </View>
            </Pressable>
          );
        }}
      />
      <View style={{ position: 'absolute', left: 16, right: 16, bottom: 24 }}>
        <Botao titulo={escolhidos.length ? `Adicionar ${escolhidos.length} ao treino` : 'Escolha exercícios'} nivel="principal" grande desativado={!escolhidos.length} onPress={confirmar} />
      </View>
    </SafeAreaView>
  );
}
