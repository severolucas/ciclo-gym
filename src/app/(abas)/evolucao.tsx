import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { supabase } from '@/lib/supabase';
import { ehPro, hojeISO, perfil, semaforoUltimos7, sessoesDaSemana, usuarioId, type Semaforo } from '@/lib/dados';
import { listarMedidas, type MedidaRegistrada } from '@/lib/medidas';
import { cor, fonte, texto } from '@/lib/tema';
import { Botao, Cartao, Dica, PontoSemaforo, Resumo, Segmento, T, Tela } from '@/components/ui';

type Medida = 'peso_kg' | 'cintura_cm' | 'sono_h' | 'fc_repouso';
const MEDIDAS: { v: Medida; t: string; u: string }[] = [
  { v: 'peso_kg', t: 'Peso', u: 'kg' }, { v: 'cintura_cm', t: 'Cintura', u: 'cm' }, { v: 'sono_h', t: 'Sono', u: 'h' }, { v: 'fc_repouso', t: 'FC', u: 'bpm' },
];
const LETRAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

export default function Evolucao() {
  const [treinos, setTreinos] = useState(0);
  const [meta, setMeta] = useState(3);
  const [sem7, setSem7] = useState<{ data: string; semaforo: Semaforo }[]>([]);
  const [medida, setMedida] = useState<Medida>('peso_kg');
  const [serie, setSerie] = useState<{ data: string; v: number }[]>([]);
  const [pro, setPro] = useState(false);
  const [medicoes, setMedicoes] = useState<MedidaRegistrada[]>([]);

  useFocusEffect(useCallback(() => {
    (async () => {
      const [ss, p, s7, isPro, uid] = await Promise.all([sessoesDaSemana(), perfil(), semaforoUltimos7(), ehPro(), usuarioId()]);
      setTreinos(ss.length); setMeta(p?.dias_semana ?? 3); setSem7(s7); setPro(isPro);
      if (uid) setMedicoes(await listarMedidas(uid).catch(() => []));
    })();
  }, []));

  useFocusEffect(useCallback(() => {
    const d = new Date(); d.setDate(d.getDate() - 56);
    const inicio = hojeISO(d);
    const dosCheckins = supabase.from('checkins').select(`data, ${medida}`).gte('data', inicio).not(medida, 'is', null).is('deleted_at', null).order('data')
      .then(({ data }) => ((data ?? []) as any[]).map((r) => ({ data: r.data as string, v: Number(r[medida]) })));
    // Valores guardados do Health Connect (peso, FC em repouso, sono). O check-in do dia, quando existe, tem prioridade.
    const tipoSaude = medida === 'cintura_cm' ? null : medida;
    const dosHealth = tipoSaude
      ? supabase.from('saude_leituras').select('data, valor').eq('tipo', tipoSaude).gte('data', inicio).is('deleted_at', null).order('data')
        .then(({ data }) => ((data ?? []) as any[]).map((r) => ({ data: r.data as string, v: Number(r.valor) })))
      : Promise.resolve([] as { data: string; v: number }[]);
    Promise.all([dosCheckins, dosHealth]).then(([a, b]) => {
      const mapa = new Map<string, number>();
      for (const x of b) mapa.set(x.data, x.v);
      for (const x of a) mapa.set(x.data, x.v);
      setSerie([...mapa.entries()].sort(([p], [q]) => (p < q ? -1 : 1)).map(([data, v]) => ({ data, v })));
    });
  }, [medida]));

  const dias = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; });
  const u = MEDIDAS.find((m) => m.v === medida)!;
  const ult = serie.at(-1)?.v, pri = serie[0]?.v;

  return (
    <Tela>
      <T v="display" style={{ marginTop: 8 }}>Evolução</T>
      <Cartao>
        <T v="subtitulo">Esta semana</T>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <Resumo rotulo="Treinos" valor={treinos} unidade={`de ${meta}`} />
          <Resumo rotulo="Check-ins" valor={sem7.length} unidade="de 7" />
          <Resumo rotulo="Dias de atenção" valor={sem7.filter((s) => s.semaforo !== 'verde').length} />
        </View>
        <View style={{ gap: 6 }}>
          <T v="rotulo">Semáforo dos 7 dias</T>
          <View style={{ flexDirection: 'row' }}>
            {dias.map((d, i) => {
              const r = sem7.find((x) => x.data === hojeISO(d));
              return (
                <View key={i} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                  <T v="rotulo">{LETRAS[d.getDay()]}</T>
                  {r ? <PontoSemaforo valor={r.semaforo} /> : <View style={{ width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderStyle: 'dashed', borderColor: cor.lineStrong }} />}
                </View>
              );
            })}
          </View>
        </View>
      </Cartao>

      <Cartao>
        <Segmento opcoes={MEDIDAS.map((m) => ({ v: m.v, t: m.t }))} valor={medida} onChange={setMedida} />
        {serie.length ? (
          <>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
              <Text style={texto.numeroXl}>{String(ult).replace('.', ',')} <Text style={[texto.pequeno, { fontFamily: fonte.sansMedium, fontSize: 15 }]}>{u.u}</Text></Text>
              {serie.length > 1 ? <T v="pequeno">{(ult! - pri!) >= 0 ? '+' : '−'}{Math.abs(Math.round((ult! - pri!) * 10) / 10).toString().replace('.', ',')} {u.u} neste ciclo</T> : null}
            </View>
            <Grafico pontos={serie.map((x) => x.v)} />
          </>
        ) : <T v="pequeno">Ainda sem registros de {u.t.toLowerCase()}. Eles aparecem aqui a partir do check-in.</T>}
      </Cartao>

      <Cartao>
        <T v="subtitulo">Medidas</T>
        {medicoes.length === 0 ? (
          <T v="pequeno">Nenhuma medição ainda. Registre peso e medidas para acompanhar aqui.</T>
        ) : (
          medicoes.slice(0, 5).map((m) => (
            <View key={m.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 }}>
              <T v="pequeno">{new Date(m.data + 'T12:00:00').toLocaleDateString('pt-BR')} · {m.origem === 'personal' ? 'personal' : 'aluno'}</T>
              <T v="pequeno">{[m.peso_kg && `${m.peso_kg} kg`, m.cintura_cm && `cintura ${m.cintura_cm} cm`].filter(Boolean).join(' · ') || '—'}</T>
            </View>
          ))
        )}
        <Botao titulo="Registrar medidas" nivel="secundario" onPress={() => router.push('/ficha')} />
      </Cartao>

      {pro ? (
        <Cartao><T v="subtitulo">Cargas por exercício</T><T v="pequeno">Gráficos de carga, recordes e fechamento de ciclo chegam na próxima atualização.</T></Cartao>
      ) : (
        <Dica titulo="Cargas, recordes e fechamento de ciclo." texto="Veja o gráfico de cada exercício e o que mais evoluiu no ciclo." acao="Ver no Pro" nota="7 dias grátis" onAcao={() => router.push('/pro')} />
      )}
    </Tela>
  );
}

function Grafico({ pontos }: { pontos: number[] }) {
  const W = 320, H = 120, min = Math.min(...pontos), max = Math.max(...pontos), faixa = max - min || 1;
  const xy = pontos.map((v, i) => [pontos.length === 1 ? W / 2 : 8 + (i * (W - 16)) / (pontos.length - 1), 10 + ((max - v) / faixa) * (H - 20)]);
  return (
    <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} accessibilityLabel={`Gráfico de ${pontos.length} registros`}>
      <Line x1={0} y1={10} x2={W} y2={10} stroke={cor.line} />
      <Line x1={0} y1={H - 10} x2={W} y2={H - 10} stroke={cor.line} />
      <SvgText x={0} y={8} fontSize={10} fill={cor.inkMuted}>{String(max).replace('.', ',')}</SvgText>
      <SvgText x={0} y={H - 1} fontSize={10} fill={cor.inkMuted}>{String(min).replace('.', ',')}</SvgText>
      <Polyline points={xy.map((p) => p.join(',')).join(' ')} fill="none" stroke={cor.accent} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      <Circle cx={xy.at(-1)![0]} cy={xy.at(-1)![1]} r={4.5} fill={cor.accent} />
    </Svg>
  );
}
