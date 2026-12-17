import { useEffect, useRef, useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { supabase } from '@/lib/supabase';
import { ehPro, historicoExercicio, itensDoTreino, posicaoCiclo, salvarSessao, serieAtiva, type Exercicio, type ItemTreino } from '@/lib/dados';
import { arredondar, fmtKg, sugerirCarga, type Sugestao } from '@/lib/progressao';
import { cor, fonte, raio, texto } from '@/lib/tema';
import { Botao, Dica, T, s as ui } from '@/components/ui';
import { Icone } from '@/components/Icone';
import { cancelarDescanso, iniciarDescanso, pedirPermissaoDescanso } from '@/lib/descanso';
import { Ilustracao } from '@/components/Ilustracao';

type Linha = { carga: string; reps: string; feita: boolean; extra: boolean };
type Estado = { item: ItemTreino; ex: Exercicio; trocadoDe: Exercicio | null; sug: Sugestao; linhas: Linha[]; dicaFechada?: boolean };

const kg = (s: string) => (s.trim() === '' ? null : Number(s.replace(',', '.')));
const kgTxt = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','));

export default function ModoTreino() {
  const { treinoId } = useLocalSearchParams<{ treinoId: string }>();
  const [estado, setEstado] = useState<Estado[]>([]);
  const [idx, setIdx] = useState(0);
  const [pro, setPro] = useState(false);
  const [pos, setPos] = useState({ semana: 1, ciclo: 1, semanaCiclo: 1, duracao: 8 });
  const [nomeTreino, setNomeTreino] = useState('');
  const [descansoAte, setDescansoAte] = useState<number | null>(null);
  const [agora, setAgora] = useState(Date.now());
  const [trocando, setTrocando] = useState(false);
  const [alts, setAlts] = useState<{ ex: Exercicio; fator: number }[]>([]);
  const [salvando, setSalvando] = useState(false);
  const inicio = useRef(new Date());

  useEffect(() => {
    (async () => {
      const [itens, isPro, s, t] = await Promise.all([
        itensDoTreino(treinoId), ehPro(), serieAtiva(),
        supabase.from('treinos').select('letra, nome').eq('id', treinoId).single(),
      ]);
      const p = posicaoCiclo(s?.serie.inicio ?? null, s?.serie.duracao_ciclo_semanas ?? 8);
      setPos(p); setPro(isPro); setNomeTreino(t.data ? `Treino ${t.data.letra}` : 'Treino');
      const est = await Promise.all(itens.map(async (item) => montar(item, item.exercicio, null, p.semanaCiclo === p.duracao, isPro)));
      setEstado(est);
    })();
  }, [treinoId]);

  // Ao sair da tela, tira o timer da tela de bloqueio.
  useEffect(() => () => { cancelarDescanso().catch(() => {}); }, []);

  // Timer de descanso: atualiza a cada 250 ms e encerra sozinho, com vibração no fim.
  useEffect(() => {
    if (!descansoAte) return;
    const id = setInterval(() => {
      const t = Date.now();
      setAgora(t);
      if (t >= descansoAte) {
        setDescansoAte(null);
        cancelarDescanso().catch(() => {});
        if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    }, 250);
    return () => clearInterval(id);
  }, [descansoAte]);

  async function montar(item: ItemTreino, ex: Exercicio, trocadoDe: Exercicio | null, alivio: boolean, comPro: boolean, cargaEstimativa?: number | null): Promise<Estado> {
    const hist = await historicoExercicio(ex.id);
    const sug = sugerirCarga(hist, { min: item.reps_min, max: item.reps_max, series: item.series }, ex.incremento_kg, { alivio });
    // Grátis: a última carga; Pro: a sugestão.
    const inicial = cargaEstimativa ?? (comPro ? sug.carga : sug.ultima?.carga) ?? null;
    return { item, ex, trocadoDe, sug, linhas: Array.from({ length: item.series }, () => ({ carga: kgTxt(inicial), reps: '', feita: false, extra: false })) };
  }

  const atual = estado[idx];
  const restante = descansoAte ? Math.max(0, Math.ceil((descansoAte - agora) / 1000)) : 0;

  function atualizarLinha(i: number, campo: 'carga' | 'reps', v: string) {
    setEstado((e) => e.map((x, k) => (k !== idx ? x : { ...x, linhas: x.linhas.map((l, j) => (j === i ? { ...l, [campo]: v } : l)) })));
  }

  function marcar(i: number) {
    const l = atual.linhas[i];
    const feita = !l.feita;
    setEstado((e) => e.map((x, k) => {
      if (k !== idx) return x;
      const linhas = x.linhas.map((ll, j) => (j === i ? { ...ll, feita, reps: ll.reps || (feita ? String(x.item.reps_max) : ll.reps) } : ll));
      // carga da série seguinte acompanha a última feita
      if (feita && linhas[i + 1] && !linhas[i + 1].feita) linhas[i + 1] = { ...linhas[i + 1], carga: linhas[i + 1].carga || linhas[i].carga };
      return { ...x, linhas };
    }));
    if (feita) {
      if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const fim = Date.now() + atual.item.descanso_s * 1000;
      setAgora(Date.now());
      setDescansoAte(fim);
      pedirPermissaoDescanso().then(() => iniciarDescanso(fim, `${atual.ex.nome} · próxima série`)).catch(() => {});
    }
  }

  function serieExtra() {
    setEstado((e) => e.map((x, k) => (k !== idx ? x : { ...x, linhas: [...x.linhas, { carga: x.linhas.at(-1)?.carga ?? '', reps: '', feita: false, extra: true }] })));
  }

  async function abrirTroca() {
    const base = atual.trocadoDe ?? atual.ex;
    const { data } = await supabase.from('exercicio_alternativas').select('fator_carga, alt:alternativa_id(*)').eq('exercicio_id', base.id);
    setAlts(((data ?? []) as any[]).map((x) => ({ ex: x.alt as Exercicio, fator: Number(x.fator_carga) })));
    setTrocando(true);
  }

  async function trocar(alt: { ex: Exercicio; fator: number }) {
    setTrocando(false);
    const base = atual.trocadoDe ?? atual.ex;
    const cargaBase = kg(atual.linhas[0]?.carga ?? '') ?? atual.sug.ultima?.carga ?? null;
    const est = pro && cargaBase && alt.fator ? arredondar(cargaBase * alt.fator, alt.ex.incremento_kg ?? 2) : null;
    const novo = await montar(atual.item, alt.ex, base, pos.semanaCiclo === pos.duracao, pro, est);
    setEstado((e) => e.map((x, k) => (k === idx ? novo : x)));
  }

  async function concluir() {
    const feitas = estado.flatMap((e) => e.linhas.filter((l) => l.feita));
    if (!feitas.length) {
      Alert.alert('Nenhuma série marcada', 'Marque pelo menos uma série para salvar o treino.');
      return;
    }
    setSalvando(true);
    try {
      const id = await salvarSessao({
        treinoId, inicio: inicio.current, fim: new Date(), semana: pos.semana, ciclo: pos.ciclo, semanaCiclo: pos.semanaCiclo,
        series: estado.flatMap((e) => e.linhas.map((l, j) => ({
          exercicioId: e.ex.id, trocadoDe: e.trocadoDe?.id ?? null, numero: j + 1, carga: kg(l.carga), reps: kg(l.reps), concluida: l.feita, extra: l.extra,
        }))),
      });
      router.replace(`/concluido/${id}`);
    } catch {
      setSalvando(false);
      Alert.alert('Não foi possível salvar', 'Confira a internet e tente de novo. Seus números continuam aqui.');
    }
  }

  function sair() {
    const algo = estado.some((e) => e.linhas.some((l) => l.feita));
    if (!algo) return router.back();
    if (Platform.OS === 'web') { if (confirm('Sair sem salvar o treino?')) router.back(); return; }
    Alert.alert('Sair do treino?', 'As séries marcadas não serão salvas.', [{ text: 'Continuar treinando', style: 'cancel' }, { text: 'Sair', style: 'destructive', onPress: () => router.back() }]);
  }

  if (!atual) return <View style={{ flex: 1, backgroundColor: cor.bg }} />;
  const ultimoIdx = estado.length - 1;
  const proxima = atual.linhas.findIndex((l) => !l.feita);
  const todasFeitas = proxima === -1;
  const sug = atual.sug;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cor.bg }} edges={['top', 'bottom']}>
      <View style={{ paddingHorizontal: 16, paddingTop: 8, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Pressable onPress={sair} accessibilityRole="button" accessibilityLabel="Sair do treino" style={[ui.icoBtn, { marginLeft: -8 }]}><Icone nome="fechar" /></Pressable>
          <T v="pequeno" style={{ flex: 1 }}>{nomeTreino} · semana {pos.semanaCiclo} do ciclo {pos.ciclo}</T>
          <Text style={{ fontFamily: fonte.displaySemi, fontSize: 16, color: cor.inkMuted }}>Exercício {idx + 1} de {estado.length}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {estado.map((e, i) => (
            <Pressable key={i} onPress={() => setIdx(i)} style={{ flex: 1, height: 4, borderRadius: 4, backgroundColor: e.linhas.every((l) => l.feita) ? cor.accent : i === idx ? cor.accentInk : cor.line }} accessibilityLabel={`Ir para exercício ${i + 1}`} />
          ))}
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <Pressable onPress={() => router.push(`/exercicio/${atual.ex.slug}`)} style={{ width: 96, height: 88, borderRadius: raio.lg, backgroundColor: cor.surface2, overflow: 'hidden' }} accessibilityLabel="Ver como fazer">
            <Ilustracao gerador={atual.ex.ilustracao?.gerador} tamanho="mini" />
          </Pressable>
          <View style={{ flex: 1 }}>
            <T v="titulo">{atual.ex.nome}</T>
            <T v="pequeno">{atual.trocadoDe ? `No lugar de ${atual.trocadoDe.nome} · ` : ''}meta {atual.item.reps_min}–{atual.item.reps_max} reps · descanso {atual.item.descanso_s} s</T>
            <View style={{ flexDirection: 'row', marginLeft: -8 }}>
              <Botao nivel="discreto" titulo="Como fazer" onPress={() => router.push(`/exercicio/${atual.ex.slug}`)} />
              <Botao nivel="discreto" titulo="Trocar só hoje" icone="trocar" onPress={abrirTroca} />
            </View>
          </View>
        </View>

        {sug.ultima ? (
          <T style={{ fontSize: 14, color: cor.inkMuted }}>Última vez: <Text style={{ fontFamily: fonte.displaySemi, fontSize: 17, color: cor.ink }}>{sug.ultima.series} × {sug.ultima.reps} com {fmtKg(sug.ultima.carga)}</Text></T>
        ) : (
          <T v="pequeno">Primeira vez neste exercício: escolha uma carga que deixe 2 ou 3 repetições de sobra.</T>
        )}

        {sug.motivo === 'subir' && !atual.dicaFechada ? (
          pro ? <Dica titulo="Hora de subir." texto={`Você chegou ao topo da faixa em todas as séries. Sugestão hoje: ${fmtKg(sug.carga)}.`} onFechar={() => fechaDica()} />
            : <Dica titulo="Hora de subir." texto="Você completou todas as séries no topo da faixa." acao="Ver sugestão de carga" nota="7 dias grátis do Pro" onAcao={() => router.push('/pro')} onFechar={() => fechaDica()} />
        ) : null}
        {sug.motivo === 'aliviar' && pro ? <Dica icone="lua" titulo="Semana de alívio." texto={`Sugestão: ${fmtKg(sug.carga)}, 10% abaixo da última vez.`} /> : null}
        {sug.dica === 'estagnou' && !atual.dicaFechada ? (
          <Dica icone="info" titulo={`${atual.ex.nome} estagnou.`} texto={pro ? `Há 3 treinos sem chegar a ${atual.item.reps_min} repetições. Tente ${fmtKg(arredondar((sug.carga ?? 0) * 0.9, atual.ex.incremento_kg ?? 2.5))} e suba as repetições.` : 'Há 3 treinos na mesma carga sem chegar ao mínimo da faixa.'}
            acao={pro ? undefined : 'Ver o que fazer'} onAcao={() => router.push('/pro')} onFechar={() => fechaDica()} />
        ) : null}

        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <T v="rotulo" style={{ width: 28, textAlign: 'center' }}>Série</T>
            <T v="rotulo" style={{ flex: 1, textAlign: 'center' }}>kg</T>
            <T v="rotulo" style={{ flex: 1, textAlign: 'center' }}>Reps</T>
            <View style={{ width: 48 }} />
          </View>
          {atual.linhas.map((l, i) => {
            const vez = i === proxima;
            return (
              <View key={i} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                <Text style={{ width: 28, textAlign: 'center', fontFamily: fonte.displaySemi, fontSize: 18, color: cor.inkMuted }}>{l.extra ? '+' : i + 1}</Text>
                <TextInput value={l.carga} onChangeText={(v) => atualizarLinha(i, 'carga', v)} keyboardType="decimal-pad" placeholder="—" placeholderTextColor={cor.inkMuted}
                  accessibilityLabel={`Carga da série ${i + 1}`} style={[celula, vez && celulaVez, l.feita && { color: cor.inkMuted }]} />
                <TextInput value={l.reps} onChangeText={(v) => atualizarLinha(i, 'reps', v)} keyboardType="number-pad" placeholder={`${atual.item.reps_min}–${atual.item.reps_max}`} placeholderTextColor={cor.inkMuted}
                  accessibilityLabel={`Repetições da série ${i + 1}`} style={[celula, vez && celulaVez, l.feita && { color: cor.inkMuted }]} />
                <Pressable onPress={() => marcar(i)} accessibilityRole="button" accessibilityLabel={l.feita ? 'Série concluída' : 'Marcar série'} accessibilityState={{ checked: l.feita }}
                  style={{ width: 48, height: 48, borderRadius: raio.md, borderWidth: 1, borderColor: l.feita ? cor.good : cor.lineStrong, backgroundColor: l.feita ? cor.good : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                  <Icone nome="check" cor={l.feita ? cor.bg : cor.inkMuted} />
                </Pressable>
              </View>
            );
          })}
          <Botao nivel="discreto" titulo="Série extra (opcional)" icone="mais" onPress={serieExtra} style={{ alignSelf: 'flex-start', marginLeft: 28 }} />
        </View>

        {descansoAte ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: cor.surface, borderWidth: 1, borderColor: cor.line, borderRadius: raio.lg, padding: 12, paddingHorizontal: 16 }}>
            <Icone nome="timer" cor={cor.accentInk} />
            <View style={{ flex: 1 }}>
              <T v="rotulo">Descanso</T>
              <Text style={texto.numeroXl}>{Math.floor(restante / 60)}:{String(restante % 60).padStart(2, '0')}</Text>
            </View>
            <Botao titulo="+15 s" onPress={() => {
              const novo = (descansoAte ?? Date.now()) + 15000;
              setDescansoAte(novo);
              iniciarDescanso(novo, `${atual.ex.nome} · próxima série`).catch(() => {});
            }} style={{ height: 36, paddingHorizontal: 10 }} />
            <Botao titulo="Pular" onPress={() => { setDescansoAte(null); cancelarDescanso().catch(() => {}); }} style={{ height: 36, paddingHorizontal: 10 }} />
          </View>
        ) : null}
      </ScrollView>

      <View style={ui.rodape}>
        {!todasFeitas ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8, marginLeft: -8 }}>
            {idx > 0 ? <Botao nivel="discreto" titulo="Exercício anterior" onPress={() => irPara(idx - 1)} /> : <View />}
            {idx < ultimoIdx ? <Botao nivel="discreto" titulo="Pular este exercício" onPress={() => irPara(idx + 1)} /> : <View />}
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {idx > 0 && todasFeitas ? <Botao titulo="Anterior" onPress={() => irPara(idx - 1)} grande style={{ flex: 0 }} /> : null}
          {!todasFeitas ? (
            <Botao titulo={`Concluir série ${proxima + 1}`} nivel="principal" grande style={{ flex: 1 }} onPress={() => marcar(proxima)} />
          ) : idx < ultimoIdx ? (
            <Botao titulo="Próximo exercício" nivel="principal" grande style={{ flex: 1 }} onPress={() => irPara(idx + 1)} />
          ) : (
            <Botao titulo="Concluir treino" nivel="principal" grande style={{ flex: 1 }} carregando={salvando} onPress={concluir} />
          )}
        </View>
      </View>

      <Modal visible={trocando} transparent animationType="slide" onRequestClose={() => setTrocando(false)}>
        <Pressable style={{ flex: 1, backgroundColor: '#000a' }} onPress={() => setTrocando(false)} />
        <View style={{ backgroundColor: cor.surface, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 16, paddingBottom: 32, gap: 12 }}>
          <T v="titulo">Trocar só hoje</T>
          <T v="pequeno">No lugar de {(atual.trocadoDe ?? atual.ex).nome}. Sua série volta ao normal no próximo treino.</T>
          {alts.length ? alts.map((a) => (
            <Pressable key={a.ex.id} onPress={() => trocar(a)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: raio.md, borderWidth: 1, borderColor: cor.line, backgroundColor: cor.surface2 }}>
              <View style={{ flex: 1 }}><T v="subtitulo">{a.ex.nome}</T><T v="pequeno">{a.ex.musculos.slice(0, 2).join(', ')}</T></View>
              {pro ? (
                <Text style={{ fontFamily: fonte.displaySemi, fontSize: 18, color: cor.ink }}>
                  {a.fator && (kg(atual.linhas[0]?.carga ?? '') ?? atual.sug.ultima?.carga) ? '≈ ' + fmtKg(arredondar((kg(atual.linhas[0]?.carga ?? '') ?? atual.sug.ultima!.carga) * a.fator, a.ex.incremento_kg ?? 2)) : 'corpo'}
                </Text>
              ) : <Icone nome="cadeado" tamanho={16} cor={cor.inkMuted} />}
            </Pressable>
          )) : <T v="pequeno">Ainda não há alternativas cadastradas para este exercício.</T>}
          <T v="pequeno">{pro ? 'A carga é uma estimativa. Ajuste pela sensação na primeira série.' : 'A conversão de carga é do Pro; a troca é grátis.'}</T>
          <Botao titulo="Cancelar" nivel="discreto" onPress={() => setTrocando(false)} />
        </View>
      </Modal>
    </SafeAreaView>
  );

  function irPara(i: number) {
    setIdx(i);
    setDescansoAte(null);
    cancelarDescanso().catch(() => {});
  }

  function fechaDica() {
    setEstado((e) => e.map((x, k) => (k === idx ? { ...x, dicaFechada: true } : x)));
  }
}

const celula = {
  flex: 1, minWidth: 0, width: 0, height: 48, borderRadius: raio.md, borderWidth: 1, borderColor: cor.line, backgroundColor: cor.surface2, textAlign: 'center' as const,
  color: cor.ink, fontFamily: fonte.displaySemi, fontSize: 22,
};
const celulaVez = { borderColor: cor.accent, backgroundColor: cor.accentSoft };
