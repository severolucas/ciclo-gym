import { supabase } from './supabase';

export type Semaforo = 'verde' | 'amarelo' | 'vermelho';

export type Exercicio = {
  id: string;
  slug: string;
  nome: string;
  grupo_id: string;
  musculos: string[];
  equipamento: string;
  tipo: string;
  incremento_kg: number | null;
  faixa_min: number | null;
  faixa_max: number | null;
  passos: string[];
  erros_comuns: string[];
  ilustracao: { gerador?: string } | null;
  busca_video: string | null;
};

export type ItemTreino = {
  id: string;
  ordem: number;
  series: number;
  reps_min: number;
  reps_max: number;
  descanso_s: number;
  exercicio: Exercicio;
};

export type Treino = { id: string; letra: string; nome: string; dias_semana: number[]; ordem: number; serie_id: string };
export type Serie = { id: string; nome: string; descricao: string | null; inicio: string | null; duracao_ciclo_semanas: number };

export type Checkin = {
  id?: string;
  data: string;
  semaforo: Semaforo;
  semaforo_sugerido?: Semaforo | null;
  peso_kg?: number | null;
  cintura_cm?: number | null;
  sono_h?: number | null;
  sono_qualidade?: number | null;
  energia?: number | null;
  fc_repouso?: number | null;
  sintomas?: string[];
  observacoes?: string | null;
};

export const VERSAO_CONSENTIMENTO = '2026-11-28';

export function hojeISO(d = new Date()) {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
}

export async function usuarioId() {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

// ---------- perfil e entrada ----------
export async function estadoEntrada() {
  const uid = await usuarioId();
  if (!uid) return 'sem_login' as const;
  const { data: pf } = await supabase.from('perfis').select('nome').eq('id', uid).maybeSingle();
  if (!pf?.nome?.trim()) return 'perfil' as const;
  const { data: cons } = await supabase.from('consentimentos').select('id').eq('tipo', 'dados_saude').eq('aceito', true).limit(1);
  if (!cons?.length) return 'consentimento' as const;
  const { data: serie } = await supabase.from('series').select('id').eq('user_id', uid).eq('ativa', true).is('deleted_at', null).limit(1);
  if (!serie?.length) return 'perguntas' as const;
  return 'pronto' as const;
}

export async function perfil() {
  const uid = await usuarioId();
  const { data } = await supabase.from('perfis').select('*').eq('id', uid!).single();
  return data;
}

export async function ehPro() {
  const { data } = await supabase.from('assinaturas').select('status, expira_em').maybeSingle();
  if (!data) return false;
  const valida = !data.expira_em || new Date(data.expira_em) > new Date();
  return (data.status === 'ativa' || data.status === 'teste') && valida;
}

// ---------- séries e treinos ----------
export async function serieAtiva(): Promise<{ serie: Serie; treinos: Treino[] } | null> {
  const uid = await usuarioId();
  const { data: s } = await supabase.from('series').select('id, nome, descricao, inicio, duracao_ciclo_semanas')
    .eq('user_id', uid!).eq('ativa', true).is('deleted_at', null).maybeSingle();
  if (!s) return null;
  const { data: t } = await supabase.from('treinos').select('id, letra, nome, dias_semana, ordem, serie_id')
    .eq('serie_id', s.id).is('deleted_at', null).order('ordem');
  return { serie: s as Serie, treinos: (t ?? []) as Treino[] };
}

export async function itensDoTreino(treinoId: string): Promise<ItemTreino[]> {
  const { data } = await supabase.from('treino_exercicios')
    .select('id, ordem, series, reps_min, reps_max, descanso_s, exercicio:exercicios(*)')
    .eq('treino_id', treinoId).is('deleted_at', null).order('ordem');
  return (data ?? []) as unknown as ItemTreino[];
}

export async function seriesProntas() {
  const { data } = await supabase.from('series').select('id, nome, descricao').eq('pronta', true).order('nome');
  return (data ?? []) as { id: string; nome: string; descricao: string | null }[];
}

/** Duração de ciclo escolhida pelo usuário (em semanas). */
export const DURACOES_CICLO = [4, 6, 8, 12] as const;

/** Semana contínua desde o início da série e posição no ciclo escolhido (duração em semanas). */
export function posicaoCiclo(inicio: string | null, duracao = 8, hoje = new Date()) {
  const base = inicio ? new Date(inicio + 'T00:00:00') : hoje;
  const dias = Math.max(0, Math.floor((hoje.getTime() - base.getTime()) / 86400000));
  const semana = Math.floor(dias / 7) + 1;
  return { semana, ciclo: Math.floor((semana - 1) / duracao) + 1, semanaCiclo: ((semana - 1) % duracao) + 1, duracao };
}

/** Treino de hoje pelo dia da semana; se não houver, o próximo. */
export function treinoDoDia(treinos: Treino[], hoje = new Date()) {
  const dow = hoje.getDay();
  const deHoje = treinos.find((t) => t.dias_semana.includes(dow));
  if (deHoje) return { treino: deHoje, hoje: true };
  for (let i = 1; i <= 7; i++) {
    const t = treinos.find((x) => x.dias_semana.includes((dow + i) % 7));
    if (t) return { treino: t, hoje: false, emDias: i };
  }
  return treinos[0] ? { treino: treinos[0], hoje: false } : null;
}

// ---------- check-in ----------
export async function checkinDe(data: string) {
  const { data: c } = await supabase.from('checkins').select('*').eq('data', data).is('deleted_at', null).maybeSingle();
  return c as Checkin | null;
}

export async function salvarCheckin(c: Checkin) {
  const uid = await usuarioId();
  return supabase.from('checkins').upsert({ ...c, user_id: uid }, { onConflict: 'user_id,data' });
}

export const SINTOMAS_ALERTA = ['Tontura forte', 'Vômito', 'Desidratação', 'Dor lombar ou no flanco'];

/** Sugestão do semáforo: o app sugere, a pessoa confirma. Não é avaliação médica. */
export function sugerirSemaforo(c: Partial<Checkin>): Semaforo {
  const sint = c.sintomas ?? [];
  if (sint.some((s) => SINTOMAS_ALERTA.includes(s))) return 'vermelho';
  let pontos = 0;
  if (c.energia != null && c.energia <= 2) pontos++;
  if (c.sono_h != null && c.sono_h < 6) pontos++;
  if (c.sono_qualidade != null && c.sono_qualidade <= 2) pontos++;
  if (sint.filter((s) => s !== 'Nenhum').length > 0) pontos++;
  return pontos >= 3 ? 'vermelho' : pontos >= 1 ? 'amarelo' : 'verde';
}

export async function semaforoUltimos7() {
  const d = new Date();
  d.setDate(d.getDate() - 6);
  const { data } = await supabase.from('checkins').select('data, semaforo').gte('data', hojeISO(d)).is('deleted_at', null);
  return (data ?? []) as { data: string; semaforo: Semaforo }[];
}

// ---------- água ----------
export async function aguaDe(data: string) {
  const { data: r } = await supabase.from('agua_registros').select('ml').eq('data', data).is('deleted_at', null);
  return (r ?? []).reduce((s, x) => s + x.ml, 0);
}

export async function registrarAgua(ml: number) {
  const uid = await usuarioId();
  return supabase.from('agua_registros').insert({ user_id: uid, data: hojeISO(), ml });
}

// ---------- histórico de cargas ----------
export type SerieFeita = { carga_kg: number | null; reps: number | null; concluida: boolean; sessao_id: string; created?: string };

/** Séries das últimas sessões para um exercício, da mais recente para a mais antiga (agrupadas por sessão). */
export async function historicoExercicio(exercicioId: string, sessoes = 3) {
  const { data } = await supabase.from('sessao_series')
    .select('carga_kg, reps, concluida, sessao_id, extra, sessoes!inner(data, terminou_em)')
    .eq('exercicio_id', exercicioId).eq('extra', false).is('deleted_at', null)
    .not('sessoes.terminou_em', 'is', null)
    .order('sessoes(data)', { ascending: false }).limit(sessoes * 10);
  const grupos: Record<string, SerieFeita[]> = {};
  const ordem: string[] = [];
  for (const s of (data ?? []) as any[]) {
    if (!grupos[s.sessao_id]) { grupos[s.sessao_id] = []; ordem.push(s.sessao_id); }
    grupos[s.sessao_id].push(s);
  }
  return ordem.slice(0, sessoes).map((id) => grupos[id]);
}

export async function salvarSessao(p: {
  treinoId: string; inicio: Date; fim: Date; semana: number; ciclo: number; semanaCiclo: number; esforco?: number;
  series: { exercicioId: string; trocadoDe?: string | null; numero: number; carga: number | null; reps: number | null; concluida: boolean; extra: boolean }[];
}) {
  const uid = await usuarioId();
  const { data: s, error } = await supabase.from('sessoes').insert({
    user_id: uid, treino_id: p.treinoId, data: hojeISO(p.inicio), ciclo: p.ciclo, semana_ciclo: p.semanaCiclo,
    iniciou_em: p.inicio.toISOString(), terminou_em: p.fim.toISOString(), esforco: p.esforco ?? null,
  }).select('id').single();
  if (error || !s) throw error ?? new Error('Falha ao salvar o treino');
  const linhas = p.series.map((x) => ({
    sessao_id: s.id, user_id: uid, exercicio_id: x.exercicioId, trocado_de: x.trocadoDe ?? null, numero: x.numero,
    carga_kg: x.carga, reps: x.reps, concluida: x.concluida, extra: x.extra,
  }));
  if (linhas.length) {
    const { error: e2 } = await supabase.from('sessao_series').insert(linhas);
    if (e2) throw e2;
  }
  return s.id as string;
}

export async function sessoesDaSemana() {
  const d = new Date();
  const seg = new Date(d);
  seg.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const { data } = await supabase.from('sessoes').select('id, data').gte('data', hojeISO(seg)).not('terminou_em', 'is', null).is('deleted_at', null);
  return data ?? [];
}

// Primeira abertura: nome obrigatório; telefone, WhatsApp e outro e-mail são opcionais.
export async function salvarPerfilInicial(dados: { nome: string; telefone?: string; whatsapp?: string; email_alternativo?: string }) {
  const uid = await usuarioId();
  if (!uid) throw new Error('Sem login');
  // update (e não upsert): a linha do perfil já é criada no cadastro, e o upsert exigiria
  // política de INSERT na tabela perfis, que não existe.
  const { error } = await supabase.from('perfis').update({
    nome: dados.nome.trim(),
    telefone: dados.telefone?.trim() || null,
    whatsapp: dados.whatsapp?.trim() || null,
    email_alternativo: dados.email_alternativo?.trim() || null,
  }).eq('id', uid);
  if (error) throw error;
}
