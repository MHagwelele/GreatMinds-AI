-- Only used in the disposable PostgreSQL suite, before installing the signup trigger.
insert into auth.users(id, raw_user_meta_data) values
  ('00000000-0000-4000-8000-000000000071', '{"full_name":" Provider name "}'::jsonb),
  ('00000000-0000-4000-8000-000000000072', '{"full_name":" Another name ","irrelevant":"ignored"}'::jsonb);
insert into public.learner_profiles(learner_id, preferences) values
  ('00000000-0000-4000-8000-000000000071', '{"displayName":"Saved nickname","step":3,"mode":"dark"}');
