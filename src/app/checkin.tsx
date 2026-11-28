import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { SINTOMAS_ALERTA, checkinDe, hojeISO, salvarCheckin, sugerirSemaforo, type Semaforo } from '@/lib/dados';
import { cor } from '@/lib/tema';
import { Botao, Cabecalho, Campo, Cartao, Chip, Escala, SeletorSemaforo, T, Tela } from '@/components/ui';
import { Icone } from '@/components/Icone';

const SINTOMAS = ['Nenhum', 'Náusea', 'Dor de cabeça', 'Cansaço', ...SINTOMAS_ALERTA];
const num = (s: string) => (s.trim() === '' ? null : Number(s.replace(',', '.')));
const txt = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','));

export default function CheckinTela() {
  const [peso, setPeso] = useState('');
  const [cintura, setCintura] = useState('');
  const [fc, setFc] = useState('');
  const [sono, setSono] = useState('');
  const [qual, setQual] = useState<number | null>(null);
  const [energia, setEnergia] = useState<number | null>(null);
  const [sintomas, setSintomas] = useState<string[]>(['Nenhum']);
  const [obs, setObs] = useState('');
  const [semaforo, setSemaforo] = useState<Semaforo | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    checkinDe(hojeISO()).then((c) => {
      if (!c) return;
      setPeso(txt(c.peso_kg)); setCintura(txt(c.cintura_cm)); setFc(txt(c.fc_repouso)); setSono(txt(c.sono_h));
      setQual(c.sono_qualidade ?? null); setEnergia(c.energia ?? null); setSintomas(c.sintomas?.length ? c.sintomas : ['Nenhum']);
      setObs(c.observacoes ?? ''); setSemaforo(c.semaforo);
    });
  }, []);

  const sugerido = useMemo(() => sugerirSemaforo({ sono_h: num(sono), sono_qualidade: qual, energia, sintomas }), [sono, qual, energia, sintomas]);
  const alerta = sintomas.some((s) => SINTOMAS_ALERTA.includes(s));

  function alternar(s: string) {
    if (s === 'Nenhum') return setSintomas(['Nenhum']);
    setSintomas((xs) => {
      const sem = xs.filter((x) => x !== 'Nenhum');
      const novo = sem.includes(s) ? sem.filter((x) => x !== s) : [...sem, s];
      return novo.length ? novo : ['Nenhum'];
    });
  }

  async function salvar() {
    setSalvando(true); setErro(null);
    const { error } = await salvarCheckin({
      data: hojeISO(), semaforo: semaforo ?? sugerido, semaforo_sugerido: sugerido,
      peso_kg: num(peso), cintura_cm: num(cintura), fc_repouso: num(fc), sono_h: num(sono), sono_qualidade: qual, energia,
      sintomas: sintomas.filter((s) => s !== 'Nenhum'), observacoes: obs.trim() || null,
    });
    setSalvando(false);
    if (error) { setErro('Não foi possível salvar. Confira os números e a internet.'); return; }
    router.back();
  }

  return (
    <Tela rodape={<Botao titulo="Salvar check-in" nivel="principal" grande carregando={salvando} onPress={salvar} />}>
      <Cabecalho titulo="Check-in do dia" subtitulo="Só o semáforo é obrigatório" voltar={() => router.back()} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Campo rotulo="Peso (kg)" value={peso} onChangeText={setPeso} keyboardType="decimal-pad" placeholder="—" />
        <Campo rotulo="Cintura (cm)" value={cintura} onChangeText={setCintura} keyboardType="decimal-pad" placeholder="—" />
        <Campo rotulo="FC repouso" value={fc} onChangeText={setFc} keyboardType="number-pad" placeholder="—" />
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
        <Campo rotulo="Sono (horas)" value={sono} onChangeText={setSono} keyboardType="decimal-pad" placeholder="—" style={{ flexGrow: 0, flexShrink: 0, flexBasis: 104 }} />
        <View style={{ flex: 1 }}><Escala rotulo="Qualidade do sono" valor={qual} onChange={setQual} /></View>
      </View>
      <Escala rotulo="Energia" valor={energia} onChange={setEnergia} />
      <View style={{ gap: 6 }}>
        <T v="rotulo">Efeitos colaterais ou sintomas</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {SINTOMAS.map((s) => <Chip key={s} titulo={s} ativo={sintomas.includes(s)} onPress={() => alternar(s)} />)}
        </View>
      </View>
      {alerta ? (
        <View style={{ flexDirection: 'row', gap: 8, backgroundColor: cor.badSoft, borderRadius: 10, padding: 12 }}>
          <Icone nome="alerta" cor={cor.bad} />
          <T style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>Esse sintoma pede atenção. Procure atendimento médico; não treine hoje.</T>
        </View>
      ) : null}
      <Cartao>
        <View>
          <T v="subtitulo">Como está o dia?</T>
          <T v="pequeno">Sugestão pelas respostas: {sugerido}</T>
        </View>
        <SeletorSemaforo valor={semaforo ?? sugerido} onChange={setSemaforo} />
      </Cartao>
      <Campo rotulo="Observações" value={obs} onChangeText={setObs} placeholder="Opcional" />
      <View style={{ flexDirection: 'row', gap: 8, backgroundColor: cor.surface2, borderRadius: 10, padding: 12 }}>
        <Icone nome="info" tamanho={16} cor={cor.inkMuted} />
        <T v="pequeno" style={{ flex: 1 }}>Tontura forte, vômito, sinais de desidratação ou dor lombar ou no flanco: procure atendimento médico. O app não avalia sintomas.</T>
      </View>
      {erro ? <T style={{ color: cor.bad }}>{erro}</T> : null}
    </Tela>
  );
}
