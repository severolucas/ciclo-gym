import { useCallback, useState } from 'react';
import { Alert, Platform, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { DIAS_CURTOS, excluirMedicamento, horasValidas, listarMedicamentos, salvarMedicamento, type Frequencia, type Medicamento } from '@/lib/medicamentos';
import { Botao, Cabecalho, Campo, Cartao, Chip, Segmento, T, Tela } from '@/components/ui';

type Rascunho = { id?: string; nome: string; dose: string; frequencia: Frequencia; dias: number[]; horarios: string; lembrete: boolean };

const VAZIO: Rascunho = { nome: '', dose: '', frequencia: 'diaria', dias: [1, 2, 3, 4, 5], horarios: '08:00', lembrete: true };

export default function Medicamentos() {
  const [lista, setLista] = useState<Medicamento[]>([]);
  const [form, setForm] = useState<Rascunho | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useFocusEffect(useCallback(() => {
    listarMedicamentos().then(setLista);
  }, []));

  function editar(m: Medicamento) {
    setErro(null);
    setForm({ id: m.id, nome: m.nome, dose: m.dose_texto ?? '', frequencia: m.frequencia, dias: m.dias_semana, horarios: m.horarios.join(', '), lembrete: m.lembrete });
  }

  function alternarDia(d: number) {
    if (!form) return;
    const dias = form.dias.includes(d) ? form.dias.filter((x) => x !== d) : [...form.dias, d].sort();
    setForm({ ...form, dias });
  }

  async function salvar() {
    if (!form) return;
    const horarios = horasValidas(form.horarios);
    if (!form.nome.trim()) return setErro('Informe o nome do medicamento.');
    if (!horarios) return setErro('Horários no formato 08:00, 20:00 (separados por vírgula).');
    if (form.frequencia === 'dias_especificos' && !form.dias.length) return setErro('Escolha pelo menos um dia da semana.');
    setSalvando(true);
    const { error } = await salvarMedicamento({
      id: form.id, nome: form.nome, dose_texto: form.dose, frequencia: form.frequencia,
      dias_semana: form.dias, horarios, lembrete: form.lembrete,
    });
    setSalvando(false);
    if (error) return setErro('Não consegui salvar. Tente de novo.');
    setForm(null);
    setLista(await listarMedicamentos());
  }

  function excluir(m: Medicamento) {
    const ir = async () => { await excluirMedicamento(m.id); setLista(await listarMedicamentos()); };
    if (Platform.OS === 'web') { if (confirm(`Excluir ${m.nome}?`)) ir(); return; }
    Alert.alert(`Excluir ${m.nome}?`, 'Os registros de doses já tomadas são mantidos.', [{ text: 'Cancelar', style: 'cancel' }, { text: 'Excluir', style: 'destructive', onPress: ir }]);
  }

  return (
    <Tela rodape={form ? (
      <View style={{ gap: 8 }}>
        <Botao titulo="Salvar" nivel="principal" grande carregando={salvando} onPress={salvar} />
        <Botao titulo="Cancelar" nivel="discreto" onPress={() => { setForm(null); setErro(null); }} />
      </View>
    ) : (
      <Botao titulo="Adicionar medicamento" nivel="principal" grande onPress={() => { setErro(null); setForm(VAZIO); }} />
    )}>
      <Cabecalho titulo="Medicamentos" voltar={() => router.back()} />
      <T v="pequeno">Registre o que você toma. O app mostra as doses do dia na tela Hoje. Não substitui a orientação do seu médico.</T>

      {form ? (
        <Cartao style={{ gap: 14 }}>
          <Campo rotulo="Nome" value={form.nome} onChangeText={(nome) => setForm({ ...form, nome })} placeholder="Ex.: Vitamina D" />
          <Campo rotulo="Dose (opcional)" value={form.dose} onChangeText={(dose) => setForm({ ...form, dose })} placeholder="Ex.: 1 comprimido" />
          <View style={{ gap: 6 }}>
            <T v="rotulo">Frequência</T>
            <Segmento<Frequencia>
              opcoes={[{ v: 'diaria', t: 'Todo dia' }, { v: 'dias_especificos', t: 'Dias da semana' }]}
              valor={form.frequencia}
              onChange={(frequencia) => setForm({ ...form, frequencia })}
            />
          </View>
          {form.frequencia === 'dias_especificos' ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {DIAS_CURTOS.map((d, i) => <Chip key={d} titulo={d} ativo={form.dias.includes(i)} onPress={() => alternarDia(i)} />)}
            </View>
          ) : null}
          <Campo rotulo="Horários (ex.: 08:00, 20:00)" value={form.horarios} onChangeText={(horarios) => setForm({ ...form, horarios })} keyboardType="numbers-and-punctuation" />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Chip titulo={form.lembrete ? 'Lembrar nos horários: ligado' : 'Lembrar nos horários: desligado'} ativo={form.lembrete} onPress={() => setForm({ ...form, lembrete: !form.lembrete })} />
          </View>
          {erro ? <T v="pequeno" style={{ color: '#EF5A5F' }}>{erro}</T> : null}
        </Cartao>
      ) : null}

      {lista.length === 0 && !form ? <T v="pequeno">Nenhum medicamento cadastrado.</T> : null}

      {lista.map((m) => (
        <Cartao key={m.id} onPress={() => editar(m)} style={{ gap: 4 }}>
          <T v="titulo">{m.nome}</T>
          <T v="pequeno">
            {m.dose_texto ? `${m.dose_texto} · ` : ''}
            {m.frequencia === 'diaria' ? 'Todo dia' : m.dias_semana.map((d) => DIAS_CURTOS[d]).join(', ')}
            {' · '}{m.horarios.join(', ') || 'sem horário'}
          </T>
          <Botao titulo="Excluir" nivel="discreto" onPress={() => excluir(m)} />
        </Cartao>
      ))}
    </Tela>
  );
}
