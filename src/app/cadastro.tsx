import { useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { URL_CONFIRMACAO } from '@/lib/captcha';
import { cor } from '@/lib/tema';
import { Botao, Cabecalho, Campo, CampoSenha, T, Tela } from '@/components/ui';
import { Desafio } from '@/components/Desafio';

export default function Cadastro() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirma, setConfirma] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [desafio, setDesafio] = useState<((t: string) => void) | null>(null);

  function enviar() {
    setErro(null); setAviso(null);
    if (!email.includes('@')) { setErro('Digite um e-mail válido.'); return; }
    if (senha.length < 8) { setErro('A senha precisa ter pelo menos 8 caracteres.'); return; }
    if (senha !== confirma) { setErro('As senhas não são iguais.'); return; }
    setDesafio(() => (token: string) => criar(token));
  }

  async function criar(token: string) {
    setCarregando(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(), password: senha,
      options: { emailRedirectTo: URL_CONFIRMACAO, captchaToken: token },
    });
    setCarregando(false);
    if (error) {
      const m = error.message.toLowerCase();
      setErro(m.includes('already') || m.includes('registered') ? 'Já existe uma conta com este e-mail. Entre com sua senha.' : 'Não deu para criar a conta agora. Tente de novo.');
      return;
    }
    if (data.session) { router.replace('/'); return; }
    setAviso('Enviamos um link de confirmação para o seu e-mail. Depois de confirmar, volte aqui e entre com a sua senha.');
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: cor.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Tela>
        <Cabecalho titulo="Criar conta" subtitulo="Use seu e-mail e crie uma senha." voltar={() => router.back()} />
        <Campo rotulo="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="voce@email.com" />
        <CampoSenha rotulo="Senha" value={senha} onChangeText={setSenha} autoComplete="new-password" placeholder="Pelo menos 8 caracteres" />
        <CampoSenha rotulo="Confirme a senha" value={confirma} onChangeText={setConfirma} autoComplete="new-password" placeholder="Repita a senha" />
        {erro ? <T style={{ color: cor.bad }}>{erro}</T> : null}
        {aviso ? <T style={{ color: cor.accentInk }}>{aviso}</T> : null}
        {aviso ? (
          <Botao titulo="Ir para entrar" nivel="principal" grande onPress={() => router.replace('/entrar')} />
        ) : (
          <Botao titulo="Criar conta" nivel="principal" grande onPress={enviar} carregando={carregando} />
        )}
        <T v="rotulo" style={{ textAlign: 'center' }}>Ao criar a conta você concorda com os termos de uso e a política de privacidade.</T>
      </Tela>
      <Desafio
        visivel={desafio !== null}
        onToken={(t) => { const f = desafio; setDesafio(null); f?.(t); }}
        onFechar={() => setDesafio(null)}
      />
    </KeyboardAvoidingView>
  );
}
