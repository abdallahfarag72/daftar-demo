-- Two-step flow: the agent writes the spec, the owner approves that exact
-- version, and only then does the agent build it.
-- Run once, after schema.sql.
begin;

alter table public.specs
  add column files jsonb not null default '{}',   -- OpenSpec files, path -> text
  add column version int not null default 0,      -- goes up each time the agent finishes a spec
  add column feedback text,                       -- the owner's latest change request
  add column tasks_live text;                     -- tasks.md as it is ticked off during the build

alter table public.specs drop constraint specs_status_check;
alter table public.specs add constraint specs_status_check check (status in (
  'draft', 'spec_queued', 'writing', 'ready', 'approved', 'building', 'in_review', 'merged', 'failed'
));

create function private.add_event(p_id uuid, p_message text) returns void
language sql security definer set search_path = '' as $$
  insert into public.spec_events (spec_id, message) values (p_id, left(p_message, 500));
$$;

-- Owner: ask the agent to write the spec for an idea.
create function public.request_spec(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_owner();
  update public.specs set status = 'spec_queued' where id = p_id and status = 'draft';
  if not found then raise exception 'This idea was already sent to the agent'; end if;
  perform private.add_event(p_id, 'Owner asked for a spec');
end $$;

-- Owner: send a written spec back with comments.
create function public.request_changes(p_id uuid, p_feedback text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_owner();
  if length(trim(coalesce(p_feedback, ''))) not between 1 and 4000 then
    raise exception 'Say what should change, in up to 4,000 characters';
  end if;
  update public.specs set status = 'spec_queued', feedback = trim(p_feedback)
    where id = p_id and status = 'ready';
  if not found then raise exception 'This spec is not waiting for review'; end if;
  perform private.add_event(p_id, 'Owner requested changes: ' || trim(p_feedback));
end $$;

-- Owner: approve the exact version they were looking at.
drop function public.approve_spec(uuid);
create function public.approve_spec(p_id uuid, p_version int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_owner();
  update public.specs set status = 'approved', approved_at = now()
    where id = p_id and status = 'ready' and version = p_version;
  if not found then raise exception 'The spec changed or is not waiting for approval. Review it again.'; end if;
  perform private.add_event(p_id, 'Owner approved version ' || p_version);
end $$;

-- Owner: repeat the step that failed.
create function public.retry_spec(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_owner();
  update public.specs
    set status = case when approved_at is null then 'spec_queued' else 'approved' end, tasks_live = null
    where id = p_id and status = 'failed';
  if not found then raise exception 'Only a failed step can be retried'; end if;
  perform private.add_event(p_id, 'Owner asked to try again');
end $$;

-- Runner: take the next job. The returned status says which step to do.
create or replace function public.claim_spec(p_token text) returns setof public.specs
language plpgsql security definer set search_path = '' as $$
declare v_spec public.specs;
begin
  perform private.require_runner(p_token);
  update public.specs
    set status = case status when 'approved' then 'building' else 'writing' end
    where id = (select id from public.specs where status in ('spec_queued', 'approved')
                order by coalesce(approved_at, created_at) limit 1 for update skip locked)
    returning * into v_spec;
  if v_spec.id is null then return; end if;
  return next v_spec;
end $$;

-- Runner: report progress, share files as they are written, finish a step.
drop function public.report_progress(text, uuid, text, text, text);
create function public.report_progress(
  p_token text, p_id uuid, p_message text default null, p_status text default null,
  p_pr_url text default null, p_files jsonb default null, p_tasks text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare v_now text;
begin
  perform private.require_runner(p_token);
  select status into v_now from public.specs where id = p_id for update;
  if v_now is null or v_now not in ('writing', 'building', 'in_review') then
    raise exception 'The runner is not working on this spec';
  end if;
  if p_status is not null and not (
    (v_now = 'writing' and p_status in ('ready', 'failed')) or
    (v_now = 'building' and p_status in ('in_review', 'failed')) or
    (v_now = 'in_review' and p_status in ('merged', 'failed'))
  ) then
    raise exception 'The runner cannot move a spec from % to %', v_now, p_status;
  end if;
  -- Files can only change while the spec is being written, never after approval.
  if p_files is not null and v_now <> 'writing' then
    raise exception 'The spec files are locked';
  end if;
  if length(p_files::text) > 200000 or length(p_tasks) > 50000 then
    raise exception 'The files are too large';
  end if;
  update public.specs set
    status = coalesce(p_status, status),
    version = version + (case when p_status = 'ready' then 1 else 0 end),
    pr_url = coalesce(p_pr_url, pr_url),
    files = coalesce(p_files, files),
    tasks_live = coalesce(p_tasks, tasks_live)
    where id = p_id;
  if p_message is not null then perform private.add_event(p_id, p_message); end if;
end $$;

-- Runner, on start: a job left half done by a crash becomes a retryable failure.
create function public.release_stuck(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.require_runner(p_token);
  for v_id in update public.specs set status = 'failed'
    where status in ('writing', 'building') returning id
  loop
    perform private.add_event(v_id, 'The runner restarted during this step');
  end loop;
end $$;

revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on function
  public.request_spec(uuid), public.request_changes(uuid, text), public.approve_spec(uuid, int),
  public.retry_spec(uuid), public.claim_spec(text), public.release_stuck(text),
  public.report_progress(text, uuid, text, text, text, jsonb, text)
  from public, anon, authenticated;
grant execute on function
  public.request_spec(uuid), public.request_changes(uuid, text),
  public.approve_spec(uuid, int), public.retry_spec(uuid) to authenticated;
grant execute on function
  public.claim_spec(text), public.release_stuck(text),
  public.report_progress(text, uuid, text, text, text, jsonb, text) to anon;

notify pgrst, 'reload schema';
commit;
