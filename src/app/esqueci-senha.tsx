import { useState } from 'react';
import { KeyboardAvoidingView, Platform } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { URL_DEFINIR_SENHA } from '@/lib/captcha';
import { cor } from '@/lib/tema';
import { Botao, Cabecalho, Campo, T, Tela } from '@/components/ui';
import { Desafio } from '@/components/Desafio';

export default function EsqueciSenha() {
  const [email, setEmail] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [desafio, setDesafio] = useState<((t: string) => void) | null>(null);

  function enviar() {
    setErro(null);
    if (!email.includes('@')) { setErro('Digite o e-mail da sua conta.'); return; }
    setDesafio(() => (token: string) => pedir(token));
  }

  async function pedir(token: string) {
    setCarregando(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: URL_DEFINIR_SENHA, captchaToken: token });
    setCarregando(false);
    if (error) { setErro('Não deu para enviar agora. Tente de novo em instantes.'); return; }
    // Mesma mensagem existindo ou não a conta, para não revelar quem tem cadastro
    setEnviado(true);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: cor.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Tela>
        <Cabecalho titulo="Esqueci minha senha" subtitulo="Enviamos um link para você criar uma nova senha." voltar={() => router.back()} />
        {enviado ? (
          <>
            <T style={{ color: cor.accentInk }}>Se esse e-mail tiver uma conta, o link já foi enviado. Confira também a pasta de spam.</T>
            <Botao titulo="Voltar para entrar" nivel="principal" grande onPress={() => router.replace('/entrar')} />
          </>
        ) : (
          <>
            <Campo rotulo="E-mail da conta" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="voce@email.com" />
            {erro ? <T style={{ color: cor.bad }}>{erro}</T> : null}
            <Botao titulo="Enviar link" nivel="principal" grande onPress={enviar} carregando={carregando} />
          </>
        )}
      </Tela>
      <Desafio
        visivel={desafio !== null}
        onToken={(t) => { const f = desafio; setDesafio(null); f?.(t); }}
        onFechar={() => setDesafio(null)}
      />
    </KeyboardAvoidingView>
  );
}
