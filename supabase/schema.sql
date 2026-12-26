-- Daftar: hosted specs, an owner-only Approve action, and a runner with
-- just enough access to claim approved specs and report progress.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.owners (user_id uuid primary key);
create table private.runner_tokens (token_hash text primary key);

create table public.specs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  title text not null check (length(title) between 1 and 120),
  body text not null check (length(body) between 1 and 20000),
  status text not null default 'draft'
    check (status in ('draft', 'approved', 'building', 'in_review', 'live', 'failed')),
  pr_url text,
  created_at timestamptz not null default now(),
  approved_at timestamptz
);

create table public.spec_events (
  id bigint generated always as identity primary key,
  spec_id uuid not null references public.specs (id) on delete cascade,
  message text not null,
  created_at timestamptz not null default now()
);
create index on public.spec_events (spec_id, id);

-- Everyone can read. Nobody writes directly; all writes use the functions below.
alter table public.specs enable row level security;
alter table public.spec_events enable row level security;
revoke all on public.specs, public.spec_events from anon, authenticated;
grant select on public.specs, public.spec_events to anon, authenticated;
create policy "read specs" on public.specs for select using (true);
create policy "read events" on public.spec_events for select using (true);

create function private.require_owner() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.owners where user_id = auth.uid()) then
    raise exception 'Only the owner can do this' using errcode = '42501';
  end if;
end $$;

create function private.require_runner(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from private.runner_tokens
    where token_hash = encode(sha256(convert_to(p_token, 'utf8')), 'hex')
  ) then
    raise exception 'Unknown runner' using errcode = '42501';
  end if;
end $$;

-- Owner: create or edit a draft. An approved spec can no longer be edited.
create function public.save_draft(p_slug text, p_title text, p_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.require_owner();
  insert into public.specs as s (slug, title, body) values (p_slug, p_title, p_body)
  on conflict (slug) do update set title = excluded.title, body = excluded.body
    where s.status = 'draft'
  returning s.id into v_id;
  if v_id is null then raise exception 'This spec is no longer a draft'; end if;
  return v_id;
end $$;

-- Owner: approve a draft, or retry a failed or stuck run.
create function public.approve_spec(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_owner();
  update public.specs set status = 'approved', approved_at = now()
    where id = p_id and status in ('draft', 'failed', 'building');
  if not found then raise exception 'This spec cannot be approved now'; end if;
  insert into public.spec_events (spec_id, message) values (p_id, 'Approved by the owner');
end $$;

-- Runner: take the oldest approved spec. Two runners can never take the same one.
create function public.claim_spec(p_token text) returns setof public.specs
language plpgsql security definer set search_path = '' as $$
declare v_spec public.specs;
begin
  perform private.require_runner(p_token);
  update public.specs set status = 'building'
    where id = (select id from public.specs where status = 'approved'
                order by approved_at limit 1 for update skip locked)
    returning * into v_spec;
  if v_spec.id is null then return; end if;
  insert into public.spec_events (spec_id, message) values (v_spec.id, 'Runner picked up the spec');
  return next v_spec;
end $$;

-- Runner: add progress and, when given, finish the build.
create function public.report_progress(
  p_token text, p_id uuid, p_message text, p_status text default null, p_pr_url text default null
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_runner(p_token);
  if p_status is not null and p_status not in ('in_review', 'failed') then
    raise exception 'The runner cannot set this status';
  end if;
  update public.specs set status = coalesce(p_status, status), pr_url = coalesce(p_pr_url, pr_url)
    where id = p_id and status = 'building';
  if not found then raise exception 'This spec is not being built'; end if;
  insert into public.spec_events (spec_id, message) values (p_id, left(p_message, 500));
end $$;

revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on function
  public.save_draft(text, text, text), public.approve_spec(uuid),
  public.claim_spec(text), public.report_progress(text, uuid, text, text, text)
  from public, anon, authenticated;
grant execute on function public.save_draft(text, text, text), public.approve_spec(uuid) to authenticated;
grant execute on function public.claim_spec(text),
  public.report_progress(text, uuid, text, text, text) to anon;
