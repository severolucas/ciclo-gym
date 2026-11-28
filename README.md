# Ciclo Gym

App de treino em ciclos de 8 semanas, com a saúde junto. Android e iOS com o mesmo código (Expo SDK 58 + Expo Router), dados no Supabase.

## Rodar no celular sem instalar nada no computador (Codespaces)

1. No GitHub, abra o repositório e clique em **Code › Codespaces › Create codespace on main**.
2. Espere a instalação terminar no terminal de baixo (alguns minutos na primeira vez).
3. No terminal, rode `npm run celular` e leia o QR code com a câmera do celular (abre no Expo Go).

## Rodar no celular (Expo Go)

1. Instale o **Node.js 20 ou mais novo** no computador e o app **Expo Go** no celular (Play Store ou App Store).
2. No terminal:
   ```bash
   git clone https://github.com/severolucas/ciclo-gym
   cd ciclo-gym
   npm install
   npx expo start
   ```
3. Abra o Expo Go e leia o QR code que aparece no terminal (no iPhone, pela câmera). Computador e celular precisam estar na mesma rede Wi-Fi; se não abrir, use `npx expo start --tunnel`.

Para ver no navegador: `npx expo start --web`.

## Estrutura

- `src/app/` — telas (cada arquivo é uma rota do Expo Router)
  - `entrar`, `consentimento`, `perguntas` — entrada
  - `(abas)/hoje`, `treino`, `exercicios`, `evolucao`, `perfil` — abas
  - `checkin`, `exercicio/[slug]`, `modo-treino/[treinoId]`, `concluido/[sessaoId]`, `pro`
- `src/lib/` — Supabase, tema (guia de design), dados, regra de progressão de carga, gerador das ilustrações
- `src/components/` — componentes de interface, ícones e ilustração animada

## Banco (Supabase)

Projeto `qamwwzertflrvuhpusjm` (São Paulo). A URL e a chave pública ficam em `.env` (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`). A chave de serviço nunca vai no app.

## Regras do produto

- Plano grátis: treinar, registrar carga, check-in, água, biblioteca, evolução de saúde.
- Pro (R$ 9,90 mês · R$ 19,90 trimestre · R$ 69,90 ano): sugestão de carga, evolução de cargas, dicas, conversão na troca de exercício, Apple Saúde/Health Connect.
- Sugestão de carga por dupla progressão (`src/lib/progressao.ts`).
- Não é app médico: não diagnostica, não prescreve, não promete resultado. Dados de saúde seguem a LGPD.

## Ainda falta

Montar série do zero, medicamentos, Apple Saúde / Health Connect, login com Apple e Google, assinatura pelas lojas (RevenueCat), modo offline com sincronização, tema claro.
