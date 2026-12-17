import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { VERSAO_CONSENTIMENTO, usuarioId } from '@/lib/dados';
import { cor } from '@/lib/tema';
import { Botao, T, Tela } from '@/components/ui';
import { Icone } from '@/components/Icone';

function Item({ icone, texto }: { icone: string; texto: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <Icone nome={icone} cor={cor.accentInk} />
      <T style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>{texto}</T>
    </View>
  );
}

export default function Consentimento() {
  const [ok, setOk] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function continuar() {
    setSalvando(true);
    const uid = await usuarioId();
    const { error } = await supabase.from('consentimentos').insert({ user_id: uid, tipo: 'dados_saude', aceito: true, versao_texto: VERSAO_CONSENTIMENTO });
    setSalvando(false);
    if (error) { setErro('Não foi possível salvar agora. Confira a internet e tente de novo.'); return; }
    router.replace('/perguntas');
  }

  return (
    <Tela rodape={<Botao titulo="Concordo e continuar" nivel="principal" grande desativado={!ok} carregando={salvando} onPress={continuar} />}>
      <T v="rotulo" style={{ marginTop: 16 }}>Passo 2 de 3</T>
      <T v="display">Seus dados de saúde</T>
      <T style={{ color: cor.inkMuted }}>
        Peso, medidas, sono, frequência cardíaca, sintomas e medicamentos são dados sensíveis pela LGPD. Precisamos da sua autorização para guardar e mostrar esses registros para você.
      </T>
      <View style={{ gap: 12 }}>
        <Item icone="cadeado" texto="Ficam na sua conta, protegidos. Não vendemos e não usamos em anúncios." />
        <Item icone="sair" texto="Você exporta ou apaga tudo quando quiser, em Perfil." />
        <Item icone="info" texto="Dados do Health Connect só são guardados na sua conta se você ativar a opção em Saúde. Passos nunca são guardados." />
        <Item icone="info" texto="O Ciclo Gym organiza seus registros. Não é um app médico: não diagnostica, não prescreve e não substitui consulta." />
      </View>
      <Pressable onPress={() => setOk(!ok)} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', padding: 12, borderRadius: 10, borderWidth: 1, borderColor: cor.line, backgroundColor: cor.surface }}>
        <Switch value={ok} onValueChange={setOk} trackColor={{ true: cor.accent, false: cor.line }} thumbColor={cor.ink} />
        <T style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>Autorizo o Ciclo Gym a tratar meus dados de saúde para as funções do app.</T>
      </Pressable>
      {erro ? <T style={{ color: cor.bad }}>{erro}</T> : null}
    </Tela>
  );
}
