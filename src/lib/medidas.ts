import { supabase } from '@/lib/supabase';
import { usuarioId } from '@/lib/dados';

/** Ficha de início: tudo opcional. */
export type Ficha = {
  nome_completo: string | null;
  idade: number | null;
  altura_cm: number | null;
  dias_por_semana: number | null;
};

/** Medidas de uma medição. Todas opcionais. */
export type Medidas = {
  peso_kg: number | null;
  cintura_cm: number | null;
  quadril_cm: number | null;
  braco_cm: number | null;
  coxa_cm: number | null;
};

export type MedidaRegistrada = Medidas & { id: string; data: string; origem: 'aluno' | 'personal' };

export const CAMPOS_MEDIDA: { chave: keyof Medidas; rotulo: string }[] = [
  { chave: 'peso_kg', rotulo: 'Peso (kg)' },
  { chave: 'cintura_cm', rotulo: 'Cintura (cm)' },
  { chave: 'quadril_cm', rotulo: 'Quadril (cm)' },
  { chave: 'braco_cm', rotulo: 'Braço (cm)' },
  { chave: 'coxa_cm', rotulo: 'Coxa (cm)' },
];

/** Lê a ficha do aluno (dele mesmo, ou de um aluno vinculado com consentimento). */
export async function lerFicha(alunoId: string): Promise<Ficha | null> {
  const { data, error } = await supabase
    .from('fichas_aluno')
    .select('nome_completo, idade, altura_cm, dias_por_semana')
    .eq('user_id', alunoId)
    .maybeSingle();
  if (error) throw error;
  return data as Ficha | null;
}

/** Salva a ficha. Quem preenche (aluno ou personal) fica registrado em preenchido_por. */
export async function salvarFicha(alunoId: string, ficha: Ficha) {
  const uid = await usuarioId();
  if (!uid) throw new Error('Sem login');
  const { error } = await supabase.from('fichas_aluno').upsert({
    user_id: alunoId,
    ...ficha,
    preenchido_por: uid,
    atualizado_em: new Date().toISOString(),
  }, { onConflict: 'user_id' });
  if (error) throw error;
}

/** Histórico de medições do aluno, da mais recente para a mais antiga. */
export async function listarMedidas(alunoId: string): Promise<MedidaRegistrada[]> {
  const { data, error } = await supabase
    .from('medidas')
    .select('id, data, origem, peso_kg, cintura_cm, quadril_cm, braco_cm, coxa_cm')
    .eq('user_id', alunoId)
    .is('deleted_at', null)
    .order('data', { ascending: false })
    .order('criado_em', { ascending: false });
  if (error) throw error;
  return (data ?? []) as MedidaRegistrada[];
}

/** Registra uma medição de rotina. Só grava se pelo menos um campo foi preenchido. */
export async function registrarMedidas(alunoId: string, medidas: Medidas) {
  const preenchidas = Object.values(medidas).some((v) => v != null);
  if (!preenchidas) return false;
  const uid = await usuarioId();
  if (!uid) throw new Error('Sem login');
  const origem = uid === alunoId ? 'aluno' : 'personal';
  const { error } = await supabase.from('medidas').insert({
    user_id: alunoId,
    origem,
    registrado_por: uid,
    ...medidas,
  });
  if (error) throw error;
  return true;
}
