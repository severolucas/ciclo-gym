import { useCallback, useState } from 'react';
import { Platform, Pressable, Switch, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { openHealthConnectSettings } from 'react-native-health-connect';
import {
  TIPOS_SAUDE,
  consentimentoAtual,
  guardarLeituras,
  pedirPermissoesSaude,
  registrarConsentimento,
  resumoSaude,
  saudeDisponivel,
  tiposLiberados,
  type ResumoSaude,
  type TipoSaude,
} from '@/lib/saude';
import { cor } from '@/lib/tema';
import { Botao, Cabecalho, Cartao, Chip, T, Tela } from '@/components/ui';

type Estado = 'carregando' | 'indisponivel' | 'atualizar' | 'ok';

function dataCurta(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

function Opcao({ valor, onChange, titulo, texto: descricao }: { valor: boolean; onChange: (v: boolean) => void; titulo: string; texto: string }) {
  return (
    <Pressable onPress={() => onChange(!valor)} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: cor.line, backgroundColor: cor.surface2 }}>
      <Switch value={valor} onValueChange={onChange} trackColor={{ true: cor.accent, false: cor.line }} thumbColor={cor.ink} />
      <View style={{ flex: 1, gap: 2 }}>
        <T v="subtitulo">{titulo}</T>
        <T v="pequeno">{descricao}</T>
      </View>
    </Pressable>
  );
}

export default function Saude() {
  const [estado, setEstado] = useState<Estado>('carregando');
  const [leitura, setLeitura] = useState(false);
  const [guardar, setGuardar] = useState(false);
  const [liberados, setLiberados] = useState<Set<TipoSaude>>(new Set());
  const [resumo, setResumo] = useState<ResumoSaude>({});
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [novoGuardar, setNovoGuardar] = useState(false);

  async function carregar() {
    const disponivel = await saudeDisponivel();
    setEstado(disponivel);
    if (disponivel !== 'ok') return;
    const [lei, gua] = await Promise.all([consentimentoAtual('saude_leitura'), consentimentoAtual('saude_guardar')]);
    setLeitura(lei);
    setGuardar(gua);
    setNovoGuardar(gua);
    // Sem consentimento do app, não lemos nada, mesmo com a permissão do Android concedida.
    if (!lei) return;
    const tipos = await tiposLiberados();
    setLiberados(new Set(tipos));
    setResumo(await resumoSaude(tipos));
    if (gua) await guardarLeituras(tipos).catch(() => setAviso('Não consegui guardar agora. Tentamos de novo na próxima vez.'));
  }

  useFocusEffect(useCallback(() => {
    carregar().catch(() => setErro('Não consegui ler os dados de saúde agora.'));
  }, []));

  async function concordarELiberar() {
    setErro(null);
    setAviso(null);
    setOcupado(true);
    try {
      await registrarConsentimento('saude_leitura', true);
      await registrarConsentimento('saude_guardar', novoGuardar);
      setLeitura(true);
      setGuardar(novoGuardar);
      const tipos = await pedirPermissoesSaude();
      setLiberados(new Set(tipos));
      setResumo(await resumoSaude(tipos));
      if (novoGuardar) await guardarLeituras(tipos);
    } catch {
      setErro('Não consegui salvar agora. Confira a internet e tente de novo.');
    } finally {
      setOcupado(false);
    }
  }

  async function mudarGuardar(valor: boolean) {
    setErro(null);
    setAviso(null);
    setOcupado(true);
    try {
      await registrarConsentimento('saude_guardar', valor);
      setGuardar(valor);
      if (valor) await guardarLeituras(liberados);
    } catch {
      setErro('Não consegui mudar agora. Tente de novo.');
    } finally {
      setOcupado(false);
    }
  }

  async function retirarConsentimento() {
    setErro(null);
    setOcupado(true);
    try {
      await registrarConsentimento('saude_guardar', false);
      await registrarConsentimento('saude_leitura', false);
      setLeitura(false);
      setGuardar(false);
      setLiberados(new Set());
      setResumo({});
    } catch {
      setErro('Não consegui retirar agora. Tente de novo.');
    } finally {
      setOcupado(false);
    }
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
      ) : estado === 'ok' && !leitura ? (
        <Cartao>
          <T v="subtitulo">Antes de começar</T>
          <T v="corpo">
            Para mostrar seus dados, o Ciclo Gym lê do Health Connect: peso, frequência cardíaca em repouso, passos e sono.
          </T>
          <Opcao
            valor={novoGuardar}
            onChange={setNovoGuardar}
            titulo="Guardar na minha conta"
            texto="Guarda peso, frequência em repouso e sono por dia, para aparecer na sua evolução. Passos não são guardados."
          />
          <T v="pequeno">
            Dados guardados ficam na sua conta, protegidos. Não vão para o seu personal, não são usados em anúncios e você pode apagar quando quiser. Sem a opção marcada, nada sai do celular.
          </T>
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
          </Cartao>

          <Cartao>
            <T v="subtitulo">Guardar na minha conta</T>
            <Opcao
              valor={guardar}
              onChange={mudarGuardar}
              titulo={guardar ? 'Ativado' : 'Desativado'}
              texto="Peso, frequência em repouso e sono por dia, para a evolução. Passos não são guardados."
            />
            <T v="pequeno">Desligar aqui para de guardar. Os valores já guardados saem da sua evolução.</T>
          </Cartao>

          <Cartao>
            <T v="subtitulo">Último registro</T>
            <T v="corpo">Peso: {resumo.peso ? `${resumo.peso.valor.toFixed(1)} kg (${dataCurta(resumo.peso.em)})` : 'sem registro'}</T>
            <T v="corpo">Frequência em repouso: {resumo.fcRepouso ? `${resumo.fcRepouso.valor} bpm (${dataCurta(resumo.fcRepouso.em)})` : 'sem registro'}</T>
            <T v="corpo">Passos (7 dias): {resumo.passos7d !== undefined ? resumo.passos7d.toLocaleString('pt-BR') : 'sem liberação'}</T>
            <T v="corpo">Sono (média 7 dias): {resumo.sonoMediaH !== undefined ? `${resumo.sonoMediaH} h` : 'sem registro'}</T>
          </Cartao>

          <Botao titulo="Retirar meu consentimento" onPress={retirarConsentimento} carregando={ocupado} />
          <Botao titulo="Gerenciar no Health Connect" onPress={() => openHealthConnectSettings()} />
        </>
      ) : null}

      {aviso ? <T v="pequeno">{aviso}</T> : null}
      {erro ? <T v="pequeno" style={{ color: cor.bad }}>{erro}</T> : null}
    </Tela>
  );
}
