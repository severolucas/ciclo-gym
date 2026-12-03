import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { ehPro, historicoExercicio, itensDoTreino, posicaoCiclo, serieAtiva } from '@/lib/dados';
import { fmtKg, sugerirCarga } from '@/lib/progressao';
import { cor, fonte } from '@/lib/tema';
import { Botao, Cartao, Dica, Escala, Resumo, T, Tela } from '@/components/ui';
import { Icone } from '@/components/Icone';

type Prox = { nome: string; carga: number | null; motivo: string };

export default function Concluido() {
  const { sessaoId } = useLocalSearchParams<{ sessaoId: string }>();
  const [titulo, setTitulo] = useState('Treino concluído');
  const [dur, setDur] = useState(0);
  const [series, setSeries] = useState({ feitas: 0, total: 0 });
  const [volume, setVolume] = useState(0);
  const [recorde, setRecorde] = useState<string | null>(null);
  const [prox, setProx] = useState<Prox[]>([]);
  const [pro, setPro] = useState(false);
  const [esforco, setEsforco] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      const [{ data: s }, isPro, sa] = await Promise.all([
        supabase.from('sessoes').select('treino_id, iniciou_em, terminou_em, treinos(letra)').eq('id', sessaoId).single(),
        ehPro(), serieAtiva(),
      ]);
      setPro(isPro);
      if (!s) return;
      setTitulo(`Treino ${(s as any).treinos?.letra ?? ''} concluído`);
      setDur(Math.round((new Date(s.terminou_em!).getTime() - new Date(s.iniciou_em!).getTime()) / 60000));
      const { data: ss } = await supabase.from('sessao_series').select('carga_kg, reps, concluida, exercicio_id, exercicios(nome)').eq('sessao_id', sessaoId);
      const linhas = (ss ?? []) as any[];
      const feitas = linhas.filter((l) => l.concluida);
      setSeries({ feitas: feitas.length, total: linhas.length });
      setVolume(feitas.reduce((t, l) => t + (Number(l.carga_kg) || 0) * (l.reps || 0), 0));

      // Recorde: maior carga já feita no exercício, batida hoje.
      for (const l of feitas.sort((a, b) => (b.carga_kg ?? 0) - (a.carga_kg ?? 0))) {
        const { data: ant } = await supabase.from('sessao_series').select('carga_kg').eq('exercicio_id', l.exercicio_id).eq('concluida', true).neq('sessao_id', sessaoId).order('carga_kg', { ascending: false }).limit(1);
        if (ant?.length && Number(l.carga_kg) > Number(ant[0].carga_kg)) { setRecorde(`${l.exercicios.nome}, ${fmtKg(Number(l.carga_kg))} × ${l.reps}`); break; }
      }

      if (s.treino_id) {
        const itens = await itensDoTreino(s.treino_id);
        const dur = sa?.serie.duracao_ciclo_semanas ?? 8;
        const alivio = posicaoCiclo(sa?.serie.inicio ?? null, dur).semanaCiclo === dur - 1; // próxima semana é a última do ciclo
        setProx(await Promise.all(itens.map(async (i) => {
          const h = await historicoExercicio(i.exercicio.id);
          const sg = sugerirCarga(h, { min: i.reps_min, max: i.reps_max, series: i.series }, i.exercicio.incremento_kg, { alivio });
          return { nome: i.exercicio.nome, carga: sg.carga, motivo: sg.motivo };
        })));
      }
    })();
  }, [sessaoId]);

  async function sair() {
    if (esforco) await supabase.from('sessoes').update({ esforco }).eq('id', sessaoId);
    router.replace('/hoje');
  }

  return (
    <Tela rodape={<Botao titulo="Voltar para Hoje" nivel="principal" grande onPress={sair} />}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', marginTop: 16 }}>
        <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: cor.goodSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Icone nome="check" cor={cor.good} tamanho={24} />
        </View>
        <T v="display" style={{ flex: 1 }}>{titulo}</T>
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Resumo rotulo="Duração" valor={dur} unidade="min" />
        <Resumo rotulo="Séries" valor={series.feitas} unidade={`de ${series.total}`} />
        <Resumo rotulo="Volume" valor={Math.round(volume).toLocaleString('pt-BR')} unidade="kg" />
      </View>
      {recorde ? (
        <Cartao style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Icone nome="trofeu" cor={cor.accentInk} />
          <T style={{ flex: 1, fontSize: 14 }}><Text style={{ fontFamily: fonte.sansSemi }}>Recorde: </Text>{recorde}</T>
        </Cartao>
      ) : null}
      <View style={{ gap: 4 }}>
        <T v="rotulo">No próximo treino</T>
        {pro ? prox.map((p, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: i < prox.length - 1 ? 1 : 0, borderBottomColor: cor.line }}>
            <T style={{ flex: 1, fontSize: 14 }}>{p.nome}</T>
            <Text style={{ fontFamily: fonte.displaySemi, fontSize: 17, color: p.motivo === 'subir' ? cor.accentInk : cor.inkMuted }}>{fmtKg(p.carga)}</Text>
            <Icone nome={p.motivo === 'subir' ? 'subir' : 'seta'} tamanho={16} cor={p.motivo === 'subir' ? cor.accentInk : cor.inkMuted} />
          </View>
        )) : (
          <Dica titulo={`${prox.filter((p) => p.motivo === 'subir').length || 'Alguns'} exercícios podem subir de carga.`} texto="Veja quanto subir em cada um."
            acao="Ver no Pro" nota="7 dias grátis" onAcao={() => router.push('/pro')} />
        )}
      </View>
      <Escala rotulo="Como foi o esforço? (1 leve, 5 no limite)" valor={esforco} onChange={setEsforco} />
    </Tela>
  );
}
