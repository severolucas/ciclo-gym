import { supabase } from './supabase';
import { hojeISO, usuarioId, type Exercicio } from './dados';

export type ItemRascunho = { exercicio: Exercicio; series: number; repsMin: number; repsMax: number; descanso: number };
export type TreinoRascunho = { nome: string; dias: number[]; itens: ItemRascunho[] };
export type Rascunho = { nome: string; treinos: TreinoRascunho[]; duracao?: number };

export const MAX_TREINOS = 6;
export const MAX_ITENS = 15;

let rascunho: Rascunho = { nome: '', treinos: [] };

export function getRascunho(): Rascunho {
  return rascunho;
}

export function setRascunho(r: Rascunho) {
  rascunho = r;
}

export function novoTreino(): TreinoRascunho {
  return { nome: '', dias: [], itens: [] };
}

export function itemPadrao(e: Exercicio): ItemRascunho {
  return {
    exercicio: e,
    series: 3,
    repsMin: e.faixa_min ?? 8,
    repsMax: e.faixa_max ?? 12,
    descanso: 90,
  };
}

/** Valida o rascunho e devolve a primeira mensagem de erro, ou null se estiver pronto. */
export function erroDoRascunho(r: Rascunho): string | null {
  if (!r.nome.trim()) return 'Dê um nome para a série.';
  if (!r.treinos.length) return 'Adicione pelo menos um treino.';
  for (const [i, t] of r.treinos.entries()) {
    const letra = String.fromCharCode(65 + i);
    if (!t.nome.trim()) return `Dê um nome para o treino ${letra}.`;
    if (!t.itens.length) return `Adicione exercícios ao treino ${letra}.`;
    for (const it of t.itens) {
      if (it.series < 1 || it.series > 10) return `${it.exercicio.nome}: séries entre 1 e 10.`;
      if (it.repsMin < 1 || it.repsMax < it.repsMin) return `${it.exercicio.nome}: confira as repetições.`;
    }
  }
  return null;
}

/** Grava a série, os treinos e os exercícios. Se ativar, desativa a série atual antes (só pode haver uma ativa). */
export async function salvarSerie(r: Rascunho, ativar: boolean) {
  const uid = await usuarioId();
  if (!uid) throw new Error('sem_login');

  const { data: serie, error: e1 } = await supabase.from('series').insert({
    user_id: uid, criada_por: uid, nome: r.nome.trim(), descricao: null, pronta: false,
    ativa: false, ciclo_8_semanas: (r.duracao ?? 8) === 8, duracao_ciclo_semanas: r.duracao ?? 8, inicio: null,
  }).select('id').single();
  if (e1 || !serie) throw e1 ?? new Error('serie');

  for (const [i, t] of r.treinos.entries()) {
    const { data: treino, error: e2 } = await supabase.from('treinos').insert({
      serie_id: serie.id, user_id: uid, letra: String.fromCharCode(65 + i), nome: t.nome.trim(),
      dias_semana: t.dias, ordem: i,
    }).select('id').single();
    if (e2 || !treino) throw e2 ?? new Error('treino');

    const itens = t.itens.map((it, j) => ({
      treino_id: treino.id, user_id: uid, exercicio_id: it.exercicio.id, ordem: j,
      series: it.series, reps_min: it.repsMin, reps_max: it.repsMax, descanso_s: it.descanso,
    }));
    const { error: e3 } = await supabase.from('treino_exercicios').insert(itens);
    if (e3) throw e3;
  }

  if (ativar) {
    const { error: e4 } = await supabase.from('series').update({ ativa: false }).eq('user_id', uid).eq('ativa', true);
    if (e4) throw e4;
    const { error: e5 } = await supabase.from('series').update({ ativa: true, inicio: hojeISO() }).eq('id', serie.id);
    if (e5) throw e5;
  }
  return serie.id;
}
