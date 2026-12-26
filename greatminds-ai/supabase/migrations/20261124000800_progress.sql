create table public.reward_policy(
  singleton boolean primary key default true check(singleton),
  base_xp integer not null check(base_xp between 0 and 100),
  per_correct integer not null check(per_correct between 0 and 100),
  bonus_threshold integer not null check(bonus_threshold between 1 and 100),
  bonus_xp integer not null check(bonus_xp between 0 and 100),
  level_step integer not null check(level_step between 1 and 10000)
);
insert into public.reward_policy values(true,10,3,80,10,100);
alter table public.reward_policy enable row level security;
revoke all on public.reward_policy from public,anon,authenticated,service_role;
grant select on public.reward_policy to authenticated;
create policy read_policy on public.reward_policy for select to authenticated using(true);

-- Materialize the policy at award time so later configuration changes cannot
-- reprice historical transactions. Existing generated amounts are retained.
alter table public.xp_transactions alter column amount drop expression;
create function gm_private.xp_amount(base_points integer, per_answer integer, correct_answers integer, question_count integer,
  threshold_percent integer, bonus_points integer) returns integer language sql immutable strict set search_path='' as $formula$
  select base_points + per_answer * correct_answers
    + case when 100 * correct_answers >= threshold_percent * question_count then bonus_points else 0 end
$formula$;
create function gm_private.price_award() returns trigger language plpgsql security definer set search_path='' as $$
declare policy public.reward_policy; prior bigint;
begin
  select * into strict policy from public.reward_policy;
  select coalesce(sum(amount),0) into prior from public.xp_transactions where learner_id=new.learner_id;
  new.amount := gm_private.xp_amount(policy.base_xp,policy.per_correct,new.correct_count,new.question_count,policy.bonus_threshold,policy.bonus_xp);
  if (prior+new.amount)/policy.level_step > prior/policy.level_step then
    new.level_reached := 1+(prior+new.amount)/policy.level_step;
  end if;
  return new;
end $$;
create trigger price_xp before insert on public.xp_transactions for each row execute function gm_private.price_award();
alter table public.xp_transactions alter column amount set not null;
create unique index xp_per_attempt on public.xp_transactions(attempt_id);

alter table public.achievement_definitions add column metric text;
alter table public.achievement_definitions add column target integer check(target>0);
insert into public.achievement_definitions(code,title,description,metric,target) values
('first-steps','First Steps','Complete your first eligible quiz.','quizzes',1),
('getting-started','Getting Started','Complete five eligible quizzes.','quizzes',5),
('subject-explorer','Subject Explorer','Complete quizzes in three subjects.','subjects',3),
('consistent-learner','Consistent Learner','Learn on three consecutive days.','longest',3),
('dedicated-learner','Dedicated Learner','Learn on seven consecutive days.','longest',7),
('high-achiever','High Achiever','Score at least 90% on a quiz of ten or more questions.','best_ten',90),
('knowledge-builder','Knowledge Builder','Earn 500 XP.','xp',500),
('century-club','Century Club','Answer 100 eligible questions.','questions',100);

create function gm_private.apply_completion(activity gm_private.first_completions) returns void language plpgsql security definer set search_path='' as $$
declare
  finished timestamptz; day date; current_run int; longest int; last_day date;
  metrics jsonb; quiz public.generated_quizzes; step int;
begin
  -- Serialize awards across different quizzes for the same learner.
  perform from public.learner_profiles where learner_id=activity.learner_id for no key update;
  select completed_at into strict finished from public.attempt_results where attempt_id=activity.attempt_id;
  day := (finished at time zone 'Africa/Lusaka')::date;
  insert into public.xp_transactions(learner_id,quiz_id,attempt_id,correct_count,question_count,awarded_at)
    values(activity.learner_id,activity.quiz_id,activity.attempt_id,activity.correct_count,activity.question_count,finished) on conflict do nothing;
  insert into public.learning_days values(activity.learner_id,day) on conflict do nothing;
  with numbered as (select local_day, local_day-(row_number() over(order by local_day))::int as island
    from public.learning_days where learner_id=activity.learner_id),
  runs as (select max(local_day) as last,count(*)::int as n from numbered group by island)
  select (array_agg(n order by last desc))[1],max(n),max(last) into current_run,longest,last_day from runs;
  select * into strict quiz from public.generated_quizzes where id=activity.quiz_id;
  if quiz.offering_id is not null then
    insert into public.subject_progress
      select activity.learner_id,quiz.offering_id,sum(x.question_count),sum(x.correct_count)
      from public.xp_transactions x join public.generated_quizzes q on q.id=x.quiz_id
      where x.learner_id=activity.learner_id and q.offering_id=quiz.offering_id
    on conflict(learner_id,offering_id) do update set questions_answered=excluded.questions_answered,questions_correct=excluded.questions_correct;
  end if;
  if quiz.topic_id is not null then
    insert into public.topic_progress
      select activity.learner_id,quiz.topic_id,sum(x.question_count),sum(x.correct_count)
      from public.xp_transactions x join public.generated_quizzes q on q.id=x.quiz_id
      where x.learner_id=activity.learner_id and q.topic_id=quiz.topic_id
    on conflict(learner_id,topic_id) do update set questions_answered=excluded.questions_answered,questions_correct=excluded.questions_correct;
  end if;
  select jsonb_build_object('quizzes',count(*),'subjects',count(distinct q.curriculum_snapshot->>'subject'),
    'questions',sum(x.question_count),'xp',sum(x.amount),'longest',longest,
    'best_ten',max(100*r.awarded_marks/r.maximum_marks) filter(where x.question_count>=10))
  into metrics from public.xp_transactions x join public.generated_quizzes q on x.quiz_id=q.id
  join public.attempt_results r on r.attempt_id=x.attempt_id where x.learner_id=activity.learner_id;
  select level_step into strict step from public.reward_policy;
  insert into public.learner_reward_state values(activity.learner_id,1+(metrics->>'xp')::int/step,current_run,longest,last_day)
  on conflict(learner_id) do update set level=excluded.level,current_streak=excluded.current_streak,
    longest_streak=excluded.longest_streak,last_learning_day=excluded.last_learning_day;
  insert into public.learner_achievements(learner_id,achievement_code,earned_at)
    select activity.learner_id,d.code,finished from public.achievement_definitions d where (metrics->>d.metric)::int>=d.target
    on conflict do nothing;
  return;
end $$;
create function gm_private.update_progress() returns trigger language plpgsql security definer set search_path='' as $$
begin perform gm_private.apply_completion(new); return new; end $$;
-- Recover eligible Phase 3A results already present when this migration runs.
-- The ledger key and recomputed counters preserve previously materialized XP.
select gm_private.apply_completion(f) from gm_private.first_completions f
join public.attempt_results r using(attempt_id) order by r.completed_at,f.attempt_id;
create trigger award_completion after insert on gm_private.first_completions for each row execute function gm_private.update_progress();

create function public.learning_summary() returns jsonb language sql stable security invoker set search_path='' as $$
with stats as (select coalesce(sum(amount),0) as xp from public.xp_transactions where learner_id=auth.uid()),
answers as (select s.* from public.submitted_answers s join public.attempt_results r using(attempt_id)
 where r.learner_id=auth.uid() and s.evaluation->>'status' not in ('needs-review','unanswered')),
subjects as (select q.curriculum_snapshot->>'subject' as name,count(*) as answered,
 count(*) filter(where a.evaluation->>'status'='correct') as correct from answers a join public.generated_quizzes q on a.quiz_id=q.id group by 1)
select jsonb_build_object('xp',xp,'level',1+xp/p.level_step,'step',p.level_step,'remaining',p.level_step-xp%p.level_step,
 'streak',case when s.last_learning_day >= (now() at time zone 'Africa/Lusaka')::date-1 then s.current_streak else 0 end,
 'longest',coalesce(s.longest_streak,0),'completed',(select count(*) from public.attempt_results where learner_id=auth.uid()),
 'answered',(select count(*) from public.submitted_answers a join public.attempt_results r using(attempt_id)
   where r.learner_id=auth.uid() and cardinality(a.answers)>0),
 'graded',(select count(*) from answers),'correct',(select count(*) from answers where evaluation->>'status'='correct'),
 'subjects',coalesce((select jsonb_agg(to_jsonb(t) order by name) from subjects t),'[]'),
 'achievements',coalesce((select jsonb_agg(d.title order by a.earned_at,d.title) from public.learner_achievements a
   join public.achievement_definitions d on a.achievement_code=d.code where a.learner_id=auth.uid()),'[]'),
 'recent',coalesce((select jsonb_agg(to_jsonb(t) order by completed_at desc) from
   (select id,subject,topic,completed_at,xp from public.learning_history where completed_at is not null order by completed_at desc limit 3)t),'[]'))
from stats cross join public.reward_policy p left join public.learner_reward_state s on s.learner_id=auth.uid()
$$;
revoke all on function public.learning_summary() from public,anon,service_role;
grant execute on function public.learning_summary() to authenticated;
