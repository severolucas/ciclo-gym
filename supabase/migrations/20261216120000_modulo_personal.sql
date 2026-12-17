-- Ciclo Gym · Módulo Personal: vínculos, convites, exercícios livres e acesso do personal aos dados do aluno
--
-- Testada no branch de teste do Supabase (modulo-personal-teste). NÃO aplicada em produção.
-- Pré-requisito: 20261208180000_seguranca_permissoes e 20261208180100_seguranca_policies (PR #1, fechada sem merge).
-- Confirmar se essas duas já foram aplicadas no banco antes de rodar esta.
--
-- Regras desta migração:
--   * o personal só enxerga o aluno com vínculo ativo;
--   * dados de treino só com o consentimento 'compartilhar:treinos';
--   * dados de saúde (check-ins) só com 'compartilhar:saude';
--   * medicamentos nunca são compartilhados;
--   * o aluno entra por convite (token guardado só como hash, validade de 7 dias);
--   * ninguém se torna personal pelo app: e_personal só muda pelo servidor.

-- ---------------------------------------------------------------------------
-- 1) Quem é personal não pode se auto-promover
-- ---------------------------------------------------------------------------
revoke update on public.perfis from authenticated;
grant update (nome, foco, experiencia, dias_semana, local_treino, tempo_treino_min, unidade_peso,
              meta_agua_ml, tema, updated_at, semanas_ciclo_habitual, telefone, whatsapp, email_alternativo)
  on public.perfis to authenticated;

-- Consentimentos novos do módulo personal (a regra de tipos antiga não os aceitava)
alter table public.consentimentos drop constraint if exists consentimentos_tipo_check;
alter table public.consentimentos add constraint consentimentos_tipo_check
  check (tipo = any (array['dados_saude'::text, 'apple_saude'::text, 'health_connect'::text, 'termos'::text,
                           'compartilhar:treinos'::text, 'compartilhar:saude'::text]));

-- ---------------------------------------------------------------------------
-- 2) Vínculo personal–aluno
-- ---------------------------------------------------------------------------
create table if not exists public.vinculos (
  id           uuid primary key default gen_random_uuid(),
  personal_id  uuid not null references public.perfis(id) on delete cascade,
  aluno_id     uuid not null references public.perfis(id) on delete cascade,
  status       text not null default 'ativo' check (status in ('ativo', 'encerrado')),
  criado_em    timestamptz not null default now(),
  encerrado_em timestamptz,
  constraint vinculo_nao_e_o_mesmo check (personal_id <> aluno_id)
);
create unique index if not exists vinculo_ativo_unico on public.vinculos (personal_id, aluno_id) where status = 'ativo';
create index if not exists vinculo_aluno_ativo on public.vinculos (aluno_id) where status = 'ativo';

alter table public.vinculos enable row level security;
revoke all on public.vinculos from anon, authenticated;
grant select on public.vinculos to authenticated;

create policy "vinculo: personal ou aluno lê" on public.vinculos for select to authenticated
  using ((select auth.uid()) in (personal_id, aluno_id));

-- ---------------------------------------------------------------------------
-- 3) Convites (só por função; o token nunca fica guardado)
-- ---------------------------------------------------------------------------
create table if not exists public.convites (
  id          uuid primary key default gen_random_uuid(),
  personal_id uuid not null references public.perfis(id) on delete cascade,
  token_hash  text not null unique,
  criado_em   timestamptz not null default now(),
  expira_em   timestamptz not null default (now() + interval '7 days'),
  usado_em    timestamptz,
  usado_por   uuid references public.perfis(id)
);
alter table public.convites enable row level security;
revoke all on public.convites from anon, authenticated;
-- sem policies: nenhum cliente lê ou escreve direto; só as funções abaixo

-- ---------------------------------------------------------------------------
-- 4) Limite de alunos por personal (valor provisório; trocar quando o plano Personal estiver no banco)
-- ---------------------------------------------------------------------------
create or replace function public.limite_alunos(p_personal uuid)
returns integer language sql stable set search_path = public as $$
  select 8;  -- plano de R$ 139,90: até 8 alunos; extras de R$ 7,90 entram quando houver cobrança
$$;

-- ---------------------------------------------------------------------------
-- 5) Funções auxiliares de acesso
-- ---------------------------------------------------------------------------
create or replace function public.eh_personal(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select e_personal from public.perfis where id = p_user), false);
$$;

create or replace function public.tem_vinculo_ativo(p_personal uuid, p_aluno uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.vinculos v
                 where v.personal_id = p_personal and v.aluno_id = p_aluno and v.status = 'ativo');
$$;

-- consentimentos são append-only: vale o registro mais recente de cada tipo
create or replace function public.tem_consentimento(p_aluno uuid, p_tipo text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select c.aceito from public.consentimentos c
                   where c.user_id = p_aluno and c.tipo = p_tipo
                   order by c.created_at desc limit 1), false);
$$;

revoke execute on function public.eh_personal(uuid), public.tem_vinculo_ativo(uuid, uuid),
  public.tem_consentimento(uuid, text), public.limite_alunos(uuid) from public, anon;
grant execute on function public.eh_personal(uuid), public.tem_vinculo_ativo(uuid, uuid),
  public.tem_consentimento(uuid, text), public.limite_alunos(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 6) Funções de convite e de vínculo
-- ---------------------------------------------------------------------------
-- O personal cria um convite e recebe o token uma única vez (para mandar pelo WhatsApp, por exemplo).
create or replace function public.criar_convite()
returns text language plpgsql security definer set search_path = public, extensions as $$
declare
  v_token text;
begin
  if auth.uid() is null or not public.eh_personal(auth.uid()) then
    raise exception 'Só um personal pode criar convite';
  end if;
  v_token := encode(extensions.gen_random_bytes(24), 'base64');
  insert into public.convites (personal_id, token_hash)
  values (auth.uid(), encode(extensions.digest(v_token, 'sha256'), 'hex'));
  return v_token;
end;
$$;

-- O aluno (já logado) aceita o convite e escolhe o que compartilhar.
-- p_tipos vem de: 'compartilhar:treinos', 'compartilhar:saude'.
create or replace function public.aceitar_convite(p_token text, p_tipos text[])
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare
  v_convite public.convites;
  v_vinculo uuid;
  v_tipo    text;
begin
  if auth.uid() is null then
    raise exception 'Entre na conta antes de aceitar o convite';
  end if;

  select * into v_convite from public.convites
   where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
   for update;

  if not found or v_convite.usado_em is not null or v_convite.expira_em < now() then
    raise exception 'Convite inválido, usado ou vencido';
  end if;
  if v_convite.personal_id = auth.uid() then
    raise exception 'Você não pode aceitar o próprio convite';
  end if;
  if not exists (select 1 from public.perfis where id = auth.uid()) then
    raise exception 'Perfil do aluno não encontrado';
  end if;

  -- Acima do limite do plano o aluno entra e vira custo extra (R$ 7,90/mês), via vagas_personal().

  insert into public.vinculos (personal_id, aluno_id)
  values (v_convite.personal_id, auth.uid())
  returning id into v_vinculo;

  -- o aluno escolhe o que compartilhar; o que não for escolhido fica sem consentimento
  foreach v_tipo in array coalesce(p_tipos, array[]::text[]) loop
    if v_tipo not in ('compartilhar:treinos', 'compartilhar:saude') then
      raise exception 'Tipo de consentimento desconhecido: %', v_tipo;
    end if;
    insert into public.consentimentos (user_id, tipo, aceito, versao_texto)
    values (auth.uid(), v_tipo, true, 'convite-personal-v1');
  end loop;

  update public.convites set usado_em = now(), usado_por = auth.uid() where id = v_convite.id;
  return v_vinculo;
end;
$$;

-- Qualquer dos dois lados encerra o vínculo. O aluno pode encerrar a qualquer momento.
create or replace function public.encerrar_vinculo(p_vinculo uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.vinculos
     set status = 'encerrado', encerrado_em = now()
   where id = p_vinculo and status = 'ativo' and auth.uid() in (personal_id, aluno_id);
  if not found then
    raise exception 'Vínculo não encontrado ou já encerrado';
  end if;
end;
$$;

revoke execute on function public.criar_convite(), public.aceitar_convite(text, text[]),
  public.encerrar_vinculo(uuid) from public, anon;
grant execute on function public.criar_convite(), public.aceitar_convite(text, text[]),
  public.encerrar_vinculo(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 7) Exercícios livres criados pelo personal
-- ---------------------------------------------------------------------------
create table if not exists public.exercicios_personais (
  id            uuid primary key default gen_random_uuid(),
  personal_id   uuid not null references public.perfis(id) on delete cascade,
  nome          text not null check (char_length(nome) between 2 and 80),
  execucao      text not null default '' check (char_length(execucao) <= 1000),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  deleted_at    timestamptz
);
alter table public.exercicios_personais enable row level security;
revoke all on public.exercicios_personais from anon;
grant select, insert, update, delete on public.exercicios_personais to authenticated;

-- personal gerencia os próprios; aluno lê os de personais com quem tem (ou teve) vínculo
create policy "exercicio livre: personal gerencia" on public.exercicios_personais for all to authenticated
  using (personal_id = (select auth.uid()) and public.eh_personal((select auth.uid())))
  with check (personal_id = (select auth.uid()) and public.eh_personal((select auth.uid())));
create policy "exercicio livre: aluno lê do personal" on public.exercicios_personais for select to authenticated
  using (exists (select 1 from public.vinculos v
                 where v.personal_id = exercicios_personais.personal_id and v.aluno_id = (select auth.uid())));

-- treino_exercicios aceita exercício do catálogo OU exercício livre, nunca os dois
alter table public.treino_exercicios add column if not exists exercicio_personal_id uuid references public.exercicios_personais(id);
alter table public.treino_exercicios alter column exercicio_id drop not null;
alter table public.treino_exercicios drop constraint if exists treino_exercicio_uma_origem;
alter table public.treino_exercicios add constraint treino_exercicio_uma_origem
  check ((exercicio_id is null) <> (exercicio_personal_id is null));

-- ---------------------------------------------------------------------------
-- 8) Acesso do personal aos dados do aluno (somente leitura, exceto a série que ele monta)
-- ---------------------------------------------------------------------------
-- perfil básico do aluno (nome, para a lista de alunos)
create policy "perfil: personal lê aluno vinculado" on public.perfis for select to authenticated
  using (public.tem_vinculo_ativo((select auth.uid()), id));

-- séries e treinos: visíveis ao personal com vínculo ativo
create policy "serie: personal lê do aluno" on public.series for select to authenticated
  using (user_id is not null and public.tem_vinculo_ativo((select auth.uid()), user_id));
create policy "serie: personal monta para o aluno" on public.series for insert to authenticated
  with check (criada_por = (select auth.uid()) and pronta = false and user_id is not null
              and public.eh_personal((select auth.uid()))
              and public.tem_vinculo_ativo((select auth.uid()), user_id));
create policy "serie: personal altera do aluno" on public.series for update to authenticated
  using (criada_por = (select auth.uid()) and public.tem_vinculo_ativo((select auth.uid()), user_id))
  with check (criada_por = (select auth.uid()) and pronta = false and public.tem_vinculo_ativo((select auth.uid()), user_id));

create policy "treino: personal lê do aluno" on public.treinos for select to authenticated
  using (user_id is not null and public.tem_vinculo_ativo((select auth.uid()), user_id));
create policy "treino: personal monta para o aluno" on public.treinos for insert to authenticated
  with check (user_id is not null and public.eh_personal((select auth.uid()))
              and public.tem_vinculo_ativo((select auth.uid()), user_id));
create policy "treino: personal altera do aluno" on public.treinos for update to authenticated
  using (public.tem_vinculo_ativo((select auth.uid()), user_id))
  with check (public.tem_vinculo_ativo((select auth.uid()), user_id));

create policy "treino_exercicio: personal lê do aluno" on public.treino_exercicios for select to authenticated
  using (user_id is not null and public.tem_vinculo_ativo((select auth.uid()), user_id));
create policy "treino_exercicio: personal monta para o aluno" on public.treino_exercicios for insert to authenticated
  with check (user_id is not null and public.eh_personal((select auth.uid()))
              and public.tem_vinculo_ativo((select auth.uid()), user_id));
create policy "treino_exercicio: personal altera do aluno" on public.treino_exercicios for update to authenticated
  using (public.tem_vinculo_ativo((select auth.uid()), user_id))
  with check (public.tem_vinculo_ativo((select auth.uid()), user_id));

-- histórico de treino: só com consentimento 'compartilhar:treinos'
create policy "sessao: personal lê com consentimento" on public.sessoes for select to authenticated
  using (public.tem_vinculo_ativo((select auth.uid()), user_id)
         and public.tem_consentimento(user_id, 'compartilhar:treinos'));
create policy "sessao_serie: personal lê com consentimento" on public.sessao_series for select to authenticated
  using (exists (select 1 from public.sessoes s
                 where s.id = sessao_series.sessao_id
                   and public.tem_vinculo_ativo((select auth.uid()), s.user_id)
                   and public.tem_consentimento(s.user_id, 'compartilhar:treinos')));

-- dados de saúde (check-ins): só com consentimento 'compartilhar:saude'
create policy "checkin: personal lê com consentimento" on public.checkins for select to authenticated
  using (public.tem_vinculo_ativo((select auth.uid()), user_id)
         and public.tem_consentimento(user_id, 'compartilhar:saude'));

-- medicamentos e medicamento_tomadas: nenhuma policy para o personal. Nunca compartilhados.

-- ---------------------------------------------------------------------------
-- 9) Cota de alunos: vagas do plano e custo extra
-- ---------------------------------------------------------------------------
-- Só vínculo ativo conta. Inativar (encerrar_vinculo) libera a vaga.
create or replace function public.vagas_personal(p_personal uuid default auth.uid())
returns table (alunos_ativos integer, limite_plano integer, extras integer, custo_extra_mensal numeric)
language sql stable security definer set search_path = public as $$
  with ativos as (
    select count(*)::integer as n from public.vinculos
     where personal_id = p_personal and status = 'ativo'
  ), base as (select public.limite_alunos(p_personal) as lim)
  select ativos.n, base.lim, greatest(ativos.n - base.lim, 0),
         round(greatest(ativos.n - base.lim, 0) * 7.90, 2)
    from ativos, base;
$$;
revoke execute on function public.vagas_personal(uuid) from public, anon;
grant execute on function public.vagas_personal(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 10) Ficha de início do aluno e medições (rotina, pelo aluno ou pelo personal)
-- ---------------------------------------------------------------------------
-- Todos os campos são opcionais. Ficha: consentimento 'compartilhar:treinos'. Medidas: 'compartilhar:saude'.
create table if not exists public.fichas_aluno (
  user_id         uuid primary key references public.perfis(id) on delete cascade,
  nome_completo   text check (char_length(nome_completo) <= 120),
  idade           smallint check (idade between 10 and 120),
  altura_cm       numeric(5,1) check (altura_cm between 80 and 250),
  dias_por_semana smallint check (dias_por_semana between 1 and 7),
  preenchido_por  uuid references public.perfis(id),
  atualizado_em   timestamptz not null default now()
);

create table if not exists public.medidas (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.perfis(id) on delete cascade,
  data           date not null default current_date,
  peso_kg        numeric(5,2) check (peso_kg between 20 and 400),
  cintura_cm     numeric(5,1) check (cintura_cm between 30 and 200),
  quadril_cm     numeric(5,1) check (quadril_cm between 30 and 200),
  braco_cm       numeric(5,1) check (braco_cm between 10 and 80),
  coxa_cm        numeric(5,1) check (coxa_cm between 20 and 120),
  origem         text not null default 'aluno' check (origem in ('aluno', 'personal')),
  registrado_por uuid references public.perfis(id),
  criado_em      timestamptz not null default now(),
  deleted_at     timestamptz
);
create index if not exists medidas_user_data on public.medidas (user_id, data);

alter table public.fichas_aluno enable row level security;
alter table public.medidas enable row level security;
revoke all on public.fichas_aluno, public.medidas from anon;
grant select, insert, update on public.fichas_aluno to authenticated;
grant select, insert, update on public.medidas to authenticated;

create policy "ficha: aluno gerencia a própria" on public.fichas_aluno for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "medidas: aluno gerencia as próprias" on public.medidas for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "ficha: personal lê com consentimento" on public.fichas_aluno for select to authenticated
  using (public.tem_vinculo_ativo((select auth.uid()), user_id)
         and public.tem_consentimento(user_id, 'compartilhar:treinos'));
create policy "ficha: personal preenche com consentimento" on public.fichas_aluno for insert to authenticated
  with check (preenchido_por = (select auth.uid()) and public.eh_personal((select auth.uid()))
              and public.tem_vinculo_ativo((select auth.uid()), user_id)
              and public.tem_consentimento(user_id, 'compartilhar:treinos'));
create policy "ficha: personal atualiza com consentimento" on public.fichas_aluno for update to authenticated
  using (public.tem_vinculo_ativo((select auth.uid()), user_id)
         and public.tem_consentimento(user_id, 'compartilhar:treinos'))
  with check (preenchido_por = (select auth.uid()) and public.tem_vinculo_ativo((select auth.uid()), user_id));

create policy "medidas: personal lê com consentimento" on public.medidas for select to authenticated
  using (public.tem_vinculo_ativo((select auth.uid()), user_id)
         and public.tem_consentimento(user_id, 'compartilhar:saude'));
create policy "medidas: personal registra com consentimento" on public.medidas for insert to authenticated
  with check (registrado_por = (select auth.uid()) and origem = 'personal'
              and public.eh_personal((select auth.uid()))
              and public.tem_vinculo_ativo((select auth.uid()), user_id)
              and public.tem_consentimento(user_id, 'compartilhar:saude'));
