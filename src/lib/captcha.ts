// Chave pública do Turnstile (Cloudflare). Pode ficar no app; o segredo fica só no Supabase.
export const SITEKEY_TURNSTILE = '0x4AAAAAAGeb47jL02CE5tWY';

// Endereço do site: o Turnstile aceita o desafio porque o widget vale para ciclogym.com.br.
export const URL_BASE = 'https://ciclogym.com.br';
export const URL_CONFIRMACAO = 'https://ciclogym.com.br/confirmado/';
export const URL_DEFINIR_SENHA = 'https://ciclogym.com.br/definir-senha.html';

export function htmlTurnstile() {
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;background:#111418;min-height:100%}body{display:flex;align-items:center;justify-content:center;min-height:100vh}</style>
</head><body><div id="t"></div>
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer></script>
<script>
function post(o){ window.ReactNativeWebView.postMessage(JSON.stringify(o)); }
var tentativas = 0;
function montar(){
  if(!window.turnstile){
    if(++tentativas > 150){ post({tipo:'erro'}); return; }
    setTimeout(montar, 100); return;
  }
  window.turnstile.render('#t', {
    sitekey: '${SITEKEY_TURNSTILE}',
    theme: 'dark',
    callback: function(token){ post({tipo:'token', token: token}); },
    'error-callback': function(){ post({tipo:'erro'}); },
    'expired-callback': function(){ post({tipo:'expirou'}); }
  });
}
montar();
</script></body></html>`;
}
