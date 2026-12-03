import Svg, { Line, Path, Rect } from 'react-native-svg';
import { cor } from '@/lib/tema';

export function Logo() {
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
