import { useEffect, useState } from 'react';
import { Share, View } from 'react-native';
import { router } from 'expo-router';
import { criarConvite, linkDoConvite, minhasVagas, Vagas } from '@/lib/personal';
import { Botao, Cabecalho, Cartao, Dica, T, Tela } from '@/components/ui';

export default function Convite() {
  const [vagas, setVagas] = useState<Vagas | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    minhasVagas().then(setVagas).catch(() => setErro('Não consegui ler sua cota agora.'));
  }, []);

  const proximaCusta = !!vagas && vagas.alunos_ativos >= vagas.limite_plano;

  async function gerar() {
    setErro(null);
    setOcupado(true);
    try {
      const token = await criarConvite();
      setLink(linkDoConvite(token));
    } catch {
      setErro('Não consegui criar o convite agora. Tente de novo.');
    } finally {
      setOcupado(false);
    }
  }

  async function enviar() {
    if (!link) return;
    await Share.share({
      message: `Oi! Use este link para entrar no Ciclo Gym como minha aluna: ${link}`,
    });
  }

  return (
    <Tela>
      <Cabecalho titulo="Convidar aluna" subtitulo="O link vale por 7 dias" voltar={() => router.back()} />

      {proximaCusta ? (
        <Dica
          titulo="Esta aluna tem custo extra"
          texto="Você já está com as 8 vagas do plano. Ela entra e cada aluna a mais custa R$ 7,90 por mês, cobrado na próxima cobrança."
          nota="Se inativar uma aluna antes, a vaga volta para a cota do plano."
        />
      ) : null}

      {erro ? <T v="rotulo" style={{ color: '#E06060', marginBottom: 12 }}>{erro}</T> : null}

      {!link ? (
        <Botao titulo={proximaCusta ? 'Criar convite com custo extra' : 'Criar convite'} nivel="principal" grande carregando={ocupado} onPress={gerar} />
      ) : (
        <View style={{ gap: 12 }}>
          <Cartao>
            <T v="rotulo">Link de convite</T>
            <T v="corpo" style={{ marginTop: 6 }}>{link}</T>
          </Cartao>
          <Botao titulo="Enviar link" nivel="principal" grande onPress={enviar} />
          <T v="rotulo">Esse link só aparece agora. Se você sair desta tela, gere outro.</T>
        </View>
      )}
    </Tela>
  );
}
