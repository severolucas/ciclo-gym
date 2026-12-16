import { Platform } from 'react-native';
import Purchases, { type PurchasesPackage, LOG_LEVEL } from 'react-native-purchases';
import { usuarioId } from '@/lib/dados';

// Chave pública do SDK da RevenueCat para o app Android (feita para ficar no app, como a chave pública do Supabase).
const CHAVE_ANDROID = 'goog_qeRdLvrTTkmESXaWKNvojQGjNlv';
// Nome do entitlement criado no RevenueCat. O app libera o Pro quando ele estiver ativo.
export const ENTITLEMENT_PRO = 'Ciclo Gym Pro';

let configurado = false;

// Configura o SDK uma vez e liga a compra ao usuário logado (appUserID = id do Supabase).
export async function iniciarCompras() {
  if (Platform.OS !== 'android') return false;
  const uid = await usuarioId();
  if (!uid) return false;
  if (!configurado) {
    Purchases.setLogLevel(LOG_LEVEL.WARN);
    Purchases.configure({ apiKey: CHAVE_ANDROID, appUserID: uid });
    configurado = true;
  } else {
    await Purchases.logIn(uid);
  }
  return true;
}

// Pacotes da oferta atual (mensal, trimestral, anual), ou [] se não houver.
export async function pacotesDisponiveis(): Promise<PurchasesPackage[]> {
  if (!(await iniciarCompras())) return [];
  const ofertas = await Purchases.getOfferings();
  return ofertas.current?.availablePackages ?? [];
}

// Compra um pacote. Retorna true se o Pro ficou ativo nesta compra.
export async function comprar(pacote: PurchasesPackage): Promise<boolean> {
  const { customerInfo } = await Purchases.purchasePackage(pacote);
  return !!customerInfo.entitlements.active[ENTITLEMENT_PRO];
}

// Restaura compras feitas antes (outro aparelho ou reinstalação).
export async function restaurarCompras(): Promise<boolean> {
  if (!(await iniciarCompras())) return false;
  const info = await Purchases.restorePurchases();
  return !!info.entitlements.active[ENTITLEMENT_PRO];
}
