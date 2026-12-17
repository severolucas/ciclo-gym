import { useCallback, useState } from 'react';
import { Alert, Platform, Pressable, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { ehPro, perfil, serieAtiva, usuarioId } from '@/lib/dados';
import { cor, fonte, raio } from '@/lib/tema';
import { Campo, Cartao, T, Tela } from '@/components/ui';
import { Icone } from '@/components/Icone';

export default function Perfil() {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [serie, setSerie] = useState('');
  const [meta, setMeta] = useState('2,5');
  const [pro, setPro] = useState(false);
  const [personal, setPersonal] = useState(false);

  useFocusEffect(useCallback(() => {
    (async () => {
      const [p, s, isPro, u] = await Promise.all([perfil(), serieAtiva(), ehPro(), supabase.auth.getUser()]);
      setNome(p?.nome ?? ''); setMeta(String((p?.meta_agua_ml ?? 2500) / 1000).replace('.', ','));
      setSerie(s?.serie.nome ?? 'Nenhuma'); setPro(isPro); setPersonal(!!(p as { e_personal?: boolean } | null)?.e_personal); setEmail(u.data.user?.email ?? '');
    })();
  }, []));

  async function salvarMeta() {
    const ml = Math.round(Number(meta.replace(',', '.')) * 1000);
    if (!ml || ml > 10000) return;
    await supabase.from('perfis').update({ meta_agua_ml: ml }).eq('id', (await usuarioId())!);
  }

  async function exportar() {
    const tabelas = ['perfis', 'consentimentos', 'checkins', 'medidas', 'saude_leituras', 'sessoes', 'sessao_series', 'medicamentos', 'medicamento_tomadas', 'agua_registros'];
    const dados: Record<string, unknown> = {};
    for (const t of tabelas) dados[t] = (await supabase.from(t).select('*')).data;
    const json = JSON.stringify(dados, null, 2);
    if (Platform.OS === 'web') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      a.download = 'ciclo-gym-meus-dados.json'; a.click();
    } else {
      const { Share } = await import('react-native');
      Share.share({ message: json, title: 'Meus dados do Ciclo Gym' });
    }
  }

  function excluir() {
    const ir = async () => { await supabase.rpc('excluir_minha_conta'); await supabase.auth.signOut(); };
    if (Platform.OS === 'web') { if (confirm('Excluir a conta e todos os dados? Isso não pode ser desfeito.')) ir(); return; }
    Alert.alert('Excluir conta e dados?', 'Apaga sua conta e todos os registros. Não pode ser desfeito.', [{ text: 'Cancelar', style: 'cancel' }, { text: 'Excluir', style: 'destructive', onPress: ir }]);
  }

  return (
    <Tela>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 }}>
        <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: cor.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
          <T style={{ fontFamily: fonte.display, fontSize: 24, color: cor.accentInk }}>{(nome || email || '?')[0]?.toUpperCase()}</T>
        </View>
        <View style={{ flex: 1 }}>
          <T v="titulo">{nome || 'Sem nome'}</T>
          <T v="pequeno">{email} · {pro ? 'Ciclo Gym Pro' : 'Plano grátis'}</T>
        </View>
      </View>
      {!pro ? (
        <Cartao destaque onPress={() => router.push('/pro')} style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}><T v="subtitulo">Ciclo Gym Pro</T><T v="pequeno">Sugestão de carga, evolução e dicas. 7 dias grátis.</T></View>
          <Icone nome="seta" cor={cor.accentInk} />
        </Cartao>
      ) : null}
      <View style={{ gap: 6 }}>
        <T v="rotulo">Treino</T>
        <Linha titulo="Minha série" valor={serie} onPress={() => router.push('/treino')} />
        <Linha titulo="Montar série própria" valor={pro ? undefined : 'Pro'} onPress={() => router.push('/montar')} />
      </View>
      <View style={{ gap: 6 }}>
        <T v="rotulo">Saúde</T>
        <Linha titulo="Medicamentos" onPress={() => router.push('/medicamentos')} />
        {personal ? <Linha titulo="Meus alunos" onPress={() => router.push('/personal')} /> : null}
        <Linha titulo="Saúde (Health Connect)" valor={Platform.OS === 'android' ? undefined : 'só Android'} onPress={() => router.push('/saude')} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
        <Campo rotulo="Meta de água (litros)" value={meta} onChangeText={setMeta} onBlur={salvarMeta} keyboardType="decimal-pad" />
      </View>
      <View style={{ gap: 6 }}>
        <T v="rotulo">Privacidade e conta</T>
        <Linha titulo="Exportar meus dados" onPress={exportar} />
        <Linha titulo="Sair" onPress={() => supabase.auth.signOut()} />
        <Linha titulo="Excluir conta e dados" perigo onPress={excluir} />
      </View>
      <T v="pequeno">Apple Saúde e Health Connect chegam nas próximas atualizações.</T>
    </Tela>
  );
}

function Linha({ titulo, valor, onPress, perigo }: { titulo: string; valor?: string; onPress: () => void; perigo?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingHorizontal: 16, borderRadius: raio.lg, borderWidth: 1, borderColor: cor.line, backgroundColor: cor.surface }}>
      <T style={{ flex: 1, color: perigo ? cor.bad : cor.ink }}>{titulo}</T>
      {valor ? <T v="pequeno">{valor}</T> : null}
      {!perigo ? <Icone nome="seta" cor={cor.inkMuted} /> : null}
    </Pressable>
  );
}
