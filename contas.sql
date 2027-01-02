-- Rode uma vez no Supabase, em SQL Editor. Cria a tabela onde ficam os perfis de quem entra com o Google.
-- Só o servidor do site, com a chave secreta, consegue ler ou mudar alguma coisa.
create table if not exists public.contas (
  id text primary key,                          -- código calculado a partir da conta Google
  versao integer not null default 0,            -- sobe 1 a cada vez que o perfil é guardado
  marca text not null default '',               -- qual foi o último envio, para não somar duas vezes
  nome text not null default '',
  perfil jsonb,
  criada timestamptz not null default now()
);
alter table public.contas enable row level security;
revoke all on public.contas from anon, authenticated;
grant select, insert, update, delete on public.contas to service_role;
