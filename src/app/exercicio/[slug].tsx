import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { supabase } from '@/lib/supabase';
import type { Exercicio } from '@/lib/dados';
import { cor, raio } from '@/lib/tema';
import { Botao, Cabecalho, Carregando, Chip, T, Tela } from '@/components/ui';
import { Ilustracao } from '@/components/Ilustracao';

export default function Ficha() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [ex, setEx] = useState<Exercicio | null>(null);
  const [alts, setAlts] = useState<{ slug: string; nome: string }[]>([]);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('exercicios').select('*').eq('slug', slug).single();
      setEx(data as Exercicio);
      if (data) {
        const { data: a } = await supabase.from('exercicio_alternativas').select('alt:alternativa_id(slug, nome)').eq('exercicio_id', data.id);
        setAlts(((a ?? []) as any[]).map((x) => x.alt));
      }
    })();
  }, [slug]);

  if (!ex) return <Carregando />;
  return (
    <Tela>
      <Cabecalho titulo="" voltar={() => router.back()}
        direita={ex.busca_video ? <Botao nivel="discreto" titulo="Ver vídeo na web" onPress={() => Linking.openURL('https://www.youtube.com/results?search_query=' + encodeURIComponent(ex.busca_video!))} /> : undefined} />
      <View style={{ height: 210, borderRadius: raio.lg, backgroundColor: cor.surface2, overflow: 'hidden' }}>
        <Ilustracao gerador={ex.ilustracao?.gerador} />
      </View>
      {ex.ilustracao?.gerador ? <T v="rotulo">Vista lateral · em azul: {ex.musculos.slice(0, 2).join(' e ')}</T> : null}
      <View>
        <T v="display">{ex.nome}</T>
        <T v="pequeno">{ex.musculos.join(', ')}{ex.faixa_min ? ` · faixa padrão ${ex.faixa_min}–${ex.faixa_max} reps` : ''}</T>
      </View>
      {ex.passos.length ? (
        <View style={{ gap: 6 }}>
          <T v="subtitulo">Como fazer</T>
          {ex.passos.map((p, i) => <T key={i} style={{ fontSize: 14, lineHeight: 20 }}>{i + 1}. {p}</T>)}
        </View>
      ) : null}
      {ex.erros_comuns.length ? (
        <View style={{ gap: 6 }}>
          <T v="subtitulo">Erros comuns</T>
          {ex.erros_comuns.map((p, i) => <T key={i} style={{ fontSize: 14, lineHeight: 20 }}>• {p}</T>)}
        </View>
      ) : null}
      {alts.length ? (
        <View style={{ gap: 8 }}>
          <T v="subtitulo">Alternativas</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {alts.map((a) => <Chip key={a.slug} titulo={a.nome} onPress={() => router.push(`/exercicio/${a.slug}`)} />)}
          </View>
        </View>
      ) : null}
    </Tela>
  );
}
