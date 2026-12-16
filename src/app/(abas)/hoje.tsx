import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { aguaDe, checkinDe, ehPro, hojeISO, itensDoTreino, perfil, posicaoCiclo, registrarAgua, semaforoUltimos7, serieAtiva, treinoDoDia, type Checkin, type ItemTreino, type Treino } from '@/lib/dados';
import { dosesDoDia, desmarcarTomada, listarMedicamentos, marcarTomada, tomadasDoDia, type Medicamento, type Tomada } from '@/lib/medicamentos';
import { cor, fonte, texto } from '@/lib/tema';
import { Botao, Cartao, Dica, PontoSemaforo, T, Tela } from '@/components/ui';
import { Icone } from '@/components/Icone';

const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export default function Hoje() {
  const [ciclo, setCiclo] = useState({ semana: 1, ciclo: 1, semanaCiclo: 1, duracao: 8 });
  const [checkin, setCheckin] = useState<Checkin | null>(null);
  const [treino, setTreino] = useState<{ treino: Treino; hoje: boolean; emDias?: number } | null>(null);
  const [itens, setItens] = useState<ItemTreino[]>([]);
  const [agua, setAgua] = useState(0);
  const [meta, setMeta] = useState(2500);
  const [semanaLeve, setSemanaLeve] = useState(false);
  const [pro, setPro] = useState(false);
  const [dicaFechada, setDicaFechada] = useState(false);
  const [doses, setDoses] = useState<{ med: Medicamento; hora: string; previsto: string; tomada?: Tomada }[]>([]);

  async function carregarDoses() {
    const hoje = hojeISO();
    const [meds, tomadas] = await Promise.all([listarMedicamentos(), tomadasDoDia(hoje)]);
    setDoses(dosesDoDia(meds, hoje).map((d) => ({
      ...d,
      tomada: tomadas.find((t) => t.medicamento_id === d.med.id && t.previsto_para && new Date(t.previsto_para).getTime() === new Date(d.previsto).getTime()),
    })));
  }

  async function alternarDose(d: (typeof doses)[number]) {
    if (d.tomada) await desmarcarTomada(d.tomada.id);
    else await marcarTomada(d.med.id, d.previsto);
    await carregarDoses();
  }

  useFocusEffect(useCallback(() => {
    (async () => {
      const [s, c, a, p, sem, isPro] = await Promise.all([serieAtiva(), checkinDe(hojeISO()), aguaDe(hojeISO()), perfil(), semaforoUltimos7(), ehPro()]);
      if (s) {
        setCiclo(posicaoCiclo(s.serie.inicio, s.serie.duracao_ciclo_semanas));
        const td = treinoDoDia(s.treinos);
        setTreino(td);
        if (td) setItens(await itensDoTreino(td.treino.id));
      }
      setCheckin(c); setAgua(a); setMeta(p?.meta_agua_ml ?? 2500); setPro(isPro);
      const am = sem.filter((x) => x.semaforo === 'amarelo').length, vm = sem.filter((x) => x.semaforo === 'vermelho').length;
      setSemanaLeve(am >= 3 || vm >= 2);
      await carregarDoses();
    })();
  }, []));

  const d = new Date();
  const alivio = ciclo.semanaCiclo === ciclo.duracao;

  async function copo(ml: number) {
    setAgua((x) => x + ml);
    await registrarAgua(ml);
  }

  return (
    <Tela>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 8 }}>
        <View>
          <T v="pequeno">{cap(DIAS[d.getDay()])}, {d.getDate()} de {MESES[d.getMonth()]}</T>
          <T v="display">Hoje</T>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <T v="rotulo">Ciclo {ciclo.ciclo} · semana</T>
          <Text style={texto.numero}><Text style={{ color: cor.accentInk }}>{ciclo.semanaCiclo}</Text> de {ciclo.duracao}</Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 4 }} accessibilityLabel={`Semana ${ciclo.semanaCiclo} de ${ciclo.duracao} do ciclo`}>
        {Array.from({ length: ciclo.duracao }, (_, i) => <View key={i} style={{ flex: 1, height: 6, borderRadius: 6, backgroundColor: i < ciclo.semanaCiclo ? cor.accent : cor.line }} />)}
      </View>
      {alivio ? <T v="pequeno">Última semana do ciclo: alívio. As sugestões de carga ficam 10% mais leves.</T> : null}

      <Cartao onPress={() => router.push('/checkin')} style={{ flexDirection: 'row', alignItems: 'center' }}>
        <PontoSemaforo valor={checkin?.semaforo ?? null} />
        <View style={{ flex: 1 }}>
          <T v="subtitulo">{checkin ? `Check-in feito: ${checkin.semaforo === 'verde' ? 'dia bom' : checkin.semaforo === 'amarelo' ? 'dia de atenção' : 'sugestão de não treinar'}` : 'Check-in do dia'}</T>
          <T v="pequeno">{checkin ? resumoCheckin(checkin) : 'Leva 1 minuto. Sono, energia e como você está.'}</T>
        </View>
        <Icone nome="seta" cor={cor.inkMuted} />
      </Cartao>

      {semanaLeve && !dicaFechada ? (
        <Dica icone="lua" titulo="Semana leve?" texto="Foram vários dias de atenção nos últimos 7. Dá para treinar com 10% menos carga e uma série a menos até domingo."
          acao={pro ? 'Aceitar semana leve' : 'Ver no Pro'} nota={pro ? undefined : '7 dias grátis'}
          onAcao={() => (pro ? setDicaFechada(true) : router.push('/pro'))} onFechar={() => setDicaFechada(true)} />
      ) : null}

      {treino ? (
        <Cartao>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T v="rotulo">{treino.hoje ? 'Treino de hoje' : treino.emDias === 1 ? 'Próximo treino, amanhã' : 'Próximo treino'}</T>
            <T v="pequeno">{itens.length} exercícios</T>
          </View>
          <T v="titulo">Treino {treino.treino.letra} · {treino.treino.nome}</T>
          <View style={{ gap: 6 }}>
            {itens.slice(0, 3).map((i) => (
              <View key={i.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <T style={{ fontSize: 14 }}>{i.exercicio.nome}</T>
                <Text style={{ fontFamily: fonte.displaySemi, fontSize: 16, color: cor.inkMuted }}>{i.series} × {i.reps_min}–{i.reps_max}</Text>
              </View>
            ))}
            {itens.length > 3 ? <T v="pequeno">e mais {itens.length - 3}</T> : null}
          </View>
          <Botao titulo={treino.hoje ? 'Iniciar treino' : 'Treinar mesmo assim'} nivel="principal" grande onPress={() => router.push(`/modo-treino/${treino.treino.id}`)} />
        </Cartao>
      ) : (
        <Cartao><T>Nenhuma série ativa.</T><Botao titulo="Escolher série" onPress={() => router.push('/perguntas')} /></Cartao>
      )}

      {doses.length ? (
        <Cartao style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T v="rotulo">Medicamentos de hoje</T>
            <T v="pequeno">{doses.filter((d) => d.tomada).length} de {doses.length}</T>
          </View>
          {doses.map((d) => (
            <Pressable key={`${d.med.id}-${d.hora}`} onPress={() => alternarDose(d)} accessibilityRole="checkbox" accessibilityState={{ checked: !!d.tomada }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
              <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: d.tomada ? cor.accent : cor.lineStrong, backgroundColor: d.tomada ? cor.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                {d.tomada ? <T style={{ color: cor.onAccent, fontSize: 13, fontFamily: fonte.sansSemi }}>✓</T> : null}
              </View>
              <View style={{ flex: 1 }}>
                <T style={{ fontSize: 15, textDecorationLine: d.tomada ? 'line-through' : 'none', color: d.tomada ? cor.inkMuted : cor.ink }}>{d.med.nome}{d.med.dose_texto ? ` · ${d.med.dose_texto}` : ''}</T>
              </View>
              <Text style={{ fontFamily: fonte.displaySemi, fontSize: 16, color: cor.inkMuted }}>{d.hora}</Text>
            </Pressable>
          ))}
          <Botao titulo="Gerenciar medicamentos" nivel="discreto" onPress={() => router.push('/medicamentos')} />
        </Cartao>
      ) : null}

      <Cartao style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icone nome="agua" tamanho={16} cor={cor.inkMuted} /><T v="rotulo">Água</T>
        </View>
        <Text style={texto.numero}>{fmtL(agua)} <Text style={[texto.pequeno, { fontFamily: fonte.sansMedium }]}>de {fmtL(meta)} L</Text></Text>
        <View style={{ height: 6, borderRadius: 6, backgroundColor: cor.line }}>
          <View style={{ width: `${Math.min(100, (agua / meta) * 100)}%`, height: 6, borderRadius: 6, backgroundColor: cor.accent }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable onPress={() => copo(250)} style={btnAgua}><T style={{ fontSize: 14, fontFamily: fonte.sansSemi }}>+ Copo 250 ml</T></Pressable>
          <Pressable onPress={() => copo(500)} style={btnAgua}><T style={{ fontSize: 14, fontFamily: fonte.sansSemi }}>+ Garrafa 500 ml</T></Pressable>
        </View>
      </Cartao>
    </Tela>
  );
}

const btnAgua = { flex: 1, height: 36, borderRadius: 10, borderWidth: 1, borderColor: cor.lineStrong, alignItems: 'center' as const, justifyContent: 'center' as const };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const fmtL = (ml: number) => (ml / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
function resumoCheckin(c: Checkin) {
  const p: string[] = [];
  if (c.sono_h != null) p.push(`Sono ${String(c.sono_h).replace('.', ',')} h`);
  if (c.energia != null) p.push(`energia ${c.energia} de 5`);
  if (c.peso_kg != null) p.push(`${String(c.peso_kg).replace('.', ',')} kg`);
  return p.join(' · ') || 'Toque para editar';
}
