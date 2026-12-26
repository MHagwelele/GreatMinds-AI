create table public.learner_profiles (
  learner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  level_code text references public.academic_levels,
  onboarding_complete boolean not null default false,
  preferences jsonb not null default '{}' check (jsonb_typeof(preferences) = 'object'),
  check (not onboarding_complete or level_code is not null),
  unique(learner_id, level_code)
);
create table public.learner_subjects (
  learner_id uuid not null default auth.uid(),
  level_code text not null,
  offering_id uuid not null,
  primary key(learner_id, offering_id),
  foreign key(learner_id, level_code) references public.learner_profiles(learner_id, level_code) on delete cascade,
  foreign key(offering_id, level_code) references public.subject_offerings(id, level_code)
);

create function gm_private.check_level_selection() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.level_code is not distinct from old.level_code then
    return new;
  end if;
  if new.level_code is not null and not exists (
    select from public.current_academic_levels() l where l.level_code = new.level_code
  ) then
    raise exception 'Academic level is unavailable for new selections' using errcode = '23514';
  end if;
  if tg_op = 'UPDATE' then
    delete from public.learner_subjects where learner_id = old.learner_id;
  end if;
  return new;
end $$;
create trigger validate_level before insert or update of level_code on public.learner_profiles
for each row execute function gm_private.check_level_selection();
create trigger validate_subject_level before insert on public.learner_subjects
for each row execute function gm_private.check_level_selection();

-- Snapshot metadata and provider IDs are independent of local UUIDs. A general
-- practice quiz can be stored before a versioned subject offering exists.
create table public.generated_quizzes (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references public.learner_profiles on delete cascade,
  original_quiz_id text not null,
  title text not null,
  duration_seconds integer not null check(duration_seconds between 30 and 14400),
  level_code text references public.academic_levels,
  offering_id uuid,
  topic_id uuid,
  curriculum_snapshot jsonb not null check(jsonb_typeof(curriculum_snapshot) = 'object'
    and curriculum_snapshot ?& array['curriculum','grade','subject','topic']),
  created_at timestamptz not null default now(),
  check(offering_id is null or level_code is not null),
  check(topic_id is null or offering_id is not null),
  foreign key(offering_id, level_code) references public.subject_offerings(id, level_code),
  foreign key(topic_id, offering_id) references public.topics(id, offering_id),
  unique(learner_id, original_quiz_id),
  unique(learner_id, id)
);
create index quiz_history on public.generated_quizzes(learner_id, created_at desc);
create table public.quiz_scenarios (
  learner_id uuid not null,
  quiz_id uuid not null,
  scenario_id text not null,
  position smallint not null check(position >= 0),
  title text not null,
  description text not null,
  image_reference text,
  primary key(quiz_id, scenario_id),
  unique(quiz_id, position),
  foreign key(learner_id, quiz_id) references public.generated_quizzes(learner_id, id) on delete cascade
);
create table public.question_snapshots (
  learner_id uuid not null,
  quiz_id uuid not null,
  question_id text not null,
  position smallint not null check(position >= 0),
  scenario_id text,
  -- Entire validated Phase 2 Question, including optional rubric and answerMode.
  question jsonb not null,
  check(jsonb_typeof(question) = 'object' and question ?& array['id','prompt','type','choices','correctAnswers','explanation']
    and question->>'id' is not distinct from question_id
    and question->>'scenarioId' is not distinct from scenario_id
    and jsonb_typeof(question->'prompt') = 'string' and length(trim(question->>'prompt')) > 0
    and jsonb_typeof(question->'explanation') = 'string' and length(trim(question->>'explanation')) > 0
    and jsonb_typeof(question->'type') = 'string'
    and question->>'type' in ('multiple-choice','multiple-select','true-false','fill-in-the-blank','short-answer')
    and jsonb_typeof(question->'choices') = 'array'
    and jsonb_typeof(question->'correctAnswers') = 'array'
    and jsonb_array_length(question->'correctAnswers') > 0),
  primary key(quiz_id, question_id),
  unique(quiz_id, position),
  foreign key(learner_id, quiz_id) references public.generated_quizzes(learner_id, id) on delete cascade,
  foreign key(quiz_id, scenario_id) references public.quiz_scenarios(quiz_id, scenario_id) on delete cascade
);
create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null,
  quiz_id uuid not null,
  attempt_number integer not null check(attempt_number > 0),
  started_at timestamptz not null default now(),
  foreign key(learner_id, quiz_id) references public.generated_quizzes(learner_id, id) on delete cascade,
  unique(learner_id, quiz_id, id),
  unique(quiz_id, attempt_number)
);
create table public.submitted_answers (
  learner_id uuid not null,
  quiz_id uuid not null,
  attempt_id uuid not null,
  question_id text not null,
  answers text[] not null,
  evaluation jsonb not null check(jsonb_typeof(evaluation) = 'object' and evaluation ?& array[
    'status','marksAwarded','maximumMarks','feedback','requiresReview']),
  primary key(attempt_id, question_id),
  foreign key(learner_id, quiz_id, attempt_id) references public.quiz_attempts(learner_id, quiz_id, id) on delete cascade,
  foreign key(quiz_id, question_id) references public.question_snapshots(quiz_id, question_id) on delete cascade
);
create table public.attempt_results (
  attempt_id uuid primary key,
  learner_id uuid not null,
  quiz_id uuid not null,
  completed_at timestamptz not null default now(),
  question_count smallint not null check(question_count between 1 and 50),
  correct_count smallint not null check(correct_count between 0 and question_count),
  maximum_marks integer not null check(maximum_marks >= question_count),
  awarded_marks integer not null check(awarded_marks between 0 and maximum_marks),
  reward_eligible boolean not null default false,
  foreign key(learner_id, quiz_id, attempt_id) references public.quiz_attempts(learner_id, quiz_id, id) on delete cascade,
  unique(learner_id, quiz_id, attempt_id, correct_count, question_count)
);
create table public.subject_progress (
  learner_id uuid not null references public.learner_profiles on delete cascade,
  offering_id uuid not null references public.subject_offerings,
  questions_answered integer not null check(questions_answered >= 0),
  questions_correct integer not null check(questions_correct between 0 and questions_answered),
  primary key(learner_id, offering_id)
);
create table public.topic_progress (
  learner_id uuid not null references public.learner_profiles on delete cascade,
  topic_id uuid not null references public.topics,
  questions_answered integer not null check(questions_answered >= 0),
  questions_correct integer not null check(questions_correct between 0 and questions_answered),
  primary key(learner_id, topic_id)
);

do $$
declare rel text;
begin
  foreach rel in array array['learner_profiles','learner_subjects','generated_quizzes','quiz_scenarios',
    'question_snapshots','quiz_attempts','submitted_answers','attempt_results','subject_progress','topic_progress'] loop
    execute format('alter table public.%I enable row level security', rel);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', rel);
    execute format('grant select on public.%I to authenticated', rel);
    execute format('create policy own_reads on public.%I for select to authenticated using (learner_id = (select auth.uid()))', rel);
    execute format('grant select, insert on public.%I to service_role', rel);
  end loop;
end $$;
grant update on public.subject_progress, public.topic_progress, public.learner_profiles to service_role;
grant delete on public.learner_subjects to service_role;
grant insert(learner_id, level_code, onboarding_complete, preferences),
  update(level_code, onboarding_complete, preferences) on public.learner_profiles to authenticated;
grant insert, delete on public.learner_subjects to authenticated;
create policy own_profile_insert on public.learner_profiles for insert to authenticated
  with check(learner_id = (select auth.uid()));
create policy own_profile_update on public.learner_profiles for update to authenticated
  using(learner_id = (select auth.uid())) with check(learner_id = (select auth.uid()));
create policy own_subject_insert on public.learner_subjects for insert to authenticated
  with check(learner_id = (select auth.uid()));
create policy own_subject_delete on public.learner_subjects for delete to authenticated
  using(learner_id = (select auth.uid()));
create index scenarios_owner on public.quiz_scenarios(learner_id, quiz_id);
create index questions_owner on public.question_snapshots(learner_id, quiz_id);
create index answers_owner on public.submitted_answers(learner_id, quiz_id, attempt_id);

-- Answer keys become readable in learner history after an authoritative result.
alter policy own_reads on public.question_snapshots using (
  learner_id = (select auth.uid()) and exists (
    select from public.attempt_results r where r.quiz_id = question_snapshots.quiz_id
    and r.learner_id = question_snapshots.learner_id
  )
);
