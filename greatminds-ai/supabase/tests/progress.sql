-- Synthetic trusted results test the transaction trigger using server timestamps.
do $$
declare
  owner uuid := gen_random_uuid(); quiz uuid; attempt uuid; earned int; snapshot jsonb;
  n int; c int; days_ago int; stamp timestamptz; expected int; summary jsonb;
begin
  insert into auth.users values(owner);
  perform set_config('request.jwt.claim.sub', owner::text, true);
  select public.learning_summary() into summary;
  if (summary->>'level')::int<>1 or (summary->>'xp')::int<>0 then raise exception 'new learner'; end if;
  for i in 1..15 loop
    n:=case when i=1 then 5 else 10 end;
    c:=case when i=1 or i=3 then 5 when i=2 then 8 else 10 end;
    days_ago:=case when i<=7 then 10-i else 1 end;
    stamp:=((now() at time zone 'Africa/Lusaka')::date-days_ago+time '00:00:01') at time zone 'Africa/Lusaka';
    snapshot:=jsonb_build_object('subject','Practice '||(i%3),'topic','Practice','grade','Form 1','curriculum','General');
    insert into public.generated_quizzes(learner_id,original_quiz_id,title,duration_seconds,curriculum_snapshot)
      values(owner,i::text,'Fixture',60,snapshot) returning id into quiz;
    insert into public.quiz_attempts(learner_id,quiz_id,attempt_number) values(owner,quiz,1) returning id into attempt;
    insert into public.attempt_results(learner_id,quiz_id,attempt_id,question_count,correct_count,maximum_marks,awarded_marks,reward_eligible,completed_at)
      values(owner,quiz,attempt,n,c,n,c,true,stamp);
    select amount into strict earned from public.xp_transactions where attempt_id=attempt;
    expected:=case i when 1 then 35 when 2 then 44 when 3 then 25 else 50 end;
    if earned<>expected then raise exception 'unexpected award'; end if;
  end loop;
  select public.learning_summary() into summary;
  if (summary->>'xp')::int<>704 or (summary->>'level')::int<>8 or (summary->>'remaining')::int<>96
    or (summary->>'streak')::int<>1 or (summary->>'longest')::int<>7 or jsonb_array_length(summary->'achievements')<>8 then
    raise exception 'progress mismatch: %',summary;
  end if;
  if (select count(*) from public.learning_days where learner_id=owner)<>8 then raise exception 'daily uniqueness'; end if;
  update public.learner_reward_state set last_learning_day=(now() at time zone 'Africa/Lusaka')::date-2 where learner_id=owner;
  if (public.learning_summary()->>'streak')::int<>0 then raise exception 'expired streak'; end if;
end $$;
