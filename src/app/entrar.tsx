import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { cor, fonte } from '@/lib/tema';
import { Botao, Campo, CampoSenha, T, Tela } from '@/components/ui';
import { Desafio } from '@/components/Desafio';
import { Logo } from '@/components/Logo';

type Acao = (token: string) => void;

export default function Entrar() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [desafio, setDesafio] = useState<Acao | null>(null);

  // Pede o desafio antes de entrar; o token vale uma vez
  function enviar() {
    setErro(null);
    if (!email.includes('@') || !senha) { setErro('Digite seu e-mail e sua senha.'); return; }
    setDesafio(() => (token: string) => entrar(token));
  }

  async function entrar(token: string) {
    setCarregando(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha, options: { captchaToken: token } });
    setCarregando(false);
    if (error) { setErro(traduzir(error.message)); return; }
    // Lembrar senha: sempre ligado por padrão (a sessão fica salva no aparelho)
    localStorage.setItem('lembrar_login', '1');
    router.replace('/');
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: cor.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Tela>
        <View style={{ marginTop: 32, gap: 16 }}>
          <Logo />
          <Text style={{ fontFamily: fonte.display, fontSize: 56, lineHeight: 54, color: cor.ink }}>Ciclo <Text style={{ fontFamily: fonte.displaySemi, color: cor.inkMuted }}>Gym</Text></Text>
          <T style={{ color: cor.inkMuted, fontSize: 17, lineHeight: 24 }}>Seu treino de academia em ciclos.</T>
        </View>
        <Campo rotulo="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="voce@email.com" />
        <CampoSenha rotulo="Senha" value={senha} onChangeText={setSenha} autoComplete="current-password" placeholder="Sua senha" />
        <View style={{ alignItems: 'flex-end' }}>
          <Pressable onPress={() => router.push('/esqueci-senha')} accessibilityRole="button" hitSlop={8}>
            <T v="rotulo" style={{ color: cor.accentInk }}>Esqueci minha senha</T>
          </Pressable>
        </View>
        {erro ? <T style={{ color: cor.bad }}>{erro}</T> : null}
        <Botao titulo="Entrar" nivel="principal" grande onPress={enviar} carregando={carregando} />
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 8 }}>
          <T v="corpo" style={{ color: cor.inkMuted }}>Não tem conta?</T>
          <Pressable onPress={() => router.push('/cadastro')} accessibilityRole="button" hitSlop={8}>
            <T v="corpo" style={{ color: cor.accentInk, fontWeight: '600' }}>Criar conta</T>
          </Pressable>
        </View>
        <T v="rotulo" style={{ textAlign: 'center' }}>Treinar e registrar é grátis.</T>
      </Tela>
      <Desafio
        visivel={desafio !== null}
        onToken={(t) => { const f = desafio; setDesafio(null); f?.(t); }}
        onFechar={() => setDesafio(null)}
      />
    </KeyboardAvoidingView>
  );
}

function traduzir(m: string) {
  if (/invalid login/i.test(m)) return 'E-mail ou senha incorretos.';
  if (/not confirmed/i.test(m)) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.';
  if (/captcha/i.test(m)) return 'Não deu para confirmar que você não é um robô. Tente de novo.';
  return m;
}
