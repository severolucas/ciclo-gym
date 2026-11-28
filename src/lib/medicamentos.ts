import { supabase } from './supabase';
import { usuarioId } from './dados';

export type Frequencia = 'diaria' | 'dias_especificos';

export type Medicamento = {
  id: string;
  nome: string;
  dose_texto: string | null;
  frequencia: Frequencia;
  dias_semana: number[];
  horarios: string[]; // HH:MM
  lembrete: boolean;
};

export type Tomada = { id: string; medicamento_id: string; previsto_para: string | null; tomado_em: string };

export const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

export function horasValidas(texto: string) {
  const lista = texto.split(',').map((h) => h.trim()).filter(Boolean);
  if (!lista.length || lista.some((h) => !HORA.test(h))) return null;
  return [...new Set(lista)].sort();
}

export async function listarMedicamentos(): Promise<Medicamento[]> {
  const { data } = await supabase.from('medicamentos')
    .select('id, nome, dose_texto, frequencia, dias_semana, horarios, lembrete')
    .eq('ativo', true).is('deleted_at', null).order('nome');
  return ((data ?? []) as any[]).map((m) => ({ ...m, horarios: (m.horarios ?? []).map((h: string) => h.slice(0, 5)) }));
}

export async function salvarMedicamento(m: Omit<Medicamento, 'id'> & { id?: string }) {
  const uid = await usuarioId();
  const dados = {
    nome: m.nome.trim(),
    dose_texto: m.dose_texto?.trim() || null,
    frequencia: m.frequencia,
    dias_semana: m.frequencia === 'dias_especificos' ? m.dias_semana : [],
    horarios: m.horarios,
    lembrete: m.lembrete,
  };
  if (m.id) return supabase.from('medicamentos').update(dados).eq('id', m.id);
  return supabase.from('medicamentos').insert({ ...dados, user_id: uid! });
}

export async function excluirMedicamento(id: string) {
  return supabase.from('medicamentos').update({ deleted_at: new Date().toISOString(), ativo: false }).eq('id', id);
}

/** Doses previstas para um dia, a partir dos medicamentos ativos. */
export function dosesDoDia(meds: Medicamento[], dataISO: string) {
  const diaSemana = new Date(`${dataISO}T12:00:00`).getDay();
  const doses: { med: Medicamento; hora: string; previsto: string }[] = [];
  for (const med of meds) {
    if (med.frequencia === 'dias_especificos' && !med.dias_semana.includes(diaSemana)) continue;
    for (const hora of med.horarios) {
      doses.push({ med, hora, previsto: new Date(`${dataISO}T${hora}:00`).toISOString() });
    }
  }
  return doses.sort((a, b) => a.hora.localeCompare(b.hora));
}

/** Tomadas registradas no dia, por medicamento e horário previsto. */
export async function tomadasDoDia(dataISO: string): Promise<Tomada[]> {
  const ini = new Date(`${dataISO}T00:00:00`).toISOString();
  const fim = new Date(new Date(`${dataISO}T00:00:00`).getTime() + 86400000).toISOString();
  const { data } = await supabase.from('medicamento_tomadas')
    .select('id, medicamento_id, previsto_para, tomado_em')
    .gte('previsto_para', ini).lt('previsto_para', fim).is('deleted_at', null);
  return (data ?? []) as Tomada[];
}

export async function marcarTomada(medicamentoId: string, previsto: string) {
  const uid = await usuarioId();
  return supabase.from('medicamento_tomadas').insert({
    medicamento_id: medicamentoId, user_id: uid!, previsto_para: previsto, tomado_em: new Date().toISOString(),
  });
}

export async function desmarcarTomada(tomadaId: string) {
  return supabase.from('medicamento_tomadas').update({ deleted_at: new Date().toISOString() }).eq('id', tomadaId);
}
