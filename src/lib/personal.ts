import { supabase } from '@/lib/supabase';
import { usuarioId } from '@/lib/dados';

export type Vagas = {
  alunos_ativos: number;
  limite_plano: number;
  extras: number;
  custo_extra_mensal: number;
};

export type AlunoVinculado = {
  vinculo_id: string;
  aluno_id: string;
  nome: string;
  desde: string;
};

/** Quantos alunos o personal tem, o limite do plano e o custo extra atual. */
export async function minhasVagas(): Promise<Vagas> {
  const { data, error } = await supabase.rpc('vagas_personal');
  if (error) throw error;
  const linha = Array.isArray(data) ? data[0] : data;
  return {
    alunos_ativos: Number(linha?.alunos_ativos ?? 0),
    limite_plano: Number(linha?.limite_plano ?? 8),
    extras: Number(linha?.extras ?? 0),
    custo_extra_mensal: Number(linha?.custo_extra_mensal ?? 0),
  };
}

/** Alunos com vínculo ativo com este personal. */
export async function listarAlunos(): Promise<AlunoVinculado[]> {
  const uid = await usuarioId();
  if (!uid) return [];
  const { data, error } = await supabase
    .from('vinculos')
    .select('id, aluno_id, criado_em, aluno:perfis!aluno_id(nome)')
    .eq('personal_id', uid)
    .eq('status', 'ativo')
    .order('criado_em', { ascending: true });
  if (error) throw error;
  return (data ?? []).map((v: any) => ({
    vinculo_id: v.id,
    aluno_id: v.aluno_id,
    nome: v.aluno?.nome || 'Aluno sem nome',
    desde: v.criado_em,
  }));
}

/** Gera o link de convite. O token vem uma única vez e só fica guardado como hash. */
export async function criarConvite(): Promise<string> {
  const { data, error } = await supabase.rpc('criar_convite');
  if (error) throw error;
  return String(data);
}

export function linkDoConvite(token: string) {
  // Link https: clicável no WhatsApp e no SMS. A página do site abre o app pelo esquema ciclogym://.
  return `https://ciclogym.com.br/convite/${encodeURIComponent(token)}`;
}

/** Inativa o aluno: encerra o vínculo e libera a vaga na cota. */
export async function inativarAluno(vinculoId: string) {
  const { error } = await supabase.rpc('encerrar_vinculo', { p_vinculo: vinculoId });
  if (error) throw error;
}

/** O aluno aceita o convite e escolhe o que compartilhar com o personal. */
export async function aceitarConvite(token: string, tipos: string[]) {
  const { error } = await supabase.rpc('aceitar_convite', { p_token: token, p_tipos: tipos });
  if (error) throw error;
}
