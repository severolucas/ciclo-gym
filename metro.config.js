const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Só para os prints de teste (testes/prints): troca o cliente do Supabase por um falso,
// que lê dados de exemplo. Sem a variável CICLO_PRINTS=1, o build é o normal.
if (process.env.CICLO_PRINTS === '1') {
  const falso = require.resolve('./testes/prints/supabase-falso.js');
  const resolverPadrao = config.resolver.resolveRequest;
  config.resolver.resolveRequest = (contexto, nome, plataforma) => {
    if (nome === '@supabase/supabase-js') return { type: 'sourceFile', filePath: falso };
    return resolverPadrao ? resolverPadrao(contexto, nome, plataforma) : contexto.resolveRequest(contexto, nome, plataforma);
  };
}

module.exports = config;
