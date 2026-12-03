import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { DURACOES_CICLO, ehPro } from '@/lib/dados';
import { DIAS_CURTOS } from '@/lib/medicamentos';
import { erroDoRascunho, getRascunho, MAX_TREINOS, novoTreino, salvarSerie, setRascunho, type ItemRascunho, type Rascunho } from '@/lib/montagem';
import { cor } from '@/lib/tema';
import { Botao, Cabecalho, Campo, Cartao, Chip, T, Tela } from '@/components/ui';

export default function MontarSerie() {
  const [pro, setPro] = useState<boolean | null>(null);
  const [r, setR] = useState<Rascunho>({ nome: '', treinos: [] });
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useFocusEffect(useCallback(() => {
    (async () => {
      setPro(await ehPro());
      setR(getRascunho());
    })();
  }, []));

  function atualizar(novo: Rascunho) {
    setR(novo);
    setRascunho(novo);
  }

  function editarTreino(i: number, mudanca: Partial<Rascunho['treinos'][number]>) {
    atualizar({ ...r, treinos: r.treinos.map((t, j) => (j === i ? { ...t, ...mudanca } : t)) });
  }

  function alternarDia(i: number, d: number) {
    const t = r.treinos[i];
    const dias = t.dias.includes(d) ? t.dias.filter((x) => x !== d) : [...t.dias, d].sort();
    editarTreino(i, { dias });
  }

  function editarItem(i: number, j: number, mudanca: Partial<ItemRascunho>) {
    const itens = r.treinos[i].itens.map((it, k) => (k === j ? { ...it, ...mudanca } : it));
    editarTreino(i, { itens });
  }

  function removerItem(i: number, j: number) {
    editarTreino(i, { itens: r.treinos[i].itens.filter((_, k) => k !== j) });
  }

  function removerTreino(i: number) {
    atualizar({ ...r, treinos: r.treinos.filter((_, k) => k !== i) });
  }

  async function salvar(ativar: boolean) {
    const e = erroDoRascunho(r);
    if (e) return setErro(e);
    setSalvando(true);
    try {
      await salvarSerie(r, ativar);
      setRascunho({ nome: '', treinos: [] });
      router.replace(ativar ? '/hoje' : '/treino');
    } catch {
      setErro('Não consegui salvar a série. Tente de novo.');
    } finally {
      setSalvando(false);
    }
  }

  if (pro === null) return <Tela><Cabecalho titulo="Montar série" voltar={() => router.back()} /></Tela>;

  if (!pro) {
    return (
      <Tela>
        <Cabecalho titulo="Montar série" voltar={() => router.back()} />
        <Cartao destaque style={{ gap: 10 }}>
          <T v="titulo">Montar a sua série é do Ciclo Gym Pro</T>
          <T v="pequeno">Monte treinos do zero, escolha exercícios e defina séries e repetições. No plano grátis você continua usando as séries prontas.</T>
          <Botao titulo="Ver o Ciclo Gym Pro" nivel="principal" grande onPress={() => router.push('/pro')} />
        </Cartao>
      </Tela>
    );
  }

  return (
    <Tela rodape={
      <View style={{ gap: 8 }}>
        <Botao titulo="Salvar e usar agora" nivel="principal" grande carregando={salvando} desativado={salvando} onPress={() => salvar(true)} />
        <Botao titulo="Salvar sem usar" nivel="secundario" desativado={salvando} onPress={() => salvar(false)} />
      </View>
    }>
      <Cabecalho titulo="Montar série" voltar={() => router.back()} />

      <Campo rotulo="Nome da série" value={r.nome} onChangeText={(nome) => atualizar({ ...r, nome })} placeholder="Ex.: Minha série de força" maxLength={40} />

      <View style={{ gap: 6 }}>
        <T v="rotulo">Duração de cada ciclo (semanas)</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {DURACOES_CICLO.map((n) => <Chip key={n} titulo={`${n} semanas`} ativo={(r.duracao ?? 8) === n} onPress={() => atualizar({ ...r, duracao: n })} />)}
        </View>
      </View>

      {r.treinos.map((t, i) => (
        <Cartao key={i} style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
            <Campo rotulo={`Treino ${String.fromCharCode(65 + i)}`} value={t.nome} onChangeText={(nome) => editarTreino(i, { nome })} placeholder="Ex.: Peito e tríceps" maxLength={30} />
            <Botao titulo="Remover" nivel="discreto" onPress={() => removerTreino(i)} />
          </View>

          <View style={{ gap: 6 }}>
            <T v="rotulo">Dias da semana (opcional)</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {DIAS_CURTOS.map((d, k) => <Chip key={d} titulo={d} ativo={t.dias.includes(k)} onPress={() => alternarDia(i, k)} />)}
            </View>
          </View>

          <View style={{ gap: 10 }}>
            {t.itens.map((it, j) => (
              <View key={`${it.exercicio.id}-${j}`} style={{ gap: 6, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: cor.line }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <T v="subtitulo" style={{ flex: 1 }}>{it.exercicio.nome}</T>
                  <Pressable onPress={() => removerItem(i, j)} accessibilityRole="button" accessibilityLabel={`Remover ${it.exercicio.nome}`} style={{ padding: 6 }}>
                    <T v="pequeno" style={{ color: cor.bad }}>Remover</T>
                  </Pressable>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Campo rotulo="Séries" value={String(it.series)} keyboardType="number-pad" onChangeText={(v) => editarItem(i, j, { series: Number(v.replace(/\D/g, '')) || 0 })} />
                  <Campo rotulo="Reps mín." value={String(it.repsMin)} keyboardType="number-pad" onChangeText={(v) => editarItem(i, j, { repsMin: Number(v.replace(/\D/g, '')) || 0 })} />
                  <Campo rotulo="Reps máx." value={String(it.repsMax)} keyboardType="number-pad" onChangeText={(v) => editarItem(i, j, { repsMax: Number(v.replace(/\D/g, '')) || 0 })} />
                </View>
              </View>
            ))}
          </View>

          <Botao titulo="Adicionar exercícios" nivel="secundario" onPress={() => router.push({ pathname: '/montar/exercicios', params: { treino: String(i) } })} />
        </Cartao>
      ))}

      {r.treinos.length < MAX_TREINOS ? (
        <Botao titulo="Adicionar treino" nivel="secundario" onPress={() => atualizar({ ...r, treinos: [...r.treinos, novoTreino()] })} />
      ) : null}

      {erro ? <T v="pequeno" style={{ color: cor.bad }}>{erro}</T> : null}
      <T v="pequeno">Dica: deixe a faixa de repetições como você treina. A sugestão de carga do Pro usa essa faixa.</T>
    </Tela>
  );
}
