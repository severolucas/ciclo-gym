# Módulo Personal

Estado: **banco testado** no branch `modulo-personal-teste` do Supabase. Não aplicado em produção.

Testes feitos no branch: convite criado e aceito; convite não reutilizável; personal lê a aluna vinculada; personal não lê check-ins sem consentimento de saúde e lê com consentimento; aluna não consegue se tornar personal.

Achados desses testes:
- A regra de tipos de `consentimentos` não aceitava os tipos novos. Corrigido na migração.
- Em produção, `authenticated` tem UPDATE de tabela em `perfis`, então a restrição de `e_personal` ainda não vale lá. Esta migração corrige isso ao ser aplicada.

## Decisões fechadas

- **Preço**: R$ 139,90 por mês, com até 8 alunos. Cada aluno extra custa R$ 7,90.
- **Entrada do aluno**: convite por link. O aluno cria a própria conta, aceita o convite e escolhe o que compartilhar. O personal nunca cria conta nem toca em senha de aluno.
- **Aluno com personal e assinatura própria**: na abertura, escolhe "Meu personal" ou "Meu treino". A escolha fica salva, e dá para trocar dentro da visão atual.
- **Dados de saúde**: o personal só vê dados de saúde com autorização do aluno, por tipo. Medicamentos nunca são compartilhados.
- **Exercício livre**: nome e texto de execução. Sem pictograma, com ícone genérico.
- **Quem é personal**: só muda pelo servidor (flag `e_personal`). O app não permite alterar essa coluna.

## Como funciona o convite

1. O personal chama `criar_convite()` e recebe um token (guardado só como hash, validade de 7 dias).
2. Ele envia o link para o aluno.
3. O aluno, já logado, chama `aceitar_convite(token, tipos)`, com `compartilhar:treinos` e/ou `compartilhar:saude`.
4. Vira um vínculo ativo, e os consentimentos são gravados na tabela `consentimentos`, que é append-only.
5. Para revogar, o aluno registra um novo consentimento com `aceito = false`. Encerrar o vínculo usa `encerrar_vinculo(id)`.

## O que a migração faz

Arquivo: `supabase/migrations/20261216120000_modulo_personal.sql`

- Tabelas novas: `vinculos`, `convites`, `exercicios_personais`.
- Coluna nova em `treino_exercicios`: `exercicio_personal_id`, com regra de que cada item usa catálogo **ou** exercício livre.
- Séries e treinos: o personal cria e edita para o aluno com vínculo ativo, e lê o que o aluno tem.
- Histórico de treino (`sessoes`, `sessao_series`): só com `compartilhar:treinos`.
- Check-ins: só com `compartilhar:saude`.
- Limite de alunos por personal, em função `limite_alunos` (valor provisório de 8).
- Revogação de escrita direta em `perfis.e_personal`.

## Pendências antes de aplicar

1. **Confirmar** se as migrações da PR #1 (segurança e RLS) já estão no banco. A nova migração parte delas.
2. **Verificar** os nomes das colunas de `sessao_series` (`sessao_id`), que não foram conferidas.
3. **Testar** em banco de teste (branch do Supabase), sem tocar em produção.
4. **Definir** o plano Personal no banco (cobrança e limite real).

## Fora deste rascunho (fases seguintes)

- Telas do personal (lista de alunos, montar treino, exercícios livres) e a escolha de visão na abertura.
- Compartilhamento de dados do Health Connect com o personal (depende do consentimento de saúde já feito no Android).
- Notificação com cronômetro de descanso na tela bloqueada e botões para registrar série e pular (ver seção abaixo).

## Cronômetro na tela bloqueada (planejamento)

- **Android**: notificação persistente com cronômetro e botões (registrar série, pular). Depende de canal de notificação com visibilidade pública e de testar em aparelho real.
- **iPhone**: Live Activities. Botões interativos exigem iOS 17 ou mais recente, e o projeto ainda não tem workflow de build iOS. Só dá para validar depois de montar o build.
- Nenhum dos dois pode ser testado sem build nativo.
