import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { seriesProntas, usuarioId } from '@/lib/dados';
import { cor } from '@/lib/tema';
import { Botao, Cartao, Chip, Segmento, T, Tela } from '@/components/ui';

type Pronta = { id: string; nome: string; descricao: string | null };

export default function Perguntas() {
  const [foco, setFoco] = useState('forca');
  const [exp, setExp] = useState<'comecando' | 'ate_1_ano' | 'mais_1_ano'>('ate_1_ano');
  const [dias, setDias] = useState(3);
  const [local, setLocal] = useState('academia');
  const [tempo, setTempo] = useState(60);
  const [semanas, setSemanas] = useState(8); // 0 = não sei
  const [prontas, setProntas] = useState<Pronta[]>([]);
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => { seriesProntas().then(setProntas); }, []);

  const sugestao = prontas.find((p) =>
    exp === 'comecando' || dias <= 2 ? p.nome.startsWith('Iniciante') : dias >= 3 && exp !== 'ate_1_ano' ? p.nome.startsWith('Ciclo ABC') : p.nome.startsWith('Corpo todo'));
  const serieId = escolhida ?? sugestao?.id ?? null;

  async function comecar() {
    if (!serieId) return;
    setSalvando(true); setErro(null);
    const uid = await usuarioId();
    await supabase.from('perfis').update({ foco, experiencia: exp, dias_semana: dias, local_treino: local, tempo_treino_min: tempo, semanas_ciclo_habitual: semanas || null }).eq('id', uid!);
    const { error } = await supabase.rpc('copiar_serie_pronta', { p_serie: serieId });
    setSalvando(false);
    if (error) { setErro('Não foi possível criar sua série agora. Tente de novo.'); return; }
    router.replace('/hoje');
  }

  return (
    <Tela rodape={<Botao titulo="Começar com essa série" nivel="principal" grande carregando={salvando} desativado={!serieId} onPress={comecar} />}>
      <T v="rotulo" style={{ marginTop: 16 }}>Passo 3 de 3</T>
      <View>
        <T v="display">Como você treina?</T>
        <T v="pequeno">Com isso sugerimos uma série pronta. Você muda tudo depois.</T>
      </View>
      <View style={{ gap: 8 }}>
        <T v="subtitulo">Seu foco agora</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {[['forca', 'Ganhar força'], ['massa', 'Ganhar massa'], ['condicionamento', 'Condicionamento'], ['voltar', 'Voltar a treinar']].map(([v, t]) =>
            <Chip key={v} titulo={t} ativo={foco === v} onPress={() => setFoco(v)} />)}
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <T v="subtitulo">Experiência na musculação</T>
        <Segmento opcoes={[{ v: 'comecando', t: 'Começando' }, { v: 'ate_1_ano', t: 'Até 1 ano' }, { v: 'mais_1_ano', t: 'Mais de 1 ano' }]} valor={exp} onChange={(v) => { setExp(v); setEscolhida(null); }} />
      </View>
      <View style={{ gap: 8 }}>
        <T v="subtitulo">Dias por semana</T>
        <Segmento opcoes={[2, 3, 4, 5, 6].map((n) => ({ v: n, t: String(n) }))} valor={dias} onChange={(v) => { setDias(v); setEscolhida(null); }} />
      </View>
      <View style={{ gap: 8 }}>
        <T v="subtitulo">Onde você treina</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {[['academia', 'Academia'], ['academia_pequena', 'Academia pequena'], ['casa', 'Em casa']].map(([v, t]) =>
            <Chip key={v} titulo={t} ativo={local === v} onPress={() => setLocal(v)} />)}
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <T v="subtitulo">Tempo por treino</T>
        <Segmento opcoes={[30, 45, 60, 75].map((n) => ({ v: n, t: `${n} min` }))} valor={tempo} onChange={setTempo} />
      </View>
      <View style={{ gap: 8 }}>
        <T v="subtitulo">Quantas semanas você costuma manter o mesmo treino?</T>
        <Segmento opcoes={[{ v: 4, t: '4' }, { v: 6, t: '6' }, { v: 8, t: '8' }, { v: 12, t: '12' }, { v: 0, t: 'Não sei' }]} valor={semanas} onChange={setSemanas} />
        <T v="pequeno">Só para entender sua rotina. Por enquanto, todo ciclo tem 8 semanas.</T>
      </View>
      <View style={{ gap: 8 }}>
        <T v="subtitulo">Série para começar</T>
        {prontas.map((p) => (
          <Cartao key={p.id} onPress={() => setEscolhida(p.id)} destaque={serieId === p.id} style={{ gap: 4, padding: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T v="subtitulo">{p.nome}</T>
              {sugestao?.id === p.id ? <T v="rotulo" style={{ color: cor.accentInk }}>Sugerida</T> : null}
            </View>
            {p.descricao ? <T v="pequeno">{p.descricao}</T> : null}
          </Cartao>
        ))}
        <T v="pequeno">Montar a própria série do zero chega em breve; por enquanto comece por uma pronta e ajuste depois.</T>
      </View>
      {erro ? <T style={{ color: cor.bad }}>{erro}</T> : null}
    </Tela>
  );
}
