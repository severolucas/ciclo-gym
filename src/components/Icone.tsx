import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { cor as cores } from '@/lib/tema';

// Ícones de linha 24×24, traço 1.75, pontas arredondadas (guia Ciclo Gym).
const D: Record<string, (string | { c: [number, number, number] } | { r: [number, number, number, number, number] })[]> = {
  hoje: [{ r: [4, 5, 16, 15, 2] }, 'M4 10h16M9 3v4M15 3v4'],
  treino: ['M6 8v8M3 10v4M18 8v8M21 10v4M6 12h12'],
  halter: ['M6 8v8M3 10v4M18 8v8M21 10v4M6 12h12'],
  lista: ['M5 6h14M5 12h14M5 18h9'],
  evolucao: ['M4 19h16M6 15l4-4 3 3 5-6'],
  perfil: [{ c: [12, 8, 4] }, 'M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6'],
  voltar: ['M15 6l-6 6 6 6'],
  seta: ['M9 6l6 6-6 6'],
  fechar: ['M6 6l12 12M18 6L6 18'],
  check: ['M5 12l5 5 9-10'],
  mais: ['M12 5v14M5 12h14'],
  agua: ['M12 3c3 4 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 3-7 6-11z'],
  remedio: ['M9.5 9.5l5 5', 'M4.9 13.1l8.2-8.2a4.2 4.2 0 0 1 6 6l-8.2 8.2a4.2 4.2 0 0 1-6-6z'],
  timer: [{ c: [12, 13, 7] }, 'M12 13V9M10 3h4'],
  trocar: ['M7 4L4 7l3 3M4 7h13M17 20l3-3-3-3M20 17H7'],
  subir: ['M4 17l6-6 4 4 6-7M15 8h5v5'],
  busca: [{ c: [11, 11, 6] }, 'M20 20l-4.5-4.5'],
  alerta: ['M12 4l9 16H3z', 'M12 10v4M12 17v.5'],
  info: [{ c: [12, 12, 8] }, 'M12 8v5M12 16v.5'],
  lua: ['M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z'],
  trofeu: ['M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6'],
  cadeado: [{ r: [5, 11, 14, 9, 2] }, 'M8 11V8a4 4 0 0 1 8 0v3'],
  sair: ['M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10'],
};

export function Icone({ nome, tamanho = 20, cor = cores.ink }: { nome: keyof typeof D | string; tamanho?: number; cor?: string }) {
  const partes = D[nome] ?? D.info;
  return (
    <Svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke={cor} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
      {partes.map((p, i) =>
        typeof p === 'string' ? <Path key={i} d={p} /> :
        'c' in p ? <Circle key={i} cx={p.c[0]} cy={p.c[1]} r={p.c[2]} /> :
        <Rect key={i} x={p.r[0]} y={p.r[1]} width={p.r[2]} height={p.r[3]} rx={p.r[4]} />)}
    </Svg>
  );
}
