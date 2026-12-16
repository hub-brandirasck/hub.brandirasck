-- BRANDIRASCK V4.3: one-time first-admin bootstrap + staff activity foundations.
-- Apply this migration in Supabase SQL Editor before deploying this version.

create extension if not exists pgcrypto;

create table if not exists public.brandirasck_bootstrap_state (
  id boolean primary key default true check (id = true),
  initialized_at timestamptz,
  first_admin_id uuid references public.staff_users(id) on delete set null
);
insert into public.brandirasck_bootstrap_state(id,initialized_at,first_admin_id)
select true, now(), (select id from public.staff_users where role='admin' order by created_at limit 1)
where exists(select 1 from public.staff_users where role='admin')
on conflict (id) do nothing;

create or replace function public.brandirasck_create_first_admin(
  p_full_name text,
  p_email text,
  p_password_hash text
)
returns table(id uuid, staff_code text, full_name text, email text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
  v_code text;
begin
  -- Serialize concurrent bootstrap attempts: only one can pass the empty-admin check.
  perform pg_advisory_xact_lock(hashtext('brandirasck:first-admin-bootstrap'));
  insert into public.brandirasck_bootstrap_state(id) values(true) on conflict (id) do nothing;
  perform 1 from public.brandirasck_bootstrap_state where id=true for update;
  if exists (select 1 from public.brandirasck_bootstrap_state where id=true and initialized_at is not null)
     or exists (select 1 from public.staff_users where role = 'admin') then
    raise exception 'ALREADY_INITIALIZED';
  end if;
  if length(trim(coalesce(p_full_name,''))) < 2
     or p_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
     or length(coalesce(p_password_hash,'')) < 80 then
    raise exception 'INVALID_SETUP_FIELDS';
  end if;
  v_code := 'BRADM-' || upper(substr(encode(gen_random_bytes(6),'hex'),1,10));
  insert into public.staff_users(staff_code,full_name,email,password_hash,role,account_status,city)
  values(v_code,trim(p_full_name),lower(trim(p_email)),p_password_hash,'admin','active','Casablanca')
  returning staff_users.id into v_id;
  update public.brandirasck_bootstrap_state set initialized_at=now(),first_admin_id=v_id where id=true;
  return query select u.id,u.staff_code,u.full_name,u.email from public.staff_users u where u.id=v_id;
end;
$$;

revoke all on function public.brandirasck_create_first_admin(text,text,text) from public, anon, authenticated;
grant execute on function public.brandirasck_create_first_admin(text,text,text) to service_role;

-- Session and activity monitoring foundation. These tables contain metadata only;
-- never store passwords, screen captures, or private form contents here.
create table if not exists public.staff_login_sessions (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff_users(id) on delete cascade,
  device_label text,
  browser_name text,
  user_agent text,
  ip_hash text,
  login_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  logout_at timestamptz,
  current_path text,
  last_interaction_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists staff_login_sessions_staff_login_idx on public.staff_login_sessions(staff_id,login_at desc);
create index if not exists staff_login_sessions_seen_idx on public.staff_login_sessions(last_seen_at desc);

create table if not exists public.staff_activity_logs (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff_users(id) on delete cascade,
  session_id uuid references public.staff_login_sessions(id) on delete set null,
  activity_type text not null,
  summary text not null,
  related_record_id text,
  page_path text,
  created_at timestamptz not null default now()
);
create index if not exists staff_activity_logs_staff_created_idx on public.staff_activity_logs(staff_id,created_at desc);

alter table public.brandirasck_bootstrap_state enable row level security;
revoke all on public.brandirasck_bootstrap_state from public, anon, authenticated;

alter table public.staff_login_sessions enable row level security;
alter table public.staff_activity_logs enable row level security;
-- Access to these tables is server-side through the service role only. No client policies are added.
