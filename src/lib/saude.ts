import { Platform } from 'react-native';
import { supabase } from '@/lib/supabase';
import { usuarioId } from '@/lib/dados';
import {
  SdkAvailabilityStatus,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  readRecords,
  requestPermission,
  type Permission,
} from 'react-native-health-connect';

// Leitura do Health Connect. Com o consentimento 'saude_guardar', os valores de peso, FC em repouso e sono
// são gravados na conta do aluno (tabela saude_leituras). Passos ficam só no celular.
// Nada disso vai para o personal: compartilhar seria outro consentimento, em outra etapa.
export const TIPOS_SAUDE = [
  { tipo: 'Weight', rotulo: 'Peso' },
  { tipo: 'RestingHeartRate', rotulo: 'Frequência cardíaca em repouso' },
  { tipo: 'Steps', rotulo: 'Passos (últimos 7 dias)' },
  { tipo: 'SleepSession', rotulo: 'Sono (média dos últimos 7 dias)' },
] as const;

export type TipoSaude = (typeof TIPOS_SAUDE)[number]['tipo'];

const PERMISSOES: Permission[] = TIPOS_SAUDE.map((t) => ({ accessType: 'read', recordType: t.tipo }));

const DIA_MS = 24 * 60 * 60 * 1000;

export const VERSAO_SAUDE = '2026-12-17';
export type ConsentimentoSaude = 'saude_leitura' | 'saude_guardar';

// Último consentimento registrado na conta. Sem registro, vale como não.
export async function consentimentoAtual(tipo: ConsentimentoSaude): Promise<boolean> {
  const uid = await usuarioId();
  if (!uid) return false;
  const { data } = await supabase.from('consentimentos').select('aceito').eq('user_id', uid).eq('tipo', tipo)
    .order('created_at', { ascending: false }).limit(1).maybeSingle();
  return !!data?.aceito;
}

// Registra o consentimento. Ao retirar o de guardar, os valores já gravados saem da visão (soft delete).
export async function registrarConsentimento(tipo: ConsentimentoSaude, aceito: boolean) {
  const uid = await usuarioId();
  if (!uid) throw new Error('sem sessão');
  const { error } = await supabase.from('consentimentos').insert({ user_id: uid, tipo, aceito, versao_texto: VERSAO_SAUDE });
  if (error) throw error;
  if (tipo === 'saude_guardar' && !aceito) {
    const { error: e2 } = await supabase.from('saude_leituras').update({ deleted_at: new Date().toISOString() }).eq('user_id', uid).is('deleted_at', null);
    if (e2) throw e2;
  }
}

// Disponível só no Android com o Health Connect instalado e atualizado.
export async function saudeDisponivel(): Promise<'ok' | 'indisponivel' | 'atualizar'> {
  if (Platform.OS !== 'android') return 'indisponivel';
  const status = await getSdkStatus();
  if (status === SdkAvailabilityStatus.SDK_AVAILABLE) return 'ok';
  if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'atualizar';
  return 'indisponivel';
}

// Tipos que o usuário já liberou.
export async function tiposLiberados(): Promise<Set<TipoSaude>> {
  await initialize();
  const concedidas = await getGrantedPermissions();
  return new Set(concedidas.map((p) => p.recordType as TipoSaude));
}

// Abre a tela de permissões do Health Connect e devolve os tipos liberados.
export async function pedirPermissoesSaude(): Promise<Set<TipoSaude>> {
  await initialize();
  const concedidas = await requestPermission(PERMISSOES);
  return new Set(concedidas.map((p) => p.recordType as TipoSaude));
}

export type ResumoSaude = {
  peso?: { valor: number; em: string };
  fcRepouso?: { valor: number; em: string };
  passos7d?: number;
  sonoMediaH?: number;
};

// Lê o mais recente de cada tipo liberado. Os tipos sem permissão ficam de fora.
export async function resumoSaude(liberados: Set<TipoSaude>): Promise<ResumoSaude> {
  const agora = new Date();
  const ha30 = new Date(agora.getTime() - 30 * DIA_MS).toISOString();
  const ha7 = new Date(agora.getTime() - 7 * DIA_MS).toISOString();
  const fim = agora.toISOString();
  const resumo: ResumoSaude = {};

  if (liberados.has('Weight')) {
    const { records } = await readRecords('Weight', { timeRangeFilter: { operator: 'between', startTime: ha30, endTime: fim }, ascendingOrder: false, pageSize: 1 });
    const r = records[0];
    if (r) resumo.peso = { valor: r.weight.inKilograms, em: r.time };
  }

  if (liberados.has('RestingHeartRate')) {
    const { records } = await readRecords('RestingHeartRate', { timeRangeFilter: { operator: 'between', startTime: ha30, endTime: fim }, ascendingOrder: false, pageSize: 1 });
    const r = records[0];
    if (r) resumo.fcRepouso = { valor: r.beatsPerMinute, em: r.time };
  }

  if (liberados.has('Steps')) {
    let total = 0;
    let pagina: string | undefined;
    do {
      const { records, pageToken } = await readRecords('Steps', { timeRangeFilter: { operator: 'between', startTime: ha7, endTime: fim }, pageSize: 1000, pageToken: pagina });
      total += records.reduce((soma, r) => soma + r.count, 0);
      pagina = pageToken;
    } while (pagina);
    resumo.passos7d = total;
  }

  if (liberados.has('SleepSession')) {
    let ms = 0;
    let dias = 0;
    let pagina: string | undefined;
    do {
      const { records, pageToken } = await readRecords('SleepSession', { timeRangeFilter: { operator: 'between', startTime: ha7, endTime: fim }, pageSize: 500, pageToken: pagina });
      for (const r of records) ms += new Date(r.endTime).getTime() - new Date(r.startTime).getTime();
      dias += records.length;
      pagina = pageToken;
    } while (pagina);
    if (dias > 0) resumo.sonoMediaH = Math.round((ms / dias / 3600000) * 10) / 10;
  }

  return resumo;
}

// Dia local no formato AAAA-MM-DD (o fuso do celular, não UTC).
function diaLocal(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function todosOsRegistros(tipo: TipoSaude, inicio: string, fim: string): Promise<any[]> {
  const todos: any[] = [];
  let pagina: string | undefined;
  do {
    const { records, pageToken } = await readRecords(tipo, { timeRangeFilter: { operator: 'between', startTime: inicio, endTime: fim }, pageSize: 1000, pageToken: pagina });
    todos.push(...records);
    pagina = pageToken;
  } while (pagina);
  return todos;
}

// Um valor por dia e por tipo: peso e FC pegam a última medição do dia; sono soma as sessões que terminaram no dia.
export async function leiturasDiarias(liberados: Set<TipoSaude>, dias = 30): Promise<{ tipo: 'peso_kg' | 'fc_repouso' | 'sono_h'; data: string; valor: number }[]> {
  const agora = new Date();
  const inicio = new Date(agora.getTime() - dias * DIA_MS).toISOString();
  const fim = agora.toISOString();
  const linhas: { tipo: 'peso_kg' | 'fc_repouso' | 'sono_h'; data: string; valor: number }[] = [];

  if (liberados.has('Weight')) {
    const ultimo = new Map<string, { t: number; v: number }>();
    for (const r of await todosOsRegistros('Weight', inicio, fim)) {
      const dia = diaLocal(r.time); const t = new Date(r.time).getTime();
      if (!ultimo.has(dia) || ultimo.get(dia)!.t < t) ultimo.set(dia, { t, v: r.weight.inKilograms });
    }
    ultimo.forEach((x, data) => linhas.push({ tipo: 'peso_kg', data, valor: Math.round(x.v * 10) / 10 }));
  }

  if (liberados.has('RestingHeartRate')) {
    const ultimo = new Map<string, { t: number; v: number }>();
    for (const r of await todosOsRegistros('RestingHeartRate', inicio, fim)) {
      const dia = diaLocal(r.time); const t = new Date(r.time).getTime();
      if (!ultimo.has(dia) || ultimo.get(dia)!.t < t) ultimo.set(dia, { t, v: r.beatsPerMinute });
    }
    ultimo.forEach((x, data) => linhas.push({ tipo: 'fc_repouso', data, valor: Math.round(x.v) }));
  }

  if (liberados.has('SleepSession')) {
    const soma = new Map<string, number>();
    for (const r of await todosOsRegistros('SleepSession', inicio, fim)) {
      const dia = diaLocal(r.endTime);
      soma.set(dia, (soma.get(dia) ?? 0) + (new Date(r.endTime).getTime() - new Date(r.startTime).getTime()));
    }
    soma.forEach((ms, data) => linhas.push({ tipo: 'sono_h', data, valor: Math.round((ms / 3600000) * 10) / 10 }));
  }

  return linhas;
}

// Grava no servidor os dias lidos (cria ou atualiza). Só roda com o consentimento de guardar.
export async function guardarLeituras(liberados: Set<TipoSaude>): Promise<number> {
  const uid = await usuarioId();
  if (!uid || !(await consentimentoAtual('saude_guardar'))) return 0;
  const linhas = (await leiturasDiarias(liberados)).map((l) => ({ ...l, user_id: uid, origem: 'health_connect', deleted_at: null, atualizado_em: new Date().toISOString() }));
  for (let i = 0; i < linhas.length; i += 200) {
    const { error } = await supabase.from('saude_leituras').upsert(linhas.slice(i, i + 200), { onConflict: 'user_id,tipo,data' });
    if (error) throw error;
  }
  return linhas.length;
}
