import { useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';
import { router } from 'expo-router';
import { salvarPerfilInicial } from '@/lib/dados';
import { cor } from '@/lib/tema';
import { Botao, Campo, T, Tela } from '@/components/ui';

export default function PrimeiroPerfil() {
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [outroEmail, setOutroEmail] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function continuar() {
    setErro(null);
    if (!nome.trim()) { setErro('Digite seu nome para continuar.'); return; }
    if (outroEmail.trim() && !outroEmail.includes('@')) { setErro('Confira o outro e-mail.'); return; }
    setSalvando(true);
    try {
      await salvarPerfilInicial({ nome, telefone, whatsapp, email_alternativo: outroEmail });
      router.replace('/');
    } catch {
      setErro('Não deu para salvar agora. Tente de novo.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: cor.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Tela>
        <T v="titulo">Como podemos te chamar?</T>
        <T v="pequeno">Só o nome é obrigatório. O resto você pode preencher depois.</T>
        <Campo rotulo="Seu nome" value={nome} onChangeText={setNome} autoCapitalize="words" placeholder="Como quer ser chamado" />
        <Campo rotulo="Telefone (opcional)" value={telefone} onChangeText={setTelefone} keyboardType="phone-pad" placeholder="(11) 99999-9999" />
        <Campo rotulo="WhatsApp (opcional)" value={whatsapp} onChangeText={setWhatsapp} keyboardType="phone-pad" placeholder="(11) 99999-9999" />
        <Campo rotulo="Outro e-mail (opcional)" value={outroEmail} onChangeText={setOutroEmail} autoCapitalize="none" keyboardType="email-address" placeholder="outro@email.com" />
        {erro ? <T style={{ color: cor.bad }}>{erro}</T> : null}
        <Botao titulo="Continuar" nivel="principal" grande onPress={continuar} carregando={salvando} />
      </Tela>
    </KeyboardAvoidingView>
  );
}
