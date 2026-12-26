-- The live question board, and the final "Live" step for specs.
-- Run once, after 002-two-step-flow.sql.
begin;

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  device uuid not null,
  body text not null check (length(body) between 1 and 280),
  author text check (length(author) between 1 and 40),
  answered boolean not null default false,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.questions (device, created_at);

create table public.votes (
  question_id uuid not null references public.questions (id) on delete cascade,
  device uuid not null,
  primary key (question_id, device)
);

-- No direct access. The device IDs in these tables must stay private.
alter table public.questions enable row level security;
alter table public.votes enable row level security;
revoke all on public.questions, public.votes from anon, authenticated;

create function public.list_questions(p_device uuid)
returns table (id uuid, body text, author text, created_at timestamptz, answered boolean,
               mine boolean, votes int, voted boolean)
language sql stable security definer set search_path = '' as $$
  select q.id, q.body, q.author, q.created_at, q.answered,
         q.device = p_device,
         (select count(*)::int from public.votes v where v.question_id = q.id),
         exists (select 1 from public.votes v where v.question_id = q.id and v.device = p_device)
  from public.questions q where not q.hidden
  order by q.created_at desc, q.id;
$$;

create function public.ask_question(p_device uuid, p_body text, p_author text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if length(trim(coalesce(p_body, ''))) not between 1 and 280 then
    raise exception 'A question needs 1 to 280 characters.';
  end if;
  if (select count(*) from public.questions
      where device = p_device and created_at > now() - interval '1 minute') >= 5 then
    raise exception 'Please wait a minute before asking again.';
  end if;
  if (select count(*) from public.questions where not hidden) >= 500 then
    raise exception 'The board is full.';
  end if;
  insert into public.questions (device, body, author)
    values (p_device, trim(p_body), left(nullif(trim(p_author), ''), 40));
end $$;

-- One vote per device and question. Repeating a call changes nothing.
create function public.set_vote(p_device uuid, p_question uuid, p_voted boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.questions where id = p_question and not hidden) then
    raise exception 'This question is no longer on the board.';
  end if;
  if p_voted then
    insert into public.votes (question_id, device) values (p_question, p_device) on conflict do nothing;
  else
    delete from public.votes where question_id = p_question and device = p_device;
  end if;
end $$;

create function public.is_host() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.owners where user_id = auth.uid());
$$;

create function public.set_answered(p_question uuid, p_answered boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_owner();
  update public.questions set answered = p_answered where id = p_question;
end $$;

create function public.hide_question(p_question uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_owner();
  update public.questions set hidden = true where id = p_question;
end $$;

create function public.clear_questions() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_owner();
  update public.questions set hidden = true where not hidden;
end $$;

revoke execute on function
  public.list_questions(uuid), public.ask_question(uuid, text, text), public.set_vote(uuid, uuid, boolean),
  public.is_host(), public.set_answered(uuid, boolean), public.hide_question(uuid), public.clear_questions()
  from public, anon, authenticated;
grant execute on function
  public.list_questions(uuid), public.ask_question(uuid, text, text), public.set_vote(uuid, uuid, boolean),
  public.is_host() to anon, authenticated;
grant execute on function
  public.set_answered(uuid, boolean), public.hide_question(uuid), public.clear_questions() to authenticated;

-- Specs: "merged" becomes "live" once the change is really online.
alter table public.specs drop constraint specs_status_check;
alter table public.specs add constraint specs_status_check check (status in (
  'draft', 'spec_queued', 'writing', 'ready', 'approved', 'building', 'in_review', 'merged', 'live', 'failed'
));

create or replace function public.report_progress(
  p_token text, p_id uuid, p_message text default null, p_status text default null,
  p_pr_url text default null, p_files jsonb default null, p_tasks text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare v_now text;
begin
  perform private.require_runner(p_token);
  select status into v_now from public.specs where id = p_id for update;
  if v_now is null or v_now not in ('writing', 'building', 'in_review', 'merged') then
    raise exception 'The runner is not working on this spec';
  end if;
  if p_status is not null and not (
    (v_now = 'writing' and p_status in ('ready', 'failed')) or
    (v_now = 'building' and p_status in ('in_review', 'failed')) or
    (v_now = 'in_review' and p_status in ('merged', 'failed')) or
    (v_now = 'merged' and p_status = 'live')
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

notify pgrst, 'reload schema';
commit;
