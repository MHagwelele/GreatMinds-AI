-- Initial product configuration. Absence of a scheduled year closes new selections.
insert into public.curriculum_systems(code, name, stage) values
  ('zm-cbc', 'Zambian competency-based secondary curriculum', 'ordinary'),
  ('zm-legacy', 'Zambian legacy secondary curriculum', 'ordinary'),
  ('zm-advanced', 'A-Level education', 'advanced');
insert into public.academic_years(year) values (2026),(2027),(2028),(2029);
insert into public.academic_levels(code, system_code, label, sort_order) values
  ('form-1','zm-cbc','Form 1',1), ('form-2','zm-cbc','Form 2',2),
  ('form-3','zm-cbc','Form 3',3), ('form-4','zm-cbc','Form 4',4),
  ('grade-10','zm-legacy','Grade 10',10), ('grade-11','zm-legacy','Grade 11',11),
  ('grade-12','zm-legacy','Grade 12',12);
insert into public.level_availability(year, level_code) values
  (2026,'form-1'),(2026,'form-2'),(2026,'grade-10'),(2026,'grade-11'),(2026,'grade-12'),
  (2027,'form-1'),(2027,'form-2'),(2027,'form-3'),(2027,'grade-11'),(2027,'grade-12'),
  (2028,'form-1'),(2028,'form-2'),(2028,'form-3'),(2028,'form-4'),(2028,'grade-12'),
  (2029,'form-1'),(2029,'form-2'),(2029,'form-3'),(2029,'form-4');
