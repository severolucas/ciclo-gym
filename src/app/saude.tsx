import { useCallback, useState } from 'react';
import { Platform, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { openHealthConnectSettings } from 'react-native-health-connect';
import {
  TIPOS_SAUDE,
  consentimentoSaude,
  definirConsentimentoSaude,
  pedirPermissoesSaude,
  resumoSaude,
  saudeDisponivel,
  tiposLiberados,
  type ResumoSaude,
} from '@/lib/saude';
import { Botao, Cabecalho, Cartao, Chip, T, Tela } from '@/components/ui';

type Estado = 'carregando' | 'indisponivel' | 'atualizar' | 'ok';

function dataCurta(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

export default function Saude() {
  const [estado, setEstado] = useState<Estado>('carregando');
  const [consentido, setConsentido] = useState(false);
  const [liberados, setLiberados] = useState<Set<string>>(new Set());
  const [resumo, setResumo] = useState<ResumoSaude>({});
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function carregar() {
    const disponivel = await saudeDisponivel();
    setEstado(disponivel);
    if (disponivel !== 'ok') return;
    const aceito = consentimentoSaude();
    setConsentido(aceito);
    // Sem consentimento do app, não lemos nada, mesmo com a permissão do Android concedida.
    if (!aceito) return;
    const tipos = await tiposLiberados();
    setLiberados(new Set(tipos));
    setResumo(await resumoSaude(tipos));
  }

  useFocusEffect(useCallback(() => {
    carregar().catch(() => setErro('Não consegui ler os dados de saúde agora.'));
  }, []));

  async function concordarELiberar() {
    setErro(null);
    setOcupado(true);
    try {
      definirConsentimentoSaude(true);
      setConsentido(true);
      const tipos = await pedirPermissoesSaude();
      setLiberados(new Set(tipos));
      setResumo(await resumoSaude(tipos));
    } catch {
      setErro('Não consegui abrir a permissão agora. Tente de novo.');
    } finally {
      setOcupado(false);
    }
  }

  function retirarConsentimento() {
    definirConsentimentoSaude(false);
    setConsentido(false);
    setLiberados(new Set());
    setResumo({});
  }

  return (
    <Tela>
      <Cabecalho titulo="Saúde" subtitulo="Dados do Health Connect" voltar={() => router.back()} />

      {Platform.OS !== 'android' ? (
        <Cartao><T v="corpo">Esta função está disponível só no Android por enquanto.</T></Cartao>
      ) : estado === 'atualizar' ? (
        <Cartao>
          <T v="subtitulo">Atualize o Health Connect</T>
          <T v="pequeno">Ele precisa estar instalado e atualizado para ler seus dados.</T>
          <Botao titulo="Abrir configurações" onPress={() => openHealthConnectSettings()} />
        </Cartao>
      ) : estado === 'indisponivel' ? (
        <Cartao>
          <T v="subtitulo">Health Connect não encontrado</T>
          <T v="pequeno">Instale o Health Connect pela Google Play e volte aqui.</T>
          <Botao titulo="Abrir configurações" onPress={() => openHealthConnectSettings()} />
        </Cartao>
      ) : estado === 'ok' && !consentido ? (
        <Cartao>
          <T v="subtitulo">Antes de começar</T>
          <T v="corpo">
            Para mostrar seus dados de saúde, o Ciclo Gym precisa ler do Health Connect: peso, frequência cardíaca em repouso, passos e sono.
          </T>
          <T v="corpo">
            Esses números ficam só no seu celular. Não enviamos para o nosso servidor, não compartilhamos com nenhum personal e não usamos para anúncios.
          </T>
          <T v="pequeno">Você pode retirar este consentimento quando quiser, nesta mesma tela.</T>
          <Botao titulo="Concordar e liberar" nivel="principal" carregando={ocupado} onPress={concordarELiberar} />
          <Botao titulo="Agora não" onPress={() => router.back()} />
        </Cartao>
      ) : estado === 'ok' ? (
        <>
          <Cartao>
            <T v="subtitulo">O que o app lê</T>
            {TIPOS_SAUDE.map((t) => (
              <View key={t.tipo} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <T v="corpo">{t.rotulo}</T>
                <Chip titulo={liberados.has(t.tipo) ? 'Liberado' : 'Não liberado'} ativo={liberados.has(t.tipo)} />
              </View>
            ))}
            {liberados.size < TIPOS_SAUDE.length ? (
              <Botao titulo="Liberar dados" nivel="principal" carregando={ocupado} onPress={concordarELiberar} />
            ) : null}
            <T v="pequeno">Nesta versão os dados ficam só no seu celular. Nada é enviado ao servidor nem ao seu personal.</T>
          </Cartao>

          <Cartao>
            <T v="subtitulo">Último registro</T>
            <T v="corpo">Peso: {resumo.peso ? `${resumo.peso.valor.toFixed(1)} kg (${dataCurta(resumo.peso.em)})` : 'sem registro'}</T>
            <T v="corpo">Frequência em repouso: {resumo.fcRepouso ? `${resumo.fcRepouso.valor} bpm (${dataCurta(resumo.fcRepouso.em)})` : 'sem registro'}</T>
            <T v="corpo">Passos (7 dias): {resumo.passos7d !== undefined ? resumo.passos7d.toLocaleString('pt-BR') : 'sem liberação'}</T>
            <T v="corpo">Sono (média 7 dias): {resumo.sonoMediaH !== undefined ? `${resumo.sonoMediaH} h` : 'sem registro'}</T>
          </Cartao>

          <Botao titulo="Retirar meu consentimento" onPress={retirarConsentimento} />
          <Botao titulo="Gerenciar no Health Connect" onPress={() => openHealthConnectSettings()} />
        </>
      ) : null}

      {erro ? <T v="pequeno">{erro}</T> : null}
    </Tela>
  );
}
