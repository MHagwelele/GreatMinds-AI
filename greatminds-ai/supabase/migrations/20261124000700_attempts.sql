alter table public.xp_transactions add column level_reached integer check(level_reached>=2);
alter table public.attempt_results add column elapsed_seconds integer check(elapsed_seconds between 0 and 14400);
create index attempts_by_learner on public.quiz_attempts(learner_id,started_at desc,id);
create index result_by_learner on public.attempt_results(learner_id,completed_at desc);

create function public.issue_learning_quiz(snapshot jsonb, attempt_key uuid) returns void
language plpgsql set search_path='' as $$
declare q public.generated_quizzes := jsonb_populate_record(null::public.generated_quizzes,snapshot->'quiz');
begin
  insert into public.generated_quizzes(id,learner_id,original_quiz_id,title,duration_seconds,level_code,offering_id,topic_id,curriculum_snapshot)
  values(q.id,q.learner_id,q.original_quiz_id,q.title,q.duration_seconds,q.level_code,q.offering_id,q.topic_id,q.curriculum_snapshot);
  insert into public.quiz_scenarios select * from jsonb_populate_recordset(null::public.quiz_scenarios,snapshot->'scenarios');
  insert into public.question_snapshots select * from jsonb_populate_recordset(null::public.question_snapshots,snapshot->'questions');
  insert into public.quiz_attempts(id,learner_id,quiz_id,attempt_number) values(attempt_key,q.learner_id,q.id,1);
end $$;

-- Used by the trusted server only. Full keys never leave the grading boundary
-- until an answer is locked or the attempt is complete.
create function public.read_learning_attempt(owner_id uuid, attempt_key uuid) returns jsonb
language sql stable set search_path='' as $$
select jsonb_build_object('attemptId',a.id,'number',a.attempt_number,'started',a.started_at,'context',q.curriculum_snapshot,
  'quiz',jsonb_build_object('id',q.id,'title',q.title,'durationSeconds',q.duration_seconds,
    'questions',(select jsonb_agg(s.question order by s.position) from public.question_snapshots s where s.quiz_id=q.id),
    'scenarios',coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',s.scenario_id,'title',s.title,
      'description',s.description,'imageReference',s.image_reference)) order by s.position) from public.quiz_scenarios s where s.quiz_id=q.id),'[]')),
  'answers',coalesce((select jsonb_object_agg(s.question_id,s.answers) from public.submitted_answers s where s.attempt_id=a.id),'{}'),
  'checked',coalesce((select jsonb_object_agg(s.question_id,s.evaluation) from public.submitted_answers s where s.attempt_id=a.id),'{}'),
  'completed',r.completed_at,'elapsed',r.elapsed_seconds,'levelReached',x.level_reached,'xp',coalesce(x.amount,0))
from public.quiz_attempts a join public.generated_quizzes q on q.id=a.quiz_id
left join public.attempt_results r on r.attempt_id=a.id left join public.xp_transactions x on x.attempt_id=a.id
where a.id=attempt_key and a.learner_id=owner_id
$$;

create function public.record_learning_answer(owner_id uuid, attempt_key uuid, question_key text, submitted text[], grade jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.quiz_attempts; existing public.submitted_answers;
begin
  select * into strict a from public.quiz_attempts where id=attempt_key and learner_id=owner_id for update;
  select * into existing from public.submitted_answers where attempt_id=a.id and question_id=question_key;
  if found then
    if existing.answers<>submitted then raise exception 'Answer locked' using errcode='23505'; end if;
    return existing.evaluation;
  end if;
  if exists(select from public.attempt_results where attempt_id=a.id) then raise exception 'Attempt closed' using errcode='23505'; end if;
  insert into public.submitted_answers values(owner_id,a.quiz_id,a.id,question_key,submitted,grade);
  return grade;
end $$;

create function public.finish_learning_attempt(owner_id uuid, attempt_key uuid, active_seconds integer)
returns void language plpgsql security definer set search_path='' as $$
declare a public.quiz_attempts; n int; answered int; correct int; possible int; earned int; eligible boolean;
begin
  select * into strict a from public.quiz_attempts where id=attempt_key and learner_id=owner_id for update;
  if exists(select from public.attempt_results where attempt_id=a.id) then return; end if;
  select count(*) into n from public.question_snapshots where quiz_id=a.quiz_id;
  select count(*),count(*) filter(where evaluation->>'status'='correct'),sum((evaluation->>'maximumMarks')::int),
    sum((evaluation->>'marksAwarded')::int),bool_and(evaluation->>'status' not in ('needs-review','unanswered'))
  into answered,correct,possible,earned,eligible from public.submitted_answers where attempt_id=a.id;
  if n<>answered then raise exception 'Answers missing' using errcode='23514'; end if;
  insert into public.attempt_results(learner_id,quiz_id,attempt_id,question_count,correct_count,maximum_marks,awarded_marks,reward_eligible,elapsed_seconds)
  values(owner_id,a.quiz_id,a.id,n,correct,possible,earned,eligible and a.attempt_number=1,active_seconds);
end $$;

create function public.retry_learning_attempt(owner_id uuid, attempt_key uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare a public.quiz_attempts; next_id uuid;
begin
  select * into strict a from public.quiz_attempts where id=attempt_key and learner_id=owner_id for update;
  if not exists(select from public.attempt_results where attempt_id=a.id) then raise exception 'Complete current attempt first' using errcode='23514'; end if;
  insert into public.quiz_attempts(learner_id,quiz_id,attempt_number) values(owner_id,a.quiz_id,a.attempt_number+1)
    on conflict(quiz_id,attempt_number) do nothing returning id into next_id;
  if next_id is null then select id into next_id from public.quiz_attempts where quiz_id=a.quiz_id and attempt_number=a.attempt_number+1; end if;
  return next_id;
end $$;

revoke all on function public.issue_learning_quiz(jsonb,uuid),public.read_learning_attempt(uuid,uuid),
  public.record_learning_answer(uuid,uuid,text,text[],jsonb),public.finish_learning_attempt(uuid,uuid,integer),
  public.retry_learning_attempt(uuid,uuid) from public,anon,authenticated;
grant execute on function public.issue_learning_quiz(jsonb,uuid),public.read_learning_attempt(uuid,uuid),
  public.record_learning_answer(uuid,uuid,text,text[],jsonb),public.finish_learning_attempt(uuid,uuid,integer),
  public.retry_learning_attempt(uuid,uuid) to service_role;

create view public.learning_history with(security_invoker=true) as
select a.id,a.started_at,a.attempt_number,q.curriculum_snapshot->>'subject' as subject,q.curriculum_snapshot->>'topic' as topic,
 r.completed_at,r.correct_count,r.question_count,r.awarded_marks,r.maximum_marks,coalesce(x.amount,0) as xp,
 (select count(*) from public.submitted_answers s where s.attempt_id=a.id and s.evaluation->>'status'='needs-review') as pending
from public.quiz_attempts a join public.generated_quizzes q on a.quiz_id=q.id
left join public.attempt_results r on r.attempt_id=a.id left join public.xp_transactions x on x.attempt_id=a.id;
revoke all on public.learning_history from public,anon,authenticated;
grant select on public.learning_history to authenticated;
