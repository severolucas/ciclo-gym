import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import type { PurchasesPackage } from 'react-native-purchases';
import { cor, fonte, raio } from '@/lib/tema';
import { Botao, T, Tela } from '@/components/ui';
import { Icone } from '@/components/Icone';
import { comprar, pacotesDisponiveis, restaurarCompras } from '@/lib/compras';

const PLANOS = [
  { id: 'anual', tipo: 'ANNUAL', nome: 'Anual', nota: 'R$ 5,83 por mês · economize 41%', preco: 'R$ 69,90', depois: 'R$ 69,90 por ano' },
  { id: 'trimestral', tipo: 'THREE_MONTH', nome: 'Trimestral', nota: 'R$ 6,63 por mês · economize 33%', preco: 'R$ 19,90', depois: 'R$ 19,90 a cada 3 meses' },
  { id: 'mensal', tipo: 'MONTHLY', nome: 'Mensal', nota: 'Renova todo mês', preco: 'R$ 9,90', depois: 'R$ 9,90 por mês' },
];
const VANTAGENS: [string, string][] = [
  ['subir', 'Sugestão de carga em cada exercício'], ['evolucao', 'Evolução das cargas, recordes e fim de ciclo'],
  ['info', 'Dicas na hora: subir, estagnou, semana leve'], ['trocar', 'Trocar exercício com conversão de carga'],
];

export default function Pro() {
  const [sel, setSel] = useState('anual');
  const [pacotes, setPacotes] = useState<PurchasesPackage[]>([]);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const plano = PLANOS.find((p) => p.id === sel)!;

  useEffect(() => {
    pacotesDisponiveis().then(setPacotes).catch(() => setPacotes([]));
  }, []);

  async function assinar() {
    setErro(null);
    const pacote = pacotes.find((p) => p.packageType === plano.tipo);
    if (!pacote) { setErro('Planos indisponíveis agora. Tente de novo mais tarde.'); return; }
    setOcupado(true);
    try {
      const ativo = await comprar(pacote);
      if (ativo) router.back();
      else setErro('A compra não foi confirmada. Se você pagou, toque em Restaurar compras.');
    } catch (e: any) {
      // Cancelar a compra não é erro para mostrar.
      if (!e?.userCancelled) setErro('Não deu para concluir a compra agora. Tente de novo.');
    } finally {
      setOcupado(false);
    }
  }

  async function restaurar() {
    setErro(null);
    setOcupado(true);
    try {
      const ativo = await restaurarCompras();
      if (ativo) router.back();
      else setErro('Não encontramos uma assinatura ativa nesta conta.');
    } catch {
      setErro('Não deu para restaurar agora. Tente de novo.');
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Tela rodape={
      <View style={{ gap: 8 }}>
        {erro ? <T style={{ color: cor.bad, textAlign: 'center' }}>{erro}</T> : null}
        <Botao titulo="Experimentar 7 dias grátis" nivel="principal" grande onPress={assinar} carregando={ocupado} />
        <Pressable onPress={restaurar} accessibilityRole="button" style={{ padding: 6 }}>
          <T v="rotulo" style={{ textAlign: 'center', color: cor.accentInk }}>Restaurar compras</T>
        </Pressable>
        <T v="rotulo" style={{ textAlign: 'center' }}>Depois, {plano.depois}. Cancele quando quiser nos ajustes da Google Play; sem cobrança se cancelar antes.</T>
      </View>
    }>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
        <Pressable onPress={() => router.back()} accessibilityLabel="Fechar" style={{ padding: 8 }}><Icone nome="fechar" cor={cor.inkMuted} /></Pressable>
      </View>
      <View>
        <T v="rotulo" style={{ color: cor.accentInk }}>Ciclo Gym Pro</T>
        <T v="display">Veja quanto subir em cada exercício</T>
        <T v="pequeno" style={{ marginTop: 6, fontSize: 14 }}>7 dias grátis. Seu treino e seus registros continuam grátis, com ou sem o Pro.</T>
      </View>
      <View style={{ gap: 8, backgroundColor: cor.surface, borderWidth: 1, borderColor: cor.line, borderRadius: raio.lg, padding: 16 }}>
        {VANTAGENS.map(([i, t]) => <View key={t} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><Icone nome={i} cor={cor.accentInk} /><T style={{ fontSize: 14 }}>{t}</T></View>)}
      </View>
      {PLANOS.map((p) => {
        const on = p.id === sel;
        const pacote = pacotes.find((x) => x.packageType === p.tipo);
        const preco = pacote?.product.priceString ?? p.preco;
        return (
          <Pressable key={p.id} onPress={() => setSel(p.id)} accessibilityRole="radio" accessibilityState={{ checked: on }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: raio.lg, borderWidth: on ? 2 : 1, borderColor: on ? cor.accent : cor.line, backgroundColor: on ? cor.accentSoft : cor.surface }}>
            <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: on ? cor.accent : cor.lineStrong, alignItems: 'center', justifyContent: 'center' }}>
              {on ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: cor.accent }} /> : null}
            </View>
            <View style={{ flex: 1 }}><T v="subtitulo">{p.nome}</T><T v="pequeno">{p.nota}</T></View>
            <Text style={{ fontFamily: fonte.displaySemi, fontSize: 20, color: cor.ink }}>{preco}</Text>
          </Pressable>
        );
      })}
    </Tela>
  );
}
