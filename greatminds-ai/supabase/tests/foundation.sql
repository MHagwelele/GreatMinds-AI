-- Runs inside a transaction in a throwaway database. All education and learner
-- fixtures below are synthetic. Fixed dates and role switches exercise real SQL.
create function pg_temp.ok(fact boolean, description text) returns void language plpgsql as $$
begin
  if fact is distinct from true then raise exception 'FAILED: %', description; end if;
end $$;
create function pg_temp.denied(query text, expected text) returns void language plpgsql as $$
begin
  begin execute query;
  exception when others then
    if sqlstate = expected then return; end if;
    raise;
  end;
  raise exception 'Expected SQLSTATE % for %', expected, query;
end $$;
select pg_temp.ok((select preferences = '{"displayName":"Saved nickname","step":3,"mode":"dark"}'::jsonb
  from learner_profiles where learner_id = '00000000-0000-4000-8000-000000000071'), 'preserve existing onboarding and preferences');
select pg_temp.ok((select preferences = '{"displayName":"Another name"}'::jsonb and not onboarding_complete
  from learner_profiles where learner_id = '00000000-0000-4000-8000-000000000072'), 'backfill missing profile with only the name');
insert into auth.users(id,raw_user_meta_data) values
  ('00000000-0000-4000-8000-000000000073', '{"full_name":{"unexpected":"object"}}'),
  ('00000000-0000-4000-8000-000000000074', jsonb_build_object('full_name',repeat('a',80)));
select pg_temp.ok((select preferences = '{}'::jsonb from learner_profiles
  where learner_id = '00000000-0000-4000-8000-000000000073'), 'ignore non-text metadata on signup');
select pg_temp.ok((select length(preferences->>'displayName') = 60 from learner_profiles
  where learner_id = '00000000-0000-4000-8000-000000000074'), 'bounded initial name');
set timezone = 'America/New_York';
do $$
declare
  y int;
  boundary timestamptz;
  labels text[];
  prior text[];
begin
  for y in 2026..2029 loop
    boundary := make_timestamptz(y,1,1,0,0,0,'Africa/Lusaka');
    labels := case y
      when 2026 then array['form-1','form-2','grade-10','grade-11','grade-12']
      when 2027 then array['form-1','form-2','form-3','grade-11','grade-12']
      when 2028 then array['form-1','form-2','form-3','form-4','grade-12']
      else array['form-1','form-2','form-3','form-4'] end;
    perform pg_temp.ok((select array_agg(level_code order by level_code) from gm_private.levels_at(boundary)) = labels, 'new year ' || y);
    perform pg_temp.ok((select array_agg(level_code order by level_code) from gm_private.levels_at(boundary - interval '1 microsecond')) is not distinct from prior, 'previous year ' || y);
    prior := labels;
  end loop;
end $$;
select pg_temp.ok(not exists(select from gm_private.levels_at('2030-01-01Z')), 'future changes require approval');
select pg_temp.ok((select count(*) = 3 from curriculum_systems), 'distinct curricula including inactive A-Level');
select pg_temp.ok(not exists(select from gm_private.levels_at('2027-02-01Z') where quiz_ready), 'schedule alone cannot publish content');
select pg_temp.ok((select system_code = 'zm-legacy' from academic_levels where code='grade-10'), 'retirement retains legacy level');

-- Keep current-selection cases independent of the actual test year.
select extract(year from now() at time zone 'Africa/Lusaka')::int as y \gset
insert into academic_years(year) values (:y) on conflict do nothing;
insert into academic_levels values ('test-a','zm-legacy','Test A',20), ('test-b','zm-cbc','Test B',21),
  ('test-retired','zm-legacy','Test retired',22),('test-advanced','zm-advanced','Test advanced',23);
insert into level_availability values (:y,'test-a'),(:y,'test-b'),(:y,'test-advanced');
insert into curriculum_versions(system_code,edition) values ('zm-legacy','fixture') returning id as version \gset
insert into subjects(name) values ('Fixture subject') returning id as subject \gset
select pg_temp.denied(format('insert into subject_offerings(system_code,version_id,level_code,subject_id) values (%L,%L,%L,%L)',
 'zm-cbc', :'version','test-b',:'subject'), '23503');
insert into subject_offerings(system_code,version_id,level_code,subject_id)
  values ('zm-legacy',:'version','test-a',:'subject') returning id as offering \gset
insert into topics(offering_id,name,approved_on) values (:'offering','Fixture topic',date '2000-01-01') returning id as topic \gset
insert into curriculum_sources(system_code,level_code,subject_id,title,institution,edition_or_year,locator,access_terms)
  values ('zm-legacy','test-a',:'subject','Test document','Test issuer','Test edition','test-only','Fixture only') returning id as source \gset
insert into topic_sources values (:'topic',:'source');
insert into learning_outcomes(topic_id,description) values (:'topic','Test outcome');
select pg_temp.ok(not exists(select from current_quiz_topics('test-a')), 'unverified source');
select pg_temp.ok((select offering_id=:'offering' from current_subject_offerings('test-a')), 'available subject before quiz approval');
update curriculum_sources set verification='verified', reviewed_on=date '2000-01-01' where id=:'source';
select pg_temp.ok((select quiz_ready from current_academic_levels() where level_code='test-a'), 'reviewed level');
set role anon;
select pg_temp.ok((select topic_id=:'topic' from current_quiz_topics('test-a')), 'published topic via anonymous RPC');
select pg_temp.denied('select * from learner_profiles','42501');
select pg_temp.denied('select * from gm_private.first_completions','42501');
select pg_temp.denied('select * from curriculum_sources','42501');
reset role;
update curriculum_sources set verification='withdrawn' where id=:'source';
select pg_temp.ok(not exists(select from current_quiz_topics('test-a')), 'withdrawn source');
update curriculum_systems set rollout_verified_on=date '2000-01-01' where code='zm-advanced';
select pg_temp.ok(not exists(select from current_academic_levels() where level_code='test-advanced'), 'advanced rollout also requires teaching content');

insert into auth.users values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
\set a '00000000-0000-4000-8000-000000000001'
\set b '00000000-0000-4000-8000-000000000002'
set role authenticated;
select set_config('request.jwt.claim.sub', :'a', false);
select pg_temp.ok((select count(*)=1 and bool_and(learner_id=:'a') from learner_profiles), 'automatic profile with owner-only visibility');
select pg_temp.denied(format('insert into learner_profiles(learner_id) values (%L)', :'b'), '42501');
select save_learning_profile('test-a',array[:'offering'::uuid],'{"displayName":"Fixture"}',true);
select pg_temp.denied($q$select save_learning_profile('test-retired','{}','{}',false)$q$,'23514');
select pg_temp.denied(format('select save_learning_profile(%L,array[%L::uuid],%L,false)','test-b',:'offering','{}'),'23503');
select pg_temp.ok((select count(*)=1 from learner_subjects),'subject choice saved');
select set_config('request.jwt.claim.sub', :'b', false);
select save_learning_profile(null,'{}','{}',false);
select pg_temp.ok((select count(*)=1 and bool_and(learner_id=:'b') from learner_profiles),'profile read ownership');
select pg_temp.denied('update learner_profiles set preferences=''{}''','42501');
select pg_temp.denied('delete from learner_subjects','42501');
reset role;
select pg_temp.ok((select preferences->>'displayName'='Fixture' from learner_profiles where learner_id=:'a'), 'cross-user update rejected');
select pg_temp.ok((select count(*)=1 from learner_subjects), 'cross-user delete rejected');

set role service_role;
insert into generated_quizzes(learner_id,original_quiz_id,title,duration_seconds,level_code,offering_id,topic_id,curriculum_snapshot)
 values (:'a','original','Test quiz',300,'test-a',:'offering',:'topic',
 '{"curriculum":"zm-legacy","grade":"Test A","subject":"Original subject","topic":"Original topic","edition":"fixture"}') returning id as quiz \gset
insert into quiz_scenarios values (:'a',:'quiz','s1',0,'Test scenario','Original reading',null);
insert into question_snapshots values (:'a',:'quiz','q1',0,'s1',
 '{"id":"q1","scenarioId":"s1","type":"true-false","prompt":"Fixture?","choices":[{"id":"t","text":"True"},{"id":"f","text":"False"}],"correctAnswers":["t"],"explanation":"Original reason"}');
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', :'a', false);
select pg_temp.ok((select count(*)=1 and bool_and(learner_id=:'a') from learner_profiles), 'automatic profile with owner-only visibility');
select pg_temp.ok(not exists(select from question_snapshots), 'hide answer key until completion');
reset role;
set role service_role;
select pg_temp.denied(format('insert into quiz_attempts(learner_id,quiz_id,attempt_number) values (%L,%L,1)',:'b',:'quiz'),'23503');
insert into quiz_attempts(learner_id,quiz_id,attempt_number) values (:'a',:'quiz',1) returning id as ineligible \gset
insert into quiz_attempts(learner_id,quiz_id,attempt_number) values (:'a',:'quiz',2) returning id as first \gset
insert into quiz_attempts(learner_id,quiz_id,attempt_number) values (:'a',:'quiz',3) returning id as retry \gset
insert into submitted_answers values (:'a',:'quiz',:'first','q1',array['t'],
 '{"status":"correct","marksAwarded":1,"maximumMarks":1,"feedback":"Test","requiresReview":false}');
insert into attempt_results(learner_id,quiz_id,attempt_id,question_count,correct_count,maximum_marks,awarded_marks,reward_eligible)
 values (:'a',:'quiz',:'ineligible',5,2,5,2,false),(:'a',:'quiz',:'first',5,4,5,4,true),(:'a',:'quiz',:'retry',5,5,5,5,true);
select pg_temp.denied(format('insert into xp_transactions(learner_id,quiz_id,attempt_id,correct_count,question_count) values(%L,%L,%L,2,5)',:'a',:'quiz',:'ineligible'),'23505');
select pg_temp.denied(format('insert into xp_transactions(learner_id,quiz_id,attempt_id,correct_count,question_count) values(%L,%L,%L,5,5)',:'a',:'quiz',:'retry'),'23505');
select pg_temp.denied(format('insert into xp_transactions(learner_id,quiz_id,attempt_id,correct_count,question_count) values(%L,%L,%L,5,5)',:'a',:'quiz',:'first'),'23505');
select pg_temp.denied(format('insert into xp_transactions(learner_id,quiz_id,attempt_id,correct_count,question_count) values(%L,%L,%L,4,5)',:'a',:'quiz',:'first'),'23505');
select pg_temp.ok((select total_xp=32 from learner_xp_totals where learner_id=:'a'), '80 percent XP bonus');
-- A separate quiz exercises a below-threshold award on the generated expression.
insert into generated_quizzes(learner_id,original_quiz_id,title,duration_seconds,curriculum_snapshot)
 values (:'a','below','Test quiz',300,'{"curriculum":"general","grade":null,"subject":"Fixture","topic":"Fixture"}') returning id as below_quiz \gset
insert into quiz_attempts(learner_id,quiz_id,attempt_number) values (:'a',:'below_quiz',1) returning id as below_attempt \gset
insert into attempt_results(learner_id,quiz_id,attempt_id,question_count,correct_count,maximum_marks,awarded_marks,reward_eligible)
 values (:'a',:'below_quiz',:'below_attempt',5,3,5,3,true);
select pg_temp.ok((select amount=19 from xp_transactions where quiz_id=:'below_quiz'), 'below 80 percent');
select pg_temp.denied('update question_snapshots set position=2','42501');
insert into achievement_definitions values ('test','Test','Fixture');
insert into learner_achievements(learner_id,achievement_code) values (:'a','test');
reset role;

delete from level_availability where level_code='test-a';
update academic_levels set label='Revised label' where code='test-a';
set role authenticated;
select set_config('request.jwt.claim.sub', :'b', false);
do $$
declare rel text; seen boolean;
begin
  foreach rel in array array['learner_subjects','generated_quizzes','question_snapshots','quiz_scenarios','quiz_attempts',
    'submitted_answers','attempt_results','xp_transactions','subject_progress','topic_progress','learner_reward_state',
    'learning_days','learner_achievements'] loop
    execute format('select exists(select from %I)', rel) into seen;
    perform pg_temp.ok(not seen, 'cross-user reads: '||rel);
    perform pg_temp.denied(format('truncate %I',rel),'42501');
    if rel <> 'learner_subjects' then
      perform pg_temp.denied(format('insert into %I default values',rel),'42501');
      perform pg_temp.denied(format('update %I set learner_id=learner_id',rel),'42501');
      perform pg_temp.denied(format('delete from %I',rel),'42501');
    end if;
  end loop;
end $$;
select pg_temp.ok((select count(*)=1 and max(total_xp)=0 from learner_xp_totals), 'RLS on totals view');
select set_config('request.jwt.claim.sub', :'a', false);
select set_learner_appearance('dark');
select pg_temp.ok((select level_code='test-a' from learner_profiles),'no automatic promotion');
select pg_temp.ok((select curriculum_snapshot->>'grade'='Test A' from generated_quizzes where id=:'quiz'),'historical grade');
select pg_temp.ok((select question->>'explanation'='Original reason' from question_snapshots),'historical question');
select save_learning_profile('test-b','{}','{}',false);
select pg_temp.ok(not exists(select from learner_subjects),'confirmed level change clears stale subjects');
reset role;
delete from auth.users where id=:'a';
select pg_temp.ok(not exists(select from generated_quizzes) and not exists(select from xp_transactions)
  and not exists(select from question_snapshots) and not exists(select from learning_days)
  and not exists(select from learner_achievements) and not exists(select from gm_private.first_completions),
  'auth deletion cascades');
select pg_temp.ok(exists(select from learner_profiles where learner_id=:'b') and exists(select from topics), 'other learner and curriculum retained');
