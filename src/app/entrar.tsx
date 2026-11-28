import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Line, Path, Rect } from 'react-native-svg';
import { supabase } from '@/lib/supabase';
import { cor, fonte } from '@/lib/tema';
import { Botao, Campo, Segmento, T, Tela } from '@/components/ui';

function Logo() {
  const segs = ['M350.4 58.2 A92 92 0 0 1 404.4 80.6', 'M413.4 89.6 A92 92 0 0 1 435.8 143.6', 'M435.8 156.4 A92 92 0 0 1 413.4 210.4', 'M404.4 219.4 A92 92 0 0 1 350.4 241.8',
    'M337.6 241.8 A92 92 0 0 1 283.6 219.4', 'M274.6 210.4 A92 92 0 0 1 252.2 156.4', 'M252.2 143.6 A92 92 0 0 1 274.6 89.6', 'M283.6 80.6 A92 92 0 0 1 337.6 58.2'];
  return (
    <Svg width={96} height={96} viewBox="244 50 200 200" accessibilityLabel="Símbolo Ciclo Gym">
      {segs.map((d, i) => <Path key={i} d={d} fill="none" stroke={i < 5 ? cor.accent : cor.lineStrong} strokeWidth={12} strokeLinecap="round" />)}
      <Line x1={294} y1={150} x2={394} y2={150} stroke={cor.ink} strokeWidth={6} strokeLinecap="round" />
      <Rect x={306} y={124} width={12} height={52} rx={3} fill={cor.ink} />
      <Rect x={370} y={124} width={12} height={52} rx={3} fill={cor.ink} />
      <Rect x={320} y={134} width={7} height={32} rx={2} fill={cor.ink} />
      <Rect x={361} y={134} width={7} height={32} rx={2} fill={cor.ink} />
    </Svg>
  );
}

export default function Entrar() {
  const [modo, setModo] = useState<'entrar' | 'criar'>('criar');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  async function enviar() {
    setErro(null); setAviso(null);
    if (!email.includes('@') || senha.length < 6) { setErro('Confira o e-mail e use uma senha com pelo menos 6 caracteres.'); return; }
    setCarregando(true);
    if (modo === 'criar') {
      const { data, error } = await supabase.auth.signUp({ email: email.trim(), password: senha, options: { data: { name: nome.trim() || null } } });
      setCarregando(false);
      if (error) { setErro(traduzir(error.message)); return; }
      if (!data.session) { setAviso('Enviamos um link de confirmação para o seu e-mail. Depois de confirmar, entre com a sua senha.'); setModo('entrar'); return; }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });
      setCarregando(false);
      if (error) { setErro(traduzir(error.message)); return; }
    }
    router.replace('/');
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: cor.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Tela>
        <View style={{ marginTop: 32, gap: 16 }}>
          <Logo />
          <Text style={{ fontFamily: fonte.display, fontSize: 56, lineHeight: 54, color: cor.ink }}>Ciclo <Text style={{ fontFamily: fonte.displaySemi, color: cor.inkMuted }}>Gym</Text></Text>
          <T style={{ color: cor.inkMuted, fontSize: 17, lineHeight: 24 }}>Treino em ciclos de 8 semanas, com a saúde junto.</T>
        </View>
        <Segmento opcoes={[{ v: 'criar', t: 'Criar conta' }, { v: 'entrar', t: 'Já tenho conta' }]} valor={modo} onChange={setModo} />
        {modo === 'criar' ? <Campo rotulo="Seu nome" value={nome} onChangeText={setNome} autoCapitalize="words" placeholder="Como quer ser chamado" /> : null}
        <Campo rotulo="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="voce@email.com" />
        <Campo rotulo="Senha" value={senha} onChangeText={setSenha} secureTextEntry autoComplete={modo === 'criar' ? 'new-password' : 'current-password'} placeholder="Pelo menos 6 caracteres" />
        {erro ? <T style={{ color: cor.bad }}>{erro}</T> : null}
        {aviso ? <T style={{ color: cor.accentInk }}>{aviso}</T> : null}
        <Botao titulo={modo === 'criar' ? 'Criar conta' : 'Entrar'} nivel="principal" grande onPress={enviar} carregando={carregando} />
        <T v="rotulo" style={{ textAlign: 'center' }}>Treinar e registrar é grátis. Login com Apple e Google chega na próxima versão.</T>
      </Tela>
    </KeyboardAvoidingView>
  );
}

function traduzir(m: string) {
  if (/invalid login/i.test(m)) return 'E-mail ou senha incorretos.';
  if (/already registered/i.test(m)) return 'Esse e-mail já tem conta. Use "Já tenho conta".';
  if (/not confirmed/i.test(m)) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.';
  return m;
}
