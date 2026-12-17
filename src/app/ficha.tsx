import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { usuarioId } from '@/lib/dados';
import {
  CAMPOS_MEDIDA,
  Medidas,
  lerFicha,
  registrarMedidas,
  salvarFicha,
} from '@/lib/medidas';
import { Botao, Cabecalho, Campo, Cartao, Segmento, T, Tela } from '@/components/ui';

// Todos os campos são opcionais. Texto vazio vira null.
function numero(texto: string): number | null {
  const n = Number(texto.replace(',', '.').trim());
  return texto.trim() && Number.isFinite(n) ? n : null;
}
const txt = (v: number | null | undefined) => (v == null ? '' : String(v).replace('.', ','));

export default function Ficha() {
  const { alunoId: alunoParam, modo } = useLocalSearchParams<{ alunoId?: string; modo?: string }>();
  const [alunoId, setAlunoId] = useState<string | null>(alunoParam ?? null);
  const [souAluno, setSouAluno] = useState(true);
  const [nome, setNome] = useState('');
  const [idade, setIdade] = useState('');
  const [altura, setAltura] = useState('');
  const [dias, setDias] = useState<number | null>(null);
  const [medidas, setMedidas] = useState<Record<keyof Medidas, string>>({
    peso_kg: '', cintura_cm: '', quadril_cm: '', braco_cm: '', coxa_cm: '',
  });
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);

  useEffect(() => {
    (async () => {
      const uid = await usuarioId();
      const alvo = alunoParam ?? uid;
      setAlunoId(alvo);
      setSouAluno(alvo === uid);
      if (!alvo) return;
      const f = await lerFicha(alvo).catch(() => null);
      if (f) {
        setNome(f.nome_completo ?? '');
        setIdade(txt(f.idade));
        setAltura(txt(f.altura_cm));
        setDias(f.dias_por_semana);
      }
    })();
  }, [alunoParam]);

  async function salvar() {
    if (!alunoId) return;
    setErro(null);
    setOcupado(true);
    try {
      await salvarFicha(alunoId, {
        nome_completo: nome.trim() || null,
        idade: numero(idade),
        altura_cm: numero(altura),
        dias_por_semana: dias,
      });
      const medidasNumericas: Medidas = {
        peso_kg: numero(medidas.peso_kg),
        cintura_cm: numero(medidas.cintura_cm),
        quadril_cm: numero(medidas.quadril_cm),
        braco_cm: numero(medidas.braco_cm),
        coxa_cm: numero(medidas.coxa_cm),
      };
      await registrarMedidas(alunoId, medidasNumericas);
      setSalvo(true);
    } catch {
      setErro('Não consegui salvar agora. Tente de novo.');
    } finally {
      setOcupado(false);
    }
  }

  if (salvo) {
    return (
      <Tela>
        <Cabecalho titulo="Salvo" />
        <Cartao>
          <T v="titulo">{souAluno ? 'Ficha salva' : 'Ficha do aluno salva'}</T>
          <T v="corpo">As medidas aparecem na tela Evolução.</T>
        </Cartao>
        <View style={{ marginTop: 16 }}>
          <Botao titulo="Voltar" nivel="principal" grande onPress={() => (souAluno && !modo ? router.replace('/') : router.back())} />
        </View>
      </Tela>
    );
  }

  return (
    <Tela rodape={
      <View style={{ gap: 8 }}>
        <Botao titulo="Salvar" nivel="principal" grande carregando={ocupado} onPress={salvar} />
        {souAluno && !modo ? <Botao titulo="Preencher depois" nivel="discreto" onPress={() => router.replace('/')} /> : null}
      </View>
    }>
      <Cabecalho
        titulo={souAluno ? 'Sua ficha' : 'Ficha do aluno'}
        subtitulo="Tudo é opcional. Preencha o que souber."
        voltar={() => router.back()}
      />

      <Cartao style={{ gap: 12 }}>
        <T v="subtitulo">Dados para montar a série</T>
        <Campo rotulo="Nome completo" value={nome} onChangeText={setNome} placeholder="Opcional" />
        <Campo rotulo="Idade" value={idade} onChangeText={setIdade} keyboardType="number-pad" placeholder="Opcional" />
        <Campo rotulo="Altura (cm)" value={altura} onChangeText={setAltura} keyboardType="decimal-pad" placeholder="Opcional" />
        <View style={{ gap: 6 }}>
          <T v="rotulo">Quantos dias por semana pretende treinar</T>
          <Segmento
            opcoes={[1, 2, 3, 4, 5, 6, 7].map((n) => ({ v: n, t: String(n) }))}
            valor={dias}
            onChange={setDias}
          />
        </View>
      </Cartao>

      <Cartao style={{ gap: 12, marginTop: 12 }}>
        <T v="subtitulo">Medidas de hoje</T>
        {CAMPOS_MEDIDA.map((c) => (
          <Campo
            key={c.chave}
            rotulo={c.rotulo}
            value={medidas[c.chave]}
            onChangeText={(v) => setMedidas((m) => ({ ...m, [c.chave]: v }))}
            keyboardType="decimal-pad"
            placeholder="Opcional"
          />
        ))}
        <T v="rotulo">Cada vez que salvar com alguma medida, o app guarda uma nova medição.</T>
      </Cartao>

      {erro ? <T v="rotulo" style={{ color: '#E06060', marginTop: 12 }}>{erro}</T> : null}
    </Tela>
  );
}
