// Recebe os avisos da RevenueCat e atualiza a tabela assinaturas (o app lê dela para liberar o Pro).
// O token em RC_WEBHOOK_TOKEN é o mesmo que foi colado no campo "Authorization" do webhook na RevenueCat.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const TOKEN = Deno.env.get('RC_WEBHOOK_TOKEN') ?? '';
const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

// product_id da Play Store -> plano da tabela (mensal | trimestral | anual)
function planoDoProduto(productId: string): 'mensal' | 'trimestral' | 'anual' | null {
  if (productId.includes('mensal')) return 'mensal';
  if (productId.includes('trimestral')) return 'trimestral';
  if (productId.includes('anual')) return 'anual';
  return null;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('metodo', { status: 405 });
  if (!TOKEN || req.headers.get('authorization') !== TOKEN) return new Response('nao autorizado', { status: 401 });

  const corpo = await req.json();
  const ev = corpo?.event;
  if (!ev) return new Response('sem evento', { status: 400 });

  const userId: string = ev.app_user_id;
  const plano = planoDoProduto(ev.product_id ?? '');
  const expiraEm = ev.expiration_at_ms ? new Date(ev.expiration_at_ms).toISOString() : null;
  const emTeste = ev.period_type === 'TRIAL';

  let status: 'teste' | 'ativa' | 'cancelada' | 'expirada' | null = null;
  switch (ev.type) {
    case 'INITIAL_PURCHASE':
    case 'RENEWAL':
    case 'PRODUCT_CHANGE':
    case 'UNCANCELLATION':
      status = emTeste ? 'teste' : 'ativa';
      break;
    case 'CANCELLATION':
      // Cancelou, mas continua com acesso até a data de expiração.
      status = 'cancelada';
      break;
    case 'EXPIRATION':
      status = 'expirada';
      break;
    default:
      // Outros eventos não mudam a assinatura.
      return new Response('ignorado', { status: 200 });
  }

  const linha: Record<string, unknown> = {
    user_id: userId,
    status,
    expira_em: expiraEm,
    loja: 'play_store',
    updated_at: new Date().toISOString(),
  };
  if (plano) linha.plano = plano;

  const { error } = await admin.from('assinaturas').upsert(linha, { onConflict: 'user_id' });
  if (error) {
    console.error('erro ao gravar assinatura', error.message);
    return new Response('erro', { status: 500 });
  }
  return new Response('ok', { status: 200 });
});
