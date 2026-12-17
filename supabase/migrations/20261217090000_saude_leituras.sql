-- Leituras do Health Connect guardadas na conta do próprio aluno.
-- Só entram depois do consentimento 'saude_health_connect' (registrado no app).
-- Não há leitura por personal aqui: compartilhar com o personal é outra decisão e outro consentimento.

create table if not exists public.saude_leituras (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.perfis(id) on delete cascade,
  tipo         text not null check (tipo in ('peso_kg', 'fc_repouso', 'sono_h')),
  data         date not null,
  valor        numeric not null check (valor >= 0),
  origem       text not null default 'health_connect' check (origem in ('health_connect')),
  atualizado_em timestamptz not null default now(),
  deleted_at   timestamptz,
  unique (user_id, tipo, data)
);

create index if not exists saude_leituras_user_data on public.saude_leituras (user_id, data);

alter table public.saude_leituras enable row level security;
revoke all on public.saude_leituras from anon;
grant select, insert, update on public.saude_leituras to authenticated;

create policy "saude_leituras: aluno gerencia as próprias" on public.saude_leituras for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
