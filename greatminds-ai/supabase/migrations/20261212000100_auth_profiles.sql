-- Use the same limited field for new signups and for existing identities.
create function gm_private.initial_preferences(metadata jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(metadata->'full_name') = 'string' and trim(metadata->>'full_name') <> ''
    then jsonb_build_object('displayName', left(trim(metadata->>'full_name'), 60))
    else '{}'::jsonb end
$$;
revoke all on function gm_private.initial_preferences(jsonb) from public, anon, authenticated, service_role;

create function gm_private.create_auth_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.learner_profiles(learner_id, preferences)
  values (new.id, gm_private.initial_preferences(new.raw_user_meta_data))
  on conflict (learner_id) do nothing;
  return new;
end $$;
revoke all on function gm_private.create_auth_profile() from public, anon, authenticated, service_role;
create trigger greatminds_auth_profile after insert on auth.users
  for each row execute function gm_private.create_auth_profile();

insert into public.learner_profiles(learner_id, preferences)
select id, gm_private.initial_preferences(raw_user_meta_data) from auth.users
on conflict (learner_id) do nothing;
