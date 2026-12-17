import { useCallback, useState } from 'react';
import { Alert, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { AlunoVinculado, inativarAluno, listarAlunos, minhasVagas, Vagas } from '@/lib/personal';
import { Botao, Cabecalho, Cartao, Dica, T, Tela } from '@/components/ui';

export default function Alunos() {
  const [alunos, setAlunos] = useState<AlunoVinculado[]>([]);
  const [vagas, setVagas] = useState<Vagas | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  async function carregar() {
    setErro(null);
    const [lista, v] = await Promise.all([listarAlunos(), minhasVagas()]);
    setAlunos(lista);
    setVagas(v);
  }

  useFocusEffect(useCallback(() => {
    carregar().catch(() => setErro('Não consegui carregar seus alunos agora.'));
  }, []));

  function confirmarInativar(aluno: AlunoVinculado) {
    Alert.alert(
      'Inativar aluno?',
      `${aluno.nome} deixa de aparecer para você e a vaga volta para a cota do plano. Ele continua com a própria conta.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Inativar',
          style: 'destructive',
          onPress: async () => {
            setOcupado(true);
            try {
              await inativarAluno(aluno.vinculo_id);
              await carregar();
            } catch {
              setErro('Não consegui inativar agora. Tente de novo.');
            } finally {
              setOcupado(false);
            }
          },
        },
      ],
    );
  }

  const noLimite = !!vagas && vagas.alunos_ativos >= vagas.limite_plano;

  return (
    <Tela rodape={<Botao titulo="Convidar aluno" nivel="principal" grande onPress={() => router.push('/personal/convite')} />}>
      <Cabecalho titulo="Meus alunos" subtitulo={vagas ? `${vagas.alunos_ativos} de ${vagas.limite_plano} vagas do plano` : undefined} voltar={() => router.back()} />

      <Cartao>
        <T v="titulo">Meu treino</T>
        <T v="pequeno">Seu próprio treino, do mesmo jeito que seus alunos fazem.</T>
        <View style={{ marginTop: 8 }}>
          <Botao titulo="Abrir meu treino" nivel="principal" onPress={() => router.navigate('/treino')} />
        </View>
      </Cartao>

      {noLimite ? (
        <Dica
          titulo="Você está no limite do plano"
          texto={`Cada aluno a mais custa R$ 7,90 por mês, cobrado na próxima cobrança. Hoje são ${vagas?.extras ?? 0} extra(s), ou R$ ${(vagas?.custo_extra_mensal ?? 0).toFixed(2).replace('.', ',')} por mês.`}
          nota="Inativar um aluno libera a vaga e reduz a cobrança extra."
        />
      ) : null}

      {erro ? <T v="rotulo" style={{ color: '#E06060', marginBottom: 12 }}>{erro}</T> : null}

      {alunos.length === 0 ? (
        <Cartao>
          <T v="titulo">Nenhum aluno ainda</T>
          <T v="corpo">Convide um aluno pelo link. Ele cria a própria conta e escolhe o que compartilhar, e preenche a ficha.</T>
        </Cartao>
      ) : null}

      {alunos.map((a) => (
        <Cartao key={a.vinculo_id} style={{ marginBottom: 10 }}>
          <T v="titulo">{a.nome}</T>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
            <T v="rotulo">Desde {new Date(a.desde).toLocaleDateString('pt-BR')}</T>
            <View style={{ flexDirection: 'row', gap: 16 }}>
              <Botao titulo="Ficha" nivel="discreto" onPress={() => router.push({ pathname: '/ficha', params: { alunoId: a.aluno_id } })} />
              <Botao titulo="Inativar" nivel="discreto" desativado={ocupado} onPress={() => confirmarInativar(a)} />
            </View>
          </View>
        </Cartao>
      ))}
    </Tela>
  );
}
