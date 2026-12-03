import { ReactNode, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleProp, StyleSheet, Text, TextInput, TextInputProps, TextStyle, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Line as SvgLine, Path as SvgPath } from 'react-native-svg';
import { cor, controle, fonte, raio, texto } from '@/lib/tema';
import type { Semaforo as TSemaforo } from '@/lib/dados';
import { Icone } from './Icone';

export function Tela({ children, rodape, rolar = true, padding = 16 }: { children: ReactNode; rodape?: ReactNode; rolar?: boolean; padding?: number }) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cor.bg }} edges={['top']}>
      {rolar ? (
        <ScrollView contentContainerStyle={{ padding, gap: 16, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      ) : (
        <View style={{ flex: 1, padding, gap: 16 }}>{children}</View>
      )}
      {rodape ? <View style={s.rodape}>{rodape}</View> : null}
    </SafeAreaView>
  );
}

export function T({ v = 'corpo', style, children, ...p }: { v?: keyof typeof texto; style?: StyleProp<TextStyle>; children: ReactNode; numberOfLines?: number }) {
  return <Text style={[texto[v], style]} {...p}>{children}</Text>;
}

export function Cabecalho({ titulo, subtitulo, voltar, direita }: { titulo: string; subtitulo?: string; voltar?: () => void; direita?: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: voltar ? -8 : 0 }}>
      {voltar ? (
        <Pressable onPress={voltar} accessibilityRole="button" accessibilityLabel="Voltar" style={s.icoBtn} hitSlop={8}>
          <Icone nome="voltar" />
        </Pressable>
      ) : null}
      <View style={{ flex: 1 }}>
        <T v="titulo">{titulo}</T>
        {subtitulo ? <T v="pequeno">{subtitulo}</T> : null}
      </View>
      {direita}
    </View>
  );
}

type Nivel = 'principal' | 'secundario' | 'discreto';
export function Botao({ titulo, onPress, nivel = 'secundario', grande, icone, carregando, desativado, style }: {
  titulo: string; onPress?: () => void; nivel?: Nivel; grande?: boolean; icone?: string; carregando?: boolean; desativado?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const c = nivel === 'principal' ? cor.onAccent : nivel === 'discreto' ? cor.accentInk : cor.ink;
  return (
    <Pressable
      onPress={onPress}
      disabled={desativado || carregando}
      accessibilityRole="button"
      style={({ pressed }) => [
        s.btn,
        { height: grande ? controle.lg : nivel === 'discreto' ? controle.sm : controle.md },
        nivel === 'principal' && { backgroundColor: cor.accent, borderColor: cor.accent },
        nivel === 'discreto' && { borderColor: 'transparent', paddingHorizontal: 8 },
        (desativado || carregando) && { opacity: 0.45 },
        pressed && { opacity: 0.8 },
        style,
      ]}
    >
      {carregando ? <ActivityIndicator color={c} /> : (
        <>
          {icone ? <Icone nome={icone} cor={c} tamanho={18} /> : null}
          <Text style={[s.btnTxt, { color: c, fontSize: nivel === 'discreto' ? 14 : 15 }]}>{titulo}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Cartao({ children, style, onPress, destaque }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; destaque?: boolean }) {
  const base = [s.cartao, destaque && { backgroundColor: cor.accentSoft, borderColor: cor.accentSoft }, style];
  if (onPress) return <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [...base, pressed && { opacity: 0.85 }]}>{children}</Pressable>;
  return <View style={base}>{children}</View>;
}

export function Chip({ titulo, ativo, onPress }: { titulo: string; ativo?: boolean; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!ativo }}
      style={[s.chip, ativo && { backgroundColor: cor.accentSoft, borderColor: cor.accent }]}>
      <Text style={[s.chipTxt, ativo && { color: cor.accentInk, fontFamily: fonte.sansSemi }]}>{titulo}</Text>
    </Pressable>
  );
}

export function Segmento<V extends string | number>({ opcoes, valor, onChange }: { opcoes: { v: V; t: string }[]; valor: V | null; onChange: (v: V) => void }) {
  return (
    <View style={s.seg}>
      {opcoes.map((o) => (
        <Pressable key={String(o.v)} onPress={() => onChange(o.v)} accessibilityRole="button" accessibilityState={{ selected: valor === o.v }}
          style={[s.segBtn, valor === o.v && s.segOn]}>
          <Text style={[s.segTxt, valor === o.v && { color: cor.ink }]}>{o.t}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Escala({ valor, onChange, rotulo }: { valor: number | null; onChange: (v: number) => void; rotulo?: string }) {
  return (
    <View style={{ gap: 6 }}>
      {rotulo ? <T v="rotulo">{rotulo}</T> : null}
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => onChange(n)} accessibilityRole="button" accessibilityLabel={`${rotulo ?? ''} ${n} de 5`}
            style={[s.esc, valor === n && { backgroundColor: cor.accent, borderColor: cor.accent }]}>
            <Text style={[s.escTxt, valor === n && { color: cor.onAccent }]}>{n}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function Campo({ rotulo, style, ...p }: TextInputProps & { rotulo: string }) {
  return (
    <View style={[{ gap: 4, flex: 1, minWidth: 0 }, style as any]}>
      <T v="rotulo">{rotulo}</T>
      <TextInput placeholderTextColor={cor.inkMuted} style={s.campo} {...p} />
    </View>
  );
}

export function CampoSenha({ rotulo, value, onChangeText, placeholder, autoComplete }: {
  rotulo: string; value: string; onChangeText: (v: string) => void; placeholder?: string; autoComplete?: 'new-password' | 'current-password';
}) {
  const [oculta, setOculta] = useState(true);
  return (
    <View style={{ gap: 4 }}>
      <T v="rotulo">{rotulo}</T>
      <View style={{ justifyContent: 'center' }}>
        <TextInput
          value={value} onChangeText={onChangeText} secureTextEntry={oculta} autoComplete={autoComplete}
          placeholder={placeholder} placeholderTextColor={cor.inkMuted} autoCapitalize="none" style={[s.campo, { paddingRight: 52 }]}
        />
        <Pressable
          onPress={() => setOculta(!oculta)} accessibilityRole="button" accessibilityLabel={oculta ? 'Mostrar senha' : 'Esconder senha'} hitSlop={8}
          style={{ position: 'absolute', right: 8, height: 44, width: 40, alignItems: 'center', justifyContent: 'center' }}
        >
          <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={cor.inkMuted} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <SvgPath d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
            <Circle cx={12} cy={12} r={3} />
            {oculta ? null : <SvgLine x1={3} y1={3} x2={21} y2={21} />}
          </Svg>
        </Pressable>
      </View>
    </View>
  );
}

const COR_SEM: Record<TSemaforo, string> = { verde: cor.good, amarelo: cor.warn, vermelho: cor.bad };
export function PontoSemaforo({ valor, tamanho = 12 }: { valor: TSemaforo | null; tamanho?: number }) {
  return <View accessibilityLabel={valor ?? 'sem registro'} style={{ width: tamanho, height: tamanho, borderRadius: tamanho, backgroundColor: valor ? COR_SEM[valor] : cor.line }} />;
}

export function SeletorSemaforo({ valor, onChange }: { valor: TSemaforo | null; onChange: (v: TSemaforo) => void }) {
  const op: { v: TSemaforo; t: string; soft: string }[] = [
    { v: 'verde', t: 'Bem', soft: cor.goodSoft }, { v: 'amarelo', t: 'Atenção', soft: cor.warnSoft }, { v: 'vermelho', t: 'Parar', soft: cor.badSoft },
  ];
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {op.map((o) => {
        const on = valor === o.v;
        return (
          <Pressable key={o.v} onPress={() => onChange(o.v)} accessibilityRole="button" accessibilityState={{ selected: on }}
            style={[s.sem, on && { borderColor: COR_SEM[o.v], borderWidth: 2, backgroundColor: o.soft }]}>
            <PontoSemaforo valor={o.v} />
            <Text style={s.chipTxt}>{o.t}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Dica({ titulo, texto: corpo, acao, onAcao, onFechar, nota, icone = 'subir' }: {
  titulo: string; texto: string; acao?: string; onAcao?: () => void; onFechar?: () => void; nota?: string; icone?: string;
}) {
  return (
    <View style={s.dica}>
      <Icone nome={icone} cor={cor.accentInk} />
      <View style={{ flex: 1, gap: 8 }}>
        <Text style={[texto.corpo, { fontSize: 14, lineHeight: 20 }]}><Text style={{ fontFamily: fonte.sansSemi }}>{titulo} </Text>{corpo}</Text>
        {acao ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <Pressable onPress={onAcao} accessibilityRole="button" style={s.dicaBtn}><Text style={[s.btnTxt, { color: cor.accentInk, fontSize: 14 }]}>{acao}</Text></Pressable>
            {nota ? <T v="rotulo">{nota}</T> : null}
          </View>
        ) : null}
      </View>
      {onFechar ? (
        <Pressable onPress={onFechar} accessibilityRole="button" accessibilityLabel="Dispensar dica" hitSlop={8} style={{ padding: 4 }}>
          <Icone nome="fechar" tamanho={16} cor={cor.inkMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function Resumo({ rotulo, valor, unidade }: { rotulo: string; valor: string | number; unidade?: string }) {
  return (
    <View style={s.stat}>
      <T v="rotulo">{rotulo}</T>
      <Text style={texto.numero}>{valor}{unidade ? <Text style={[texto.pequeno, { fontFamily: fonte.sansMedium }]}> {unidade}</Text> : null}</Text>
    </View>
  );
}

export function Carregando() {
  return <View style={{ flex: 1, backgroundColor: cor.bg, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={cor.accent} /></View>;
}

export const s = StyleSheet.create({
  rodape: { padding: 16, paddingBottom: 28, borderTopWidth: 1, borderTopColor: cor.line, backgroundColor: cor.bg },
  icoBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16, borderRadius: raio.md, borderWidth: 1, borderColor: cor.lineStrong },
  btnTxt: { fontFamily: fonte.sansSemi, fontSize: 15 },
  cartao: { backgroundColor: cor.surface, borderWidth: 1, borderColor: cor.line, borderRadius: raio.lg, padding: 16, gap: 12 },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: raio.pill, borderWidth: 1, borderColor: cor.line, backgroundColor: cor.surface2, justifyContent: 'center' },
  chipTxt: { fontFamily: fonte.sansMedium, fontSize: 14, color: cor.ink },
  seg: { flexDirection: 'row', padding: 3, gap: 3, borderRadius: raio.md, backgroundColor: cor.surface2 },
  segBtn: { flex: 1, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: cor.surface, borderWidth: 1, borderColor: cor.line },
  segTxt: { fontFamily: fonte.sansSemi, fontSize: 14, color: cor.inkMuted },
  esc: { flex: 1, height: 40, borderRadius: raio.sm, borderWidth: 1, borderColor: cor.line, backgroundColor: cor.surface2, alignItems: 'center', justifyContent: 'center' },
  escTxt: { fontFamily: fonte.displaySemi, fontSize: 18, color: cor.ink },
  campo: { minWidth: 0, width: '100%', height: controle.md, borderRadius: raio.md, borderWidth: 1, borderColor: cor.lineStrong, backgroundColor: cor.surface2, paddingHorizontal: 12, color: cor.ink, fontFamily: fonte.sans, fontSize: 16 },
  sem: { flex: 1, height: 44, borderRadius: raio.pill, borderWidth: 1, borderColor: cor.line, backgroundColor: cor.surface2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  dica: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', backgroundColor: cor.accentSoft, borderRadius: raio.md, padding: 12, paddingRight: 8 },
  dicaBtn: { height: 32, paddingHorizontal: 12, borderRadius: raio.md, borderWidth: 1, borderColor: cor.accent, justifyContent: 'center' },
  stat: { flex: 1, backgroundColor: cor.surface2, borderRadius: raio.md, paddingVertical: 8, paddingHorizontal: 10 },
});
