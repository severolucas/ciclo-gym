import type { SerieFeita } from './dados';

/**
 * Dupla progressão (regra do Ciclo Gym):
 * - topo da faixa em todas as séries → menor aumento do equipamento;
 * - dentro da faixa → mesma carga, buscar mais repetições;
 * - abaixo do mínimo 2 treinos seguidos → mesma carga (3 semanas: dica "Estagnou");
 * - semana 8 (alívio) ou semana leve → 10% menos, arredondado para um peso possível.
 */
export type Sugestao = {
  carga: number | null;
  motivo: 'subir' | 'manter' | 'aliviar' | 'sem_historico';
  ultima: { series: number; reps: number; carga: number } | null;
  dica?: 'hora_de_subir' | 'estagnou';
};

export function arredondar(carga: number, passo: number) {
  if (!passo) return Math.round(carga * 2) / 2;
  return Math.max(0, Math.round(carga / passo) * passo);
}

function resumo(s: SerieFeita[]) {
  const feitas = s.filter((x) => x.concluida && x.carga_kg != null);
  if (!feitas.length) return null;
  const carga = Math.max(...feitas.map((x) => Number(x.carga_kg)));
  const nessa = feitas.filter((x) => Number(x.carga_kg) === carga);
  return { carga, minReps: Math.min(...nessa.map((x) => x.reps ?? 0)), series: nessa.length };
}

export function sugerirCarga(
  historico: SerieFeita[][],
  faixa: { min: number; max: number; series: number },
  incremento: number | null,
  opcoes: { alivio?: boolean } = {},
): Sugestao {
  const ult = historico[0] ? resumo(historico[0]) : null;
  if (!ult) return { carga: null, motivo: 'sem_historico', ultima: null };
  const ultima = { series: ult.series, reps: ult.minReps, carga: ult.carga };
  const passo = incremento ?? 2.5;
  if (opcoes.alivio) return { carga: arredondar(ult.carga * 0.9, passo), motivo: 'aliviar', ultima };
  const anterior = historico[1] ? resumo(historico[1]) : null;
  const topo = (r: ReturnType<typeof resumo>) => !!r && r.series >= faixa.series && r.minReps >= faixa.max;
  if (topo(ult)) {
    const duasVezes = topo(anterior) && anterior!.carga === ult.carga;
    return { carga: ult.carga + passo, motivo: 'subir', ultima, dica: duasVezes ? 'hora_de_subir' : undefined };
  }
  const abaixo = (r: ReturnType<typeof resumo>) => !!r && r.minReps < faixa.min;
  const r3 = historico[2] ? resumo(historico[2]) : null;
  const estagnou = abaixo(ult) && abaixo(anterior) && abaixo(r3) && anterior!.carga === ult.carga && r3!.carga === ult.carga;
  return { carga: ult.carga, motivo: 'manter', ultima, dica: estagnou ? 'estagnou' : undefined };
}

export function fmtKg(n: number | null | undefined) {
  if (n == null) return '—';
  return (Math.round(n * 10) / 10).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' kg';
}
