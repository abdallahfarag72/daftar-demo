-- Lets the reset script remove what a rehearsal left in Daftar and on the board.
-- Run once, after 003-question-board.sql.
begin;

-- With p_apply = false it only reports what would be removed.
create function public.reset_demo(
  p_token text, p_since timestamptz, p_questions boolean, p_apply boolean
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_result jsonb;
begin
  perform private.require_runner(p_token);
  if p_since is null then raise exception 'The start time is missing'; end if;
  select jsonb_build_object(
    'busy', (select count(*) from public.specs where status in ('spec_queued', 'writing', 'approved', 'building')),
    'specs', (select coalesce(jsonb_agg(title order by created_at), '[]') from public.specs where created_at > p_since),
    'questions', (select count(*) from public.questions where p_questions and created_at > p_since)
  ) into v_result;
  if p_apply then
    if (v_result->>'busy')::int > 0 then raise exception 'The agent is still working'; end if;
    delete from public.specs where created_at > p_since;
    delete from public.questions where p_questions and created_at > p_since;
  end if;
  return v_result;
end $$;

revoke execute on function public.reset_demo(text, timestamptz, boolean, boolean) from public, anon, authenticated;
grant execute on function public.reset_demo(text, timestamptz, boolean, boolean) to anon;

notify pgrst, 'reload schema';
commit;
