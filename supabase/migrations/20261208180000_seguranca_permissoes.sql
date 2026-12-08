-- Ciclo Gym · Segurança 1/2: permissões das tabelas (grants)
-- O RLS decide QUAIS LINHAS cada um vê; o grant decide O QUE cada papel pode tentar fazer.
-- Hoje anon (visitante sem login) e authenticated têm TODOS os privilégios em todas as tabelas,
-- inclusive TRUNCATE (apagar a tabela inteira, que o RLS não barra), TRIGGER e REFERENCES.
-- Aqui fica só o necessário para o app funcionar.

-- 1) ninguém pelo cliente: TRUNCATE, TRIGGER, REFERENCES
revoke truncate, trigger, references on all tables in schema public from anon, authenticated;

-- 2) visitante sem login (anon): só lê o catálogo e entra na lista de espera do site
revoke all on table
  public.perfis, public.consentimentos, public.checkins, public.agua_registros, public.treinos,
  public.treino_exercicios, public.sessoes, public.sessao_series, public.series, public.assinaturas,
  public.medicamentos, public.medicamento_tomadas, public.dicas
  from anon;
revoke insert, update, delete on table public.exercicios, public.exercicio_alternativas, public.grupos_musculares from anon;
grant select on table public.exercicios, public.exercicio_alternativas, public.grupos_musculares to anon;
-- lista_espera continua como está: anon e authenticated só podem inserir

-- 3) catálogo (exercícios e grupos): logado só lê; quem muda é o servidor
revoke insert, update, delete on table public.exercicios, public.exercicio_alternativas, public.grupos_musculares from authenticated;
grant select on table public.exercicios, public.exercicio_alternativas, public.grupos_musculares to authenticated;

-- 4) assinaturas: o usuário só LÊ a própria; só o servidor (service_role) grava. Ninguém se dá o Pro.
revoke insert, update, delete on table public.assinaturas from authenticated;
grant select on table public.assinaturas to authenticated;

-- 5) consentimentos: registro de aceite; o usuário lê e registra, nunca altera nem apaga
revoke update, delete on table public.consentimentos from authenticated;
grant select, insert on table public.consentimentos to authenticated;

-- 6) perfis: o perfil nasce pelo gatilho do cadastro; o usuário lê e altera só os campos dele.
--    id, e_personal e created_at ficam de fora (ninguém se marca como personal pelo app).
revoke insert, update, delete on table public.perfis from authenticated;
grant select on table public.perfis to authenticated;
grant update (nome, foco, experiencia, dias_semana, local_treino, tempo_treino_min, unidade_peso, meta_agua_ml,
  tema, semanas_ciclo_habitual, telefone, whatsapp, email_alternativo, updated_at) on table public.perfis to authenticated;

-- 7) dados do usuário: lê, cria, altera e apaga (o RLS limita às próprias linhas)
grant select, insert, update, delete on table
  public.checkins, public.agua_registros, public.treinos, public.treino_exercicios, public.sessoes,
  public.sessao_series, public.series, public.medicamentos, public.medicamento_tomadas, public.dicas
  to authenticated;

-- 8) funções: o gatilho set_updated_at não precisa ser chamado por ninguém direto
revoke execute on function public.set_updated_at() from public, anon, authenticated;
-- excluir_minha_conta: só logado (apaga a própria conta, pelo auth.uid()); visitante não
revoke execute on function public.excluir_minha_conta() from public, anon;
grant execute on function public.excluir_minha_conta() to authenticated;
revoke execute on function public.copiar_serie_pronta(uuid) from public, anon;
grant execute on function public.copiar_serie_pronta(uuid) to authenticated;
