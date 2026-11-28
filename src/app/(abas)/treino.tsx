import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { itensDoTreino, serieAtiva, treinoDoDia, type ItemTreino, type Serie, type Treino } from '@/lib/dados';
import { cor, fonte } from '@/lib/tema';
import { Botao, Cartao, T, Tela } from '@/components/ui';

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export default function TreinoAba() {
  const [serie, setSerie] = useState<Serie | null>(null);
  const [treinos, setTreinos] = useState<(Treino & { itens: ItemTreino[] })[]>([]);
  const [deHoje, setDeHoje] = useState<string | null>(null);

  useFocusEffect(useCallback(() => {
    (async () => {
      const s = await serieAtiva();
      if (!s) return;
      setSerie(s.serie);
      setDeHoje(treinoDoDia(s.treinos)?.hoje ? treinoDoDia(s.treinos)!.treino.id : null);
      setTreinos(await Promise.all(s.treinos.map(async (t) => ({ ...t, itens: await itensDoTreino(t.id) }))));
    })();
  }, []));

  return (
    <Tela>
      <View style={{ marginTop: 8 }}>
        <T v="display">Treino</T>
        <T v="pequeno">{serie ? `Série ativa: ${serie.nome}` : 'Sem série ativa'}</T>
      </View>
      {treinos.map((t) => (
        <Cartao key={t.id} destaque={t.id === deHoje}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T v="rotulo">{t.dias_semana.map((d) => DIAS[d]).join(', ') || 'Sem dia fixo'}{t.id === deHoje ? ' · hoje' : ''}</T>
            <T v="pequeno">{t.itens.length} exercícios</T>
          </View>
          <T v="titulo">Treino {t.letra} · {t.nome}</T>
          <View style={{ gap: 4 }}>
            {t.itens.map((i) => (
              <View key={i.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <T style={{ fontSize: 14, flex: 1 }}>{i.exercicio.nome}</T>
                <Text style={{ fontFamily: fonte.displaySemi, fontSize: 16, color: cor.accentInk }}>{i.series} × {i.reps_min}–{i.reps_max}</Text>
              </View>
            ))}
          </View>
          <Botao titulo={`Iniciar treino ${t.letra}`} nivel={t.id === deHoje ? 'principal' : 'secundario'} onPress={() => router.push(`/modo-treino/${t.id}`)} />
        </Cartao>
      ))}
      <Botao titulo="Trocar de série" nivel="discreto" onPress={() => router.push('/perguntas')} />
    </Tela>
  );
}
