-- ============================================================================
-- BRANDIRASCK PROSPECT & DEAL HUB v4 — COMPLETE SCHEMA, ATOMIC RPCs & RLS
-- ============================================================================

create extension if not exists "pgcrypto";

create table if not exists public.staff_users (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique,
  staff_code text not null unique,
  full_name text not null,
  email text not null unique,
  password_hash text not null,
  role text not null check (role in ('outreach', 'commercial', 'supervisor', 'admin')),
  account_status text not null default 'active' check (account_status in ('active', 'suspended', 'revoked')),
  city text not null default 'Casablanca',
  phone text,
  avatar_url text,
  created_by uuid references public.staff_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.daily_access_links (
  id uuid primary key default gen_random_uuid(),
  link_date date not null default current_date,
  token_slug text not null unique,
  full_url text not null,
  is_active boolean not null default true,
  created_by uuid references public.staff_users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);

create table if not exists public.device_sessions (
  id uuid primary key default gen_random_uuid(),
  device_key text not null unique,
  device_label text not null,
  staff_id uuid references public.staff_users(id) on delete set null,
  staff_code text,
  staff_name text,
  role_label text,
  is_unknown boolean not null default true,
  is_banned boolean not null default false,
  ban_reason text,
  banned_at timestamptz,
  banned_by uuid references public.staff_users(id) on delete set null,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  client_code text not null unique,
  raw_phone text not null,
  normalized_phone text not null unique,
  whatsapp_phone text,
  client_name text,
  business_name text,
  niche text,
  city text,
  country text default 'Morocco',
  maps_url text,
  social_or_website text,
  stage text not null default 'available_pool' check (
    stage in (
      'available_pool',
      'outreach_working',
      'not_interested',
      'ready_for_commercial',
      'commercial_working',
      'supervisor_review',
      'pending_admin_approval',
      'needs_correction',
      'validated_active',
      'paused_stopped',
      'closed_failed'
    )
  ),
  is_winback boolean not null default false,
  locked_by uuid references public.staff_users(id) on delete set null,
  locked_at timestamptz,
  outreach_agent_id uuid references public.staff_users(id) on delete set null,
  commercial_id uuid references public.staff_users(id) on delete set null,
  supervisor_id uuid references public.staff_users(id) on delete set null,
  created_by uuid references public.staff_users(id) on delete set null,
  encrypted_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.service_catalog (
  id text primary key,
  name_ar text not null,
  name_en text not null,
  name_fr text not null,
  category text not null,
  billing_type text not null check (billing_type in ('monthly', 'one_time', 'free', 'custom')),
  price_mad numeric(12,2) not null default 0,
  description text not null,
  terms text not null,
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.deals (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  service_id text references public.service_catalog(id),
  service_label text not null,
  billing_type text not null check (billing_type in ('monthly', 'one_time', 'free', 'custom')),
  amount_mad numeric(12,2) not null,
  started_at date not null default current_date,
  ends_at date,
  renewal_reminder_sent boolean not null default false,
  admin_decision text not null default 'pending' check (admin_decision in ('pending', 'approved', 'rejected', 'closed')),
  admin_note text,
  decided_by uuid references public.staff_users(id) on delete set null,
  decided_at timestamptz,
  outreach_agent_id uuid references public.staff_users(id) on delete set null,
  commercial_id uuid references public.staff_users(id) on delete set null,
  supervisor_id uuid references public.staff_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.commissions_ledger (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff_users(id) on delete cascade,
  role text not null check (role in ('outreach', 'commercial', 'supervisor')),
  deal_id uuid not null references public.deals(id) on delete cascade,
  lead_id uuid not null references public.leads(id) on delete cascade,
  commission_kind text not null check (commission_kind in ('new_client', 'renewal', 'one_time')),
  amount_mad numeric(10,2) not null,
  cycle_label text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.failure_logs (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.staff_users(id) on delete cascade,
  role text not null check (role in ('outreach', 'commercial', 'supervisor')),
  lead_id uuid references public.leads(id) on delete set null,
  reason text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.internal_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.staff_users(id) on delete cascade,
  recipient_id uuid not null references public.staff_users(id) on delete cascade,
  related_lead_id uuid references public.leads(id) on delete set null,
  body text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);

create table if not exists public.official_invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique,
  verification_hash text not null,
  deal_id uuid not null references public.deals(id) on delete cascade,
  lead_id uuid not null references public.leads(id) on delete cascade,
  snapshot_json jsonb not null,
  issued_by uuid references public.staff_users(id) on delete set null,
  issued_at timestamptz not null default now()
);

create table if not exists public.agency_settings (
  id integer primary key default 1 check (id = 1),
  agency_name text not null default 'BRANDIRASCK',
  ice_number text not null default '0040670180000043',
  phone text not null default '0650320470',
  email text not null default 'brandirasck@gmail.com',
  address text not null default 'Casablanca, Maroc',
  logo_url text not null default '/assets/logo.png',
  stamp_url text not null default '/assets/stamp.png',
  signature_url text not null default '/assets/signature.png',
  stamp_x_pct numeric(5,2) not null default 72,
  stamp_y_pct numeric(5,2) not null default 76,
  stamp_size_mm numeric(5,2) not null default 34,
  signature_x_pct numeric(5,2) not null default 22,
  signature_y_pct numeric(5,2) not null default 78,
  signature_width_mm numeric(5,2) not null default 44,
  updated_at timestamptz not null default now()
);

insert into public.agency_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.staff_users(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text,
  details jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.current_staff_id()
returns uuid
language sql
stable
as $$
  select id from public.staff_users where auth_user_id = auth.uid() limit 1;
$$;

create or replace function public.rpc_claim_lead(
  p_lead_id uuid,
  p_staff_id uuid
) returns jsonb
language plpgsql
security definer
as $$
declare
  v_role text;
  v_status text;
  v_cap int;
  v_pending_count int;
  v_lead public.leads%rowtype;
begin
  select role, account_status into v_role, v_status
  from public.staff_users where id = p_staff_id;

  if v_role is null or v_status <> 'active' then
    return jsonb_build_object('ok', false, 'error', 'ACCOUNT_INACTIVE');
  end if;

  v_cap := case v_role
    when 'outreach' then 100
    when 'commercial' then 50
    when 'supervisor' then 30
    else 0
  end;

  select count(*) into v_pending_count
  from public.leads
  where locked_by = p_staff_id
    and stage in ('outreach_working', 'commercial_working', 'supervisor_review', 'needs_correction');

  if v_pending_count >= v_cap then
    return jsonb_build_object('ok', false, 'error', 'PENDING_CAP_REACHED', 'cap', v_cap);
  end if;

  select * into v_lead
  from public.leads
  where id = p_lead_id
  for update skip locked;

  if not found or v_lead.locked_by is not null or v_lead.stage <> 'available_pool' then
    return jsonb_build_object('ok', false, 'error', 'ALREADY_LOCKED_OR_UNAVAILABLE');
  end if;

  update public.leads
  set locked_by = p_staff_id,
      locked_at = now(),
      outreach_agent_id = case when v_role = 'outreach' then p_staff_id else outreach_agent_id end,
      stage = case when v_role = 'outreach' then 'outreach_working' else stage end,
      updated_at = now()
  where id = p_lead_id;

  return jsonb_build_object('ok', true, 'lead_id', p_lead_id);
end;
$$;

create or replace function public.rpc_release_failure(
  p_lead_id uuid,
  p_staff_id uuid,
  p_reason text default 'UNINTERESTED_OR_STOPPED',
  p_mark_not_interested boolean default false
) returns jsonb
language plpgsql
security definer
as $$
declare
  v_role text;
begin
  select role into v_role from public.staff_users where id = p_staff_id;
  if v_role is null then
    return jsonb_build_object('ok', false, 'error', 'INVALID_STAFF');
  end if;

  insert into public.failure_logs(staff_id, role, lead_id, reason)
  values (p_staff_id, v_role, p_lead_id, p_reason);

  update public.leads
  set locked_by = null,
      locked_at = null,
      stage = case when p_mark_not_interested then 'not_interested' else 'available_pool' end,
      updated_at = now()
  where id = p_lead_id;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.rpc_admin_decide_deal(
  p_deal_id uuid,
  p_admin_id uuid,
  p_decision text,
  p_admin_note text default null,
  p_cycle_label text default '2026-12-05 -> 2027-01-05'
) returns jsonb
language plpgsql
security definer
as $$
declare
  v_deal public.deals%rowtype;
begin
  select * into v_deal from public.deals where id = p_deal_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'DEAL_NOT_FOUND');
  end if;

  if upper(p_decision) = 'NO' then
    update public.deals
    set admin_decision = 'rejected',
        admin_note = coalesce(p_admin_note, 'مطلوب مراجعة التسوية أو إثبات الدفع'),
        decided_by = p_admin_id,
        decided_at = now(),
        updated_at = now()
    where id = p_deal_id;

    update public.leads
    set stage = 'needs_correction',
        updated_at = now()
    where id = v_deal.lead_id;

    return jsonb_build_object('ok', true, 'decision', 'NO');
  end if;

  update public.deals
  set admin_decision = 'approved',
      admin_note = p_admin_note,
      decided_by = p_admin_id,
      decided_at = now(),
      updated_at = now()
  where id = p_deal_id;

  update public.leads
  set stage = 'validated_active',
      locked_by = null,
      locked_at = null,
      updated_at = now()
  where id = v_deal.lead_id;

  return jsonb_build_object('ok', true, 'decision', 'YES');
end;
$$;

alter table public.staff_users enable row level security;
alter table public.leads enable row level security;
alter table public.commissions_ledger enable row level security;
alter table public.failure_logs enable row level security;
alter table public.internal_messages enable row level security;


-- ---------------------------------------------------------------------------
-- V4.1 SECURITY + WORKFLOW HARDENING MIGRATION
-- Run this migration in Supabase SQL Editor after the base schema.
-- Server routes authenticate staff sessions before calling these service-role RPCs.
-- ---------------------------------------------------------------------------

alter table public.deals
  add column if not exists deal_kind text not null default 'new'
  check (deal_kind in ('new', 'renewal', 'winback', 'upsell_one_time'));

create sequence if not exists public.brandirasck_invoice_seq start 1;

create or replace function public.rpc_claim_lead(
  p_lead_id uuid,
  p_staff_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_staff public.staff_users%rowtype;
  v_lead public.leads%rowtype;
  v_cap int;
  v_pending int;
  v_expected_stage text;
  v_next_stage text;
begin
  select * into v_staff from public.staff_users where id = p_staff_id for share;
  if not found or v_staff.account_status <> 'active' or v_staff.role = 'admin' then
    raise exception 'ACCOUNT_INACTIVE_OR_FORBIDDEN';
  end if;
  v_cap := case v_staff.role when 'outreach' then 100 when 'commercial' then 50 when 'supervisor' then 30 else 0 end;
  v_expected_stage := case v_staff.role
    when 'outreach' then 'available_pool'
    when 'commercial' then 'ready_for_commercial'
    when 'supervisor' then 'supervisor_review'
  end;
  v_next_stage := case v_staff.role
    when 'outreach' then 'outreach_working'
    when 'commercial' then 'commercial_working'
    when 'supervisor' then 'supervisor_review'
  end;
  select count(*) into v_pending from public.leads
    where locked_by = p_staff_id
      and stage in ('outreach_working','commercial_working','supervisor_review','needs_correction');
  if v_pending >= v_cap then raise exception 'PENDING_CAP_REACHED:%', v_cap; end if;
  select * into v_lead from public.leads where id = p_lead_id for update skip locked;
  if not found or v_lead.locked_by is not null
    or (v_staff.role = 'outreach' and v_lead.stage not in ('available_pool','not_interested'))
    or (v_staff.role <> 'outreach' and v_lead.stage <> v_expected_stage) then
    raise exception 'LEAD_UNAVAILABLE';
  end if;
  update public.leads set
    locked_by = p_staff_id,
    locked_at = now(),
    stage = v_next_stage,
    outreach_agent_id = case when v_staff.role = 'outreach' then p_staff_id else outreach_agent_id end,
    commercial_id = case when v_staff.role = 'commercial' then p_staff_id else commercial_id end,
    supervisor_id = case when v_staff.role = 'supervisor' then p_staff_id else supervisor_id end,
    updated_at = now()
  where id = p_lead_id;
  insert into public.audit_logs(actor_id, action, target_type, target_id, details)
  values (p_staff_id, 'claim_lead', 'lead', p_lead_id::text, jsonb_build_object('role',v_staff.role));
  return jsonb_build_object('ok',true,'lead_id',p_lead_id,'stage',v_next_stage);
end;
$$;

create or replace function public.rpc_release_failure(
  p_lead_id uuid,
  p_staff_id uuid,
  p_reason text default 'UNINTERESTED_OR_STOPPED',
  p_mark_not_interested boolean default false
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_staff public.staff_users%rowtype;
  v_lead public.leads%rowtype;
  v_next_stage text;
begin
  select * into v_staff from public.staff_users where id = p_staff_id for share;
  if not found or v_staff.account_status <> 'active' or v_staff.role not in ('outreach','commercial','supervisor') then
    raise exception 'ACCOUNT_INACTIVE_OR_FORBIDDEN';
  end if;
  select * into v_lead from public.leads where id = p_lead_id for update;
  if not found or v_lead.locked_by is distinct from p_staff_id then
    raise exception 'LEAD_NOT_OWNED_BY_ACTOR';
  end if;
  insert into public.failure_logs(staff_id, role, lead_id, reason)
  values (p_staff_id, v_staff.role, p_lead_id, left(coalesce(p_reason,'UNSPECIFIED'),500));
  v_next_stage := case
    when v_staff.role = 'outreach' and p_mark_not_interested then 'not_interested'
    when v_staff.role = 'outreach' then 'available_pool'
    when v_staff.role = 'commercial' then 'ready_for_commercial'
    else 'supervisor_review'
  end;
  update public.leads set locked_by = null, locked_at = null, stage = v_next_stage, updated_at = now()
  where id = p_lead_id;
  insert into public.audit_logs(actor_id, action, target_type, target_id, details)
  values (p_staff_id, 'release_failure', 'lead', p_lead_id::text, jsonb_build_object('reason',p_reason,'next_stage',v_next_stage));
  return jsonb_build_object('ok',true,'stage',v_next_stage);
end;
$$;

create or replace function public.rpc_admin_decide_deal(
  p_deal_id uuid,
  p_admin_id uuid,
  p_decision text,
  p_admin_note text default null,
  p_cycle_label text default null
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin public.staff_users%rowtype;
  v_deal public.deals%rowtype;
  v_lead public.leads%rowtype;
  v_agency public.agency_settings%rowtype;
  v_invoice_number text;
  v_hash text;
  v_kind text;
  v_cycle text;
  v_snapshot jsonb;
begin
  select * into v_admin from public.staff_users where id = p_admin_id for share;
  if not found or v_admin.role <> 'admin' or v_admin.account_status <> 'active' then
    raise exception 'ADMIN_REQUIRED';
  end if;
  select * into v_deal from public.deals where id = p_deal_id for update;
  if not found then raise exception 'DEAL_NOT_FOUND'; end if;
  if v_deal.admin_decision = 'approved' then
    select invoice_number, verification_hash into v_invoice_number, v_hash
      from public.official_invoices where deal_id = p_deal_id;
    return jsonb_build_object('ok',true,'decision','YES','invoice_number',v_invoice_number,'already_approved',true);
  end if;
  if v_deal.admin_decision not in ('pending','rejected') then raise exception 'DEAL_NOT_REVIEWABLE'; end if;
  select * into v_lead from public.leads where id = v_deal.lead_id for update;
  if upper(p_decision) = 'NO' then
    update public.deals set admin_decision='rejected', admin_note=coalesce(left(p_admin_note,2000),'يرجى مراجعة بيانات الدفع'), decided_by=p_admin_id, decided_at=now(), updated_at=now() where id=p_deal_id;
    update public.leads set stage='needs_correction', locked_by=v_deal.supervisor_id, updated_at=now() where id=v_deal.lead_id;
    insert into public.audit_logs(actor_id,action,target_type,target_id,details)
    values (p_admin_id,'deal_rejected','deal',p_deal_id::text,jsonb_build_object('note',p_admin_note));
    return jsonb_build_object('ok',true,'decision','NO');
  elsif upper(p_decision) <> 'YES' then
    raise exception 'INVALID_DECISION';
  end if;

  v_cycle := coalesce(p_cycle_label,
    case when extract(day from current_date) >= 5
      then to_char(make_date(extract(year from current_date)::int,extract(month from current_date)::int,5),'YYYY-MM-DD') || '_to_' || to_char((make_date(extract(year from current_date)::int,extract(month from current_date)::int,5) + interval '1 month')::date,'YYYY-MM-DD')
      else to_char((make_date(extract(year from current_date)::int,extract(month from current_date)::int,5) - interval '1 month')::date,'YYYY-MM-DD') || '_to_' || to_char(make_date(extract(year from current_date)::int,extract(month from current_date)::int,5),'YYYY-MM-DD') end);
  v_kind := case when v_deal.deal_kind = 'renewal' then 'renewal' when v_deal.billing_type = 'one_time' or v_deal.deal_kind = 'upsell_one_time' then 'one_time' else 'new_client' end;

  update public.deals set admin_decision='approved', admin_note=p_admin_note, decided_by=p_admin_id, decided_at=now(), updated_at=now() where id=p_deal_id;
  update public.leads set stage='validated_active', locked_by=null, locked_at=null, updated_at=now() where id=v_deal.lead_id;

  if v_deal.outreach_agent_id is not null then
    insert into public.commissions_ledger(staff_id,role,deal_id,lead_id,commission_kind,amount_mad,cycle_label)
    values(v_deal.outreach_agent_id,'outreach',p_deal_id,v_deal.lead_id,v_kind,case when v_kind='renewal' then 100 else 150 end,v_cycle);
  end if;
  if v_deal.commercial_id is not null then
    insert into public.commissions_ledger(staff_id,role,deal_id,lead_id,commission_kind,amount_mad,cycle_label)
    values(v_deal.commercial_id,'commercial',p_deal_id,v_deal.lead_id,v_kind,case when v_kind='renewal' then 150 else 200 end,v_cycle);
  end if;
  if v_deal.supervisor_id is not null then
    insert into public.commissions_ledger(staff_id,role,deal_id,lead_id,commission_kind,amount_mad,cycle_label)
    values(v_deal.supervisor_id,'supervisor',p_deal_id,v_deal.lead_id,v_kind,case when v_kind='renewal' then 200 else 250 end,v_cycle);
  end if;

  select * into v_agency from public.agency_settings where id=1;
  v_invoice_number := 'BR-' || to_char(current_date,'YYYY') || '-' || lpad(nextval('public.brandirasck_invoice_seq')::text,4,'0');
  v_hash := encode(digest(v_invoice_number || p_deal_id::text || v_deal.amount_mad::text || clock_timestamp()::text,'sha256'),'hex');
  v_snapshot := jsonb_build_object(
    'agency',to_jsonb(v_agency), 'client_code',v_lead.client_code, 'client_name',coalesce(v_lead.client_name,v_lead.business_name,v_lead.client_code),
    'city',v_lead.city, 'service_label',v_deal.service_label, 'billing_type',v_deal.billing_type,
    'amount_mad',v_deal.amount_mad, 'started_at',v_deal.started_at, 'ends_at',v_deal.ends_at
  );
  insert into public.official_invoices(invoice_number,verification_hash,deal_id,lead_id,snapshot_json,issued_by)
  values(v_invoice_number,v_hash,p_deal_id,v_deal.lead_id,v_snapshot,p_admin_id);
  insert into public.audit_logs(actor_id,action,target_type,target_id,details)
  values(p_admin_id,'deal_approved_and_invoiced','deal',p_deal_id::text,jsonb_build_object('invoice_number',v_invoice_number,'commission_kind',v_kind));
  return jsonb_build_object('ok',true,'decision','YES','invoice_number',v_invoice_number,'verification_hash',v_hash);
end;
$$;

create or replace function public.rpc_purge_expired_messages()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_deleted integer;
begin
  delete from public.internal_messages where expires_at <= now();
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

-- These functions are intended to be called only by the trusted Next.js server
-- using the Supabase service-role key. Never expose that key in browser code.
revoke all on function public.rpc_claim_lead(uuid,uuid) from public, anon, authenticated;
revoke all on function public.rpc_release_failure(uuid,uuid,text,boolean) from public, anon, authenticated;
revoke all on function public.rpc_admin_decide_deal(uuid,uuid,text,text,text) from public, anon, authenticated;
revoke all on function public.rpc_purge_expired_messages() from public, anon, authenticated;
grant execute on function public.rpc_claim_lead(uuid,uuid) to service_role;
grant execute on function public.rpc_release_failure(uuid,uuid,text,boolean) to service_role;
grant execute on function public.rpc_admin_decide_deal(uuid,uuid,text,text,text) to service_role;
grant execute on function public.rpc_purge_expired_messages() to service_role;

-- Deny direct browser access to operational and configuration tables.
alter table public.daily_access_links enable row level security;
alter table public.device_sessions enable row level security;
alter table public.deals enable row level security;
alter table public.service_catalog enable row level security;
alter table public.official_invoices enable row level security;
alter table public.agency_settings enable row level security;
alter table public.audit_logs enable row level security;

-- Make the migration safely re-runnable.
drop policy if exists service_role_staff_users on public.staff_users;
drop policy if exists service_role_leads on public.leads;
drop policy if exists service_role_commissions on public.commissions_ledger;
drop policy if exists service_role_failures on public.failure_logs;
drop policy if exists service_role_messages on public.internal_messages;
create policy service_role_staff_users on public.staff_users for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');
create policy service_role_leads on public.leads for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');
create policy service_role_commissions on public.commissions_ledger for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');
create policy service_role_failures on public.failure_logs for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');
create policy service_role_messages on public.internal_messages for all using (auth.role() = 'service_role') with check (auth.role() = 'service_role');
