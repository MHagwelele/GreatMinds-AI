-- The provider may reuse its own identifier for different generated quizzes.
-- The issued UUID remains the durable identity.
alter table public.generated_quizzes drop constraint generated_quizzes_learner_id_original_quiz_id_key;
-- Fetch only the required marking snapshot and linked scenario per submission.
create function public.read_learning_question(owner_id uuid, attempt_key uuid, question_key text) returns jsonb
language sql stable set search_path='' as $$
select jsonb_build_object('question',s.question,'context',q.curriculum_snapshot,'completed',r.completed_at,
 'scenario',case when c.scenario_id is null then null else jsonb_build_object('id',c.scenario_id,'title',c.title,'description',c.description) end,
 'answers',b.answers,'evaluation',b.evaluation)
from public.quiz_attempts a join public.generated_quizzes q on q.id=a.quiz_id
join public.question_snapshots s on s.quiz_id=q.id and s.question_id=question_key
left join public.quiz_scenarios c on c.quiz_id=q.id and c.scenario_id=s.scenario_id
left join public.attempt_results r on r.attempt_id=a.id
left join public.submitted_answers b on b.attempt_id=a.id and b.question_id=question_key
where a.learner_id=owner_id and a.id=attempt_key
$$;
revoke all on function public.read_learning_question(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.read_learning_question(uuid,uuid,text) to service_role;
