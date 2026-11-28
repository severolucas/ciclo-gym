// Tokens do guia de design Ciclo Gym (tema escuro primeiro).
export const cor = {
  bg: '#111418',
  surface: '#181C22',
  surface2: '#20252D',
  line: '#2C323C',
  lineStrong: '#5F6978',
  ink: '#ECEFF3',
  inkMuted: '#98A1AE',
  accent: '#6E8BFF',
  accentSoft: '#232C52',
  onAccent: '#0B1020',
  accentInk: '#9DB0FF',
  good: '#3DBE7A',
  warn: '#E2B33F',
  bad: '#EF5A5F',
  goodSoft: '#163526',
  warnSoft: '#3A2F12',
  badSoft: '#3D1A1C',
};

export const espaco = { 1: 4, 2: 8, 3: 12, 4: 16, 6: 24, 8: 32 } as const;
export const raio = { sm: 6, md: 10, lg: 16, pill: 999 } as const;
export const controle = { sm: 32, md: 40, lg: 48 } as const;

export const fonte = {
  display: 'BarlowCondensed_700Bold',
  displaySemi: 'BarlowCondensed_600SemiBold',
  sans: 'Barlow_400Regular',
  sansMedium: 'Barlow_500Medium',
  sansSemi: 'Barlow_600SemiBold',
};

export const texto = {
  numeroXl: { fontFamily: fonte.display, fontSize: 44, lineHeight: 46, color: cor.ink },
  display: { fontFamily: fonte.display, fontSize: 32, lineHeight: 34, color: cor.ink },
  titulo: { fontFamily: fonte.displaySemi, fontSize: 22, lineHeight: 26, color: cor.ink },
  numero: { fontFamily: fonte.displaySemi, fontSize: 20, lineHeight: 24, color: cor.ink },
  subtitulo: { fontFamily: fonte.sansSemi, fontSize: 16, lineHeight: 22, color: cor.ink },
  corpo: { fontFamily: fonte.sans, fontSize: 15, lineHeight: 22, color: cor.ink },
  pequeno: { fontFamily: fonte.sans, fontSize: 13, lineHeight: 18, color: cor.inkMuted },
  rotulo: { fontFamily: fonte.sansSemi, fontSize: 12, lineHeight: 16, color: cor.inkMuted },
} as const;
