-- Capture the first committed eligible finalization. The unique key serializes
-- competing completions. Phase 3E can retry an award independently of scoring.
create table gm_private.first_completions (
  learner_id uuid not null,
  quiz_id uuid not null,
  attempt_id uuid not null,
  correct_count smallint not null,
  question_count smallint not null,
  primary key(learner_id, quiz_id),
  unique(learner_id, quiz_id, attempt_id, correct_count, question_count),
  foreign key(learner_id, quiz_id, attempt_id, correct_count, question_count)
    references public.attempt_results(learner_id, quiz_id, attempt_id, correct_count, question_count) on delete cascade
);
create function gm_private.remember_first_completion() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into gm_private.first_completions values
    (new.learner_id, new.quiz_id, new.attempt_id, new.correct_count, new.question_count)
    on conflict (learner_id, quiz_id) do nothing;
  return new;
end $$;
create trigger remember_completion after insert on public.attempt_results for each row
when (new.reward_eligible) execute function gm_private.remember_first_completion();

create table public.xp_transactions (
  learner_id uuid not null,
  quiz_id uuid not null,
  attempt_id uuid not null,
  correct_count smallint not null,
  question_count smallint not null,
  awarded_at timestamptz not null default now(),
  amount integer generated always as
    (10 + 3 * correct_count + case when correct_count * 5 >= question_count * 4 then 10 else 0 end) stored,
  primary key(learner_id, quiz_id),
  foreign key(learner_id, quiz_id, attempt_id, correct_count, question_count)
    references gm_private.first_completions(learner_id, quiz_id, attempt_id, correct_count, question_count) on delete cascade
);
create table public.learner_reward_state (
  learner_id uuid primary key references public.learner_profiles on delete cascade,
  level integer not null check(level >= 1),
  current_streak integer not null check(current_streak >= 0),
  longest_streak integer not null check(longest_streak >= current_streak),
  last_learning_day date
);
create table public.learning_days (
  learner_id uuid not null references public.learner_profiles on delete cascade,
  local_day date not null,
  primary key(learner_id, local_day)
);
create table public.achievement_definitions (
  code text primary key,
  title text not null,
  description text not null
);
create table public.learner_achievements (
  learner_id uuid not null references public.learner_profiles on delete cascade,
  achievement_code text not null references public.achievement_definitions,
  earned_at timestamptz not null default now(),
  primary key(learner_id, achievement_code)
);
do $$
declare rel text;
begin
  foreach rel in array array['xp_transactions','learner_reward_state','learning_days','learner_achievements','achievement_definitions'] loop
    execute format('alter table public.%I enable row level security', rel);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', rel);
    execute format('grant select on public.%I to authenticated', rel);
    execute format('grant select, insert on public.%I to service_role', rel);
    if rel <> 'achievement_definitions' then
      execute format('create policy own_reads on public.%I for select to authenticated using (learner_id = (select auth.uid()))', rel);
    end if;
  end loop;
end $$;
grant update on public.learner_reward_state, public.achievement_definitions to service_role;
create policy read_definitions on public.achievement_definitions for select to authenticated using(true);

create view public.learner_xp_totals with (security_invoker = true) as
select p.learner_id, coalesce(sum(x.amount), 0)::bigint as total_xp
from public.learner_profiles p left join public.xp_transactions x using(learner_id)
group by p.learner_id;
revoke all on public.learner_xp_totals from public, anon, authenticated, service_role;
grant select on public.learner_xp_totals to authenticated, service_role;
