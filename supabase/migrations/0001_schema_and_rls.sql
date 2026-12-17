-- Coach App, for a future Supabase project.
-- The running app uses the local SQLite database. It does not connect here yet.
-- Apply this in the Supabase SQL editor when a project exists, then set
-- NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. An adapter still has to be written.

create table if not exists users (
  id text primary key,
  role text not null check (role in ('coach', 'client')),
  email text not null unique,
  password_hash text not null,
  name text not null,
  consent_at timestamptz,
  consent_version text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  auth_user_id uuid unique references auth.users (id) on delete cascade
);

create table if not exists clients (
  id text primary key references users (id) on delete cascade,
  coach_id text not null references users (id),
  status text not null check (status in ('active', 'inactive', 'invited')),
  goal text,
  sex text,
  date_of_birth date,
  started_on date,
  checkin_weekday integer not null,
  tags text not null default '',
  payment_label text,
  price_gbp numeric,
  price_schedule text,
  subscription_active integer not null default 1,
  notes text,
  target_steps integer not null,
  target_sleep numeric not null,
  water_target_ml integer not null,
  posing integer not null default 0,
  nutrition_plan_id text,
  programme_id text,
  supplement_plan_id text
);

create table if not exists foods (
  id text primary key,
  name text not null unique,
  category text not null,
  protein_g numeric not null,
  carbs_g numeric not null,
  fat_g numeric not null,
  fibre_g numeric,
  basis_qty numeric not null,
  basis_unit text not null check (basis_unit in ('g', 'ml', 'each')),
  basis_label text not null,
  state text not null check (state in ('raw', 'cooked', 'dry', 'as_sold')),
  label_kcal numeric,
  barcode text unique,
  check_status text,
  notes text
);

create table if not exists nutrition_plans (
  id text primary key,
  name text not null,
  client_id text references clients (id) on delete cascade,
  is_template integer not null,
  status text not null,
  notes text,
  tags text not null default ''
);

create table if not exists plan_days (
  id text primary key,
  plan_id text not null references nutrition_plans (id) on delete cascade,
  name text not null,
  sort integer not null,
  claimed_kcal numeric,
  claimed_protein numeric,
  claimed_carbs numeric,
  claimed_fat numeric,
  claimed_fibre numeric
);

create table if not exists meals (
  id text primary key,
  day_id text not null references plan_days (id) on delete cascade,
  name text not null,
  sort integer not null
);

create table if not exists meal_foods (
  id text primary key,
  meal_id text not null references meals (id) on delete cascade,
  food_id text not null references foods (id),
  amount numeric not null,
  sort integer not null
);

create table if not exists exercises (
  id text primary key,
  name text not null,
  muscle text not null,
  equipment text,
  category text not null
);

create table if not exists programmes (
  id text primary key,
  name text not null,
  client_id text references clients (id) on delete cascade,
  is_template integer not null,
  focus text,
  notes text,
  tags text not null default ''
);

create table if not exists workouts (
  id text primary key,
  programme_id text not null references programmes (id) on delete cascade,
  name text not null,
  weekday integer,
  sort integer not null
);

create table if not exists workout_exercises (
  id text primary key,
  workout_id text not null references workouts (id) on delete cascade,
  exercise_id text not null references exercises (id),
  sort integer not null,
  note text
);

create table if not exists exercise_sets (
  id text primary key,
  workout_exercise_id text not null references workout_exercises (id) on delete cascade,
  set_number integer not null,
  reps_min integer,
  reps_max integer,
  rest_seconds integer,
  tempo text,
  set_type text not null default 'Working'
);

create table if not exists supplements (
  id text primary key,
  name text not null,
  brand text,
  category text not null,
  unit text not null
);

create table if not exists supplement_plans (
  id text primary key,
  name text not null,
  client_id text references clients (id) on delete cascade,
  is_template integer not null,
  notes text
);

create table if not exists supplement_items (
  id text primary key,
  plan_id text not null references supplement_plans (id) on delete cascade,
  supplement_id text not null references supplements (id),
  amount text not null,
  timing text,
  sort integer not null
);

create table if not exists protocols (
  id text primary key,
  client_id text not null references clients (id) on delete cascade,
  compound text not null,
  dose text not null,
  frequency text not null,
  start_date date not null,
  end_date date,
  notes text
);

create table if not exists checkin_templates (
  id text primary key,
  name text not null,
  status text not null,
  instructions text
);

create table if not exists checkin_questions (
  id text primary key,
  template_id text not null references checkin_templates (id) on delete cascade,
  section text not null,
  sort integer not null,
  question_key text not null,
  label text not null,
  help text,
  type text not null,
  required integer not null,
  config text
);

create table if not exists checkins (
  id text primary key,
  client_id text not null references clients (id) on delete cascade,
  template_id text not null references checkin_templates (id),
  due_on date not null,
  status text not null,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  feedback text,
  weight_kg numeric,
  steps integer,
  sleep_hours numeric,
  energy integer,
  soreness integer
);

create table if not exists checkin_answers (
  id text primary key,
  checkin_id text not null references checkins (id) on delete cascade,
  question_key text not null,
  number_value numeric,
  text_value text
);

create table if not exists checkin_photos (
  id text primary key,
  checkin_id text not null references checkins (id) on delete cascade,
  pose text not null,
  svg text,
  image_data text
);

create table if not exists measurements (
  id text primary key,
  client_id text not null references clients (id) on delete cascade,
  taken_on date not null,
  neck numeric, shoulders numeric, chest numeric,
  arm_left numeric, arm_right numeric,
  forearm_left numeric, forearm_right numeric,
  waist numeric, hips numeric, glutes numeric,
  thigh_left numeric, thigh_right numeric,
  calf_left numeric, calf_right numeric
);

create table if not exists daily_logs (
  id text primary key,
  client_id text not null references clients (id) on delete cascade,
  log_date date not null,
  steps integer,
  sleep_hours numeric,
  water_ml integer,
  weight_kg numeric,
  adherence integer,
  cardio_min integer,
  soreness integer,
  energy integer,
  unique (client_id, log_date)
);

create table if not exists food_logs (
  id text primary key,
  client_id text not null references clients (id) on delete cascade,
  log_date date not null,
  meal_name text,
  food_id text not null references foods (id),
  amount numeric not null
);

create table if not exists workout_logs (
  id text primary key,
  client_id text not null references clients (id) on delete cascade,
  log_date date not null,
  workout_id text,
  workout_name text not null
);

create table if not exists set_logs (
  id text primary key,
  workout_log_id text not null references workout_logs (id) on delete cascade,
  exercise_id text not null references exercises (id),
  set_number integer not null,
  reps integer,
  weight_kg numeric
);

create table if not exists threads (
  id text primary key,
  client_id text not null references clients (id) on delete cascade,
  coach_id text not null references users (id)
);

create table if not exists messages (
  id text primary key,
  thread_id text not null references threads (id) on delete cascade,
  sender_role text not null,
  body text not null,
  sent_at timestamptz not null,
  read_at timestamptz
);

create table if not exists notifications (
  id text primary key,
  user_id text not null references users (id) on delete cascade,
  title text not null,
  body text not null,
  href text,
  created_at timestamptz not null,
  read_at timestamptz
);

create table if not exists phases (
  id text primary key,
  client_id text not null references clients (id) on delete cascade,
  name text not null,
  sort integer not null,
  start_date date,
  end_date date,
  active integer not null default 0,
  weeks integer,
  notes text
);

create table if not exists app_opens (
  id text primary key,
  client_id text not null references clients (id) on delete cascade,
  opened_on date not null
);

create table if not exists settings (
  id text primary key,
  business_name text not null,
  coach_name text not null,
  currency text not null,
  weight_unit text not null,
  measurement_unit text not null,
  fluid_unit text not null,
  week_starts text not null,
  timezone text not null,
  checkin_time text not null,
  reminder text not null,
  missed_after integer not null,
  silent_after integer not null,
  anchor_date date not null,
  privacy_policy_url text
);

create table if not exists prospects (
  id text primary key,
  name text not null,
  email text,
  stage text not null,
  deal_gbp numeric,
  notes text
);

create table if not exists resources (
  id text primary key,
  title text not null,
  kind text not null,
  body text not null
);

create or replace function app_user_id()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select id from users where auth_user_id = auth.uid() and deleted_at is null
$$;

create or replace function is_coach()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from users where auth_user_id = auth.uid() and role = 'coach' and deleted_at is null
  )
$$;

alter table users enable row level security;
alter table clients enable row level security;
alter table foods enable row level security;
alter table nutrition_plans enable row level security;
alter table plan_days enable row level security;
alter table meals enable row level security;
alter table meal_foods enable row level security;
alter table exercises enable row level security;
alter table programmes enable row level security;
alter table workouts enable row level security;
alter table workout_exercises enable row level security;
alter table exercise_sets enable row level security;
alter table supplements enable row level security;
alter table supplement_plans enable row level security;
alter table supplement_items enable row level security;
alter table protocols enable row level security;
alter table checkin_templates enable row level security;
alter table checkin_questions enable row level security;
alter table checkins enable row level security;
alter table checkin_answers enable row level security;
alter table checkin_photos enable row level security;
alter table measurements enable row level security;
alter table daily_logs enable row level security;
alter table food_logs enable row level security;
alter table workout_logs enable row level security;
alter table set_logs enable row level security;
alter table threads enable row level security;
alter table messages enable row level security;
alter table notifications enable row level security;
alter table phases enable row level security;
alter table app_opens enable row level security;
alter table settings enable row level security;
alter table prospects enable row level security;
alter table resources enable row level security;

-- A signed-in person can read their own user row. A coach can read every user row.
create policy users_select on users for select using (is_coach() or id = app_user_id());
create policy users_update_self on users for update using (id = app_user_id()) with check (id = app_user_id());

create policy clients_select on clients for select using (is_coach() or id = app_user_id());
create policy clients_coach_write on clients for all using (is_coach()) with check (is_coach());

-- Shared library. Clients can read. Only a coach can change it.
create policy foods_read on foods for select using (app_user_id() is not null or is_coach());
create policy foods_write on foods for all using (is_coach()) with check (is_coach());
create policy exercises_read on exercises for select using (app_user_id() is not null or is_coach());
create policy exercises_write on exercises for all using (is_coach()) with check (is_coach());
create policy supplements_read on supplements for select using (app_user_id() is not null or is_coach());
create policy supplements_write on supplements for all using (is_coach()) with check (is_coach());

-- Plans: a client reads the plan assigned to them, or a template the coach assigned by id.
create policy plans_select on nutrition_plans for select using (
  is_coach() or client_id = app_user_id() or id in (select nutrition_plan_id from clients where id = app_user_id())
);
create policy plans_write on nutrition_plans for all using (is_coach()) with check (is_coach());
create policy plan_days_select on plan_days for select using (
  is_coach() or plan_id in (select id from nutrition_plans where client_id = app_user_id() or id in (select nutrition_plan_id from clients where id = app_user_id()))
);
create policy plan_days_write on plan_days for all using (is_coach()) with check (is_coach());
create policy meals_select on meals for select using (
  is_coach() or day_id in (select id from plan_days where plan_id in (select nutrition_plan_id from clients where id = app_user_id()))
);
create policy meals_write on meals for all using (is_coach()) with check (is_coach());
create policy meal_foods_select on meal_foods for select using (
  is_coach() or meal_id in (
    select m.id from meals m
    join plan_days d on d.id = m.day_id
    where d.plan_id in (select nutrition_plan_id from clients where id = app_user_id())
  )
);
create policy meal_foods_write on meal_foods for all using (is_coach()) with check (is_coach());

create policy programmes_select on programmes for select using (
  is_coach() or client_id = app_user_id() or id in (select programme_id from clients where id = app_user_id())
);
create policy programmes_write on programmes for all using (is_coach()) with check (is_coach());
create policy workouts_select on workouts for select using (
  is_coach() or programme_id in (select programme_id from clients where id = app_user_id())
);
create policy workouts_write on workouts for all using (is_coach()) with check (is_coach());
create policy workout_exercises_select on workout_exercises for select using (
  is_coach() or workout_id in (
    select w.id from workouts w where w.programme_id in (select programme_id from clients where id = app_user_id())
  )
);
create policy workout_exercises_write on workout_exercises for all using (is_coach()) with check (is_coach());
create policy exercise_sets_select on exercise_sets for select using (is_coach() or app_user_id() is not null);
create policy exercise_sets_write on exercise_sets for all using (is_coach()) with check (is_coach());

create policy supplement_plans_select on supplement_plans for select using (
  is_coach() or client_id = app_user_id() or id in (select supplement_plan_id from clients where id = app_user_id())
);
create policy supplement_plans_write on supplement_plans for all using (is_coach()) with check (is_coach());
create policy supplement_items_select on supplement_items for select using (
  is_coach() or plan_id in (select supplement_plan_id from clients where id = app_user_id())
);
create policy supplement_items_write on supplement_items for all using (is_coach()) with check (is_coach());

-- Protocols are coach-only. There is no client policy, so a client select returns nothing.
create policy protocols_coach on protocols for all using (is_coach()) with check (is_coach());

create policy checkin_templates_read on checkin_templates for select using (app_user_id() is not null or is_coach());
create policy checkin_templates_write on checkin_templates for all using (is_coach()) with check (is_coach());
create policy checkin_questions_read on checkin_questions for select using (app_user_id() is not null or is_coach());
create policy checkin_questions_write on checkin_questions for all using (is_coach()) with check (is_coach());

create policy checkins_select on checkins for select using (is_coach() or client_id = app_user_id());
create policy checkins_client_write on checkins for insert with check (client_id = app_user_id());
create policy checkins_client_update on checkins for update using (is_coach() or client_id = app_user_id());
create policy checkin_answers_select on checkin_answers for select using (
  is_coach() or checkin_id in (select id from checkins where client_id = app_user_id())
);
create policy checkin_answers_write on checkin_answers for all using (
  is_coach() or checkin_id in (select id from checkins where client_id = app_user_id())
) with check (
  is_coach() or checkin_id in (select id from checkins where client_id = app_user_id())
);
create policy checkin_photos_select on checkin_photos for select using (
  is_coach() or checkin_id in (select id from checkins where client_id = app_user_id())
);
create policy checkin_photos_write on checkin_photos for all using (
  is_coach() or checkin_id in (select id from checkins where client_id = app_user_id())
) with check (
  is_coach() or checkin_id in (select id from checkins where client_id = app_user_id())
);

create policy measurements_own on measurements for all using (is_coach() or client_id = app_user_id()) with check (is_coach() or client_id = app_user_id());
create policy daily_own on daily_logs for all using (is_coach() or client_id = app_user_id()) with check (is_coach() or client_id = app_user_id());
create policy food_own on food_logs for all using (is_coach() or client_id = app_user_id()) with check (is_coach() or client_id = app_user_id());
create policy workout_logs_own on workout_logs for all using (is_coach() or client_id = app_user_id()) with check (is_coach() or client_id = app_user_id());
create policy set_logs_own on set_logs for all using (
  is_coach() or workout_log_id in (select id from workout_logs where client_id = app_user_id())
) with check (
  is_coach() or workout_log_id in (select id from workout_logs where client_id = app_user_id())
);
create policy phases_select on phases for select using (is_coach() or client_id = app_user_id());
create policy phases_write on phases for all using (is_coach()) with check (is_coach());
create policy opens_own on app_opens for all using (is_coach() or client_id = app_user_id()) with check (client_id = app_user_id());

create policy threads_select on threads for select using (is_coach() or client_id = app_user_id());
create policy threads_write on threads for all using (is_coach() or client_id = app_user_id()) with check (is_coach() or client_id = app_user_id());
create policy messages_select on messages for select using (
  is_coach() or thread_id in (select id from threads where client_id = app_user_id())
);
create policy messages_write on messages for insert with check (
  is_coach() or thread_id in (select id from threads where client_id = app_user_id())
);

create policy notifications_own on notifications for all using (is_coach() or user_id = app_user_id()) with check (is_coach() or user_id = app_user_id());
create policy settings_coach on settings for all using (is_coach()) with check (is_coach());
create policy prospects_coach on prospects for all using (is_coach()) with check (is_coach());
create policy resources_read on resources for select using (app_user_id() is not null or is_coach());
create policy resources_write on resources for all using (is_coach()) with check (is_coach());
