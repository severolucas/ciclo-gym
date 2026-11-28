import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import Svg, { Ellipse, G, Line, Path } from 'react-native-svg';
import { C, EXERCICIOS, cena } from '@/lib/figura';
import { cor } from '@/lib/tema';
import { Icone } from './Icone';

const DURACAO = 3000; // ida e volta, com suavização

/** Ilustração do exercício. `animar` faz o movimento completo; respeita "reduzir movimento". */
export function Ilustracao({ gerador, animar = true, tamanho = 'grande' }: { gerador?: string | null; animar?: boolean; tamanho?: 'grande' | 'mini' }) {
  const ex = gerador ? EXERCICIOS[gerador] : undefined;
  const [t, setT] = useState(ex?.b && !animar ? 1 : 0);
  const [reduzir, setReduzir] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduzir).catch(() => {});
  }, []);

  useEffect(() => {
    if (!ex?.b || !animar || reduzir) return;
    let raf = 0;
    const inicio = Date.now();
    const passo = () => {
      const fase = ((Date.now() - inicio) % DURACAO) / DURACAO; // 0..1
      const ida = fase < 0.5 ? fase * 2 : (1 - fase) * 2;
      setT(0.5 - 0.5 * Math.cos(Math.PI * ida));
      raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [ex, animar, reduzir]);

  const camadas = useMemo(() => (ex ? cena(ex, t) : []), [ex, t]);

  if (!ex) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Icone nome="halter" tamanho={tamanho === 'mini' ? 22 : 40} cor={cor.lineStrong} />
      </View>
    );
  }
  const s = ex.scale ?? 0.9;
  const [ox, oy] = ex.origin ?? [160, 196];
  const [sx, sy, sr] = ex.shadow;
  return (
    <Svg width="100%" height="100%" viewBox={ex.vb ?? '0 0 320 210'} accessibilityLabel={ex.label} accessibilityRole="image">
      <G transform={`matrix(${s} 0 0 ${s} ${ox * (1 - s)} ${oy * (1 - s)})`}>
        <Ellipse cx={sx} cy={sy} rx={sr} ry={5} fill="#15181D" />
        <Line x1={30} y1={196} x2={290} y2={196} stroke="#2C323C" strokeWidth={2} />
        {(ex.cena ?? []).map((l, i) => <Path key={'c' + i} d={l.d} fill={l.color} />)}
        {camadas.map((l, i) => {
          if (l.ring) return <Path key={i} d={l.d} fill="none" stroke={l.color} strokeWidth={3} />;
          const braco = l.role === 'uarm' || l.role === 'farm' || l.role === 'hand';
          return <Path key={i} d={l.d} fill={l.color} fillOpacity={l.role === 'mus' ? 0.92 : 1} stroke={braco ? C.bg : undefined} strokeWidth={braco ? 1.6 : 0} />;
        })}
      </G>
    </Svg>
  );
}
