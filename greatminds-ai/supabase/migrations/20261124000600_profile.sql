alter table public.learner_profiles add column updated_at timestamptz not null default now();
create function public.save_learning_profile(selected_level text, selected_subjects uuid[], settings jsonb, completed boolean)
returns void language plpgsql security definer set search_path='' as $$
declare owner_id uuid := auth.uid(); names jsonb; label text; stage text; field text;
begin
  if owner_id is null or jsonb_typeof(settings) is distinct from 'object' or octet_length(settings::text)>8000
    or cardinality(selected_subjects)>40 or (completed and
    (coalesce(length(trim(settings->>'displayName')),0) not between 1 and 60 or coalesce(cardinality(selected_subjects),0)=0))
  then raise exception 'Invalid profile' using errcode='23514'; end if;
  if settings - array['displayName','grade','level','academicLevelCode','subjectIds','subjects','goals','tools','mode','step','pathway'] <> '{}'::jsonb
    or (settings ? 'displayName' and (jsonb_typeof(settings->'displayName')<>'string' or length(settings->>'displayName')>60))
    or (settings ? 'mode' and settings->>'mode' not in ('system','dark','light'))
    or (settings ? 'step' and (settings->>'step') !~ '^[0-5]$')
    then raise exception 'Invalid preferences' using errcode='23514'; end if;
  foreach field in array array['tools','goals'] loop
    if settings ? field and (jsonb_typeof(settings->field)<>'array' or jsonb_array_length(settings->field)>12)
      then raise exception 'Invalid preferences' using errcode='23514'; end if;
    if exists(select from jsonb_array_elements(settings->field) x where jsonb_typeof(x)<>'string' or length(x::text)>100)
      then raise exception 'Invalid preference value' using errcode='23514'; end if;
  end loop;
  select l.label,l.stage into label,stage from public.current_academic_levels() l where l.level_code=selected_level;
  select coalesce(jsonb_agg(distinct s.name order by s.name),'[]') into names from public.subject_offerings o
    join public.subjects s on o.subject_id=s.id where o.level_code=selected_level and o.id=any(selected_subjects);
  settings := (settings - array['subjectIds','academicLevelCode']) || jsonb_build_object('subjects',names,'grade',coalesce(label,''),
    'level',case stage when 'ordinary' then 'Ordinary Secondary' when 'advanced' then 'Advanced Secondary' else '' end);
  insert into public.learner_profiles(learner_id,level_code,onboarding_complete,preferences)
    values(owner_id,selected_level,completed,settings) on conflict(learner_id) do update
    set level_code=excluded.level_code,onboarding_complete=excluded.onboarding_complete,preferences=excluded.preferences;
  delete from public.learner_subjects where learner_id=owner_id;
  insert into public.learner_subjects(learner_id,level_code,offering_id)
    select owner_id,selected_level,id from unnest(selected_subjects) id;
end $$;
revoke all on function public.save_learning_profile(text,uuid[],jsonb,boolean) from public,anon,service_role;
grant execute on function public.save_learning_profile(text,uuid[],jsonb,boolean) to authenticated;
create function gm_private.touch_profile() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=statement_timestamp(); return new; end $$;
create trigger profile_updated before update on public.learner_profiles for each row execute function gm_private.touch_profile();

-- All mobile profile mutations go through the owner-derived transaction.
revoke insert(learner_id,level_code,onboarding_complete,preferences),update(level_code,onboarding_complete,preferences)
  on public.learner_profiles from authenticated;
revoke insert,delete on public.learner_subjects from authenticated;
