import { Platform } from 'react-native';
import {
  SdkAvailabilityStatus,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  readRecords,
  requestPermission,
  type Permission,
} from 'react-native-health-connect';

// Primeira fatia: só leitura, no celular. Nada disto é enviado ao servidor nem ao personal.
// Compartilhar com o personal vem depois, com consentimento separado por tipo de dado.
export const TIPOS_SAUDE = [
  { tipo: 'Weight', rotulo: 'Peso' },
  { tipo: 'RestingHeartRate', rotulo: 'Frequência cardíaca em repouso' },
  { tipo: 'Steps', rotulo: 'Passos (últimos 7 dias)' },
  { tipo: 'SleepSession', rotulo: 'Sono (média dos últimos 7 dias)' },
] as const;

type TipoSaude = (typeof TIPOS_SAUDE)[number]['tipo'];

const PERMISSOES: Permission[] = TIPOS_SAUDE.map((t) => ({ accessType: 'read', recordType: t.tipo }));

const DIA_MS = 24 * 60 * 60 * 1000;

// Consentimento do próprio app, separado da permissão do Android. Sem ele, nada é lido.
const CHAVE_CONSENTIMENTO = 'saude_consentimento_v1';

export function consentimentoSaude(): boolean {
  return localStorage.getItem(CHAVE_CONSENTIMENTO) === '1';
}

export function definirConsentimentoSaude(aceito: boolean) {
  localStorage.setItem(CHAVE_CONSENTIMENTO, aceito ? '1' : '0');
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
