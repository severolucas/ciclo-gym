-- Ciclo Gym · Segurança 2/2: regras de linha (RLS) — cada usuário só lê e altera as próprias linhas
-- Todas as policies são refeitas aqui com o mesmo padrão, para ficarem versionadas num lugar só.
-- Novidades em relação ao que estava no banco:
--   * filho só pode apontar para um "pai" do próprio usuário (treino → série, item → treino,
--     sessão → treino, série feita → sessão, tomada → medicamento);
--   * série "pronta" (modelo do app) só o servidor cria: o usuário não consegue publicar série para todos;
--   * assinaturas: só leitura (escrita só pelo servidor, que usa service_role e ignora o RLS).

-- garantir RLS ligado em tudo (já está; fica registrado)
alter table public.perfis              enable row level security;
alter table public.consentimentos      enable row level security;
alter table public.checkins            enable row level security;
alter table public.agua_registros      enable row level security;
alter table public.series              enable row level security;
alter table public.treinos             enable row level security;
alter table public.treino_exercicios   enable row level security;
alter table public.sessoes             enable row level security;
alter table public.sessao_series       enable row level security;
alter table public.assinaturas         enable row level security;
alter table public.medicamentos        enable row level security;
alter table public.medicamento_tomadas enable row level security;
alter table public.dicas               enable row level security;

-- apaga as policies atuais das tabelas de usuário (são recriadas abaixo)
do $$
declare r record;
begin
  for r in select schemaname, tablename, policyname from pg_policies
           where schemaname = 'public' and tablename in ('perfis','consentimentos','checkins','agua_registros','series','treinos',
             'treino_exercicios','sessoes','sessao_series','assinaturas','medicamentos','medicamento_tomadas','dicas')
  loop
    execute format('drop policy %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

-- perfis (a chave é o próprio id do usuário; o perfil nasce pelo gatilho do cadastro)
create policy "perfil: dono lê"    on public.perfis for select to authenticated using ((select auth.uid()) = id);
create policy "perfil: dono altera" on public.perfis for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- consentimentos: lê e registra os próprios; não altera nem apaga
create policy "consentimento: dono lê"     on public.consentimentos for select to authenticated using ((select auth.uid()) = user_id);
create policy "consentimento: dono registra" on public.consentimentos for insert to authenticated with check ((select auth.uid()) = user_id);

-- assinaturas: só leitura da própria
create policy "assinatura: dono lê" on public.assinaturas for select to authenticated using ((select auth.uid()) = user_id);

-- tabelas simples: dono lê, cria, altera e apaga
do $$
declare t text;
begin
  foreach t in array array['checkins','agua_registros','medicamentos','dicas'] loop
    execute format('create policy "dono lê" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono cria" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono altera" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy "dono apaga" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

-- séries: o usuário vê as dele e os modelos do app (pronta, sem dono); só cria/altera série dele e nunca "pronta"
create policy "série: dono ou modelo lê" on public.series for select to authenticated
  using ((select auth.uid()) = user_id or (pronta and user_id is null));
create policy "série: dono cria" on public.series for insert to authenticated
  with check ((select auth.uid()) = user_id and not pronta and (criada_por is null or criada_por = (select auth.uid())));
create policy "série: dono altera" on public.series for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and not pronta and (criada_por is null or criada_por = (select auth.uid())));
create policy "série: dono apaga" on public.series for delete to authenticated using ((select auth.uid()) = user_id);

-- treinos: modelos (sem dono) todos leem; o usuário só põe treino em série dele
create policy "treino: dono ou modelo lê" on public.treinos for select to authenticated
  using ((select auth.uid()) = user_id or user_id is null);
create policy "treino: dono cria" on public.treinos for insert to authenticated
  with check ((select auth.uid()) = user_id
    and exists (select 1 from public.series s where s.id = serie_id and s.user_id = (select auth.uid())));
create policy "treino: dono altera" on public.treinos for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id
    and exists (select 1 from public.series s where s.id = serie_id and s.user_id = (select auth.uid())));
create policy "treino: dono apaga" on public.treinos for delete to authenticated using ((select auth.uid()) = user_id);

-- exercícios do treino: modelos todos leem; o usuário só põe item em treino dele
create policy "item: dono ou modelo lê" on public.treino_exercicios for select to authenticated
  using ((select auth.uid()) = user_id or user_id is null);
create policy "item: dono cria" on public.treino_exercicios for insert to authenticated
  with check ((select auth.uid()) = user_id
    and exists (select 1 from public.treinos t where t.id = treino_id and t.user_id = (select auth.uid())));
create policy "item: dono altera" on public.treino_exercicios for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id
    and exists (select 1 from public.treinos t where t.id = treino_id and t.user_id = (select auth.uid())));
create policy "item: dono apaga" on public.treino_exercicios for delete to authenticated using ((select auth.uid()) = user_id);

-- sessões: só do usuário, num treino dele (ou modelo, ou sem treino)
create policy "sessão: dono lê" on public.sessoes for select to authenticated using ((select auth.uid()) = user_id);
create policy "sessão: dono cria" on public.sessoes for insert to authenticated
  with check ((select auth.uid()) = user_id and (treino_id is null
    or exists (select 1 from public.treinos t where t.id = treino_id and (t.user_id = (select auth.uid()) or t.user_id is null))));
create policy "sessão: dono altera" on public.sessoes for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and (treino_id is null
    or exists (select 1 from public.treinos t where t.id = treino_id and (t.user_id = (select auth.uid()) or t.user_id is null))));
create policy "sessão: dono apaga" on public.sessoes for delete to authenticated using ((select auth.uid()) = user_id);

-- séries feitas na sessão: só numa sessão do usuário
create policy "série feita: dono lê" on public.sessao_series for select to authenticated using ((select auth.uid()) = user_id);
create policy "série feita: dono cria" on public.sessao_series for insert to authenticated
  with check ((select auth.uid()) = user_id
    and exists (select 1 from public.sessoes s where s.id = sessao_id and s.user_id = (select auth.uid())));
create policy "série feita: dono altera" on public.sessao_series for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id
    and exists (select 1 from public.sessoes s where s.id = sessao_id and s.user_id = (select auth.uid())));
create policy "série feita: dono apaga" on public.sessao_series for delete to authenticated using ((select auth.uid()) = user_id);

-- tomadas de remédio: só de um medicamento do usuário
create policy "tomada: dono lê" on public.medicamento_tomadas for select to authenticated using ((select auth.uid()) = user_id);
create policy "tomada: dono cria" on public.medicamento_tomadas for insert to authenticated
  with check ((select auth.uid()) = user_id
    and exists (select 1 from public.medicamentos m where m.id = medicamento_id and m.user_id = (select auth.uid())));
create policy "tomada: dono altera" on public.medicamento_tomadas for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id
    and exists (select 1 from public.medicamentos m where m.id = medicamento_id and m.user_id = (select auth.uid())));
create policy "tomada: dono apaga" on public.medicamento_tomadas for delete to authenticated using ((select auth.uid()) = user_id);
