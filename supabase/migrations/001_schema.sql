-- =====================================================================
-- RBI Grade B Practice Simulator — database schema (Supabase / Postgres)
-- Run once in Supabase: Dashboard → SQL Editor → paste → Run.
-- Every table has row-level security: candidates only ever see their own
-- records; answer keys and model answers are hidden until an attempt is
-- submitted and are released only through the functions at the bottom.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Profiles & roles
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null default '',
  role        text not null default 'candidate' check (role in ('candidate', 'admin')),
  target_year int,
  settings    jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- create a profile automatically for every new sign-up
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- users may not promote themselves
create or replace function public.protect_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and auth.uid() is not null and not public.is_admin() then
    raise exception 'only an administrator can change roles';
  end if;
  return new;
end $$;
drop trigger if exists profiles_protect_role on public.profiles;
create trigger profiles_protect_role before update on public.profiles
  for each row execute function public.protect_role();

-- ---------------------------------------------------------------------
-- Question bank
-- ---------------------------------------------------------------------
create table if not exists public.questions (
  id          uuid primary key default gen_random_uuid(),
  code        text unique,                       -- stable id from the seed file
  phase       smallint not null default 2 check (phase in (2, 3)),
  paper       text not null check (paper in ('ESI', 'FM', 'ENG', 'INT')),
  kind        text not null check (kind in ('mcq', 'descriptive', 'interview')),
  qtype       text not null,                     -- single, numerical, statement, match, assertion, essay, precis, rc, letter, analytical, ...
  subject     text not null default '',
  topic       text not null default '',
  subtopic    text not null default '',
  difficulty  text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  year        int,
  marks       numeric(5,2) not null default 1,
  word_limit  int,
  stem        text not null,
  passage     text,
  options     jsonb,                             -- ["A text", "B text", ...] for MCQs
  source      text not null default 'practice' check (source in ('practice', 'pyq', 'ai')),
  verified    boolean not null default false,    -- true only for checked previous-year questions
  status      text not null default 'published' check (status in ('draft', 'review', 'published')),
  created_by  uuid references auth.users(id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists questions_filter_idx on public.questions (paper, kind, topic, difficulty);

-- answer keys / explanations / model answers live apart so they can be hidden
create table if not exists public.question_solutions (
  question_id  uuid primary key references public.questions(id) on delete cascade,
  answer       int,                               -- 0-based index of the correct option
  explanation  text,
  model_answer text,
  key_points   jsonb not null default '[]'::jsonb  -- [{point, keywords:[...]}]
);

-- ---------------------------------------------------------------------
-- Tests, attempts, responses
-- ---------------------------------------------------------------------
create table if not exists public.tests (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  kind        text not null check (kind in ('paper', 'full', 'sectional', 'custom')),
  config      jsonb not null,        -- {sections:[{paper, part, minutes, questionCodes|filter, ...}]}
  is_public   boolean not null default true,
  created_by  uuid references auth.users(id),
  created_at  timestamptz not null default now()
);

create table if not exists public.attempts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade default auth.uid(),
  title        text not null,
  kind         text not null,          -- objective | descriptive | full | custom | sectional
  paper        text,
  mode         text not null default 'strict' check (mode in ('strict', 'learning')),
  config       jsonb not null default '{}'::jsonb,
  question_ids uuid[] not null,
  started_at   timestamptz not null default now(),
  ends_at      timestamptz not null,
  submitted_at timestamptz,
  status       text not null default 'in_progress' check (status in ('in_progress', 'submitted')),
  score        numeric(7,2),
  max_score    numeric(7,2),
  result       jsonb
);
create index if not exists attempts_user_idx on public.attempts (user_id, started_at desc);

create table if not exists public.attempt_responses (
  attempt_id   uuid not null references public.attempts(id) on delete cascade,
  question_id  uuid not null references public.questions(id),
  answer       int,
  text_answer  text,
  marked       boolean not null default false,
  visited      boolean not null default false,
  time_spent   int not null default 0,          -- seconds
  word_count   int not null default 0,
  updated_at   timestamptz not null default now(),
  primary key (attempt_id, question_id)
);

-- ---------------------------------------------------------------------
-- AI evaluations, interview sessions, personal study data
-- ---------------------------------------------------------------------
create table if not exists public.evaluations (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade default auth.uid(),
  attempt_id   uuid references public.attempts(id) on delete set null,
  question_id  uuid references public.questions(id) on delete set null,
  answer_text  text not null,
  word_count   int not null default 0,
  est_marks    numeric(5,2),
  max_marks    numeric(5,2),
  result       jsonb not null,
  model        text,
  created_at   timestamptz not null default now()
);

create table if not exists public.interview_sessions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade default auth.uid(),
  title       text not null default 'Mock interview',
  transcript  jsonb not null default '[]'::jsonb,
  feedback    jsonb,
  created_at  timestamptz not null default now()
);

create table if not exists public.bookmarks (
  user_id     uuid not null references auth.users(id) on delete cascade default auth.uid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, question_id)
);

create table if not exists public.notes (
  user_id     uuid not null references auth.users(id) on delete cascade default auth.uid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  body        text not null default '',
  updated_at  timestamptz not null default now(),
  primary key (user_id, question_id)
);

create table if not exists public.schedule (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade default auth.uid(),
  day        date not null,
  title      text not null,
  done       boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.app_settings (
  id          int primary key default 1 check (id = 1),
  exam_config jsonb not null default '{}'::jsonb,   -- paper pattern overrides
  ai_config   jsonb not null default '{}'::jsonb,   -- weights, enabled, daily limit
  updated_at  timestamptz not null default now()
);
insert into public.app_settings (id) values (1) on conflict do nothing;

-- ---------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------
alter table public.profiles            enable row level security;
alter table public.questions           enable row level security;
alter table public.question_solutions  enable row level security;
alter table public.tests               enable row level security;
alter table public.attempts            enable row level security;
alter table public.attempt_responses   enable row level security;
alter table public.evaluations         enable row level security;
alter table public.interview_sessions  enable row level security;
alter table public.bookmarks           enable row level security;
alter table public.notes               enable row level security;
alter table public.schedule            enable row level security;
alter table public.app_settings        enable row level security;

-- profiles
drop policy if exists profiles_self on public.profiles;
create policy profiles_self on public.profiles for select using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update using (id = auth.uid() or public.is_admin());

-- questions: signed-in users read published questions; admins manage everything
drop policy if exists questions_read on public.questions;
create policy questions_read on public.questions for select to authenticated using (status = 'published' or public.is_admin());
drop policy if exists questions_admin on public.questions;
create policy questions_admin on public.questions for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- solutions: admins only (candidates get them through review functions)
drop policy if exists solutions_admin on public.question_solutions;
create policy solutions_admin on public.question_solutions for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- tests
drop policy if exists tests_read on public.tests;
create policy tests_read on public.tests for select to authenticated using (is_public or created_by = auth.uid() or public.is_admin());
drop policy if exists tests_admin on public.tests;
create policy tests_admin on public.tests for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- attempts: own rows. Scoring columns are written only by submit_attempt().
drop policy if exists attempts_own_read on public.attempts;
create policy attempts_own_read on public.attempts for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists attempts_own_delete on public.attempts;
create policy attempts_own_delete on public.attempts for delete using (user_id = auth.uid());
-- (no insert/update policies: attempts are created and finished via functions)

-- responses: own attempt, editable only while it is running
drop policy if exists responses_read on public.attempt_responses;
create policy responses_read on public.attempt_responses for select using (
  exists (select 1 from public.attempts a where a.id = attempt_id and (a.user_id = auth.uid() or public.is_admin())));
drop policy if exists responses_write on public.attempt_responses;
create policy responses_write on public.attempt_responses for insert with check (
  exists (select 1 from public.attempts a where a.id = attempt_id and a.user_id = auth.uid()
          and a.status = 'in_progress' and now() <= a.ends_at + interval '2 minutes'
          and question_id = any (a.question_ids)));
drop policy if exists responses_update on public.attempt_responses;
create policy responses_update on public.attempt_responses for update using (
  exists (select 1 from public.attempts a where a.id = attempt_id and a.user_id = auth.uid()
          and a.status = 'in_progress' and now() <= a.ends_at + interval '2 minutes'));

-- personal tables: owner only
do $$ declare t text; begin
  foreach t in array array['evaluations', 'interview_sessions', 'bookmarks', 'notes', 'schedule'] loop
    execute format('drop policy if exists %1$s_own on public.%1$s', t);
    execute format('create policy %1$s_own on public.%1$s for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;
-- evaluations are written by the server-side AI function only (service role bypasses RLS)
drop policy if exists evaluations_own on public.evaluations;
drop policy if exists evaluations_read on public.evaluations;
create policy evaluations_read on public.evaluations for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists evaluations_delete on public.evaluations;
create policy evaluations_delete on public.evaluations for delete using (user_id = auth.uid());

drop policy if exists settings_read on public.app_settings;
create policy settings_read on public.app_settings for select to authenticated using (true);
drop policy if exists settings_admin on public.app_settings;
create policy settings_admin on public.app_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- Exam functions (server-side timing and scoring)
-- ---------------------------------------------------------------------

-- Start an attempt. Duration is fixed on the server so the clock can't be extended from the browser.
create or replace function public.start_attempt(
  p_title text, p_kind text, p_paper text, p_mode text, p_minutes int, p_question_ids uuid[], p_config jsonb default '{}'::jsonb
) returns public.attempts
language plpgsql security definer set search_path = public as $$
declare a public.attempts;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_minutes < 1 or p_minutes > 300 then raise exception 'invalid duration'; end if;
  if array_length(p_question_ids, 1) is null or array_length(p_question_ids, 1) > 300 then raise exception 'invalid question list'; end if;
  if exists (select 1 from unnest(p_question_ids) q where not exists (select 1 from questions where id = q and status = 'published')) then
    raise exception 'unknown question';
  end if;
  insert into attempts (user_id, title, kind, paper, mode, config, question_ids, ends_at)
  values (auth.uid(), p_title, p_kind, p_paper, coalesce(p_mode, 'strict'), p_config, p_question_ids, now() + make_interval(mins => p_minutes))
  returning * into a;
  insert into attempt_responses (attempt_id, question_id) select a.id, q from unnest(p_question_ids) q;
  return a;
end $$;

-- Score an attempt. Negative marking: penalty fraction × question marks for each wrong MCQ answer.
create or replace function public.submit_attempt(p_attempt uuid) returns public.attempts
language plpgsql security definer set search_path = public as $$
declare
  a public.attempts;
  pen numeric := 0.25;
  r record;
  v_score numeric := 0; v_max numeric := 0;
  v_correct int := 0; v_wrong int := 0; v_skipped int := 0; v_desc int := 0;
  per_q jsonb := '[]'::jsonb;
  sections jsonb := '{}'::jsonb;
  key text; earned numeric; outcome text;
begin
  select * into a from attempts where id = p_attempt for update;
  if a.id is null or a.user_id <> auth.uid() then raise exception 'attempt not found'; end if;
  if a.status = 'submitted' then return a; end if;
  pen := coalesce((a.config->>'negative')::numeric, 0.25);
  for r in
    select q.id, q.kind, q.paper, q.topic, q.marks, s.answer as correct, ar.answer, ar.time_spent, ar.word_count, ar.text_answer
    from unnest(a.question_ids) with ordinality u(qid, ord)
    join questions q on q.id = u.qid
    left join question_solutions s on s.question_id = q.id
    left join attempt_responses ar on ar.attempt_id = a.id and ar.question_id = q.id
    order by u.ord
  loop
    key := r.paper;
    earned := 0;
    if r.kind = 'mcq' then
      v_max := v_max + r.marks;
      if r.answer is null then outcome := 'skipped'; v_skipped := v_skipped + 1;
      elsif r.answer = r.correct then outcome := 'correct'; earned := r.marks; v_correct := v_correct + 1;
      else outcome := 'wrong'; earned := -pen * r.marks; v_wrong := v_wrong + 1;
      end if;
      v_score := v_score + earned;
    else
      outcome := case when coalesce(length(trim(r.text_answer)), 0) > 0 then 'written' else 'skipped' end;
      if outcome = 'written' then v_desc := v_desc + 1; end if;
    end if;
    per_q := per_q || jsonb_build_object('id', r.id, 'outcome', outcome, 'earned', earned, 'marks', r.marks,
                                          'topic', r.topic, 'paper', r.paper, 'time', coalesce(r.time_spent, 0), 'words', coalesce(r.word_count, 0));
    sections := jsonb_set(sections, array[key], jsonb_build_object(
      'score', coalesce((sections->key->>'score')::numeric, 0) + earned,
      'max',   coalesce((sections->key->>'max')::numeric, 0) + case when r.kind = 'mcq' then r.marks else 0 end,
      'correct', coalesce((sections->key->>'correct')::int, 0) + (outcome = 'correct')::int,
      'wrong',   coalesce((sections->key->>'wrong')::int, 0) + (outcome = 'wrong')::int,
      'skipped', coalesce((sections->key->>'skipped')::int, 0) + (outcome = 'skipped')::int), true);
  end loop;
  update attempts set status = 'submitted', submitted_at = least(now(), ends_at + interval '2 minutes'),
    score = round(v_score, 2), max_score = v_max,
    result = jsonb_build_object('correct', v_correct, 'wrong', v_wrong, 'skipped', v_skipped, 'descriptive', v_desc,
                                'negative', pen, 'perQuestion', per_q, 'sections', sections)
  where id = a.id returning * into a;
  return a;
end $$;

-- After submission: keys, explanations and model answers for that attempt's questions only.
create or replace function public.attempt_review(p_attempt uuid)
returns table (question_id uuid, answer int, explanation text, model_answer text, key_points jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from attempts where id = p_attempt and user_id = auth.uid() and status = 'submitted') then
    raise exception 'review is available after submission';
  end if;
  return query
    select s.question_id, s.answer, s.explanation, s.model_answer, s.key_points
    from question_solutions s
    join attempts a on a.id = p_attempt and s.question_id = any (a.question_ids);
end $$;

-- Learning mode / question bank practice: reveal one solution outside a timed exam.
create or replace function public.practice_solution(p_question uuid)
returns table (question_id uuid, answer int, explanation text, model_answer text, key_points jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  -- no solutions for questions inside a running strict attempt
  if exists (select 1 from attempts a where a.user_id = auth.uid() and a.status = 'in_progress' and a.mode = 'strict'
             and now() <= a.ends_at + interval '2 minutes' and p_question = any (a.question_ids)) then
    raise exception 'solution hidden during an active examination';
  end if;
  return query select s.question_id, s.answer, s.explanation, s.model_answer, s.key_points
    from question_solutions s join questions q on q.id = s.question_id
    where s.question_id = p_question and q.status = 'published';
end $$;

grant execute on function public.start_attempt(text, text, text, text, int, uuid[], jsonb) to authenticated;
grant execute on function public.submit_attempt(uuid) to authenticated;
grant execute on function public.attempt_review(uuid) to authenticated;
grant execute on function public.practice_solution(uuid) to authenticated;
revoke execute on function public.start_attempt(text, text, text, text, int, uuid[], jsonb) from anon, public;
revoke execute on function public.submit_attempt(uuid) from anon, public;
revoke execute on function public.attempt_review(uuid) from anon, public;
revoke execute on function public.practice_solution(uuid) from anon, public;

-- ---------------------------------------------------------------------
-- AI usage log (written by the server-side function, used for daily limits)
-- ---------------------------------------------------------------------
create table if not exists public.ai_usage (
  id         bigserial primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  action     text not null,
  created_at timestamptz not null default now()
);
create index if not exists ai_usage_user_idx on public.ai_usage (user_id, created_at desc);
alter table public.ai_usage enable row level security;
drop policy if exists ai_usage_read on public.ai_usage;
create policy ai_usage_read on public.ai_usage for select using (user_id = auth.uid() or public.is_admin());
