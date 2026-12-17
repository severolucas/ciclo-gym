import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { aceitarConvite } from '@/lib/personal';
import { Botao, Cabecalho, Cartao, Chip, T, Tela } from '@/components/ui';

const OPCOES = [
  { tipo: 'compartilhar:treinos', rotulo: 'Meus treinos e cargas', ajuda: 'O personal vê o que você fez e monta seus treinos.' },
  { tipo: 'compartilhar:saude', rotulo: 'Meus check-ins de saúde', ajuda: 'Peso, cintura, sono, energia e FC de repouso. Medicamentos nunca são compartilhados.' },
];

export default function AceitarConvite() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const [logado, setLogado] = useState<boolean | null>(null);
  const [escolhidos, setEscolhidos] = useState<string[]>(['compartilhar:treinos']);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setLogado(!!data.session));
  }, []);

  function alternar(tipo: string) {
    setEscolhidos((atual) => (atual.includes(tipo) ? atual.filter((t) => t !== tipo) : [...atual, tipo]));
  }

  async function aceitar() {
    setErro(null);
    setOcupado(true);
    try {
      await aceitarConvite(String(token), escolhidos);
      setFeito(true);
    } catch (e: any) {
      const msg = String(e?.message ?? '');
      setErro(msg.includes('inválido') ? 'Esse convite não vale mais. Peça um novo ao seu personal.' : 'Não consegui aceitar agora. Tente de novo.');
    } finally {
      setOcupado(false);
    }
  }

  if (feito) {
    return (
      <Tela>
        <Cabecalho titulo="Pronto" />
        <Cartao>
          <T v="titulo">Você entrou como aluna</T>
          <T v="corpo">Seu personal já pode montar seus treinos. Você pode mudar o que compartilha a qualquer momento.</T>
        </Cartao>
        <View style={{ marginTop: 16 }}>
          <Botao titulo="Ir para o início" nivel="principal" grande onPress={() => router.replace('/')} />
        </View>
      </Tela>
    );
  }

  return (
    <Tela rodape={
      logado === false
        ? <Botao titulo="Entrar para aceitar" nivel="principal" grande onPress={() => router.push('/entrar')} />
        : <Botao titulo="Aceitar convite" nivel="principal" grande carregando={ocupado} desativado={logado !== true} onPress={aceitar} />
    }>
      <Cabecalho titulo="Convite do personal" subtitulo="Escolha o que você quer compartilhar" voltar={() => router.back()} />

      {logado === false ? (
        <T v="corpo" style={{ marginBottom: 12 }}>Entre na sua conta para aceitar o convite. Se não tiver conta, crie uma antes.</T>
      ) : null}

      {OPCOES.map((o) => (
        <Cartao key={o.tipo} style={{ marginBottom: 10 }}>
          <Chip titulo={o.rotulo} ativo={escolhidos.includes(o.tipo)} onPress={() => alternar(o.tipo)} />
          <T v="rotulo" style={{ marginTop: 8 }}>{o.ajuda}</T>
        </Cartao>
      ))}

      {erro ? <T v="rotulo" style={{ color: '#E06060', marginTop: 8 }}>{erro}</T> : null}
    </Tela>
  );
}
